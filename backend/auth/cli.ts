import { emitKeypressEvents, createInterface } from 'node:readline';
import { stdin, stdout, stderr } from 'node:process';
import { openDatabase } from '../db/connection.js';
import { AccountService } from './accounts.js';
import { AccountInputError } from './password.js';

async function hiddenPassword(prompt: string): Promise<string> {
  stderr.write(prompt);
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error?: Error) => {
      stdin.off('keypress', keypress);
      stdin.setRawMode(false);
      stdin.pause();
      stderr.write('\n');
      if (error) reject(error); else resolve(value);
    };
    const keypress = (character: string | undefined, key: { name?: string; ctrl?: boolean; meta?: boolean }) => {
      if (key.ctrl && (key.name === 'c' || key.name === 'd')) finish(new AccountInputError('Operação cancelada.'));
      else if (key.name === 'return' || key.name === 'enter') finish();
      else if (key.name === 'backspace') value = [...value].slice(0, -1).join('');
      else if (character && !key.ctrl && !key.meta && !character.includes('\u001b')) value += character;
    };
    stdin.on('keypress', keypress);
  });
}

async function main() {
  const command = process.argv[2];
  if (process.argv.length !== 3 || !['provision', 'recover'].includes(command ?? '')) {
    throw new AccountInputError('Use: npm run account -- provision|recover (sem credenciais nos argumentos).');
  }
  if (!stdin.isTTY || !stdout.isTTY) throw new AccountInputError('Execute em terminal interativo com -it.');
  if (!process.env.DATABASE_URL) throw new AccountInputError('DATABASE_URL ausente.');
  const readline = createInterface({ input: stdin, output: stdout });
  const email = await new Promise<string>((resolve) => readline.question('E-mail da conta: ', resolve));
  readline.close();
  const password = await hiddenPassword('Nova senha (6 a 18 caracteres, ao menos uma maiúscula e um número; entrada oculta): ');
  const confirmation = await hiddenPassword('Repita a senha: ');
  if (password !== confirmation) throw new AccountInputError('As senhas não coincidem.');
  const { db, pool } = openDatabase(process.env.DATABASE_URL);
  try {
    const accounts = new AccountService(db);
    if (command === 'provision') await accounts.provision(email, password);
    else await accounts.recover(email, password);
    console.log(command === 'provision' ? 'Conta provisionada.' : 'Senha recuperada. Todas as sessões anteriores foram invalidadas.');
  } finally {
    await pool.end();
  }
}
try { await main(); } catch (error) {
  // Erros de infraestrutura não devem imprimir URLs ou credenciais.
  const message = error instanceof AccountInputError ? error.message : 'Falha administrativa. Confira a configuração e o banco.';
  stderr.write(`${message}\n`);
  process.exitCode = 1;
}
