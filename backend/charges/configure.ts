// Operator-only entry point. Schedule configuration is read from stdin.
import { readFileSync } from 'node:fs';
import { openDatabase } from '../db/connection.js';
import { ChargeScheduler } from './schedule.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL ausente.');
const { db, pool } = openDatabase(process.env.DATABASE_URL);
try {
  await new ChargeScheduler(db).configure(JSON.parse(readFileSync(0, 'utf8')));
  console.log('Agenda salva.');
} catch {
  console.error('Falha ao configurar agenda. Informe listas standard e overdue com horários HH:MM.');
  process.exitCode = 1;
} finally { await pool.end(); }
