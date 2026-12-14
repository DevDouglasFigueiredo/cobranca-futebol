import test from 'node:test';
import assert from 'node:assert/strict';
import ejs from 'ejs';
const data = { error: null, csrf: 'csrf-seguro', currentMonth: '2027-01', month: '2027-01', startLocked: false, settings: null, members: [], dues: [] };
test('configuração inicial apresenta padrões e campos acessíveis', async () => {
  const html = await ejs.renderFile('frontend/views/members.ejs', data);
  assert.match(html, /value="100.00"/); assert.match(html, /value="10"/);
  assert.match(html, /label for="pix"/); assert.match(html, /name="_csrf" value="csrf-seguro"/);
  assert.match(html, /Nenhuma mensalidade/);
});
test('painel escapa nomes e erros, preservando apresentação da competência', async () => {
  const html = await ejs.renderFile('frontend/views/members.ejs', { ...data, error: '<script>alert(1)</script>', dues: [{ name: '<img onerror=1>', amountCents: 10000, dueDate: '2027-01-10', status: 'pendente' }] });
  assert.ok(!html.includes('<script>')); assert.ok(!html.includes('<img'));
  assert.match(html, /10\/01\/2027/); assert.match(html, /pendente/);
});
