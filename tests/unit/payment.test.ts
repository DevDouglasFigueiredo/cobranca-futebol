import test from 'node:test';
import assert from 'node:assert/strict';
import { listText, receiptText, reportReceivedText, reportRejectedText, reviewRequestText } from '../../backend/payments/messages.js';
import { proofTransport } from '../../backend/payments/transport.js';
import { parsePaymentClick } from '../../backend/payments/webhook.js';

test('lista histórica: aguardando permanece em aberto e cancelado fica fora do denominador', () => {
  const rows = Array.from({ length: 17 }, (_, i) => ({ month: '2027-01', amountCents: 10000, name: 'Jogador ' + i,
    status: i < 2 ? 'pago' : i === 16 ? 'cancelado' : i === 2 ? 'aguardando conferência' : 'pendente', phone: 'telefone privado', pixKey: 'chave privada' }));
  const text = listText('2027-01', rows).replaceAll('\u00a0', ' ');
  for (const expected of ['2/16', 'R$ 200,00', 'R$ 1.400,00', 'Mensalidade: R$ 100,00', 'Jogador 2 · Em aberto', 'Jogador 16 · Cancelado']) assert.ok(text.includes(expected));
  assert.doesNotMatch(text, /privad|Pix|comprovante|aguardando/i);
  assert.match(receiptText([rows[0]!, { month: '2027-02', amountCents: 12501 }]), /2027-01[\s\S]*2027-02[\s\S]*225,01/);
});

test('transporte simulado se identifica; prova rejeita destino fora da lista antes da rede', async () => {
  assert.equal((await proofTransport({ REAL_SENDS_ENABLED: 'false' }).send('x', 'texto', { id: 'acao', label: 'Já paguei' })).result, 'simulated');
  const proof = proofTransport({ REAL_SENDS_ENABLED: 'true', EVO_PROOF_URL: 'http://127.0.0.1', EVO_PROOF_KEY: 'teste',
    EVO_PROOF_GROUP: '123@g.us', EVO_PROOF_INSTANCE: 'teste', EVO_PROOF_CONTACTS: '5511999990001' });
  assert.equal((await proof.send('5511999990002', 'texto')).result, 'permanent');
});

test('transporte de cobrança envia botão reply com identificador da ação', async () => {
  const original = globalThis.fetch;
  let request: { url: string; body: unknown } | undefined;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), body: JSON.parse(String(options?.body)) };
    return new Response(JSON.stringify({ key: { id: 'mensagem-1' } }), { status: 201 });
  };
  try {
    const proof = proofTransport({ REAL_SENDS_ENABLED: 'true', EVO_PROOF_URL: 'http://127.0.0.1', EVO_PROOF_KEY: 'teste',
      EVO_PROOF_GROUP: '123@g.us', EVO_PROOF_INSTANCE: 'teste', EVO_PROOF_CONTACTS: '5511999990001' });
    assert.deepEqual(await proof.send('5511999990001', 'Cobrança fictícia', { id: 'acao-1', label: 'Já paguei' }),
      { result: 'accepted', messageId: 'mensagem-1' });
    assert.equal(request?.url, 'http://127.0.0.1/message/sendButtons/teste');
    assert.deepEqual(request?.body, { number: '5511999990001', title: 'Cobrança fictícia',
      buttons: [{ type: 'reply', displayText: 'Já paguei', id: 'acao-1' }] });
    await proof.send('5511999990001', 'Conferir', [{ id: 'sim', label: 'Sim, recebi' }, { id: 'nao', label: 'Não localizei' }]);
    assert.deepEqual(request?.body, { number: '5511999990001', title: 'Conferir', buttons: [
      { type: 'reply', displayText: 'Sim, recebi', id: 'sim' },
      { type: 'reply', displayText: 'Não localizei', id: 'nao' },
    ] });
  } finally { globalThis.fetch = original; }
});

test('webhook aceita somente clique privado recebido com telefone identificável', () => {
  const action = '01234567-89ab-cdef-0123-456789abcdef';
  const event = { event: 'messages.upsert', instance: 'teste', data: {
    key: { id: 'mensagem-1', fromMe: false, remoteJid: '123@lid', remoteJidAlt: '5511999990001@s.whatsapp.net' },
    message: { templateButtonReplyMessage: { selectedId: action } },
  } };
  assert.deepEqual(parsePaymentClick(event), { instance: 'teste', messageId: 'mensagem-1', actionId: action, phone: '5511999990001' });
  assert.equal(parsePaymentClick({ ...event, data: { ...event.data, key: { ...event.data.key, fromMe: true } } }), null);
  assert.equal(parsePaymentClick({ ...event, data: { ...event.data, key: { ...event.data.key, remoteJid: '123@g.us' } } }), null);
  assert.equal(parsePaymentClick({ ...event, data: { ...event.data, key: { ...event.data.key, remoteJidAlt: undefined } } }), null);
  assert.equal(parsePaymentClick({ ...event, data: { ...event.data, key: { ...event.data.key, remoteJidAlt: '5511999990002@s.whatsapp.net', remoteJid: '5511999990001@s.whatsapp.net' } } }), null);
  assert.equal(parsePaymentClick({ ...event, data: { ...event.data, message: { conversation: 'Já paguei' } } }), null);
  assert.match(reportReceivedText('2027-01'), /2027-01.*recebido/);
  assert.match(reviewRequestText({ name: 'Jogador', month: '2027-01', amountCents: 10000 }), /Jogador[\s\S]*2027-01[\s\S]*100,00/);
});

test('rejeição informa o resultado e distingue mensalidade histórica', () => {
  assert.match(reportRejectedText('2027-01', false), /não localizado[\s\S]*voltou a pendente/);
  assert.match(reportRejectedText('2027-01', true), /encerrada sem pagamento[\s\S]*não haverá nova cobrança/);
});
