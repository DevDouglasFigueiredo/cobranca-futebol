import { and, eq, or } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, inboundEvents, members, operation, outbox, payments, receipts, reviewRequests } from '../db/schema.js';
import { monthAt } from '../members/calendar.js';
import type { PaymentClick } from './webhook.js';

export class ReviewDecisionService {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  async accept(click: PaymentClick): Promise<boolean> {
    return this.db.transaction(async tx => {
      await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      const [seen] = await tx.select({ id: inboundEvents.id }).from(inboundEvents)
        .where(and(eq(inboundEvents.instance, click.instance), eq(inboundEvents.messageId, click.messageId)));
      if (seen) return false;
      const [request] = await tx.select().from(reviewRequests)
        .where(or(eq(reviewRequests.confirmActionId, click.actionId), eq(reviewRequests.rejectActionId, click.actionId)));
      if (!request || request.status !== 'pending') return false;
      const [responsible] = await tx.select().from(members).where(eq(members.responsible, 1));
      if (!responsible || responsible.phone !== click.phone) return false;
      const [due] = await tx.select().from(dues).where(eq(dues.id, request.dueId)).for('update');
      if (!due || due.status !== 'aguardando conferência' || request.activeDueId !== due.id) return false;

      const at = this.now();
      const confirmed = request.confirmActionId === click.actionId;
      await tx.insert(inboundEvents).values({ instance: click.instance, messageId: click.messageId,
        actionId: click.actionId, receivedAt: at });
      await tx.update(reviewRequests).set({ status: confirmed ? 'confirmed' : 'rejected', activeDueId: null,
        resolvedAt: at, resolvedByMemberId: responsible.id }).where(eq(reviewRequests.id, request.id));
      await tx.update(dues).set({ status: confirmed ? 'pago' : due.month === monthAt(at) ? 'pendente' : 'encerrada sem pagamento' })
        .where(eq(dues.id, due.id));
      // A charge queued before this decision must not be sent after a rejection.
      await tx.update(outbox).set({ state: 'superseded' })
        .where(and(eq(outbox.dueId, due.id), eq(outbox.state, 'pending')));
      if (confirmed) {
        await tx.insert(receipts).values({ id: request.id, memberId: due.memberId,
          actor: `responsible-member:${responsible.id}`, at });
        await tx.insert(payments).values({ receiptId: request.id, dueId: due.id,
          month: due.month, amountCents: due.amountCents });
        await tx.insert(outbox).values([{ receiptId: request.id, availableAt: at },
          { receiptId: request.id, month: due.month, availableAt: at }]);
      } else {
        await tx.insert(outbox).values({ reviewRequestId: request.id,
          reviewRecipient: 'rejected-player', availableAt: at });
      }
      return true;
    });
  }
}
