import { resetMemberships } from './reset-memberships.js';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { eq, isNotNull } from 'drizzle-orm';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { attempts, dues, members, outbox, payments, receipts } from '../../backend/db/schema.js';
import { PaymentService, SelectionChanged } from '../../backend/payments/service.js';
import { OutboxWorker, type Transport } from '../../backend/payments/outbox.js';
import { ListResendService } from '../../backend/payments/resend.js';

const url = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname) || new URL(url).pathname !== '/cobranca_test') throw new Error('Banco de teste obrigatório.');
const { db, pool } = openDatabase(url);
let time: number;
const now = () => time;
const service = new PaymentService(db, now);
const resend = new ListResendService(db, now);
const actor = 'responsavel@example.test';
const group = 'grupo-de-teste';
async function player(name: string, responsible = false) {
  const [row] = await db.insert(members).values({ name, phone: '5511999990001', names: [], startMonth: '2027-01', responsible: responsible ? 1 : null }).$returningId();
  const id = row!.id;
  const lines = await db.insert(dues).values(['2027-01', '2027-02'].map(month => ({ memberId: id, name, position: id, month, dueDate: month + '-10', amountCents: 10000 }))).$returningId();
  return { id, ids: lines.map(r => String(r.id)) };
}
before(() => migrateDatabase(url));
beforeEach(async () => { await resetMemberships(db); time = Date.parse('2027-02-15T12:00:00Z'); });
after(async () => { await resetMemberships(db); await pool.end(); });

test('Pix próprio de dois meses, reenvio concorrente, aviso único ao contato atual e listas independentes', async () => {
  const p = await player('Responsável', true);
  const review = await service.review(p.id, p.ids);
  await Promise.all([service.confirm(review, actor), service.confirm(review, actor)]);
  const saved = await db.select().from(receipts);
  assert.equal(saved.length, 1); assert.equal(saved[0]!.actor, actor); assert.equal(saved[0]!.at, time);
  assert.equal((await db.select().from(payments)).length, 2);
  await db.update(members).set({ phone: '5511999990002', name: 'Novo nome' }).where(eq(members.id, p.id));
  const messages: string[] = [];
  const worker = new OutboxWorker(db, async (dest, text) => { messages.push(dest + ' ' + text); return { result: 'accepted' }; }, group, now);
  await Promise.all([worker.drain(), worker.drain()]);
  assert.equal(messages.length, 3);
  assert.match(messages.find(m => m.startsWith('5511999990002'))!, /2027-01[\s\S]*2027-02[\s\S]*200,00/);
  assert.ok(['01', '02'].every(m => messages.some(text => text.includes('Mensalidades · 2027-' + m) && text.includes('Responsável · Pago'))));
});
test('confirmações concorrentes sobrepostas exigem revisão antes de quitar o restante', async () => {
  const p = await player('Jogador');
  const other = await player('Outro');
  await assert.rejects(service.review(p.id, other.ids), SelectionChanged);
  const both = await service.review(p.id, p.ids);
  const first = await service.review(p.id, p.ids[0]);
  await service.confirm(first, actor);
  await assert.rejects(service.confirm(both, actor), SelectionChanged);
  assert.deepEqual((await service.openDues(p.id)).map(r => r.month), ['2027-02']);
  assert.equal((await db.select().from(outbox)).length, 2);
});
test('falha de inserção na outbox reverte recibo, itens e mudança de estado', async () => {
  const p = await player('Fictício');
  const review = await service.review(p.id, p.ids);
  await pool.query("ALTER TABLE message_outbox ADD CONSTRAINT test_outbox_failure CHECK (state <> 'pending')");
  try { await assert.rejects(service.confirm(review, actor)); } finally { await pool.query('ALTER TABLE message_outbox DROP CHECK test_outbox_failure'); }
  assert.equal((await service.openDues(p.id)).length, 2);
  for (const table of [outbox, payments, receipts]) assert.equal((await db.select().from(table)).length, 0);
});
test('falha da lista 1/16 seguida de confirmação e sucesso da versão 2/16', async () => {
  const a = await player('A'); const b = await player('B');
  for (let i = 3; i <= 16; i++) await player(`Jogador ${i}`);
  const lists: string[] = [];
  const send: Transport = async (dest, text) => {
    if (dest !== group) return { result: 'accepted' };
    lists.push(text);
    return { result: lists.length === 1 ? 'transient' : 'accepted' };
  };
  const worker = new OutboxWorker(db, send, group, now);
  await service.confirm(await service.review(a.id, a.ids[0]), actor);
  await worker.drain();
  await service.confirm(await service.review(b.id, b.ids[0]), actor);
  await worker.drain(); time += 60_000; await worker.drain();
  assert.equal(lists.length, 2); assert.match(lists[0]!, /1\/16/); assert.match(lists[1]!, /2\/16/);
  const jobs = await db.select().from(outbox).where(isNotNull(outbox.month));
  assert.deepEqual(jobs.map(j => j.state).sort(), ['accepted', 'superseded']);
});
test('reenvio manual exige competência existente e publica posição atual, inclusive histórica', async () => {
  await assert.rejects(resend.request('2027-01'), /sem mensalidades/);
  const a = await player('A');
  await player('B');
  const first = await resend.request('2027-01');
  await service.confirm(await service.review(a.id, a.ids[0]), actor);
  const second = await resend.request('2027-01');
  assert.ok(second > first);
  const sent: string[] = [];
  const worker = new OutboxWorker(db, async (destination, text) => {
    if (destination === group) sent.push(text);
    return { result: 'simulated' };
  }, group, now);
  await worker.drain();
  assert.equal(sent.length, 1);
  assert.match(sent[0]!, /2027-01[\s\S]*1\/2/);
  const jobs = await db.select().from(outbox).where(eq(outbox.month, '2027-01'));
  assert.equal(jobs.find(job => job.id === first)?.state, 'superseded');
  assert.equal(jobs.find(job => job.id === second)?.state, 'simulated');
  await resend.request('2027-01');
  await worker.drain();
  assert.equal(sent.length, 2); // Each explicit command requests a new publication.
  assert.equal((await db.select().from(outbox).where(eq(outbox.month, '2027-02'))).length, 0);
});

test('reenvios concorrentes mantêm somente último e preservam tentativa incerta', async () => {
  await player('A');
  const [first, second] = await Promise.all([resend.request('2027-01'), resend.request('2027-01')]);
  const uncertain = Math.min(first, second);
  await db.update(outbox).set({ state: 'uncertain', attempts: 1 }).where(eq(outbox.id, uncertain));
  await db.insert(attempts).values({ jobId: uncertain, at: time, result: 'uncertain' });
  const latest = await resend.request('2027-01');
  const sent: string[] = [];
  await new OutboxWorker(db, async (destination, text) => {
    if (destination === group) sent.push(text);
    return { result: 'simulated' };
  }, group, now).drain();
  assert.equal(sent.length, 1);
  const jobs = await db.select().from(outbox).where(eq(outbox.month, '2027-01'));
  assert.equal(jobs.find(job => job.id === uncertain)?.state, 'uncertain');
  assert.equal(jobs.find(job => job.id === latest)?.state, 'simulated');
  assert.equal((await db.select().from(attempts).where(eq(attempts.jobId, uncertain))).length, 1);
});
test('retentativas nos minutos 0, 1, 6; timeout incerto não repete e quitação persiste', async () => {
  const p = await player('Fictício');
  await service.confirm(await service.review(p.id, p.ids[0]), actor);
  const start = time; const times: number[] = [];
  const worker = new OutboxWorker(db, async dest => {
    if (dest === group) throw Error('timeout');
    times.push((time - start) / 60_000); return { result: 'transient' };
  }, group, now);
  for (const minutes of [0, 1, 2, 5, 6, 7, 10]) { time = start + minutes * 60_000; await worker.drain(); }
  assert.deepEqual(times, [0, 1, 6]);
  assert.deepEqual((await db.select().from(outbox)).map(j => j.state).sort(), ['exhausted', 'uncertain']);
  assert.equal((await db.select().from(attempts)).length, 4);
  assert.equal((await service.openDues(p.id)).length, 1);
});

test('concorrência: lista nova aguarda chamada externa antiga, confirmação continua disponível', async () => {
  const a = await player('A'); const b = await player('B');
  await service.confirm(await service.review(a.id, a.ids[0]), actor);
  let signalStarted!: () => void;
  let release!: () => void;
  const sending = new Promise<void>(r => { signalStarted = r; });
  const finish = new Promise<void>(r => { release = r; });
  const lists: string[] = [];
  const send: Transport = async (dest, text) => {
    if (dest === group) {
      lists.push(text);
      if (lists.length === 1) { signalStarted(); await finish; }
    }
    return { result: 'accepted' };
  };
  const first = new OutboxWorker(db, send, group, now);
  const second = new OutboxWorker(db, send, group, now);
  await first.runOne();
  const inFlight = first.runOne();
  await sending;
  try {
    await service.confirm(await service.review(b.id, b.ids[0]), actor);
    await second.drain();
    assert.equal(lists.length, 1);
  } finally { release(); await inFlight; }
  await second.drain();
  assert.match(lists[1]!, /2\/2/);
});
test('reinício depois de possível envio deixa tentativa para conferência, sem reenvio cego', async () => {
  const p = await player('Jogador');
  await service.confirm(await service.review(p.id, p.ids[0]), actor);
  const [job] = await db.select().from(outbox).where(isNotNull(outbox.month));
  await db.update(outbox).set({ state: 'sending', attempts: 1, availableAt: time }).where(eq(outbox.id, job!.id));
  await db.insert(attempts).values({ jobId: job!.id, at: time - 60_000, result: 'sending' });
  const destinations: string[] = [];
  const worker = new OutboxWorker(db, async dest => { destinations.push(dest); return { result: 'accepted' }; }, group, now);
  await worker.drain(); time += 600_000; await worker.drain();
  assert.deepEqual(destinations, ['5511999990001']);
  assert.equal((await db.select().from(attempts).where(eq(attempts.jobId, job!.id)))[0]!.result, 'uncertain');
});
