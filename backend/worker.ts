import { setInterval } from 'node:timers/promises';
import { MembershipService } from './members/service.js';
import { readConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { MysqlSessionStore } from './auth/session-store.js';

const config = readConfig();
const { db, pool } = openDatabase(config.databaseUrl);
const store = new MysqlSessionStore(db);
const memberships = new MembershipService(db);
const controller = new AbortController();
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => controller.abort());
}
try {
  await store.removeExpired();
  await memberships.recover();
  console.log('Worker iniciado com recuperação de competências. Disparos reais desativados.');
  for await (const _ of setInterval(60 * 1000, undefined, { signal: controller.signal })) {
    await store.removeExpired();
    await memberships.recover();
  }
} catch (error) {
  if (!controller.signal.aborted) throw error;
} finally {
  await pool.end();
}
