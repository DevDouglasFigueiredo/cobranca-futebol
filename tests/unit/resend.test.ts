import test from 'node:test';
import assert from 'node:assert/strict';
import { resendMonth } from '../../backend/payments/resend.js';

test('reenvio aceita competência vigente ou histórica e rejeita entrada inválida ou futura', () => {
  assert.equal(resendMonth('2027-01', '2027-02'), '2027-01');
  assert.equal(resendMonth('2027-02', '2027-02'), '2027-02');
  for (const input of [undefined, '', '2027-2', '2027-13']) assert.throws(() => resendMonth(input, '2027-02'));
  assert.throws(() => resendMonth('2027-03', '2027-02'), /futura/);
});
