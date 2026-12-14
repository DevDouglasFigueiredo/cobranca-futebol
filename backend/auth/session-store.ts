import { and, eq, gt, lte } from 'drizzle-orm';
import type { Session } from 'fastify';
import type { SessionStore } from '@fastify/session';
import type { Database } from '../db/connection.js';
import { sessions } from '../db/schema.js';

declare module 'fastify' {
  interface Session {
    accountVersion?: number;
    validUntil?: number;
    __fastifySessionMetadata?: { generation: string };
  }
}

type Done = (error?: Error) => void;
export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

export class MysqlSessionStore implements SessionStore {
  constructor(private readonly db: Database, private readonly now: () => number = Date.now) {}

  private values(id: string, session: Session) {
    return {
      id,
      generation: session.__fastifySessionMetadata?.generation ?? id,
      data: JSON.parse(JSON.stringify(session)) as Record<string, unknown>,
      expiresAt: session.validUntil ?? new Date(session.cookie.expires!).getTime(),
    };
  }

  set(id: string, session: Session, done: Done): void {
    this.db.insert(sessions).values(this.values(id, session)).then(() => done(), done);
  }

  get(id: string, done: (error: Error | null, session?: Session) => void): void {
    this.db.select().from(sessions)
      .where(and(eq(sessions.id, id), gt(sessions.expiresAt, this.now())))
      .then(([row]) => done(null, row?.data as unknown as Session | undefined), done);
  }

  compareAndSet(id: string, expectedGeneration: string, session: Session, done: Done): void {
    this.db.update(sessions).set(this.values(id, session))
      .where(and(eq(sessions.id, id), eq(sessions.generation, expectedGeneration), gt(sessions.expiresAt, this.now())))
      .then(([result]) => {
        if (result.affectedRows !== 1) {
          done(Object.assign(new Error('Sessão encerrada ou substituída.'), { code: 'ENOENT' }));
        } else done();
      }, done);
  }

  destroy(id: string, done: Done): void {
    this.db.delete(sessions).where(eq(sessions.id, id)).then(() => done(), done);
  }

  async removeExpired(): Promise<void> {
    await this.db.delete(sessions).where(lte(sessions.expiresAt, this.now()));
  }
}
