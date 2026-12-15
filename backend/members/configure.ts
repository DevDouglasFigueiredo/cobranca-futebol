// Operator-only entry point. Read Pix settings from stdin, keeping them out of shell history.
import { readFileSync } from 'node:fs';
import { openDatabase } from '../db/connection.js';
import { MembershipService } from './service.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL ausente.');
const { db, pool } = openDatabase(process.env.DATABASE_URL);
try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  await new MembershipService(db).configure(input, 'operador-local');
  console.log('Configuração salva.');
} catch {
  console.error('Falha ao configurar. Confira os campos, o início da operação e a conexão.');
  process.exitCode = 1;
} finally { await pool.end(); }
