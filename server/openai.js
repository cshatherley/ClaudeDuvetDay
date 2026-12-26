const BASE = 'https://api.openai.com/v1';
export const MODELS = { live: 'gpt-live-1.1', director: 'gpt-6.2-sol', image: 'gpt-image-2.6-sunburst' }; // live is pinned on purpose: do not move to 1.2
export class UpstreamError extends Error { constructor(status, message) { super(message); this.status = status; } }
export async function call(path, body, { key, timeout = 45000 }) {
  let r; try { r = await fetch(BASE + path, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) }); }
  catch (e) { throw new UpstreamError(504, e.name === 'TimeoutError' ? 'timed out' : 'could not connect'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new UpstreamError(r.status, j?.error?.message ?? 'upstream error'), { refused: true }); // refused outright, so nothing was bought
  return j;
}
export async function json({ instructions, input, schema, name, key, effort = 'low', timeout }) {
  const r = await call('/responses', { model: MODELS.director, instructions, input, store: false, reasoning: { effort }, text: { format: { type: 'json_schema', name, strict: true, schema } } }, { key, timeout });
  const text = (r.output ?? []).filter((o) => o.type === 'message').flatMap((o) => o.content).find((c) => c.type === 'output_text')?.text; if (!text) throw new UpstreamError(502, 'no answer');
  return { data: JSON.parse(text), usage: r.usage };
}
