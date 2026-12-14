export function monthAt(time: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).formatToParts(time);
  return `${parts.find(p => p.type === 'year')!.value}-${parts.find(p => p.type === 'month')!.value}`;
}
export function validMonth(value: string): string {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || value < '2000-01' || value > '9998-12') throw new Error('Competência inválida.');
  return value;
}
export function nextMonth(value: string): string {
  validMonth(value);
  const [year, month] = value.split('-').map(Number) as [number, number];
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
}
export function dueDate(month: string, day: number): string {
  validMonth(month);
  if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error('Vencimento deve ser entre 1 e 31.');
  const [year, number] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
export function cents(value: string): number {
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) throw new Error('Informe valor positivo com até duas casas decimais.');
  const amount = Math.round(Number(value.replace(',', '.')) * 100);
  if (amount <= 0) throw new Error('Valor deve ser positivo.');
  return amount;
}
