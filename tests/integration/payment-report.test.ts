import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { buildWebhookApp } from '../../backend/payments/webhook-app.js';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { dues, inboundEvents, members, outbox, payments, receipts, reviewRequests } from '../../backend/db/schema.js';
import { MembershipService } from '../../backend/members/service.js';
import { ChargeScheduler } from '../../backend/charges/schedule.js';
import { OutboxWorker, type SendAction } from '../../backend/payments/outbox.js';
import { ReminderScheduler } from '../../backend/payments/reminder.js';
import { resetMemberships } from './reset-memberships.js';

const url = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname) || new URL(url).pathname !== '/cobranca_test') throw new Error('Banco de teste obrigatório.');
const { db, pool } = openDatabase(url);
let time: number;
const now = () => time;
const membership = new MembershipService(db, now);
const scheduler = new ChargeScheduler(db, now);
const reminders = new ReminderScheduler(db, now);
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
async function openReview() {
  const { due, charge } = await chargeForPlayer();
  await worker.drain();
  assert.equal((await post(event(charge.actionId!))).statusCode, 200);
  const [request] = await db.select().from(reviewRequests).where(eq(reviewRequests.dueId, due.id));
  return { due, request: request! };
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

test('responsável confirma uma vez, com pagamento auditado, aviso e lista na mesma competência', async () => {
  const { due, request } = await openReview();
  const thirdParty = await post(event(request.confirmActionId, 'terceiro', '5511999990003'));
  assert.equal(thirdParty.statusCode, 200);
  assert.equal((await db.select().from(payments)).length, 0);
  const replies = await Promise.all([
    post(event(request.confirmActionId, 'decisao-1', '5511999990002')),
    post(event(request.confirmActionId, 'decisao-2', '5511999990002')),
  ]);
  assert.deepEqual(replies.map(reply => reply.statusCode), [200, 200]);
  assert.equal((await post(event(request.rejectActionId, 'botao-antigo', '5511999990002'))).statusCode, 200);
  const saved = (await db.select().from(reviewRequests))[0]!;
  assert.equal(saved.status, 'confirmed');
  assert.equal(saved.activeDueId, null);
  assert.equal(saved.resolvedAt, time);
  assert.equal(saved.resolvedByMemberId, (await db.select().from(members).where(eq(members.responsible, 1)))[0]!.id);
  assert.equal((await db.select().from(receipts))[0]!.actor, `responsible-member:${saved.resolvedByMemberId}`);
  assert.deepEqual((await db.select().from(payments)).map(row => [row.dueId, row.month, row.amountCents]),
    [[due.id, due.month, due.amountCents]]);
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'pago');
  await worker.drain();
  assert.ok(sent.some(message => message.destination === '5511999990001' && message.text.includes('Pagamento confirmado')));
  assert.ok(sent.some(message => message.destination === 'grupo-simulado' && message.text.includes('Jogador · Pago')));
  assert.equal((await db.select().from(outbox).where(eq(outbox.month, due.month))).length, 1);
});

test('rejeição atual retoma somente no próximo horário e botão da solicitação anterior não resolve a nova', async () => {
  const { due, request } = await openReview();
  time = Date.parse('2027-01-12T12:00:00Z');
  await scheduler.tick(); // Cobrança do horário atual ficou na fila antes da decisão.
  assert.equal((await post(event(request.rejectActionId, 'rejeicao', '5511999990002'))).statusCode, 200);
  await worker.drain();
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'pendente');
  assert.equal(sent.filter(message => message.destination === '5511999990001' && message.text.includes('Pix:')).length, 1);
  assert.ok(sent.some(message => message.destination === '5511999990001' && message.text.includes('não localizado')));
  assert.equal(sent.filter(message => message.destination === 'grupo-simulado').length, 0);
  time = Date.parse('2027-01-13T12:00:00Z');
  await scheduler.tick();
  await worker.drain();
  assert.equal(sent.filter(message => message.destination === '5511999990001' && message.text.includes('Pix:')).length, 2);
  const latestCharge = (await db.select().from(outbox).where(eq(outbox.dueId, due.id))).at(-1)!;
  assert.equal((await post(event(latestCharge.actionId!, 'novo-aviso'))).statusCode, 200);
  assert.equal((await db.select().from(reviewRequests)).length, 2);
  assert.equal((await post(event(request.confirmActionId, 'acao-substituida', '5511999990002'))).statusCode, 200);
  assert.equal((await db.select().from(payments)).length, 0);
});

test('conferência de janeiro termina em fevereiro: confirmação publica janeiro; rejeição não publica', async () => {
  const { due, request } = await openReview();
  time = Date.parse('2027-02-01T03:00:00Z');
  await membership.recover();
  assert.equal((await post(event(request.confirmActionId, 'historica', '5511999990002'))).statusCode, 200);
  await worker.drain();
  assert.equal((await db.select().from(payments))[0]!.month, '2027-01');
  assert.ok(sent.some(message => message.destination === 'grupo-simulado' && message.text.includes('2027-01')));
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'pago');

  await resetMemberships(db);
  sent.length = 0;
  time = Date.parse('2027-01-11T12:00:00Z');
  await membership.configure(settings, 'operador-local');
  await membership.add({ name: 'Responsável', phone: '5511999990002', responsible: 'on', includeCurrent: 'on' });
  await membership.add({ name: 'Jogador', phone: '5511999990001', includeCurrent: 'on' });
  await scheduler.tick();
  const second = await openReview();
  time = Date.parse('2027-02-01T03:00:00Z');
  await membership.recover();
  assert.equal((await post(event(second.request.rejectActionId, 'historica-rejeitada', '5511999990002'))).statusCode, 200);
  await worker.drain();
  assert.equal((await db.select().from(dues).where(eq(dues.id, second.due.id)))[0]!.status, 'encerrada sem pagamento');
  assert.ok(sent.some(message => message.destination === '5511999990001' && message.text.includes('não haverá nova cobrança')));
  assert.equal(sent.filter(message => message.destination === 'grupo-simulado').length, 0);
  assert.equal((await db.select().from(outbox).where(eq(outbox.month, '2027-01'))).length, 0);
});

test('troca do telefone do responsável reenvia botões e invalida os antigos', async () => {
  const { request } = await openReview();
  await worker.drain();
  const [responsible] = await db.select().from(members).where(eq(members.responsible, 1));
  await membership.edit(responsible!.id, { name: 'Responsável', phone: '5511999990004', responsible: 'on' });
  assert.equal((await post(event(request.confirmActionId, 'telefone-antigo', '5511999990002'))).statusCode, 200);
  assert.equal((await post(event(request.confirmActionId, 'botao-antigo-no-novo-telefone', '5511999990004'))).statusCode, 200);
  assert.equal((await db.select().from(payments)).length, 0);
  await worker.drain();
  const updated = (await db.select().from(reviewRequests))[0]!;
  assert.equal(updated.noticeVersion, 2);
  assert.ok(sent.some(message => message.destination === '5511999990004' && Array.isArray(message.actions)));
  assert.equal((await post(event(updated.confirmActionId, 'novo-botao', '5511999990004'))).statusCode, 200);
  assert.equal((await db.select().from(payments)).length, 1);
});

test('pausa individual não bloqueia aviso, decisão e publicação', async () => {
  const { player, charge } = await chargeForPlayer();
  await worker.drain();
  await membership.setChargePause(player.id, true);
  assert.equal((await post(event(charge.actionId!))).statusCode, 200);
  await worker.drain();
  const [request] = await db.select().from(reviewRequests);
  assert.ok(sent.some(message => message.destination === player.phone && message.text.includes('Aviso de pagamento')));
  assert.equal((await post(event(request!.confirmActionId, 'confirmar-pausado', '5511999990002'))).statusCode, 200);
  await worker.drain();
  assert.ok(sent.some(message => message.destination === player.phone && message.text.includes('Pagamento confirmado')));
  assert.ok(sent.some(message => message.destination === 'grupo-simulado' && message.text.includes('Jogador · Pago')));
});

test('falha de publicação reverte confirmação e mantém solicitação aberta', async () => {
  const { due, request } = await openReview();
  await pool.query("ALTER TABLE message_outbox ADD CONSTRAINT test_decision_failure CHECK (month IS NULL)");
  try {
    assert.equal((await post(event(request.confirmActionId, 'falha', '5511999990002'))).statusCode, 500);
  } finally {
    await pool.query('ALTER TABLE message_outbox DROP CHECK test_decision_failure');
  }
  assert.equal((await db.select().from(payments)).length, 0);
  assert.equal((await db.select().from(receipts)).length, 0);
  assert.equal((await db.select().from(reviewRequests))[0]!.status, 'pending');
  assert.equal((await db.select().from(dues).where(eq(dues.id, due.id)))[0]!.status, 'aguardando conferência');
});

test('lembrete às 9h é único por dia e inclui conferência antiga ainda aberta', async () => {
  await openReview();
  await membership.add({ name: 'Outro jogador', phone: '5511999990003', includeCurrent: 'on' });
  await scheduler.tick();
  const [other] = await db.select().from(members).where(eq(members.phone, '5511999990003'));
  const [otherDue] = await db.select().from(dues).where(eq(dues.memberId, other!.id));
  const [otherCharge] = await db.select().from(outbox).where(eq(outbox.dueId, otherDue!.id));
  await worker.drain();
  assert.equal((await post(event(otherCharge!.actionId!, 'segundo-aviso', other!.phone))).statusCode, 200);
  await worker.drain();
  sent.length = 0;
  await membership.setChargePause(other!.id, true);
  time = Date.parse('2027-01-12T11:59:00Z');
  await reminders.tick();
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 0);
  time = Date.parse('2027-01-12T12:00:00Z');
  await Promise.all([reminders.tick(), reminders.tick()]);
  await worker.drain();
  assert.equal(sent.filter(message => message.text.includes('Conferências aguardando')).length, 1);
  assert.ok(sent.some(message => message.destination === '5511999990002' &&
    message.text.includes('Jogador · 2027-01') && message.text.includes('Outro jogador · 2027-01')));
  time = Date.parse('2027-02-01T03:00:00Z');
  await membership.recover();
  time = Date.parse('2027-02-01T12:00:00Z');
  await reminders.tick();
  await worker.drain();
  assert.equal(sent.filter(message => message.text.includes('Conferências aguardando')).length, 2);
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 2);
});

test('lembrete não recupera 9h perdido nem envia solicitação já concluída', async () => {
  const { request } = await openReview();
  await worker.drain();
  sent.length = 0;
  time = Date.parse('2027-01-12T13:00:00Z');
  await reminders.tick();
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 0);
  time = Date.parse('2027-01-13T12:00:00Z');
  await reminders.tick();
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 1);
  assert.equal((await post(event(request.confirmActionId, 'decidido', '5511999990002'))).statusCode, 200);
  await worker.drain();
  assert.equal(sent.filter(message => message.text.includes('Conferências aguardando')).length, 0);
  assert.equal((await db.select().from(outbox)).find(job => job.reminderDate)?.state, 'superseded');
});

test('conferência aberta depois das 9h espera completar 24 horas no horário diário seguinte', async () => {
  time = Date.parse('2027-01-11T12:01:00Z');
  await openReview();
  time = Date.parse('2027-01-12T12:00:00Z');
  await reminders.tick();
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 0);
  time = Date.parse('2027-01-13T12:00:00Z');
  await reminders.tick();
  assert.equal((await db.select().from(outbox)).filter(job => job.reminderDate).length, 1);
});
