import type { Database } from '../../backend/db/connection.js';
import { attempts, outbox, inboundEvents, reviewRequests, payments, receipts, dues, members, pixAudit, operation } from '../../backend/db/schema.js';

// Test callers restrict the connection to the disposable local cobranca_test database.
export async function resetMemberships(db: Database) {
  for (const table of [attempts, outbox, inboundEvents, reviewRequests, payments, receipts, dues, members, pixAudit]) await db.delete(table);
  await db.update(operation).set({ settings: null, schedule: null, startLocked: 0 });
}
