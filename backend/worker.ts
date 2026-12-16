import { setInterval } from 'node:timers/promises';
import { OutboxWorker } from './payments/outbox.js';
import { MembershipService } from './members/service.js';
import { readConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { MysqlSessionStore } from './auth/session-store.js';
import { ChargeScheduler } from './charges/schedule.js';
import { ReminderScheduler } from './payments/reminder.js';

const config = readConfig();
const { db, pool } = openDatabase(config.databaseUrl);
const store = new MysqlSessionStore(db);
const memberships = new MembershipService(db);
const charges = new ChargeScheduler(db);
const reminders = new ReminderScheduler(db);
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
  let lastMinute = -1;
  async function cycle() {
    const minute = Math.floor(Date.now() / 60_000);
    if (minute !== lastMinute) {
      await store.removeExpired();
      await memberships.recover();
      lastMinute = minute;
    }
    await charges.tick();
    await reminders.tick();
    await worker.drain();
  }
  await cycle();
  console.log('Worker iniciado com recuperação de competências, agenda e outbox.');
  for await (const _ of setInterval(10 * 1000, undefined, { signal: controller.signal })) await cycle();
} catch (error) {
  if (!controller.signal.aborted) throw error;
} finally {
  await pool.end();
}
