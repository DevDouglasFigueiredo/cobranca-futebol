import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { dues, members, operation, pixAudit } from '../db/schema.js';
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
      if (!state.settings) throw new MemberInputError('Configure o início da operação primeiro.');
      const selected = input.includeCurrent ? month : nextMonth(month);
      const startMonth = selected > state.settings.startMonth ? selected : state.settings.startMonth;
      if (body.responsible === 'on') {
        const [existing] = await tx.select().from(members).where(eq(members.responsible, 1));
        if (existing) throw new MemberInputError('O responsável já está identificado no cadastro.');
      }
      await tx.insert(members).values({
        name: input.name, phone: input.phone, startMonth,
        names: [{ month: startMonth, name: input.name }], responsible: body.responsible === 'on' ? 1 : null,
      });
    });
  }

  async edit(id: number, body: Record<string, unknown>) {
    const input = memberInput(body);
    await this.change(async (tx, _state, month) => {
      const [player] = await tx.select().from(members).where(eq(members.id, id));
      if (!player) throw new MemberInputError('Mensalista não encontrado.');
      if (body.responsible === 'on') {
        const [existing] = await tx.select().from(members).where(eq(members.responsible, 1));
        if (existing && existing.id !== id) throw new MemberInputError('O responsável já está identificado no cadastro.');
      }
      const effective = player.startMonth > month ? player.startMonth : nextMonth(month);
      const names = player.names.filter(n => n.month < effective);
      names.push({ month: effective, name: input.name });
      await tx.update(members).set({ name: input.name, phone: input.phone, names, responsible: body.responsible === 'on' ? 1 : null }).where(eq(members.id, id));
    });
  }

  async deactivate(id: number) {
    await this.change(async (tx, _state, month) => {
      const [player] = await tx.select().from(members).where(eq(members.id, id));
      if (!player) throw new MemberInputError('Mensalista não encontrado.');
      if (!player.endMonth) await tx.update(members).set({ endMonth: nextMonth(month) }).where(eq(members.id, id));
    });
  }

  async panel(selectedMonth?: string) {
    const month = validMonth(selectedMonth ?? monthAt(this.now()));
    const [state] = await this.db.select().from(operation).where(eq(operation.id, 1));
    return {
      month, currentMonth: monthAt(this.now()), settings: state?.settings ?? null,
      startLocked: Boolean(state?.startLocked),
      members: await this.db.select().from(members).orderBy(asc(members.id)),
      dues: await this.db.select().from(dues).where(eq(dues.month, month)).orderBy(asc(dues.position)),
    };
  }
}
