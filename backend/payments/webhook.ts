type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : null;
}

export type PaymentClick = { instance: string; messageId: string; actionId: string; phone: string };

// The RC2 proof returned templateButtonReplyMessage.selectedId. A private LID
// needs its phone JID in remoteJidAlt before it can identify a member.
export function parsePaymentClick(payload: unknown): PaymentClick | null {
  const event = record(payload);
  if (event?.event !== 'messages.upsert' || typeof event.instance !== 'string') return null;
  const data = record(event.data);
  const key = record(data?.key);
  const message = record(data?.message);
  const reply = record(message?.templateButtonReplyMessage);
  if (!key || key.fromMe !== false || typeof key.id !== 'string' || key.id.length < 1 || key.id.length > 255 ||
      typeof key.remoteJid !== 'string' || key.remoteJid.endsWith('@g.us') || key.participant || !reply ||
      typeof reply.selectedId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reply.selectedId)) return null;
  const phoneJids = [key.remoteJid, key.remoteJidAlt].filter((jid): jid is string =>
    typeof jid === 'string' && /^[1-9]\d{7,14}@s\.whatsapp\.net$/.test(jid));
  const phones = new Set(phoneJids.map(jid => jid.split('@')[0]!));
  if (phones.size !== 1) return null;
  return { instance: event.instance, messageId: key.id, actionId: reply.selectedId, phone: [...phones][0]! };
}
