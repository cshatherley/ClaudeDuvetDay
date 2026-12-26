// Visual check with a saved night and a stand-in for the voice line.
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const night = JSON.parse(readFileSync('.cache/night.json')); const phone = process.argv[2] === 'phone';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1120, height: 700 } });
p.on('pageerror', (e) => console.log('ERROR', e.stack.slice(0, 400))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 250)));
await p.route('**/api/*', (r) => { const n = r.request().url().split('/').pop(); if (n === 'talk') return r.fulfill({ status: 502, json: { error: 'no line in test' } }); return r.fulfill({ json: { enter: { ok: true }, night: { night }, turn: { turn: {} }, dawn: { dawn: { title: 'The Wrong Plumber', summary: 's', card_from: 'maureen', card: 'Said he was a plumber. Hands like a pianist. Fixed nothing, listened to everything, and left with my good towel. I hope he brings it back himself.', diaries: [] } } }[n] ?? {} }); });
const shot = (n) => p.screenshot({ path: `.cache/shots/${phone ? 'phone-' : ''}${n}.png` });
await p.goto('http://127.0.0.1:5199/?key=marlin'); await p.waitForTimeout(1200); await shot('title'); await p.click('#type'); await p.waitForFunction(() => window.__late.state === 'play', null, { timeout: 30000 }); await p.waitForTimeout(3500);
const at = (x, z, yaw, pitch = 0) => p.evaluate(([x, z, yaw, pitch]) => { const g = window.__late.game; g.cool = 1e12; Object.assign(g, { x, z, yaw, pitch }); }, [x, z, yaw, pitch]);
await at(0, 7.9, 0); await p.waitForTimeout(700); await shot('lobby'); if (!phone) { await at(-2.6, 4.9, 0); await p.waitForTimeout(700); await shot('maureen'); }
const doors = await p.evaluate(() => window.__late.hotel.doors.map((d) => ({ ...d.out, locked: d.room.locked, id: d.room.id })));
await at(0, -1.2, 0); await p.waitForTimeout(600); await shot('corridor'); await at(doors[0].x, doors[0].z, doors[0].yaw); await p.waitForTimeout(600); await shot('door');
for (const d of doors) { await p.evaluate((d) => { const L = window.__late; L.hotel.show(d.id); Object.assign(L.game, { x: 0, z: 2.9, yaw: 0, pitch: -0.05 }); }, d); await p.waitForTimeout(700); await shot(d.id); if (phone) break; }
console.log('frame ms', await p.evaluate(() => new Promise((r) => { let n = 0, t = performance.now(); const f = () => (++n > 15 ? r(Math.round((performance.now() - t) / 15)) : requestAnimationFrame(f)); f(); })));
await p.evaluate(() => window.__late.dawn()); await p.waitForSelector('#card:not([hidden])', { timeout: 20000 }); await p.waitForTimeout(1300); await shot('dawn'); await b.close();
