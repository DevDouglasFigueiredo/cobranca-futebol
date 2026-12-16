import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { buildWebhookApp } from '../../backend/payments/webhook-app.js';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { dues, inboundEvents, members, outbox, reviewRequests } from '../../backend/db/schema.js';
import { MembershipService } from '../../backend/members/service.js';
import { ChargeScheduler } from '../../backend/charges/schedule.js';
import { OutboxWorker, type SendAction } from '../../backend/payments/outbox.js';
import { resetMemberships } from './reset-memberships.js';

const url = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname) || new URL(url).pathname !== '/cobranca_test') throw new Error('Banco de teste obrigatório.');
const { db, pool } = openDatabase(url);
let time: number;
const now = () => time;
const membership = new MembershipService(db, now);
const scheduler = new ChargeScheduler(db, now);
const secret = 'segredo-ficticio-do-webhook-com-mais-de-32-caracteres';
let app: ReturnType<typeof buildWebhookApp>;
const sent: { destination: string; text: string; actions?: SendAction | SendAction[] }[] = [];
const worker = new OutboxWorker(db, async (destination, text, actions) => {
  sent.push({ destination, text, actions }); return { result: 'simulated' };
}, 'grupo-simulado', now);
const settings = { startMonth: '2027-01', amount: '100', dueDay: '10', pixKey: 'pix@example.test', receiver: 'Recebedor fictício' };

before(async () => {
  await migrateDatabase(url);
  app = buildWebhookApp({ db, instance: 'teste', secret, now });
});
beforeEach(async () => {
  await resetMemberships(db);
  sent.length = 0;
  time = Date.parse('2027-01-11T12:00:00Z');
  await membership.configure(settings, 'operador-local');
  await membership.add({ name: 'Responsável', phone: '5511999990002', responsible: 'on', includeCurrent: 'on' });
  await membership.add({ name: 'Jogador', phone: '5511999990001', includeCurrent: 'on' });
  await scheduler.tick();
});
after(async () => { await app?.close(); await resetMemberships(db); await pool.end(); });

async function chargeForPlayer() {
  const [player] = await db.select().from(members).where(eq(members.phone, '5511999990001'));
  const [due] = await db.select().from(dues).where(eq(dues.memberId, player!.id));
  const [charge] = await db.select().from(outbox).where(eq(outbox.dueId, due!.id));
  return { player: player!, due: due!, charge: charge! };
}
function event(actionId: string, messageId = 'clique-1', phone = '5511999990001') {
  return { event: 'messages.upsert', instance: 'teste', data: {
    key: { id: messageId, fromMe: false, remoteJid: `${phone}@s.whatsapp.net` },
    message: { templateButtonReplyMessage: { selectedId: actionId } },
  } };
}
async function post(payload: object, token = secret) {
  return app.inject({ method: 'POST', url: '/webhooks/evolution', headers: { 'x-webhook-secret': token }, payload });
}

test('clique cria uma conferência, pausa cobrança e envia dois avisos uma vez', async () => {
  const { due, charge } = await chargeForPlayer();
  await worker.drain();
  const replies = await Promise.all([post(event(charge.actionId!)), post(event(charge.actionId!, 'clique-2'))]);
  assert.deepEqual(replies.map(reply => reply.statusCode), [200, 200]);
  assert.equal((await post(event(charge.actionId!))).statusCode, 200);
  assert.equal((await db.select().from(reviewRequests)).length, 1);
  assert.equal((await db.select().from(inboundEvents)).length, 2);
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'aguardando conferência');
  time = Date.parse('2027-01-12T12:00:00Z');
  await scheduler.tick();
  await worker.drain();
  assert.equal(sent.filter(message => message.destination === '5511999990001').length, 2); // cobrança e recibo do aviso
  const responsible = sent.filter(message => message.destination === '5511999990002');
  assert.equal(responsible.filter(message => Array.isArray(message.actions)).length, 1);
  assert.deepEqual((responsible.find(message => Array.isArray(message.actions))!.actions as SendAction[]).map(action => action.label),
    ['Sim, recebi', 'Não localizei']);
  assert.equal((await db.select().from(outbox).where(eq(outbox.dueId, due.id))).length, 1);
});

test('segredo, instância, remetente e ação antiga não alteram mensalidade', async () => {
  const { due, charge } = await chargeForPlayer();
  await worker.drain();
  assert.equal((await post(event(charge.actionId!), 'errado')).statusCode, 401);
  assert.equal((await post({ ...event(charge.actionId!), instance: 'outra' })).statusCode, 403);
  assert.equal((await post(event(charge.actionId!, 'terceiro', '5511999990003'))).statusCode, 200);
  assert.equal((await post({ ...event(charge.actionId!), data: { ...event(charge.actionId!).data,
    key: { ...event(charge.actionId!).data.key, fromMe: true } } })).statusCode, 200);
  await membership.edit(due.memberId, { name: 'Jogador', phone: '5511999990004' });
  assert.equal((await post(event(charge.actionId!, 'antigo'))).statusCode, 200);
  await membership.edit(due.memberId, { name: 'Jogador', phone: '5511999990001' });
  assert.equal((await post(event(charge.actionId!, 'restaurado'))).statusCode, 200);
  assert.equal((await db.select().from(reviewRequests)).length, 0);
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'pendente');
  time = Date.parse('2027-02-01T03:00:00Z');
  await membership.recover();
  assert.equal((await post(event(charge.actionId!, 'mes-antigo'))).statusCode, 200);
  assert.equal((await db.select().from(reviewRequests)).length, 0);
});

test('remoção após cobrança conserva clique da mensalidade vigente', async () => {
  const { player, due, charge } = await chargeForPlayer();
  await worker.drain();
  sent.length = 0;
  await membership.deactivate(player.id);
  assert.equal((await post(event(charge.actionId!))).statusCode, 200);
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'aguardando conferência');
  await worker.drain();
  assert.equal(sent.filter(message => message.destination === player.phone).length, 1);
});

test('falha ao enfileirar avisos desfaz evento, solicitação e pausa da cobrança', async () => {
  const { due, charge } = await chargeForPlayer();
  await worker.drain();
  await pool.query('ALTER TABLE message_outbox ADD CONSTRAINT test_report_failure CHECK (review_request_id IS NULL)');
  try {
    assert.equal((await post(event(charge.actionId!))).statusCode, 500);
  } finally {
    await pool.query('ALTER TABLE message_outbox DROP CHECK test_report_failure');
  }
  assert.equal((await db.select().from(reviewRequests)).length, 0);
  assert.equal((await db.select().from(inboundEvents)).length, 0);
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'pendente');
});
