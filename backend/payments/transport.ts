import type { Transport } from './outbox.js';

// The proof environment is opt-in and restricted to explicitly listed test contacts.
export function proofTransport(env: NodeJS.ProcessEnv): { send: Transport; group: string } {
  if (env.REAL_SENDS_ENABLED === 'false') return { group: 'grupo-simulado', send: async () => ({ result: 'simulated' }) };
  const { EVO_PROOF_URL: url, EVO_PROOF_INSTANCE: instance, EVO_PROOF_KEY: key, EVO_PROOF_GROUP: group } = env;
  const contacts = (env.EVO_PROOF_CONTACTS ?? '').split(',').map(s => s.trim());
  if (env.REAL_SENDS_ENABLED !== 'true' || !url || !/^https?:\/\//.test(url) || !instance || !key ||
      !group || !/^[0-9-]+@g\.us$/.test(group) || !contacts.every(p => /^[1-9]\d{7,14}$/.test(p))) {
    throw new Error('Envios reais exigem instância, grupo e contatos explícitos da prova.');
  }
  const allowed = new Set([...contacts, group]);
  return { group, send: async (number, text, action) => {
    if (!allowed.has(number)) return { result: 'permanent' };
    const actions = action ? (Array.isArray(action) ? action : [action]) : [];
    try {
      const response = await fetch(url.replace(/\/$/, '') + '/message/' + (actions.length ? 'sendButtons' : 'sendText') + '/' + encodeURIComponent(instance), {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
        headers: { apikey: key, 'content-type': 'application/json' },
        body: JSON.stringify(actions.length ? { number, title: text,
          buttons: actions.map(item => ({ type: 'reply', displayText: item.label, id: item.id })) } : { number, text }),
      });
      if ([400, 401, 403, 404].includes(response.status)) return { result: 'permanent' };
      if (!response.ok) return { result: 'uncertain' };
      const data = await response.json() as { key?: { id?: string } };
      return typeof data.key?.id === 'string' && data.key.id.length > 0 && data.key.id.length <= 255
        ? { result: 'accepted', messageId: data.key.id } : { result: 'uncertain' };
    } catch (error) {
      const code = (error as { cause?: { code?: string } }).cause?.code;
      return { result: code && ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(code) ? 'transient' : 'uncertain' };
    }
  } };
}
