import { setInterval } from 'node:timers/promises';
import { OutboxWorker } from './payments/outbox.js';
import { MembershipService } from './members/service.js';
import { readConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { MysqlSessionStore } from './auth/session-store.js';

const config = readConfig();
const { db, pool } = openDatabase(config.databaseUrl);
const store = new MysqlSessionStore(db);
const memberships = new MembershipService(db);
const delays = process.env.OUTBOX_RETRY_MINUTES?.split(',').map(value => {
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error('Intervalo de repetição inválido.');
  return minutes * 60_000;
});
const worker = new OutboxWorker(db, config.transport.send, config.transport.group, Date.now, delays);
const controller = new AbortController();
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => controller.abort());
}
try {
  await store.removeExpired();
  await memberships.recover();
  await worker.drain();
  console.log('Worker iniciado com recuperação de competências e processamento da outbox.');
  for await (const _ of setInterval(60 * 1000, undefined, { signal: controller.signal })) {
    await store.removeExpired();
    await memberships.recover();
    await worker.drain();
  }
} catch (error) {
  if (!controller.signal.aborted) throw error;
} finally {
  await pool.end();
}
