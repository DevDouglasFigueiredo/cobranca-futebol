import test from 'node:test';
import assert from 'node:assert/strict';
import { listText, receiptText } from '../../backend/payments/messages.js';
import { proofTransport } from '../../backend/payments/transport.js';

test('lista histórica: aguardando permanece em aberto e cancelado fica fora do denominador', () => {
  const rows = Array.from({ length: 17 }, (_, i) => ({ month: '2027-01', amountCents: 10000, name: 'Jogador ' + i,
    status: i < 2 ? 'pago' : i === 16 ? 'cancelado' : i === 2 ? 'aguardando conferência' : 'pendente', phone: 'telefone privado', pixKey: 'chave privada' }));
  const text = listText('2027-01', rows).replaceAll('\u00a0', ' ');
  for (const expected of ['2/16', 'R$ 200,00', 'R$ 1.400,00', 'Mensalidade: R$ 100,00', 'Jogador 2 · Em aberto', 'Jogador 16 · Cancelado']) assert.ok(text.includes(expected));
  assert.doesNotMatch(text, /privad|Pix|comprovante|aguardando/i);
  assert.match(receiptText([rows[0]!, { month: '2027-02', amountCents: 12501 }]), /2027-01[\s\S]*2027-02[\s\S]*225,01/);
});

test('transporte simulado se identifica; prova rejeita destino fora da lista antes da rede', async () => {
  assert.equal((await proofTransport({ REAL_SENDS_ENABLED: 'false' }).send('x', 'texto')).result, 'simulated');
  const proof = proofTransport({ REAL_SENDS_ENABLED: 'true', EVO_PROOF_URL: 'http://127.0.0.1', EVO_PROOF_KEY: 'teste',
    EVO_PROOF_GROUP: '123@g.us', EVO_PROOF_INSTANCE: 'teste', EVO_PROOF_CONTACTS: '5511999990001' });
  assert.equal((await proof.send('5511999990002', 'texto')).result, 'permanent');
});
