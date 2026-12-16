import { and, asc, desc, eq, lte } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { attempts, dues, members, operation, outbox, payments, receipts, reviewRequests } from '../db/schema.js';
import { monthAt } from '../members/calendar.js';
import { chargeAllowed } from '../charges/schedule.js';
import { chargeText, listText, receiptText, reportReceivedText, reportRejectedText, reviewRequestText, reminderText } from './messages.js';
import { reminderCandidates } from './reminder.js';

export type SendResult = { result: 'accepted' | 'simulated' | 'transient' | 'permanent' | 'uncertain'; messageId?: string };
export type SendAction = { id: string; label: string };
export type Transport = (destination: string, text: string, action?: SendAction | SendAction[]) => Promise<SendResult>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export class OutboxWorker {
  constructor(private db: Database, private send: Transport, private group: string, private now = Date.now,
    private retryDelays: readonly number[] = [60_000, 300_000]) {}

  private async reserve(tx: Tx) {
    // The operation has one group. Use its existing lock for short reservation/version decisions.
    const [operationState] = await tx.select().from(operation).where(eq(operation.id, 1)).for('update');
    const now = this.now();
    const active = await tx.select().from(outbox).where(eq(outbox.state, 'sending'));
    const busy = new Set<string | null>();
    for (const job of active) {
      if (job.availableAt > now) { busy.add(job.month); continue; }
      // A crash can happen after submission but before saving the response.
      await tx.update(outbox).set({ state: 'uncertain' }).where(eq(outbox.id, job.id));
      await tx.update(attempts).set({ result: 'uncertain' }).where(and(eq(attempts.jobId, job.id), eq(attempts.result, 'sending')));
    }
    const ready = await tx.select().from(outbox).where(and(eq(outbox.state, 'pending'), lte(outbox.availableAt, now))).orderBy(asc(outbox.id));
    for (const job of ready) {
      if (job.month && busy.has(job.month)) continue;
      let destination: string;
      let text: string;
      let action: SendAction | SendAction[] | undefined;
      let sentPhoneVersion: number | undefined;
      if (job.reminderDate) {
        const rows = job.slotAt && now <= job.slotAt + 10 * 60_000
          ? await reminderCandidates(tx, job.slotAt) : [];
        const [responsible] = await tx.select({ phone: members.phone }).from(members).where(eq(members.responsible, 1));
        if (!rows.length || !responsible) {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
        destination = responsible.phone;
        text = reminderText(rows);
      } else if (job.reviewRequestId) {
        const [row] = await tx.select({ request: reviewRequests, due: dues, player: members }).from(reviewRequests)
          .innerJoin(dues, eq(reviewRequests.dueId, dues.id))
          .innerJoin(members, eq(dues.memberId, members.id))
          .where(eq(reviewRequests.id, job.reviewRequestId));
        if (!row) {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
        if (job.reviewRecipient === 'rejected-player' && row.request.status === 'rejected' && row.request.resolvedAt !== null) {
          destination = row.player.phone;
          text = reportRejectedText(row.due.month, row.due.month !== monthAt(row.request.resolvedAt));
        } else if (row.request.status !== 'pending' || row.due.status !== 'aguardando conferência') {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        } else if (job.reviewRecipient === 'player') {
          destination = row.player.phone;
          text = reportReceivedText(row.due.month);
        } else if (job.reviewRecipient === 'responsible') {
          if (job.reviewNoticeVersion !== row.request.noticeVersion) {
            await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
            continue;
          }
          const [responsible] = await tx.select({ phone: members.phone, phoneVersion: members.phoneVersion })
            .from(members).where(eq(members.responsible, 1));
          if (!responsible) {
            await tx.update(outbox).set({ availableAt: now + 60_000 }).where(eq(outbox.id, job.id));
            continue;
          }
          destination = responsible.phone;
          text = reviewRequestText(row.due);
          action = [{ id: row.request.confirmActionId, label: 'Sim, recebi' },
            { id: row.request.rejectActionId, label: 'Não localizei' }];
          sentPhoneVersion = responsible.phoneVersion;
        } else {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
      } else if (job.dueId) {
        const [row] = await tx.select({ due: dues, member: members }).from(dues)
          .innerJoin(members, eq(dues.memberId, members.id)).where(eq(dues.id, job.dueId));
        if (!row || !job.slotAt || !job.actionId || !operationState?.settings ||
          now > job.slotAt + 10 * 60_000 || row.due.month !== monthAt(now) ||
          row.due.status !== 'pendente' || row.member.endMonth ||
          !chargeAllowed(row.member.chargesPaused, row.member.chargesResumedAt, job.slotAt)) {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
        destination = row.member.phone;
        text = chargeText(row.due.month, row.due, operationState.settings);
        action = { id: job.actionId, label: 'Já paguei' };
        sentPhoneVersion = row.member.phoneVersion;
      } else if (job.month) {
        const [latest] = await tx.select({ id: outbox.id }).from(outbox).where(eq(outbox.month, job.month)).orderBy(desc(outbox.id)).limit(1);
        if (latest!.id !== job.id) {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
        const rows = await tx.select().from(dues).where(eq(dues.month, job.month)).orderBy(asc(dues.position));
        text = listText(job.month, rows);
        destination = this.group;
      } else {
        if (!job.receiptId) {
          await tx.update(outbox).set({ state: 'superseded' }).where(eq(outbox.id, job.id));
          continue;
        }
        const [player] = await tx.select({ phone: members.phone }).from(receipts)
          .innerJoin(members, eq(receipts.memberId, members.id)).where(eq(receipts.id, job.receiptId));
        destination = player!.phone;
        const lines = await tx.select().from(payments).where(eq(payments.receiptId, job.receiptId)).orderBy(asc(payments.month));
        text = receiptText(lines);
      }
      const count = job.attempts + 1;
      await tx.update(outbox).set({ state: 'sending', attempts: count, availableAt: now + 60_000,
        ...(sentPhoneVersion ? { sentPhoneVersion } : {}) }).where(eq(outbox.id, job.id));
      const [attempt] = await tx.insert(attempts).values({ jobId: job.id, at: now, result: 'sending' }).$returningId();
      return { id: job.id, count, attemptId: attempt!.id, destination, text, action };
    }
    return null;
  }

  async runOne() {
    const job = await this.db.transaction(tx => this.reserve(tx));
    if (!job) return false;
    let outcome: SendResult;
    try { outcome = await this.send(job.destination, job.text, job.action); }
    catch { outcome = { result: 'uncertain' }; }
    await this.db.transaction(async tx => {
      await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      const delay = this.retryDelays[job.count - 1];
      const retry = outcome.result === 'transient' && delay !== undefined;
      const state = retry ? 'pending' : outcome.result === 'transient' ? 'exhausted' : outcome.result;
      await tx.update(outbox).set({ state, availableAt: this.now() + (retry ? delay : 0) })
        .where(and(eq(outbox.id, job.id), eq(outbox.state, 'sending')));
      await tx.update(attempts).set({ result: outcome.result, messageId: outcome.messageId ?? null })
        .where(and(eq(attempts.id, job.attemptId), eq(attempts.result, 'sending')));
    });
    return true;
  }

  async drain() { while (await this.runOne()) { /* Reserve one message per transaction. */ } }
}
