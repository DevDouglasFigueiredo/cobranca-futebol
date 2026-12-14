import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'mysql',
  schema: './backend/db/schema.ts',
  out: './backend/db/migrations',
});
