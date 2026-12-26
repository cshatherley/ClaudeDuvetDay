import { getStore } from '@netlify/blobs';
import { createApi } from '../../server/api.js';

// The day's spending is kept in one record. Conditional writes stop two visitors spending the same money.
const store = {
  async reserve(day, usd, cap) {
    const s = getStore({ name: 'spend', consistency: 'strong' });
    for (let i = 0; i < 6; i++) {
      const now = await s.getWithMetadata(day, { type: 'json' }); const spent = Number(now?.data?.usd) || 0;
      if (spent + usd > cap) return false;
      const { modified } = await s.setJSON(day, { usd: Math.round((spent + usd) * 1000) / 1000 }, now ? { onlyIfMatch: now.etag } : { onlyIfNew: true });
      if (modified) return true; await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    return false; // if we cannot count it, we do not spend it
  },
};
export default createApi({ env: process.env, store });
export const config = { path: '/api/*' };
