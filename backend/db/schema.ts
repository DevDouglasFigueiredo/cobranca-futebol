import { sql } from 'drizzle-orm';
import { bigint, check, index, int, json, mysqlTable, tinyint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';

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

export const operation = mysqlTable('operation', {
  id: tinyint('id').primaryKey(),
  settings: json('settings').$type<import('../members/types.js').Settings>(),
  schedule: json('schedule').$type<import('../charges/schedule.js').ChargeSchedule>(),
  startLocked: tinyint('start_locked').notNull().default(0),
});
export const members = mysqlTable('member', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 15 }).notNull(),
  email: varchar('email', { length: 254 }),
  startMonth: varchar('start_month', { length: 7 }).notNull(),
  endMonth: varchar('end_month', { length: 7 }),
  names: json('names').$type<import('../members/types.js').NameVersion[]>().notNull(),
  responsible: tinyint('responsible').unique(),
}, t => [check('responsible_marker', sql`${t.responsible} IS NULL OR ${t.responsible} = 1`)]);
export const dues = mysqlTable('monthly_due', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  memberId: int('member_id', { unsigned: true }).notNull().references(() => members.id),
  month: varchar('month', { length: 7 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  position: int('position', { unsigned: true }).notNull(),
  amountCents: int('amount_cents', { unsigned: true }).notNull(),
  dueDate: varchar('due_date', { length: 10 }).notNull(),
  status: varchar('status', { length: 30 }).notNull().default('pendente'),
}, t => [uniqueIndex('one_due_per_member_month').on(t.memberId, t.month)]);
export const pixAudit = mysqlTable('pix_audit', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  actor: varchar('actor', { length: 254 }).notNull(),
  at: bigint('at', { mode: 'number', unsigned: true }).notNull(),
  previous: varchar('previous', { length: 140 }),
  current: varchar('current', { length: 140 }).notNull(),
});

// A receipt represents one Pix. Its immutable lines preserve each individual settlement.
export const receipts = mysqlTable('payment_receipt', {
  id: varchar('id', { length: 36 }).primaryKey(),
  memberId: int('member_id', { unsigned: true }).notNull().references(() => members.id),
  actor: varchar('actor', { length: 254 }).notNull(),
  at: bigint('at', { mode: 'number', unsigned: true }).notNull(),
});
export const payments = mysqlTable('payment', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  receiptId: varchar('receipt_id', { length: 36 }).notNull().references(() => receipts.id),
  dueId: int('due_id', { unsigned: true }).notNull().references(() => dues.id),
  month: varchar('month', { length: 7 }).notNull(),
  amountCents: int('amount_cents', { unsigned: true }).notNull(),
});
export const outbox = mysqlTable('message_outbox', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  receiptId: varchar('receipt_id', { length: 36 }).references(() => receipts.id),
  dueId: int('due_id', { unsigned: true }).references(() => dues.id),
  slotAt: bigint('slot_at', { mode: 'number', unsigned: true }),
  actionId: varchar('action_id', { length: 36 }).unique(),
  // A month identifies a group list. Charges and private receipts use NULL.
  month: varchar('month', { length: 7 }),
  state: varchar('state', { length: 16 }).notNull().default('pending'),
  attempts: int('attempts', { unsigned: true }).notNull().default(0),
  availableAt: bigint('available_at', { mode: 'number', unsigned: true }).notNull(),
}, t => [index('outbox_ready').on(t.state, t.availableAt), index('outbox_month').on(t.month, t.id),
  uniqueIndex('one_charge_per_due_slot').on(t.dueId, t.slotAt)]);
export const attempts = mysqlTable('send_attempt', {
  id: int('id', { unsigned: true }).autoincrement().primaryKey(),
  jobId: int('job_id', { unsigned: true }).notNull().references(() => outbox.id),
  at: bigint('at', { mode: 'number', unsigned: true }).notNull(),
  result: varchar('result', { length: 16 }).notNull(),
  messageId: varchar('message_id', { length: 255 }),
});
