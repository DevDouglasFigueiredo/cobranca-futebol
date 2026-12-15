import test from 'node:test';
import assert from 'node:assert/strict';
import { memberInput, settingsInput } from '../../backend/members/input.js';

test('cadastro normaliza telefone e entrada no mês é opção explícita', () => {
  assert.deepEqual(memberInput({ name: ' Jogador fictício ', phone: '+55 (48) 99999-0000' }), {
    name: 'Jogador fictício', phone: '5548999990000', email: null,
  });
  assert.equal(memberInput({ name: 'Jogador', phone: '5548999990000', email: 'a@b.test' }).email, 'a@b.test');
  assert.throws(() => memberInput({ name: 'Jogador', phone: '5548999990000', email: 'inválido' }));
  for (const phone of ['abc', '0000', '5548<script>', '1'.repeat(16)]) {
    assert.throws(() => memberInput({ name: 'Jogador', phone }));
  }
  assert.throws(() => memberInput({ name: '', phone: '5548999990000' }));
});

test('configuração exige valores válidos e preserva chave Pix e recebedor', () => {
  const body = { startMonth: '2027-02', amount: '100,00', dueDay: '31', pixKey: 'ficticio@example.test', receiver: 'Recebedor fictício' };
  assert.equal(settingsInput(body).amountCents, 10000);
  assert.equal(settingsInput(body).dueDay, 31);
  assert.equal(settingsInput(body).pixKey, body.pixKey);
  for (const patch of [{ startMonth: '2027-00' }, { amount: '0' }, { dueDay: '1e1' }, { pixKey: '' }, { receiver: '' }]) {
    assert.throws(() => settingsInput({ ...body, ...patch }));
  }
});
