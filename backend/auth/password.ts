import argon2 from 'argon2';

export class AccountInputError extends Error {}
export const PASSWORD_POLICY_MESSAGE = 'A senha deve conter de 6 a 18 caracteres, pelo menos uma letra maiúscula e um número.';

export function normalizeEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AccountInputError('Informe um e-mail válido.');
  }
  return email;
}

export function validateNewPassword(password: string): void {
  const length = [...password].length;
  if (length < 6 || length > 18 || !/\p{Lu}/u.test(password) || !/[0-9]/.test(password)) {
    throw new AccountInputError(PASSWORD_POLICY_MESSAGE);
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
