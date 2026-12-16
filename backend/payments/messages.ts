export type Line = { month: string; amountCents: number };
export const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const total = (lines: readonly Line[]) => lines.reduce((sum, line) => sum + line.amountCents, 0);
export const payable = (status: string) => ['pendente', 'aguardando conferência'].includes(status);
export function receiptText(lines: Line[]) {
  return ['Pagamento confirmado', ...lines.map(l => l.month + ' · ' + money(l.amountCents)),
    'Total recebido: ' + money(total(lines))].join('\n');
}
export function chargeText(month: string, due: { name: string; amountCents: number; dueDate: string }, settings: { pixKey: string; receiver: string }) {
  return ['Olá, ' + due.name + '!', 'Mensalidade · ' + month, 'Valor: ' + money(due.amountCents),
    'Vencimento: ' + due.dueDate, 'Pix: ' + settings.pixKey, 'Recebedor: ' + settings.receiver].join('\n');
}
export function reportReceivedText(month: string) {
  return `Aviso de pagamento da mensalidade ${month} recebido. Aguarde a conferência do responsável.`;
}
export function reportRejectedText(month: string, historical: boolean) {
  return `Recebimento da mensalidade ${month} não localizado. Confira os dados ou fale com o responsável.\n` +
    (historical ? 'Mensalidade encerrada sem pagamento; não haverá nova cobrança.' : 'Mensalidade voltou a pendente.');
}
export function reviewRequestText(due: { name: string; month: string; amountCents: number }) {
  return `Conferir pagamento informado\nJogador: ${due.name}\nCompetência: ${due.month}\nValor: ${money(due.amountCents)}`;
}
export function reminderText(rows: { name: string; month: string }[]) {
  return ['Conferências aguardando há pelo menos 24 horas:',
    ...rows.map(row => `${row.name} · ${row.month}`)].join('\n');
}
export function listText(month: string, rows: (Line & { name: string; status: string })[]) {
  const valid = rows.filter(r => r.status !== 'cancelado');
  const paid = valid.filter(r => r.status === 'pago');
  const open = valid.filter(r => r.status === 'pendente' || r.status === 'aguardando conferência');
  return ['Mensalidades · ' + month, 'Mensalidade: ' + money(rows[0]!.amountCents),
    ...rows.map(r => r.name + ' · ' + (r.status === 'pago' ? 'Pago' : r.status === 'cancelado' ? 'Cancelado' :
      r.status === 'encerrada sem pagamento' ? 'Encerrada sem pagamento' : 'Em aberto')),
    'Confirmados: ' + paid.length + '/' + valid.length, 'Recebido: ' + money(total(paid)),
    'Em aberto: ' + money(total(open))].join('\n');
}
