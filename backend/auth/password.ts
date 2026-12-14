import argon2 from 'argon2';

export class AccountInputError extends Error {}

export function normalizeEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AccountInputError('Informe um e-mail válido.');
  }
  return email;
}

export function validateNewPassword(password: string): void {
  const length = [...password].length;
  if (length < 15 || length > 128) {
    throw new AccountInputError('A senha deve conter entre 15 e 128 caracteres.');
  }
}

export async function hashPassword(password: string): Promise<string> {
  validateNewPassword(password);
  return argon2.hash(password, {
    type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if ([...password].length > 128) return false;
  return argon2.verify(hash, password);
}
