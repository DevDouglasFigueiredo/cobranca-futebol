import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { asc, eq } from 'drizzle-orm';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { dues, members, outbox } from '../../backend/db/schema.js';
import { MembershipService } from '../../backend/members/service.js';
import { ChargeScheduler } from '../../backend/charges/schedule.js';
import { OutboxWorker } from '../../backend/payments/outbox.js';
import { resetMemberships } from './reset-memberships.js';

const url = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname) || new URL(url).pathname !== '/cobranca_test') throw new Error('Banco de teste obrigatório.');
const { db, pool } = openDatabase(url);
let time: number;
const now = () => time;
const membership = new MembershipService(db, now);
const scheduler = new ChargeScheduler(db, now);
const settings = { startMonth: '2027-01', amount: '100', dueDay: '10', pixKey: 'pix@example.test', receiver: 'Recebedor fictício' };
const player = (name: string, phone: string, includeCurrent = true) =>
  membership.add({ name, phone, includeCurrent: includeCurrent ? 'on' : undefined });

before(() => migrateDatabase(url));
beforeEach(async () => {
  await resetMemberships(db);
  time = Date.parse('2027-01-01T03:00:00Z');
  await membership.configure(settings, 'operador-local');
});
after(async () => { await resetMemberships(db); await pool.end(); });

test('agenda só a competência vigente nos horários de cada jogador e não duplica slot', async () => {
  await player('A', '5511999990001');
  await player('B', '5511999990002', false);
  time = Date.parse('2027-01-10T12:00:30Z');
  await Promise.all([scheduler.tick(), scheduler.tick()]);
  assert.equal((await db.select().from(outbox)).length, 1);
  time = Date.parse('2027-01-10T18:00:00Z');
  await scheduler.tick();
  assert.equal((await db.select().from(outbox)).length, 1);
  for (const hour of ['12', '18', '23']) {
    time = Date.parse(`2027-01-11T${hour}:00:00Z`);
    await scheduler.tick();
  }
  assert.equal((await db.select().from(outbox)).length, 4);
  assert.equal((await db.select().from(dues)).length, 1);
  time = Date.parse('2027-01-12T17:00:00Z');
  await scheduler.configure({ standard: ['10:00'], overdue: ['16:00'] });
  time = Date.parse('2027-01-12T18:00:00Z');
  await new ChargeScheduler(db, now).tick();
  assert.equal((await db.select().from(outbox)).length, 4);
  time = Date.parse('2027-01-12T19:00:00Z');
  await new ChargeScheduler(db, now).tick();
  assert.equal((await db.select().from(outbox)).length, 5);
});

test('entrada no mês recebe próximo horário sem recuperar horário perdido', async () => {
  time = Date.parse('2027-01-11T12:05:00Z');
  await player('Novo', '5511999990001');
  await player('Próximo mês', '5511999990002', false);
  await new ChargeScheduler(db, now).tick();
  assert.equal((await db.select().from(outbox)).length, 0);
  time = Date.parse('2027-01-11T18:00:00Z');
  await new ChargeScheduler(db, now).tick();
  assert.equal((await db.select().from(outbox)).length, 1);
});

test('pausa e retomada descartam cobrança já agendada e não recuperam horário perdido', async () => {
  await player('A', '5511999990001');
  const [member] = await db.select().from(members);
  const sent: string[] = [];
  const worker = new OutboxWorker(db, async destination => { sent.push(destination); return { result: 'simulated' }; },
    'grupo-simulado', now);
  time = Date.parse('2027-01-11T12:00:00Z');
  await scheduler.tick();
  time += 60_000;
  await membership.setChargePause(member!.id, true);
  await worker.drain();
  assert.deepEqual(sent, []);
  await membership.setChargePause(member!.id, false);
  await scheduler.tick();
  assert.equal((await db.select().from(outbox)).length, 1);
  time = Date.parse('2027-01-11T18:00:00Z');
  await scheduler.tick();
  await worker.drain();
  assert.deepEqual(sent, ['5511999990001']);
  await membership.setChargePause(member!.id, true);
  time = Date.parse('2027-01-11T23:00:00Z');
  await scheduler.tick();
  await worker.drain();
  assert.deepEqual(sent, ['5511999990001']);
});

test('reserva revalida arquivamento, contato, estado e expiração de dez minutos', async () => {
  await player('A', '5511999990001');
  await player('B', '5511999990002');
  const all = await db.select().from(members).orderBy(asc(members.id));
  time = Date.parse('2027-01-11T12:00:00Z');
  await scheduler.tick();
  await membership.deactivate(all[0]!.id);
  await membership.edit(all[1]!.id, { name: 'B', phone: '5511999990003' });
  const sent: { dest: string; action?: string; text: string }[] = [];
  const worker = new OutboxWorker(db, async (dest, text, action) => {
    sent.push({ dest, text, action: Array.isArray(action) ? action[0]?.id : action?.id }); return { result: 'simulated' };
  }, 'grupo-simulado', now);
  time += 9 * 60_000;
  await worker.drain();
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.dest, '5511999990003');
  assert.ok(sent[0]!.action);
  assert.match(sent[0]!.text, /2027-01[\s\S]*100,00[\s\S]*2027-01-10[\s\S]*Pix/);
  time = Date.parse('2027-01-12T12:00:00Z');
  await scheduler.tick();
  time += 11 * 60_000;
  await worker.drain();
  assert.equal(sent.length, 1);
  assert.deepEqual((await db.select().from(outbox)).map(job => job.state).sort(), ['simulated', 'superseded', 'superseded']);
});

test('virada encerra pendente e descarta cobrança antiga; conferência aberta persiste', async () => {
  await player('A', '5511999990001');
  await player('B', '5511999990002');
  const january = await db.select().from(dues).orderBy(asc(dues.id));
  time = Date.parse('2027-01-31T23:00:00Z');
  await scheduler.tick();
  await db.update(dues).set({ status: 'aguardando conferência' }).where(eq(dues.id, january[1]!.id));
  time = Date.parse('2027-02-01T03:00:00Z');
  await membership.recover();
  const old = await db.select().from(dues).where(eq(dues.month, '2027-01')).orderBy(asc(dues.id));
  assert.deepEqual(old.map(d => d.status), ['encerrada sem pagamento', 'aguardando conferência']);
  const sent: string[] = [];
  const worker = new OutboxWorker(db, async dest => { sent.push(dest); return { result: 'simulated' }; }, 'grupo-simulado', now);
  await worker.drain();
  assert.deepEqual(sent, []);
  time = Date.parse('2027-02-01T12:00:00Z');
  await scheduler.tick();
  await worker.drain();
  assert.equal(sent.length, 2);
  assert.ok((await db.select().from(outbox).where(eq(outbox.state, 'superseded'))).length >= 1);
});

test('pagamento antes da reserva descarta cobrança; falha transitória só repete dentro do prazo', async () => {
  await player('A', '5511999990001');
  const [due] = await db.select().from(dues);
  time = Date.parse('2027-01-11T12:00:00Z');
  await scheduler.tick();
  await db.update(dues).set({ status: 'pago' }).where(eq(dues.id, due!.id));
  const times: number[] = [];
  const worker = new OutboxWorker(db, async () => {
    times.push(time); return { result: times.length === 1 ? 'transient' : 'simulated' };
  }, 'grupo-simulado', now);
  await worker.drain();
  assert.deepEqual(times, []);
  await db.update(dues).set({ status: 'pendente' }).where(eq(dues.id, due!.id));
  time = Date.parse('2027-01-12T12:00:00Z');
  await scheduler.tick();
  await worker.drain();
  time += 60_000;
  await worker.drain();
  assert.deepEqual(times, [Date.parse('2027-01-12T12:00:00Z'), Date.parse('2027-01-12T12:01:00Z')]);
});
