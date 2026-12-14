import { readFileSync } from 'node:fs';
import { buildApp } from './app.js';
import { readConfig } from './config.js';
import { openDatabase } from './db/connection.js';

const config = readConfig();
const { db, pool } = openDatabase(config.databaseUrl);
const app = await buildApp({
  db, sessionSecret: config.sessionSecret, logger: true,
  tls: {
    key: readFileSync(process.env.TLS_KEY_FILE ?? '.local/tls/key.pem'),
    cert: readFileSync(process.env.TLS_CERT_FILE ?? '.local/tls/cert.pem'),
  },
});
app.addHook('onClose', async () => { await pool.end(); });
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => { void app.close(); });
}
await app.listen({ port: 3443, host: '0.0.0.0' });
