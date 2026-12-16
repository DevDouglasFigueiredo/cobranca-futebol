import test from 'node:test';
import assert from 'node:assert/strict';
import ejs from 'ejs';
test('cadastro escapa nomes e mostra campos de contato, edição e remoção', async () => {
  const html = await ejs.renderFile('frontend/views/members.ejs', { error: null, csrf: 'token', members: [{ id: 1, name: '<Nome>', phone: '5548999990000', email: null, chargesPaused: 0 }] });
  assert.match(html, /&lt;Nome&gt;/);
  assert.match(html, /E-mail \(opcional\)/);
  assert.match(html, /Confirmar remoção/);
  assert.match(html, /Cobranças: <strong>Ativas<\/strong>/);
  assert.match(html, /Pausar cobrança de &lt;Nome&gt;/);
  assert.doesNotMatch(html, /competência|pagamento|pix|vencimento/i);
});

test('cadastro mostra retomada quando cobrança individual está pausada', async () => {
  const html = await ejs.renderFile('frontend/views/members.ejs', { error: null, csrf: 'token', members: [
    { id: 1, name: 'Jogador', phone: '5548999990000', email: null, chargesPaused: 1 },
  ] });
  assert.match(html, /Cobranças: <strong>Pausadas<\/strong>/);
  assert.match(html, /Retomar cobrança de Jogador/);
});
