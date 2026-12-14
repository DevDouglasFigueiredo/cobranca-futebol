export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const databaseUrl = env.DATABASE_URL;
  const sessionSecret = env.SESSION_SECRET;
  if (!databaseUrl || !/^mysql:\/\//.test(databaseUrl)) {
    throw new Error('DATABASE_URL deve apontar para o MySQL da aplicação.');
  }
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET deve conter pelo menos 32 caracteres aleatórios.');
  }
  if (env.REAL_SENDS_ENABLED !== 'false') {
    throw new Error('Este estágio exige REAL_SENDS_ENABLED=false.');
  }
  return { databaseUrl, sessionSecret };
}
