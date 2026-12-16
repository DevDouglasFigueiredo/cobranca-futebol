import { and, eq, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../db/connection.js';
import { dues, members, operation, outbox } from '../db/schema.js';
import { monthAt } from '../members/calendar.js';

export interface ChargeSchedule { standard: string[]; overdue: string[]; effectiveAt: number }
export const defaultSchedule: ChargeSchedule = { standard: ['09:00'], overdue: ['09:00', '15:00', '20:00'], effectiveAt: 0 };

export function scheduleInput(value: unknown, now: number): ChargeSchedule {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Agenda inválida.');
  const body = value as Record<string, unknown>;
  function hours(input: unknown): string[] {
    if (!Array.isArray(input) || input.length === 0 || !input.every(x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x))) {
      throw new Error('Informe horários no formato HH:MM.');
    }
    if (new Set(input).size !== input.length) throw new Error('Horários duplicados.');
    return [...input].sort();
  }
  return { standard: hours(body.standard), overdue: hours(body.overdue), effectiveAt: now };
}

const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function localSlot(now: number) {
  const parts = Object.fromEntries(formatter.formatToParts(now).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: `${parts.hour}:${parts.minute}`,
    at: Math.floor(now / 60_000) * 60_000 };
}

export function chargeDue(dueDate: string, schedule: ChargeSchedule, now: number) {
  const slot = localSlot(now);
  const hours = slot.date > dueDate ? schedule.overdue : schedule.standard;
  return slot.at > schedule.effectiveAt && hours.includes(slot.hour);
}

export function chargeAllowed(paused: number, resumedAt: number, slotAt: number) {
  return paused === 0 && slotAt > resumedAt;
}

export class ChargeScheduler {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  async configure(input: unknown) {
    const schedule = scheduleInput(input, this.now());
    await this.db.transaction(async tx => {
      const [state] = await tx.select({ id: operation.id }).from(operation).where(eq(operation.id, 1)).for('update');
      if (!state) throw new Error('Migração da operação não aplicada.');
      await tx.update(operation).set({ schedule }).where(eq(operation.id, 1));
    });
  }

  async tick() {
    const now = this.now();
    const slot = localSlot(now);
    const month = monthAt(now);
    await this.db.transaction(async tx => {
      const [state] = await tx.select().from(operation).where(eq(operation.id, 1)).for('update');
      if (!state?.settings) return;
      const schedule = state.schedule ?? defaultSchedule;
      if (slot.at <= schedule.effectiveAt) return;
      const rows = await tx.select({ due: dues, member: members }).from(dues)
        .innerJoin(members, eq(dues.memberId, members.id))
        .where(and(eq(dues.month, month), eq(dues.status, 'pendente'), isNull(members.endMonth)));
      for (const { due, member } of rows) {
        if (!chargeAllowed(member.chargesPaused, member.chargesResumedAt, slot.at) ||
          !chargeDue(due.dueDate, schedule, now)) continue;
        await tx.insert(outbox).values({ dueId: due.id, slotAt: slot.at, actionId: randomUUID(), availableAt: slot.at })
          .onDuplicateKeyUpdate({ set: { id: sql`${outbox.id}` } });
      }
    });
  }
}
