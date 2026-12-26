import { createApi, memoryStore } from '../server/api.js';
const api = createApi({ env: { ...process.env, INVITE_CODE: 'x', DAILY_BUDGET_USD: 50 }, store: memoryStore() });
export const post = async (route, body) => { const r = await api(new Request(`http://x/api/${route}`, { method: 'POST', body: JSON.stringify({ code: 'x', ...body }) })); const j = await r.json(); if (!r.ok) throw new Error(`${route} ${r.status} ${j.error}`); return j; };
if (process.argv[1].endsWith('night.mjs')) { const t = Date.now(); const { night, usage } = await post('night', { number: Number(process.argv[2] ?? 1), memory: { id: 'probe', past: [] } }); console.log(Date.now() - t, 'ms', usage.output_tokens, 'tokens'); console.log(JSON.stringify(night, null, 1)); }
