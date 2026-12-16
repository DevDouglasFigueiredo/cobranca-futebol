import { and, asc, eq, lte, sql } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, operation, outbox, reviewRequests } from '../db/schema.js';
import { localSlot } from '../charges/schedule.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
const DAY_MS = 24 * 60 * 60_000;

export function reminderCutoff(slotAt: number) {
  return slotAt - DAY_MS;
}

export function reminderCandidates(tx: Tx, slotAt: number) {
  return tx.select({ name: dues.name, month: dues.month }).from(reviewRequests)
    .innerJoin(dues, eq(reviewRequests.dueId, dues.id))
    .where(and(eq(reviewRequests.status, 'pending'), eq(dues.status, 'aguardando conferência'),
      lte(reviewRequests.openedAt, reminderCutoff(slotAt))))
    .orderBy(asc(reviewRequests.openedAt), asc(reviewRequests.id));
}

export class ReminderScheduler {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  async tick() {
    const slot = localSlot(this.now());
    if (slot.hour !== '09:00') return;
    await this.db.transaction(async tx => {
      await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      if (!(await reminderCandidates(tx, slot.at)).length) return;
      await tx.insert(outbox).values({ reminderDate: slot.date, slotAt: slot.at, availableAt: slot.at })
        .onDuplicateKeyUpdate({ set: { id: sql`${outbox.id}` } });
    });
  }
}
