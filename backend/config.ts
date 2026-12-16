import { proofTransport } from './payments/transport.js';

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const databaseUrl = env.DATABASE_URL;
  const sessionSecret = env.SESSION_SECRET;
  if (!databaseUrl || !/^mysql:\/\//.test(databaseUrl)) {
    throw new Error('DATABASE_URL deve apontar para o MySQL da aplicação.');
  }
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET deve conter pelo menos 32 caracteres aleatórios.');
  }
  const transport = proofTransport(env);
  const webhookSecret = env.EVO_WEBHOOK_SECRET;
  const webhookInstance = env.EVO_WEBHOOK_INSTANCE;
  if (Boolean(webhookSecret) !== Boolean(webhookInstance) || (webhookSecret && webhookSecret.length < 32)) {
    throw new Error('Webhook exige instância e segredo com pelo menos 32 caracteres.');
  }
  const webhook = webhookSecret && webhookInstance ? { secret: webhookSecret, instance: webhookInstance } : undefined;
  return { databaseUrl, sessionSecret, transport, webhook };
}
