import { createConnection } from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';

export async function migrateDatabase(url: string) {
  const client = await createConnection(url);
  try {
    await migrate(drizzle({ client }), { migrationsFolder: 'backend/db/migrations' });
  } finally {
    await client.end();
  }
}
