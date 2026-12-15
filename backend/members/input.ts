import { cents, validMonth } from './calendar.js';

export class MemberInputError extends Error {
  readonly statusCode = 400;
}

function text(value: unknown, label: string, maximum: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) {
    throw new MemberInputError(`${label} deve conter de 1 a ${maximum} caracteres.`);
  }
  return value.trim();
}

export function memberInput(body: Record<string, unknown>) {
  const name = text(body.name, 'Nome', 100);
  const phone = text(body.phone, 'WhatsApp', 40).replace(/[ ()-]/g, '').replace(/^\+/, '');
  if (!/^[1-9]\d{7,14}$/.test(phone)) {
    throw new MemberInputError('Informe WhatsApp com DDI, DDD e número, até 15 dígitos.');
  }
  const email = body.email === undefined || body.email === '' ? null : text(body.email, 'E-mail', 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new MemberInputError('Informe um e-mail válido.');
  return { name, phone, email };
}

export function settingsInput(body: Record<string, unknown>) {
  try {
    const startMonth = validMonth(text(body.startMonth, 'Competência inicial', 7));
    const amountCents = cents(text(body.amount, 'Valor', 10));
    const rawDay = text(body.dueDay, 'Dia do vencimento', 2);
    if (!/^\d{1,2}$/.test(rawDay) || Number(rawDay) < 1 || Number(rawDay) > 31) {
      throw new MemberInputError('Vencimento deve ser entre 1 e 31.');
    }
    return {
      startMonth, amountCents, dueDay: Number(rawDay),
      pixKey: text(body.pixKey, 'Chave Pix', 140),
      receiver: text(body.receiver, 'Recebedor', 100),
    };
  } catch (error) {
    if (error instanceof MemberInputError) throw error;
    throw new MemberInputError(error instanceof Error ? error.message : 'Configuração inválida.');
  }
}
