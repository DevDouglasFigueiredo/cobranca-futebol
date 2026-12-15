import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, operation, outbox, payments, receipts } from '../db/schema.js';
import { MemberInputError } from '../members/input.js';
import { payable } from './messages.js';

export class SelectionChanged extends Error {
  constructor() { super('A seleção mudou. Revise as mensalidades em aberto e o total antes de confirmar.'); }
}
export type Review = { id: string; memberId: number; lines: { id: number; month: string; amountCents: number }[] };

export class PaymentService {
  constructor(private db: Database, private now: () => number) {}

  async openDues(memberId: number) {
    const rows = await this.db.select().from(dues).where(eq(dues.memberId, memberId)).orderBy(asc(dues.month));
    return rows.filter(row => payable(row.status));
  }

  async review(memberId: number, selected: unknown) {
    const ids = Array.isArray(selected) ? selected : [selected];
    if (!ids.length || !ids.every(x => typeof x === 'string' && /^[1-9]\d{0,9}$/.test(x)) || new Set(ids).size !== ids.length) {
      throw new MemberInputError('Selecione uma ou mais competências em aberto.');
    }
    const open = await this.openDues(memberId);
    const lines = open.filter(row => ids.includes(String(row.id))).map(({ id, month, amountCents }) => ({ id, month, amountCents }));
    if (lines.length !== ids.length) throw new SelectionChanged();
    return { id: randomUUID(), memberId, lines };
  }

  async confirm(review: Review, actor: string) {
    const { id, memberId, lines } = review;
    await this.db.transaction(async tx => {
      // Same lock/order as membership recovery and edits.
      await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      const [existing] = await tx.select().from(receipts).where(eq(receipts.id, id));
      if (existing) return; // Same signed review and result, including double-clicks.
      const ids = lines.map(l => l.id);
      const rows = await tx.select().from(dues).where(and(eq(dues.memberId, memberId), inArray(dues.id, ids))).orderBy(asc(dues.month)).for('update');
      if (rows.length !== lines.length || rows.some((r, i) =>
        !payable(r.status) || r.id !== lines[i]!.id || r.amountCents !== lines[i]!.amountCents || r.month !== lines[i]!.month)) throw new SelectionChanged();
      const at = this.now();
      await tx.insert(receipts).values({ id, memberId, actor, at });
      await tx.insert(payments).values(lines.map(l => ({ receiptId: id, dueId: l.id, month: l.month, amountCents: l.amountCents })));
      await tx.update(dues).set({ status: 'pago' }).where(inArray(dues.id, ids));
      await tx.insert(outbox).values([null, ...lines.map(l => l.month)].map(month => ({ receiptId: id, month, availableAt: at })));
    });
  }
}
