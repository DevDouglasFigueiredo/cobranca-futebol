import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { hashPassword, normalizeEmail, validateNewPassword, verifyPassword } from '../../backend/auth/password.js';
import { readConfig } from '../../backend/config.js';

test('normaliza e-mail e rejeita entrada inválida', () => {
  assert.equal(normalizeEmail(' Responsavel@EXAMPLE.test '), 'responsavel@example.test');
  for (const value of ['', 'invalido', 'a b@example.test', `${'a'.repeat(250)}@example.test`]) {
    assert.throws(() => normalizeEmail(value));
  }
});
test('senha exige 6 a 18 caracteres, uma maiúscula e um número', () => {
  for (const password of ['A1234', `A1${'a'.repeat(17)}`, 'abcdef', 'abcdef1', 'Abcdef', '123456']) {
    assert.throws(() => validateNewPassword(password), /6 a 18 caracteres.*maiúscula.*número/);
  }
  for (const password of ['A12345', `A1${'a'.repeat(16)}`, 'Ábcde1', `A1${'😀'.repeat(16)}`, ' A123 ']) {
    validateNewPassword(password);
  }
});
test('Argon2id usa salt individual e verifica senha exata', async () => {
  const password = ' Senha-Teste1 ';
  const first = await hashPassword(password);
  const second = await hashPassword(password);
  assert.match(first, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  assert.notEqual(first, second);
  assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(first, password), true);
  assert.equal(await verifyPassword(first, password.trim()), false);
  assert.equal(await verifyPassword(first, 'x'.repeat(129)), false);
});
test('configuração falha sem banco/segredo ou com disparos reais habilitados', () => {
  const env = { DATABASE_URL: 'mysql://example', SESSION_SECRET: 'a'.repeat(64), REAL_SENDS_ENABLED: 'false' };
  assert.equal(readConfig(env).databaseUrl, env.DATABASE_URL);
  assert.throws(() => readConfig({ ...env, SESSION_SECRET: '' }));
  assert.throws(() => readConfig({ ...env, DATABASE_URL: 'postgres://example' }));
  assert.throws(() => readConfig({ ...env, REAL_SENDS_ENABLED: 'true' }));
  assert.throws(() => readConfig({ ...env, REAL_SENDS_ENABLED: undefined }));
  assert.throws(() => readConfig({ ...env, EVO_WEBHOOK_SECRET: 'curto', EVO_WEBHOOK_INSTANCE: 'teste' }));
  assert.throws(() => readConfig({ ...env, EVO_WEBHOOK_SECRET: 'x'.repeat(32) }));
  assert.deepEqual(readConfig({ ...env, EVO_WEBHOOK_SECRET: 'x'.repeat(32), EVO_WEBHOOK_INSTANCE: 'teste' }).webhook,
    { secret: 'x'.repeat(32), instance: 'teste' });
});
test('CLI rejeita credenciais nos argumentos sem repeti-las na saída', () => {
  const sensitive = 'nao-imprimir-credencial-ficticia';
  const result = spawnSync(process.execPath, ['dist/backend/auth/cli.js', 'provision', sensitive], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /sem credenciais nos argumentos/);
  assert.ok(!(result.stdout + result.stderr).includes(sensitive));
});
test('CLI exige terminal interativo e não aceita senha por pipe', () => {
  const sensitive = 'nao-imprimir-credencial-ficticia';
  const result = spawnSync(process.execPath, ['dist/backend/auth/cli.js', 'recover'], { input: sensitive, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /terminal interativo/);
  assert.ok(!(result.stdout + result.stderr).includes(sensitive));
});
