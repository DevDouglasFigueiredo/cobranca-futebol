import { eq } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, operation, outbox } from '../db/schema.js';
import { monthAt, validMonth } from '../members/calendar.js';

export function resendMonth(input: unknown, current: string): string {
  if (typeof input !== 'string') throw new Error('Informe uma competência AAAA-MM.');
  const month = validMonth(input);
  if (month > current) throw new Error('Não é possível publicar competência futura.');
  return month;
}

export class ListResendService {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  async request(input: unknown): Promise<number> {
    const at = this.now();
    const month = resendMonth(input, monthAt(at));
    return this.db.transaction(async tx => {
      const [state] = await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      if (!state) throw new Error('Migração da operação não aplicada.');
      const [due] = await tx.select({ id: dues.id }).from(dues).where(eq(dues.month, month)).limit(1);
      if (!due) throw new Error('Competência sem mensalidades.');
      const [job] = await tx.insert(outbox).values({ month, availableAt: at }).$returningId();
      return job!.id;
    });
  }
}
