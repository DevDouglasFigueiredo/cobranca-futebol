import { resetMemberships } from './reset-memberships.js';
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { request } from 'node:https';
import { promisify } from 'node:util';
import argon2 from 'argon2';
import type { Session } from 'fastify';
import { sql } from 'drizzle-orm';
import { buildApp } from '../../backend/app.js';
import { openDatabase } from '../../backend/db/connection.js';
import { migrateDatabase } from '../../backend/db/migrations.js';
import { accounts, sessions, dues, members } from '../../backend/db/schema.js';
import { AccountService } from '../../backend/auth/accounts.js';
import { MysqlSessionStore, SESSION_DURATION_MS } from '../../backend/auth/session-store.js';

const databaseUrl = process.env.TEST_DATABASE_URL ?? 'mysql://cobranca_test:test-only@127.0.0.1:33079/cobranca_test';
const parsed = new URL(databaseUrl);
if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.pathname !== '/cobranca_test') {
  throw new Error('Testes destrutivos restritos ao banco cobranca_test em localhost.');
}
const { db, pool } = openDatabase(databaseUrl);
const service = new AccountService(db);
const secret = 'segredo fictício exclusivo dos testes '.repeat(2);
const tls = { key: readFileSync('.local/tls/key.pem'), cert: readFileSync('.local/tls/cert.pem') };
type App = Awaited<ReturnType<typeof buildApp>>;
const applications: App[] = [];
let currentTime: number;
function appAddress(app: App) {
  const address = app.server.address();
  if (!address || typeof address === 'string') throw new Error('Servidor de teste não iniciado.');
  return `https://127.0.0.1:${address.port}`;
}
// Exercita TLS e cookies sem desabilitar Secure nem confiar em cabeçalhos de proxy.
async function inject(app: App, input: string | {
  method?: string; url?: string; headers?: Record<string, string>; payload?: object | string;
}) {
  const options = typeof input === 'string' ? { url: input } : input;
  const payload = typeof options.payload === 'object' ? JSON.stringify(options.payload) : options.payload;
  return new Promise<{ statusCode: number; headers: import('node:http').IncomingHttpHeaders; body: string }>((resolve, reject) => {
    const req = request(appAddress(app) + (options.url ?? '/'), {
      method: options.method ?? 'GET', ca: readFileSync('.local/tls/ca.pem'),
      headers: { ...(typeof options.payload === 'object' ? { 'content-type': 'application/json' } : {}), ...options.headers },
    }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode!, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end(payload);
  });
}
async function application() {
  const app = await buildApp({ db, sessionSecret: secret, tls, now: () => currentTime });
  await app.listen({ port: 0, host: '127.0.0.1' });
  applications.push(app);
  return app;
}
function csrf(html: string) {
  const token = /name="_csrf" value="([^"]+)"/.exec(html)?.[1];
  assert.ok(token, 'formulário contém token CSRF');
  return token;
}
function cookie(response: { headers: { 'set-cookie'?: string | string[] } }) {
  const header = response.headers['set-cookie'];
  const value = Array.isArray(header) ? header[0] : header;
  assert.ok(value, 'resposta contém cookie');
  return value.split(';')[0]!;
}
const email = 'responsavel@example.test';
const password = 'Teste-Seguro1';
async function login(app: App, submittedPassword = password, submittedEmail = email) {
  const page = await inject(app, { method: 'GET', url: '/login' });
  const anonymousCookie = cookie(page);
  const response = await inject(app, {
    method: 'POST', url: '/login', headers: { cookie: anonymousCookie, 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ email: submittedEmail, password: submittedPassword, _csrf: csrf(page.body) }).toString(),
  });
  return { response, anonymousCookie };
}
before(async () => {
  await migrateDatabase(databaseUrl);
  await migrateDatabase(databaseUrl);
});
beforeEach(async () => {
  await Promise.all(applications.splice(0).map((app) => app.close()));
  await db.delete(sessions);
  await db.delete(accounts);
  currentTime = Date.now();
});
after(async () => {
  await Promise.all(applications.map((app) => app.close()));
  await pool.end();
});

test('migração idempotente cria tabelas InnoDB e banco impede segunda conta', async () => {
  await service.provision(email, password);
  await assert.rejects(service.provision('outro@example.test', password), /já provisionada/);
  await assert.rejects(db.insert(accounts).values({ id: 2, email: 'outro@example.test', passwordHash: 'falso' }));
  const [rows] = await pool.query<Array<import('mysql2').RowDataPacket>>(
    "SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('responsible_account','panel_session')",
  );
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.ENGINE === 'InnoDB'));
});
test('provisionamento e recuperação exigem política nova sem alterar conta em erro', async () => {
  const invalidPasswords = ['A1234', `A1${'a'.repeat(17)}`, 'abcdef1', 'Abcdef'];
  for (const invalid of invalidPasswords) {
    await assert.rejects(service.provision(email, invalid), /6 a 18 caracteres/);
  }
  assert.equal(await service.current(), undefined);
  await service.provision(email, 'Abcde1');
  const original = await service.current();
  for (const invalid of invalidPasswords) {
    await assert.rejects(service.recover(email, invalid), /6 a 18 caracteres/);
  }
  assert.deepEqual(await service.current(), original);
  const app = await application();
  assert.equal((await login(app, 'Abcde1')).response.statusCode, 303);
  const maximum = `A1${'a'.repeat(16)}`;
  await service.recover(email, maximum);
  assert.equal((await login(app, maximum)).response.statusCode, 303);
});
test('login preserva acesso de conta criada antes da alteração da política', async () => {
  const previousPassword = 'Uma-Senha-Legada-2026!';
  const passwordHash = await argon2.hash(previousPassword, {
    type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
  });
  await db.insert(accounts).values({ id: 1, email, passwordHash });
  const app = await application();
  assert.equal((await login(app, previousPassword)).response.statusCode, 303);
});
test('sem sessão não acessa painel; credenciais incorretas têm erro genérico', async () => {
  await service.provision(email, password);
  const app = await application();
  assert.equal((await inject(app, '/')).headers.location, '/login');
  for (const [user, pass] of [[email, 'senha incorreta'], ['outro@example.test', password]]) {
    const { response } = await login(app, pass, user);
    assert.equal(response.statusCode, 401);
    assert.match(response.body, /E-mail ou senha inválidos/);
    assert.ok(!response.body.includes(password));
  }
});
test('login renova identificador, cookie é seguro e sessão sobrevive reinício web', async () => {
  await service.provision(email, password);
  const app = await application();
  const { response, anonymousCookie } = await login(app);
  assert.equal(response.statusCode, 303, response.body);
  const authenticated = cookie(response);
  assert.notEqual(authenticated, anonymousCookie);
  const headers = String(response.headers['set-cookie']);
  assert.match(headers, /Secure/);
  assert.match(headers, /HttpOnly/);
  assert.match(headers, /SameSite=Lax/);
  assert.match(headers, /Path=\//);
  assert.ok(!headers.includes('Domain='));
  assert.equal((await inject(app, { url: '/', headers: { cookie: anonymousCookie } })).headers.location, '/login');
  assert.equal((await inject(app, { url: '/', headers: { cookie: authenticated } })).statusCode, 200);
  await app.close();
  const restarted = await application();
  const page = await inject(restarted, { url: '/', headers: { cookie: authenticated } });
  assert.equal(page.statusCode, 200);
  assert.match(page.body, /responsavel@example.test/);
});
test('sessão expira em 8 horas sem renovar com uso', async () => {
  await service.provision(email, password);
  const app = await application();
  const authenticated = cookie((await login(app)).response);
  currentTime += SESSION_DURATION_MS - 1;
  assert.equal((await inject(app, { url: '/', headers: { cookie: authenticated } })).statusCode, 200);
  currentTime += 1;
  assert.equal((await inject(app, { url: '/', headers: { cookie: authenticated } })).headers.location, '/login');
});
test('logout encerra apenas sessão atual e não aceita repetição da sessão encerrada', async () => {
  await service.provision(email, password);
  const app = await application();
  const first = cookie((await login(app)).response);
  const second = cookie((await login(app)).response);
  const page = await inject(app, { url: '/', headers: { cookie: first } });
  const response = await inject(app, { method: 'POST', url: '/logout', headers: { cookie: first }, payload: { _csrf: csrf(page.body) } });
  assert.equal(response.statusCode, 303, response.body);
  assert.equal((await inject(app, { url: '/', headers: { cookie: first } })).headers.location, '/login');
  assert.equal((await inject(app, { url: '/', headers: { cookie: second } })).statusCode, 200);
  assert.equal((await inject(app, { method: 'POST', url: '/logout', headers: { cookie: first }, payload: { _csrf: csrf(page.body) } })).statusCode, 403);
});
test('recuperação invalida todas as sessões e senha anterior; erro não altera conta', async () => {
  await service.provision(email, password);
  const app = await application();
  const first = cookie((await login(app)).response);
  const second = cookie((await login(app)).response);
  const replacement = 'Nova-Senha2';
  await assert.rejects(service.recover('outro@example.test', replacement), /não encontrada/);
  await service.recover(email, replacement);
  for (const value of [first, second]) {
    assert.equal((await inject(app, { url: '/', headers: { cookie: value } })).headers.location, '/login');
  }
  assert.equal((await login(app)).response.statusCode, 401);
  assert.equal((await login(app, replacement)).response.statusCode, 303);
});
test('CSRF protege login e logout, rejeitando token de outra sessão', async () => {
  await service.provision(email, password);
  const app = await application();
  const page = await inject(app, '/login');
  const other = await inject(app, '/login');
  for (const token of [undefined, 'invalido', csrf(other.body)]) {
    const response = await inject(app, { method: 'POST', url: '/login', headers: { cookie: cookie(page) }, payload: { email, password, _csrf: token } });
    assert.equal(response.statusCode, 403);
  }
  const authenticated = cookie((await login(app)).response);
  assert.equal((await inject(app, { method: 'POST', url: '/logout', headers: { cookie: authenticated } })).statusCode, 403);
  assert.equal((await inject(app, { method: 'GET', url: '/logout', headers: { cookie: authenticated } })).statusCode, 404);
});
test('limita login por IP; X-Forwarded-For não permite contornar limite', async () => {
  const app = await application();
  for (let i = 0; i < 10; i++) {
    assert.equal((await login(app)).response.statusCode, 401);
  }
  const response = await inject(app, { method: 'POST', url: '/login', headers: { 'x-forwarded-for': '192.0.2.25' }, payload: {} });
  assert.equal(response.statusCode, 429);
  assert.ok(Number(response.headers['retry-after']) > 0);
  assert.match(response.body, /Muitas tentativas/);
});
test('store faz CAS atômico: logout e regeneração impedem gravação atrasada', async () => {
  const store = new MysqlSessionStore(db, () => currentTime);
  const set = promisify(store.set.bind(store));
  const cas = promisify(store.compareAndSet.bind(store));
  const destroy = promisify(store.destroy.bind(store));
  const initial: Session = { cookie: { originalMaxAge: null, expires: new Date(currentTime + 60000) }, __fastifySessionMetadata: { generation: 'g1' } };
  await set('id-test', initial);
  const changed: Session = { ...initial, __fastifySessionMetadata: { generation: 'g2' } };
  await cas('id-test', 'g1', changed);
  await assert.rejects(cas('id-test', 'g1', initial), { code: 'ENOENT' });
  await destroy('id-test');
  await assert.rejects(cas('id-test', 'g2', changed), { code: 'ENOENT' });
  const [count] = await db.select({ count: sql<number>`count(*)` }).from(sessions);
  assert.equal(count?.count, 0);
});
test('HTTPS real valida certificado e entrega formulário com cookie Secure', async () => {
  const app = await application();
  const address = appAddress(app);
  const response = await new Promise<{ status: number | undefined; cookie: string; body: string }>((resolve, reject) => {
    const req = request(`${address}/login`, { ca: readFileSync('.local/tls/ca.pem') }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, cookie: String(res.headers['set-cookie']), body }));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(response.status, 200);
  assert.match(response.cookie, /Secure/);
  assert.match(response.body, /Acesso do responsável/);
});


test('painel de mensalistas protege alterações, valida entradas e escapa nomes pelo HTTPS', async () => {
  await resetMemberships(db);
  await service.provision(email, password);
  const app = await application();
  assert.equal((await inject(app, '/mensalistas')).headers.location, '/login');
  const authenticated = cookie((await login(app)).response);
  const headers = { cookie: authenticated };
  const page = await inject(app, { url: '/mensalistas', headers });
  const token = csrf(page.body);
  const post = (url: string, payload: object) => inject(app, { method: 'POST', url, headers, payload });
  const player = { name: '<Nome>', phone: '5548999990000', email: 'teste@example.test' };
  assert.equal((await post('/mensalistas/add', player)).statusCode, 403);
  assert.equal((await post('/mensalistas/add', { ...player, email: 'inválido', _csrf: token })).statusCode, 400);
  assert.equal((await post('/mensalistas/add', { ...player, _csrf: token })).statusCode, 303);
  const [saved] = await db.select().from(members);
  const path = '/mensalistas/' + saved!.id;
  const list = () => inject(app, { url: '/mensalistas', headers });
  assert.match((await list()).body, /&lt;Nome&gt;/);
  assert.equal((await post(path + '/pause', { paused: '1' })).statusCode, 403);
  assert.equal((await post(path + '/pause', { paused: 'invalid', _csrf: token })).statusCode, 400);
  assert.equal((await post(path + '/pause', { paused: '1', _csrf: token })).statusCode, 303);
  assert.match((await list()).body, /Cobranças: <strong>Pausadas<\/strong>/);
  assert.equal((await post(path + '/pause', { paused: '0', _csrf: token })).statusCode, 303);
  assert.match((await list()).body, /Cobranças: <strong>Ativas<\/strong>/);
  assert.equal((await post(path + '/edit', { ...player, email: '', phone: '5511999990000', _csrf: token })).statusCode, 303);
  assert.match((await list()).body, /5511999990000/);
  assert.equal((await post(path + '/deactivate', { _csrf: token })).statusCode, 303);
  assert.match((await list()).body, /Nenhum mensalista/);
  assert.equal((await post('/mensalistas/settings', { _csrf: token })).statusCode, 404);
  assert.equal((await post(path + '/pagamentos/confirmar', { _csrf: token })).statusCode, 404);
});
