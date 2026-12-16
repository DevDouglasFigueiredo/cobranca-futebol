import test from 'node:test';
import assert from 'node:assert/strict';
import { chargeAllowed, chargeDue, defaultSchedule, localSlot, scheduleInput } from '../../backend/charges/schedule.js';
import { chargeText, listText, reminderText } from '../../backend/payments/messages.js';
import { reminderCutoff } from '../../backend/payments/reminder.js';

test('agenda usa minuto de São Paulo e atraso apenas após vencimento', () => {
  const at = (day: number, hour: number) => Date.parse(`2027-01-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00Z`);
  assert.deepEqual(localSlot(at(11, 12)), { date: '2027-01-11', hour: '09:00', at: at(11, 12) });
  assert.equal(chargeDue('2027-01-10', defaultSchedule, at(10, 12)), true);
  assert.equal(chargeDue('2027-01-10', defaultSchedule, at(10, 18)), false);
  assert.equal(chargeDue('2027-01-10', defaultSchedule, at(11, 18)), true);
  assert.equal(chargeDue('2027-01-10', defaultSchedule, at(11, 23)), true);
  assert.equal(chargeDue('2027-01-10', defaultSchedule, at(11, 19)), false);
});

test('pausa invalida cobrança antiga e lembrete exige 24 horas completas', () => {
  const slot = Date.parse('2027-01-12T12:00:00Z');
  assert.equal(chargeAllowed(1, 0, slot), false);
  assert.equal(chargeAllowed(0, slot + 60_000, slot), false);
  assert.equal(chargeAllowed(0, slot - 60_000, slot), true);
  assert.equal(reminderCutoff(slot), slot - 24 * 60 * 60_000);
  assert.match(reminderText([{ name: 'Jogador', month: '2027-01' }]), /Jogador · 2027-01/);
});

test('configuração valida horários e só afeta slots futuros', () => {
  const now = Date.parse('2027-01-11T12:00:30Z');
  const schedule = scheduleInput({ standard: ['10:00', '09:00'], overdue: ['20:00', '15:00'] }, now);
  assert.deepEqual(schedule.standard, ['09:00', '10:00']);
  assert.equal(chargeDue('2027-01-10', schedule, now), false);
  assert.equal(chargeDue('2027-01-10', schedule, Date.parse('2027-01-11T18:00:00Z')), true);
  for (const input of [{ standard: [], overdue: ['09:00'] }, { standard: ['24:00'], overdue: ['09:00'] },
    { standard: ['09:00', '09:00'], overdue: ['09:00'] }]) assert.throws(() => scheduleInput(input, now));
});

test('cobrança tem dados da competência; lista histórica distingue encerramento de dívida aberta', () => {
  const charge = chargeText('2027-01', { name: 'Jogador fictício', amountCents: 10000, dueDate: '2027-01-10' },
    { pixKey: 'pix@example.test', receiver: 'Recebedor fictício' }).replaceAll('\u00a0', ' ');
  for (const part of ['Jogador fictício', '2027-01', 'R$ 100,00', '2027-01-10', 'pix@example.test', 'Recebedor fictício']) assert.ok(charge.includes(part));
  const list = listText('2027-01', [
    { month: '2027-01', name: 'A', amountCents: 10000, status: 'pago' },
    { month: '2027-01', name: 'B', amountCents: 10000, status: 'encerrada sem pagamento' },
  ]).replaceAll('\u00a0', ' ');
  assert.match(list, /B · Encerrada sem pagamento/);
  assert.match(list, /Confirmados: 1\/2/);
  assert.match(list, /Em aberto: R\$ 0,00/);
});
