// Generates one image: node tools/art.mjs <out.png> <size> <transparent|opaque> <prompt> [refImage]
import { readFileSync, writeFileSync } from 'node:fs';
const [out, size, background, prompt, ref] = process.argv.slice(2);
const model = process.env.IMG_MODEL || 'gpt-image-2.6-sunburst';
const H = { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` };
let r;
if (ref) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ model, prompt, size, background, output_format: 'png' })) f.append(k, v);
  f.append('image[]', new Blob([readFileSync(ref)], { type: 'image/png' }), 'ref.png');
  r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: H, body: f });
} else r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, size, background, output_format: 'png' }) });
const j = await r.json();
if (!r.ok) { console.error(out, r.status, JSON.stringify(j).slice(0, 400)); process.exit(1); }
writeFileSync(out, Buffer.from(j.data[0].b64_json, 'base64')); console.log(out, 'ok', JSON.stringify(j.usage ?? {}).slice(0, 200));
