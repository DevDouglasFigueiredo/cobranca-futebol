import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, inboundEvents, members, operation, outbox, reviewRequests } from '../db/schema.js';
import { monthAt } from '../members/calendar.js';
import { type PaymentClick } from './webhook.js';

export class PaymentReportService {
  constructor(private db: Database, private now: () => number = Date.now) {}

  async accept(click: PaymentClick): Promise<boolean> {
    return this.db.transaction(async tx => {
      await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      const [seen] = await tx.select({ id: inboundEvents.id }).from(inboundEvents)
        .where(and(eq(inboundEvents.instance, click.instance), eq(inboundEvents.messageId, click.messageId)));
      if (seen) return false;
      const [charge] = await tx.select({ due: dues, member: members, sentPhoneVersion: outbox.sentPhoneVersion }).from(outbox)
        .innerJoin(dues, eq(outbox.dueId, dues.id))
        .innerJoin(members, eq(dues.memberId, members.id))
        .where(eq(outbox.actionId, click.actionId));
      const at = this.now();
      if (!charge || charge.member.phone !== click.phone || charge.sentPhoneVersion !== charge.member.phoneVersion ||
          charge.due.month !== monthAt(at)) return false;
      await tx.insert(inboundEvents).values({ instance: click.instance, messageId: click.messageId,
        actionId: click.actionId, receivedAt: at });
      if (charge.due.status !== 'pendente') return false;
      const id = randomUUID();
      await tx.insert(reviewRequests).values({ id, dueId: charge.due.id, activeDueId: charge.due.id, openedAt: at,
        confirmActionId: randomUUID(), rejectActionId: randomUUID() });
      await tx.update(dues).set({ status: 'aguardando conferência' }).where(eq(dues.id, charge.due.id));
      await tx.insert(outbox).values(['player', 'responsible'].map(reviewRecipient =>
        ({ reviewRequestId: id, reviewRecipient, availableAt: at })));
      return true;
    });
  }
}
