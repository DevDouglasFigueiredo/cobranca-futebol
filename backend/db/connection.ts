import { drizzle } from 'drizzle-orm/mysql2';
import { createPool } from 'mysql2/promise';

export function openDatabase(url: string) {
  const pool = createPool({ uri: url, connectionLimit: 5, timezone: 'Z' });
  return { db: drizzle({ client: pool }), pool };
}
export type Database = ReturnType<typeof openDatabase>['db'];
