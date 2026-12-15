import test from 'node:test';
import assert from 'node:assert/strict';
import ejs from 'ejs';
test('cadastro escapa nomes e mostra campos de contato, edição e remoção', async () => {
  const html = await ejs.renderFile('frontend/views/members.ejs', { error: null, csrf: 'token', members: [{ id: 1, name: '<Nome>', phone: '5548999990000', email: null }] });
  assert.match(html, /&lt;Nome&gt;/);
  assert.match(html, /E-mail \(opcional\)/);
  assert.match(html, /Confirmar remoção/);
  assert.doesNotMatch(html, /competência|pagamento|pix|vencimento/i);
});
