// Operator-only command. Enqueue a list; the worker rechecks its current position before sending.
import { openDatabase } from '../db/connection.js';
import { ListResendService, resendMonth } from './resend.js';
import { monthAt } from '../members/calendar.js';

if (process.argv.length !== 3) {
  console.error('Uso: npm run list:resend -- AAAA-MM');
  process.exitCode = 1;
} else {
  try {
    resendMonth(process.argv[2], monthAt(Date.now()));
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL ausente.');
    const { db, pool } = openDatabase(process.env.DATABASE_URL);
    try {
      const id = await new ListResendService(db).request(process.argv[2]);
      console.log(`Lista enfileirada. Tarefa ${id}.`);
    } finally { await pool.end(); }
  } catch (error) {
    console.error(error instanceof Error && ['Competência inválida.', 'Não é possível publicar competência futura.',
      'Competência sem mensalidades.'].includes(error.message) ? error.message : 'Falha ao enfileirar lista. Confira a competência e o banco.');
    process.exitCode = 1;
  }
}
