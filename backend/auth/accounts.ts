import { eq, sql } from 'drizzle-orm';
import type { Database } from '../db/connection.js';
import { accounts } from '../db/schema.js';
import { AccountInputError, hashPassword, normalizeEmail, verifyPassword } from './password.js';

export class AccountService {
  constructor(private readonly db: Database) {}

  async current() {
    const [account] = await this.db.select().from(accounts).where(eq(accounts.id, 1));
    return account;
  }

  async provision(emailInput: string, password: string): Promise<void> {
    const email = normalizeEmail(emailInput);
    const passwordHash = await hashPassword(password);
    try {
      await this.db.insert(accounts).values({ id: 1, email, passwordHash });
    } catch (error) {
      if (await this.current()) throw new AccountInputError('Conta já provisionada. Use o comando de recuperação.');
      throw error;
    }
  }

  async recover(emailInput: string, password: string): Promise<void> {
    const email = normalizeEmail(emailInput);
    const passwordHash = await hashPassword(password);
    const [result] = await this.db.update(accounts)
      .set({ passwordHash, version: sql`${accounts.version} + 1` })
      .where(eq(accounts.email, email));
    if (result.affectedRows !== 1) throw new AccountInputError('Conta não encontrada.');
  }

  async authenticate(emailInput: string, password: string, dummyHash: string) {
    let email: string;
    try { email = normalizeEmail(emailInput); } catch { email = ''; }
    const account = await this.current();
    // Mesmo custo de hash para conta inexistente e credenciais incorretas.
    const matches = await verifyPassword(account?.passwordHash ?? dummyHash, password);
    return account && account.email === email && matches ? account : undefined;
  }
}
