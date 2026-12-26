import { getStore } from '@netlify/blobs';

// The day's spending is kept in one record. Conditional writes stop two visitors spending the same money.
export const store = {
  async reserve(day, usd, cap) {
    const s = getStore({ name: 'spend', consistency: 'strong' });
    for (let i = 0; i < 6; i++) {
      const now = await s.getWithMetadata(day, { type: 'json' }); const spent = Number(now?.data?.usd) || 0;
      if (spent + usd > cap) return false;
      const { modified } = await s.setJSON(day, { usd: Math.max(0, Math.round((spent + usd) * 1000) / 1000) }, now ? { onlyIfMatch: now.etag } : { onlyIfNew: true });
      if (modified) return true; await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    return false; // if we cannot count it, we do not spend it
  },
  async opened(id, at, mine) { await getStore({ name: 'calls', consistency: 'strong' }).setJSON(id, { at, mine }); },
  /** When this call began, told to one asker only, so its minutes cannot be handed back twice. */
  async closed(id) {
    const s = getStore({ name: 'calls', consistency: 'strong' }), was = await s.getWithMetadata(id, { type: 'json' }); if (!was?.data?.at) return null;
    const { modified } = await s.setJSON(id, { over: true }, { onlyIfMatch: was.etag }); if (!modified) return null; await s.delete(id); return was.data;
  },
  async open() { const s = getStore({ name: 'calls', consistency: 'strong' }), { blobs } = await s.list(); return (await Promise.all(blobs.slice(0, 60).map(async ({ key }) => ({ id: key, at: (await s.get(key, { type: 'json' }))?.at })))).filter((c) => c.at); },
};
