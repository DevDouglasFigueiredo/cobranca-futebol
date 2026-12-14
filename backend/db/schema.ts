import { sql } from 'drizzle-orm';
import { bigint, check, index, int, json, mysqlTable, tinyint, varchar } from 'drizzle-orm/mysql-core';

export const accounts = mysqlTable('responsible_account', {
  id: tinyint('id', { unsigned: true }).primaryKey().default(1),
  email: varchar('email', { length: 254 }).notNull(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  version: int('version', { unsigned: true }).notNull().default(1),
}, (table) => [check('single_responsible', sql`${table.id} = 1`)]);

export const sessions = mysqlTable('panel_session', {
  id: varchar('id', { length: 128 }).primaryKey(),
  data: json('data').$type<Record<string, unknown>>().notNull(),
  expiresAt: bigint('expires_at', { mode: 'number', unsigned: true }).notNull(),
  generation: varchar('generation', { length: 128 }).notNull(),
}, (table) => [index('session_expiration').on(table.expiresAt)]);
