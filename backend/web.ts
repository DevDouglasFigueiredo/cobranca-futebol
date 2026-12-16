import { readFileSync } from 'node:fs';
import { buildApp } from './app.js';
import { readConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { buildWebhookApp } from './payments/webhook-app.js';

const config = readConfig();
if (process.env.REAL_SENDS_ENABLED === 'true' &&
    (!config.webhook || config.webhook.instance !== process.env.EVO_PROOF_INSTANCE)) {
  throw new Error('Envios reais exigem webhook da mesma instância.');
}
const { db, pool } = openDatabase(config.databaseUrl);
const app = await buildApp({
  db, sessionSecret: config.sessionSecret, logger: true,
  tls: {
    key: readFileSync(process.env.TLS_KEY_FILE ?? '.local/tls/key.pem'),
    cert: readFileSync(process.env.TLS_CERT_FILE ?? '.local/tls/cert.pem'),
  },
});
const webhook = config.webhook ? buildWebhookApp({ db, ...config.webhook }) : undefined;
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => { void Promise.all([app.close(), webhook?.close()]).then(() => pool.end()); });
}
await app.listen({ port: 3443, host: '0.0.0.0' });
if (webhook) await webhook.listen({ port: 3444, host: '0.0.0.0' });
