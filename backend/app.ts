import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import csrf from '@fastify/csrf-protection';
import formbody from '@fastify/formbody';
import rateLimit from '@fastify/rate-limit';
import view from '@fastify/view';
import staticFiles from '@fastify/static';
import helmet from '@fastify/helmet';
import ejs from 'ejs';
import { resolve } from 'node:path';
import type { Database } from './db/connection.js';
import { MembershipService } from './members/service.js';
import { MemberInputError } from './members/input.js';
import { AccountService } from './auth/accounts.js';
import { hashPassword } from './auth/password.js';
import { MysqlSessionStore, SESSION_DURATION_MS } from './auth/session-store.js';

export interface AppOptions {
  db: Database;
  sessionSecret: string;
  tls: { key: Buffer; cert: Buffer };
  now?: () => number;
  logger?: boolean;
}

export async function buildApp(options: AppOptions) {
  const now = options.now ?? Date.now;
  const accounts = new AccountService(options.db);
  const dummyHash = await hashPassword('Dummy-Senha1');
  const store = new MysqlSessionStore(options.db, now);
  const app = Fastify({
    https: options.tls,
    trustProxy: false,
    bodyLimit: 8192,
    logger: options.logger ? { redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'] } : false,
  });
  app.setErrorHandler((error, _request, reply) => {
    const code = error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode : 500;
    if (code >= 500) app.log.error({ code: 'request_failed' }, 'Falha ao atender requisição.');
    const messages: Record<number, string> = {
      400: 'Dados inválidos. Confira os campos e tente novamente.',
      403: 'Formulário inválido ou expirado. Reabra a página e tente novamente.',
      429: 'Muitas tentativas. Aguarde antes de tentar novamente.',
    };
    return reply.code(code).type('text/plain; charset=utf-8').send(messages[code] ?? 'Não foi possível atender à solicitação.');
  });
  await app.register(helmet, { contentSecurityPolicy: { directives: { formAction: ["'self'"], frameAncestors: ["'none'"] } } });
  await app.register(formbody);
  await app.register(cookie);
  await app.register(session, {
    secret: options.sessionSecret,
    cookieName: '__Host-panel',
    store,
    saveUninitialized: false,
    rolling: false,
    cookie: { secure: true, httpOnly: true, sameSite: 'lax', path: '/', maxAge: SESSION_DURATION_MS },
  });
  await app.register(csrf, {
    sessionPlugin: '@fastify/session',
    getToken: (request) => {
      const body = request.body as Record<string, unknown> | undefined;
      return typeof body?._csrf === 'string' ? body._csrf : undefined;
    },
  });
  await app.register(rateLimit, { global: false });
  await app.register(view, { engine: { ejs }, root: resolve('frontend/views') });
  await app.register(staticFiles, { root: resolve('frontend/public'), prefix: '/static/' });
  app.addHook('onSend', async (_request, reply) => { reply.header('Cache-Control', 'no-store'); });
  app.addHook('preHandler', async (request) => {
    if (request.session.validUntil) {
      request.session.options({ expires: new Date(request.session.validUntil), maxAge: undefined });
    }
  });

  const loginBody = {
    type: 'object', additionalProperties: false,
    required: ['email', 'password', '_csrf'],
    properties: {
      email: { type: 'string', minLength: 1, maxLength: 254 },
      password: { type: 'string', minLength: 1, maxLength: 256 },
      _csrf: { type: 'string', maxLength: 256 },
    },
  };
  const loggedAccount = async (version: number | undefined, validUntil: number | undefined) => {
    if (!version || !validUntil || now() >= validUntil) return undefined;
    const account = await accounts.current();
    return account?.version === version ? account : undefined;
  };

  app.get('/login', async (request, reply) => {
    const account = await loggedAccount(request.session.accountVersion, request.session.validUntil);
    if (account) return reply.redirect('/');
    return reply.viewAsync('login.ejs', { csrf: reply.generateCsrf(), error: null });
  });
  app.post<{ Body: { email: string; password: string; _csrf: string } }>('/login', {
    schema: { body: loginBody },
    config: { rateLimit: { max: 10, timeWindow: 15 * 60 * 1000 } },
    preValidation: app.csrfProtection,
  }, async (request, reply) => {
    const account = await accounts.authenticate(request.body.email, request.body.password, dummyHash);
    if (!account) {
      return reply.code(401).viewAsync('login.ejs', { csrf: reply.generateCsrf(), error: 'E-mail ou senha inválidos.' });
    }
    await request.session.regenerate();
    request.session.accountVersion = account.version;
    request.session.validUntil = now() + SESSION_DURATION_MS;
    request.session.options({ expires: new Date(request.session.validUntil), maxAge: undefined });
    return reply.code(303).redirect('/');
  });
  app.get('/', async (request, reply) => {
    const account = await loggedAccount(request.session.accountVersion, request.session.validUntil);
    if (!account) return reply.redirect('/login');
    return reply.viewAsync('home.ejs', { email: account.email, csrf: reply.generateCsrf() });
  });
  await app.register(async panel => {
    const service = new MembershipService(options.db, now);
    panel.addHook('preHandler', async (request, reply) => {
      const account = await loggedAccount(request.session.accountVersion, request.session.validUntil);
      if (!account) return reply.redirect('/login');
    });
    const render = async (reply: import('fastify').FastifyReply, error: string | null = null) =>
      reply.viewAsync('members.ejs', { members: await service.activeContacts(), csrf: reply.generateCsrf(), error });
    panel.get('/mensalistas', async (_request, reply) => render(reply));
    const actions = {
      add: (body: Record<string, unknown>) => service.add(body),
      edit: (body: Record<string, unknown>, id: number) => service.edit(id, body),
      deactivate: (_body: Record<string, unknown>, id: number) => service.deactivate(id),
    };
    for (const action of ['add', 'edit', 'deactivate'] as const) {
      const path = action === 'add' ? `/mensalistas/${action}` : `/mensalistas/:id/${action}`;
      panel.post<{ Body: Record<string, unknown>; Params: { id?: string } }>(path, { preValidation: panel.csrfProtection }, async (request, reply) => {
        try {
          const id = Number(request.params.id);
          if ((action === 'edit' || action === 'deactivate') && (!Number.isSafeInteger(id) || id < 1)) throw new MemberInputError('Mensalista inválido.');
          if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) throw new MemberInputError('Formulário inválido.');
          const { name, phone, email } = request.body;
          await actions[action]({ name, phone, email }, id);
          return reply.code(303).redirect('/mensalistas');
        } catch (error) {
          if (error instanceof MemberInputError) return render(reply.code(400), error.message);
          throw error;
        }
      });
    }
    panel.post<{ Body: Record<string, unknown>; Params: { id: string } }>('/mensalistas/:id/pause',
      { preValidation: panel.csrfProtection }, async (request, reply) => {
        try {
          const id = Number(request.params.id);
          if (!Number.isSafeInteger(id) || id < 1) throw new MemberInputError('Mensalista inválido.');
          const paused = request.body?.paused;
          if (paused !== '0' && paused !== '1') throw new MemberInputError('Pausa inválida.');
          await service.setChargePause(id, paused === '1');
          return reply.code(303).redirect('/mensalistas');
        } catch (error) {
          if (error instanceof MemberInputError) return render(reply.code(400), error.message);
          throw error;
        }
      });
  });
  app.post('/logout', { preValidation: app.csrfProtection }, async (request, reply) => {
    await request.session.destroy();
    reply.clearCookie('__Host-panel', { path: '/', secure: true, httpOnly: true, sameSite: 'lax' });
    return reply.code(303).redirect('/login');
  });
  await store.removeExpired();
  return app;
}
