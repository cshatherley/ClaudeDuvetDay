// Writes candidate first nights for a person to choose from. Costs about 2c each. node tools/firsts.mjs [how many] > .cache/firsts.json
import { makeNight } from '../server/api.js';
const n = Number(process.argv[2] ?? 14), out = [];
await Promise.all(Array.from({ length: n }, async (_, i) => { try { out[i] = (await makeNight({ memory: { id: `first${process.argv[3] ?? ''}${i}`, past: [] }, number: 1, seed: `first${i}` }, process.env.OPENAI_API_KEY)).night; } catch (e) { console.error(i, e.message); } }));
console.log(JSON.stringify(out.filter(Boolean)));
