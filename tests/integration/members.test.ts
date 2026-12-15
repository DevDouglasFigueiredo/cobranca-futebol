import { monthAt, validMonth } from '../../backend/members/calendar.js';
import { resetMemberships } from './reset-memberships.js';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { asc, eq } from 'drizzle-orm';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { dues, members, operation, pixAudit } from '../../backend/db/schema.js';
import { MembershipService } from '../../backend/members/service.js';
const url = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
const parsed = new URL(url);
if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.pathname !== '/cobranca_test') throw new Error('Banco de teste obrigatório.');
const { db, pool } = openDatabase(url);
let now: number;
const service = new MembershipService(db, () => now);
const base = { startMonth: '2027-01', amount: '100', dueDay: '10', pixKey: 'pix@example.test', receiver: 'Recebedor fictício' };
async function snapshot(selectedMonth?: string) {
    const month = validMonth(selectedMonth ?? monthAt(now));
    const [state] = await db.select().from(operation).where(eq(operation.id, 1));
    return {
      month, currentMonth: monthAt(now), settings: state?.settings ?? null,
      startLocked: Boolean(state?.startLocked),
      members: await db.select().from(members).orderBy(asc(members.id)),
      dues: await db.select().from(dues).where(eq(dues.month, month)).orderBy(asc(dues.position)),
    };
  }
const player = { name: 'Nome inicial', phone: '5548999990000', includeCurrent: 'on', responsible: 'on' };
before(() => migrateDatabase(url));
beforeEach(async () => {
  await resetMemberships(db);
  now = Date.parse('2027-01-15T12:00:00Z');
});
after(() => pool.end());
test('entrada integral, ordem de cadastro, unicidade concorrente e preservação de cancelados', async () => {
  await service.configure(base, 'admin@example.test');
  await service.add(player);
  await service.add({ ...player, name: 'Segundo', responsible: undefined });
  await Promise.all([service.recover(), service.recover()]);
  const panel = await snapshot();
  assert.equal(panel.dues.length, 2);
  assert.deepEqual(panel.dues.map(d => d.name), ['Nome inicial', 'Segundo']);
  assert.ok(panel.dues.every(d => d.amountCents === 10000 && d.dueDate === '2027-01-10'));
  await db.update(dues).set({ status: 'cancelado' }).where(eq(dues.id, panel.dues[0]!.id));
  await service.recover();
  assert.equal((await snapshot()).dues[0]!.status, 'cancelado');
});
test('entrada padrão no próximo mês e desativação preserva competência vigente', async () => {
  await service.configure(base, 'admin@example.test');
  await service.add({ ...player, includeCurrent: undefined });
  assert.equal((await snapshot()).dues.length, 0);
  now = Date.parse('2027-02-01T03:00:00Z');
  await service.recover();
  const panel = await snapshot();
  assert.equal(panel.dues.length, 1);
  await service.deactivate(panel.members[0]!.id);
  now = Date.parse('2027-03-01T03:00:00Z');
  await service.recover();
  assert.equal((await snapshot()).dues.length, 0);
  assert.equal((await snapshot('2027-02')).dues.length, 1);
});
test('mudanças e recuperação preservam nome, valor, prazo e ordem históricos', async () => {
  await service.configure(base, 'admin@example.test');
  await service.add(player);
  const id = (await snapshot()).members[0]!.id;
  await service.configure({ ...base, amount: '120', dueDay: '31', pixKey: 'novo@example.test' }, 'admin@example.test');
  await service.edit(id, { ...player, name: 'Novo nome' });
  now = Date.parse('2027-03-02T12:00:00Z');
  await service.recover();
  await service.recover();
  const january = (await snapshot('2027-01')).dues[0]!;
  const february = (await snapshot('2027-02')).dues[0]!;
  assert.equal(january.name, 'Nome inicial'); assert.equal(january.amountCents, 10000);
  assert.equal(january.dueDate, '2027-01-10');
  assert.equal(february.name, 'Novo nome'); assert.equal(february.amountCents, 12000);
  assert.equal(february.dueDate, '2027-02-28'); assert.equal(february.position, january.position);
  assert.equal((await snapshot('2026-12')).dues.length, 0);
  const history = await db.select().from(pixAudit);
  assert.equal(history.length, 2); assert.equal(history[1]!.actor, 'admin@example.test');
  assert.equal(history[1]!.previous, 'pix@example.test');
});
test('início atual/futuro, bloqueio após gerar e erros sem efeitos parciais', async () => {
  await assert.rejects(service.configure({ ...base, startMonth: '2026-12' }, 'admin@example.test'));
  await service.configure({ ...base, startMonth: '2027-03' }, 'admin@example.test');
  await service.configure(base, 'admin@example.test');
  await service.add(player);
  await assert.rejects(service.configure({ ...base, startMonth: '2027-02', pixKey: 'invalido@example.test' }, 'admin@example.test'));
  assert.equal((await snapshot()).settings!.pixKey, base.pixKey);
  await assert.rejects(service.add(player), /responsável já/);
  assert.equal((await snapshot()).members.length, 1);
});
