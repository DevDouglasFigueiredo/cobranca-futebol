import test from 'node:test';
import assert from 'node:assert/strict';
import ejs from 'ejs';

test('login apresenta campos identificados, CSRF e mensagem de erro escapada', async () => {
  const html = await ejs.renderFile('frontend/views/login.ejs', { csrf: 'token-seguro', error: '<script>alert(1)</script>' });
  assert.match(html, /label for="email"/);
  assert.match(html, /type="email"/);
  assert.match(html, /autocomplete="current-password"/);
  assert.match(html, /name="_csrf" value="token-seguro"/);
  assert.match(html, /role="alert"/);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});
test('painel escapa identidade e oferece saída por POST com CSRF', async () => {
  const html = await ejs.renderFile('frontend/views/home.ejs', { email: '<img src=x onerror=alert(1)>', csrf: 'token-seguro' });
  assert.ok(!html.includes('<img'));
  assert.match(html, /&lt;img/);
  assert.match(html, /action="\/logout" method="post"/);
  assert.match(html, /Sair desta sessão/);
  assert.match(html, /name="_csrf" value="token-seguro"/);
});
