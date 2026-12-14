import test from 'node:test';
import assert from 'node:assert/strict';
import { monthAt, nextMonth, dueDate, cents, validMonth } from '../../backend/members/calendar.js';
test('competência segue São Paulo na virada e muda de ano', () => {
  assert.equal(monthAt(Date.parse('2027-01-01T02:59:59Z')), '2026-12');
  assert.equal(monthAt(Date.parse('2027-01-01T03:00:00Z')), '2027-01');
  assert.equal(nextMonth('2026-12'), '2027-01');
  assert.throws(() => validMonth('2026-13'));
});
test('vencimento usa último dia em fevereiro e preserva dia disponível', () => {
  assert.equal(dueDate('2028-02', 31), '2028-02-29');
  assert.equal(dueDate('2027-02', 30), '2027-02-28');
  assert.equal(dueDate('2027-04', 31), '2027-04-30');
  assert.equal(dueDate('2027-04', 10), '2027-04-10');
  assert.throws(() => dueDate('2027-04', 0));
});
test('valor monetário usa centavos e rejeita formatos ambíguos', () => {
  assert.equal(cents('100'), 10000);
  assert.equal(cents('12,35'), 1235);
  for (const value of ['0', '-1', '1.234,56', '1e2', '12.345']) assert.throws(() => cents(value));
});
