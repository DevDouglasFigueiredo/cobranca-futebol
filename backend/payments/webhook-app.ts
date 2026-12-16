import Fastify from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import type { Database } from '../db/connection.js';
import { PaymentReportService } from './report.js';
import { ReviewDecisionService } from './decision.js';
import { parsePaymentClick } from './webhook.js';

export function buildWebhookApp(options: { db: Database; instance: string; secret: string; now?: () => number }) {
  const app = Fastify({ bodyLimit: 65536, logger: false });
  const report = new PaymentReportService(options.db, options.now);
  const decision = new ReviewDecisionService(options.db, options.now);
  const expected = Buffer.from(options.secret);
  app.post('/webhooks/evolution', async (request, reply) => {
    const received = request.headers['x-webhook-secret'];
    const actual = typeof received === 'string' ? Buffer.from(received) : Buffer.alloc(0);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return reply.code(401).send();
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) ||
        (body as Record<string, unknown>).instance !== options.instance) return reply.code(403).send();
    const click = parsePaymentClick(body);
    if (click && !(await report.accept(click))) await decision.accept(click);
    return reply.code(200).send();
  });
  return app;
}
