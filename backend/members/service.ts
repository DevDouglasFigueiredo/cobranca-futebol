import { and, asc, eq, isNull, lt, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../db/connection.js';
import { dues, members, operation, outbox, pixAudit, reviewRequests } from '../db/schema.js';
import { dueDate, monthAt, nextMonth, validMonth } from './calendar.js';
import { memberInput, MemberInputError, settingsInput } from './input.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type State = typeof operation.$inferSelect;

export class MembershipService {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  private async generate(tx: Tx, state: State, current: string) {
    if (!state.settings) return;
    const settings = state.settings;
    const players = await tx.select().from(members).orderBy(asc(members.id));
    let generated = false;
    for (let month = settings.startMonth; month <= current; month = nextMonth(month)) {
      const rate = settings.rates.filter(r => r.month <= month).at(-1);
      if (!rate) throw new Error('Histórico de configuração ausente.');
      for (const player of players) {
        if (player.startMonth > month || (player.endMonth && player.endMonth <= month)) continue;
        const name = player.names.filter(n => n.month <= month).at(-1)?.name;
        if (!name) throw new Error('Histórico de nome ausente.');
        await tx.insert(dues).values({
          memberId: player.id, month, name, position: player.id,
          amountCents: rate.amountCents, dueDate: dueDate(month, rate.dueDay),
        }).onDuplicateKeyUpdate({ set: { id: sql`${dues.id}` } });
        generated = true;
      }
    }
    await tx.update(dues).set({ status: 'encerrada sem pagamento' })
      .where(and(lt(dues.month, current), eq(dues.status, 'pendente')));
    if (generated && !state.startLocked) {
      state.startLocked = 1;
      await tx.update(operation).set({ startLocked: 1 }).where(eq(operation.id, 1));
    }
  }

  private async change(work: (tx: Tx, state: State, month: string) => Promise<void>) {
    await this.db.transaction(async tx => {
      const [state] = await tx.select().from(operation).where(eq(operation.id, 1)).for('update');
      if (!state) throw new Error('Migração da operação não aplicada.');
      const month = monthAt(this.now());
      await this.generate(tx, state, month);
      await work(tx, state, month);
      await this.generate(tx, state, month);
    });
  }

  async recover() { await this.change(async () => {}); }

  async configure(body: Record<string, unknown>, actor: string) {
    const input = settingsInput(body);
    await this.change(async (tx, state, month) => {
      const old = state.settings;
      if (!old || old.startMonth !== input.startMonth) {
        if (state.startLocked) throw new MemberInputError('O início fica fixo após a primeira mensalidade.');
        if (input.startMonth < month) throw new MemberInputError('Escolha o mês atual ou futuro para iniciar.');
      }
      let rates = old?.rates ?? [];
      if (!old || old.startMonth !== input.startMonth) {
        rates = [{ month: input.startMonth, amountCents: input.amountCents, dueDay: input.dueDay }];
      } else if (old.amountCents !== input.amountCents || old.dueDay !== input.dueDay) {
        const effective = input.startMonth > month ? input.startMonth : nextMonth(month);
        rates = rates.filter(r => r.month < effective);
        rates.push({ month: effective, amountCents: input.amountCents, dueDay: input.dueDay });
      }
      if (!old || old.pixKey !== input.pixKey) {
        await tx.insert(pixAudit).values({ actor, at: this.now(), previous: old?.pixKey ?? null, current: input.pixKey });
      }
      state.settings = { ...input, rates };
      await tx.update(operation).set({ settings: state.settings }).where(eq(operation.id, 1));
    });
  }

  async add(body: Record<string, unknown>) {
    const input = memberInput(body);
    await this.change(async (tx, state, month) => {
      const selected = body.includeCurrent === 'on' ? month : nextMonth(month);
      const startMonth = state.settings && state.settings.startMonth > selected ? state.settings.startMonth : selected;
      if (body.responsible === 'on') {
        const [existing] = await tx.select().from(members).where(eq(members.responsible, 1));
        if (existing) throw new MemberInputError('O responsável já está identificado no cadastro.');
      }
      await tx.insert(members).values({
        ...input, startMonth,
        names: [{ month: startMonth, name: input.name }], responsible: body.responsible === 'on' ? 1 : null,
      });
    });
  }

  async edit(id: number, body: Record<string, unknown>) {
    const input = memberInput(body);
    await this.change(async (tx, _state, month) => {
      const [player] = await tx.select().from(members).where(eq(members.id, id));
      if (!player || player.endMonth) throw new MemberInputError('Mensalista não encontrado.');
      if (body.responsible === 'on') {
        const [existing] = await tx.select().from(members).where(eq(members.responsible, 1));
        if (existing && existing.id !== id) throw new MemberInputError('O responsável já está identificado no cadastro.');
      }
      const effective = player.startMonth > month ? player.startMonth : nextMonth(month);
      const names = player.names.filter(n => n.month < effective);
      names.push({ month: effective, name: input.name });
      await tx.update(members).set({ ...input, names, responsible: body.responsible === 'on' ? 1 : player.responsible,
        phoneVersion: player.phoneVersion + (input.phone !== player.phone ? 1 : 0) }).where(eq(members.id, id));
      if (player.responsible === 1 && input.phone !== player.phone) {
        const pending = await tx.select().from(reviewRequests).where(eq(reviewRequests.status, 'pending'));
        for (const request of pending) {
          const version = request.noticeVersion + 1;
          await tx.update(reviewRequests).set({ noticeVersion: version,
            confirmActionId: randomUUID(), rejectActionId: randomUUID() }).where(eq(reviewRequests.id, request.id));
          await tx.update(outbox).set({ state: 'superseded' }).where(and(eq(outbox.reviewRequestId, request.id),
            eq(outbox.reviewRecipient, 'responsible'), eq(outbox.state, 'pending')));
          await tx.insert(outbox).values({ reviewRequestId: request.id, reviewRecipient: 'responsible',
            reviewNoticeVersion: version, availableAt: this.now() });
        }
      }
    });
  }

  async deactivate(id: number) {
    await this.change(async (tx, _state, month) => {
      const [player] = await tx.select().from(members).where(eq(members.id, id));
      if (!player) throw new MemberInputError('Mensalista não encontrado.');
      if (!player.endMonth) await tx.update(members).set({ endMonth: nextMonth(month) }).where(eq(members.id, id));
    });
  }

  async setChargePause(id: number, paused: boolean) {
    await this.change(async tx => {
      const [player] = await tx.select().from(members).where(eq(members.id, id));
      if (!player || player.endMonth) throw new MemberInputError('Mensalista não encontrado.');
      if (Boolean(player.chargesPaused) === paused) return;
      await tx.update(members).set({ chargesPaused: paused ? 1 : 0,
        ...(paused ? {} : { chargesResumedAt: this.now() }) }).where(eq(members.id, id));
    });
  }

  // This is also the source of eligible contacts for scheduled WhatsApp charges.
  async activeContacts() {
    return this.db.select({ id: members.id, name: members.name, phone: members.phone, email: members.email,
      chargesPaused: members.chargesPaused })
      .from(members).where(isNull(members.endMonth)).orderBy(asc(members.id));
  }

}
