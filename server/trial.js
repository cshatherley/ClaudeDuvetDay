// How the residents talk: Fish Live 3 listens and speaks, Claude writes what is said. The bare trial page comes this way too. The first pair of voices is still in api.js, for ?voices=gpt.
import Anthropic from '@anthropic-ai/sdk';
import { createHash, timingSafeEqual } from 'node:crypto';
import { castOf, liveSession, pay } from './api.js'; import { CAST } from './cast.js'; import { nameOf } from '../shared/world.js';
import { FIRSTS } from './firsts.js';

export const VOICES = ['80e54c1f74d84bd7a614e826abf8b817', '950a731d548248cc95a0e64b18761de1', '57408cca2e954016be78a255c44031dc', 'c763360a16544385a82701fa34d08af7'];
/** One voice for each resident, then one for each kind of caller, under the names the game already gives them. */
export const RESIDENTS = { maureen: VOICES[0], desmond: '9b0f90f9184543aa945e628dc188c3ba', nerys: '39801cbd90c344b8bf8b63ce5084f289', colin: 'f3009c23142a4939ae8712a3f9c610d1', bev: 'e51abfca0e254a69b8b868f66c60b8fe', kit: '0b17f566c69540efbcbb92a24db8084f', dot: '0f181c4fe7974d6cba7bf368d7809121', priya: '68eb5b69185144b38d010844aa6088dc', samir: 'ce5af121e17e42bba1f5690ec9b08f25', winnie: '69aa6d2236e54f3882280e5d16b725de' };
export const CALLERS = { beacon: 'e66ea587a1644889856c3ee7433401e2', gleam: 'c5ca663809ef47fba920f78ca98b8af2', meridian: '14a63f4de86549fca5cf42c6546964ee', quartz: 'c4d9bae4777344b9b08ae0fca32d19fc', aabha: '799dde7626d54a528449b37560f3a8e0', stone: '5e6338269d254f8ca683eec705be2107', vesper: '07cb46f1537841b688fbb9dd36f595bf', halo: '2bfaa4c94d2c4a4f9250db2adceff54a' };
const PLAY = 372, MINUTES = 10, COST = { play: 0.05 /* most last two or three minutes; nobody can hold more than a handful open at once */, voice: 0.17, clever: 0.02, quick: 0.002 }, DAILY = 3; // dollars: each reserved at its likely most, and this door shuts for the day at DAILY
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** A resident as they are in the game, less the parts that only the other voice understands. */
export function prompt(b, playing = false) {
  const s = liveSession(b), at = s.instructions.indexOf('Backchannel policy:'), on = s.instructions.indexOf('You cannot see whether the visitor');
  const system = `${s.instructions.slice(0, at)}${s.instructions.slice(on)}

Keep it to one or two short sentences, seldom more than twenty-five words, then stop so they can answer; only a ruling, a story they asked for or the truth coming out may run longer.

Everything you write is spoken aloud exactly as written, so write only the words you say: no stage directions, nothing in brackets or asterisks, no headings, lists, emoji or quotation marks around your line. No colons, semicolons or dashes; use full stops and commas. Write numbers as words. You may put [laugh] or [sigh] where one truly escapes you, rarely. You are hearing the visitor through speech recognition, so if a word looks wrong, go by what they probably said. A line of yours that ends in "..." is where they cut you off: they heard no further, so do not pick the old sentence up again. ${playing ? `Anything in round brackets is not the visitor talking: it is what you notice, or what the moment asks of you. Act on it in your own words and never read it out or mention it.
You have hands. When you decide to physically do something, such as unlock or lock a door, hand something over or take it back, change the lights, make a noise, go somewhere or send someone, walk along with the visitor or stop, or have everybody rung down to settle things now, say in passing what you are doing and put <do> at the very end of that line. It is never spoken. Do not claim it worked until you are told. Never use it for ordinary talk.` : 'In this conversation you cannot hand things over, unlock doors or walk about; stay at the desk and talk.'}`;
  return { system, opening: s.input[0].content[0].text };
}
/** What was said so far, as the model wants it. The visitor's words are only ever the visitor's. */
export function messages(opening, turns) {
  const out = [{ role: 'user', content: `(${opening})` }];
  for (const t of (Array.isArray(turns) ? turns : []).slice(-60)) { const text = String(t?.text ?? '').slice(0, 1500).trim(); if (text) out.push(t.who === 'maureen' || t.who === 'guest' ? { role: 'assistant', content: text } : { role: 'user', content: t.who === 'note' ? `(${text})` : text.replace(/[()]/g, '') || '...' }); }
  return out;
}

/** Lets words through as they come, but never a stage direction in brackets or asterisks, nor the mark that says they are doing something. */
export function hands() {
  let kept = '', deep = 0, star = false;
  return { act: false, pass(t, last = false) {
    kept += t; let go = '', i = 0;
    for (; i < kept.length; i++) { const c = kept[i];
      if (c === '<') { const w = kept.slice(i, i + 4); if (w === '<do>') { this.act = true; i += 3; continue; } if (!last && '<do>'.startsWith(w)) break; }
      if (c === '(') deep++; else if (c === ')') deep = Math.max(0, deep - 1); else if (c === '*') star = !star; else if (!deep && !star) go += c === '\n' ? ' ' : c; }
    kept = kept.slice(i); return go;
  } };
}
const there = (b) => Array.isArray(b.night?.rooms) && Boolean(b.night.guests?.[b.speaker]) && (b.speaker === 'caller' || Object.hasOwn(CAST, String(b.speaker)));

export function createTrial({ env, store, claude = () => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20000 }), fetcher = fetch }) {
  const fishy = Object.keys(env).filter((k) => /fish/i.test(k)), fish = env.FISH_SCOPED_KEY || env[fishy.find((k) => String(env[k]).trim())]; // whatever name it was saved under
  const minds = { clever: env.TRIAL_CLEVER_MODEL, quick: env.TRIAL_QUICK_MODEL }; let client, woken = false;
  return async (request) => {
    const route = new URL(request.url).pathname.replace(/^\/trial-api\//, '');
    if (request.method !== 'POST') return reply(405, { error: 'POST only' });
    const text = await request.text(); if (text.length > 160000) return reply(413, { error: 'Too much.' });
    let b; try { b = JSON.parse(text); } catch { return reply(400, { error: 'Bad request.' }); }
    if (!env.INVITE_CODE || !same(b?.code ?? '', env.INVITE_CODE)) { await new Promise((r) => setTimeout(r, 400)); return reply(401, { error: 'That is not the password.' }); }
    if (route === 'warm') { client ??= env.ANTHROPIC_API_KEY ? claude() : undefined; await new Promise((r) => setTimeout(r, 250)); return reply(200, { ok: true }); } // several at once wake several copies, so an early ask and its replacement never queue behind a cold start
    if (route !== 'voice' && route !== 'line') return reply(404, { error: 'No such door.' });
    const mind = b.mind === 'quick' ? 'quick' : 'clever'; const missing = route === 'voice' ? !fish : !env.ANTHROPIC_API_KEY || !minds[mind]; if (missing) return reply(503, { error: `The ${route} is not set up yet.`, ...(route === 'voice' ? { names: fishy } : {}) });
    const playing = b.speaker !== undefined; if (playing && !there(b)) return reply(400, { error: 'Nobody there.' });
    const came = Date.now(), usd = route === 'line' ? COST[mind] : playing ? COST.play : COST.voice; // a night in the hotel is paid for as any other is; only the bare trial page has its own small pot
    const paid = (playing ? pay(env, request, store, usd) : store.reserve(`trial-${new Date().toISOString().slice(0, 10)}`, usd, DAILY)).catch(() => false), SPENT = playing ? 'That is the talking done for today. Walk out of the front door and your night will still get its ending.' : 'The trial has had its allowance for today.';
    if (route === 'voice') {
      if (!(await paid)) return reply(429, { error: SPENT });
      const r = await fetcher('https://api.fish.audio/v1/auth/tokens', { method: 'POST', headers: { Authorization: `Bearer ${fish.trim()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ scopes: ['realtime:write'], ttl_seconds: 60, max_session_duration_seconds: playing ? PLAY : MINUTES * 60, allowed_origins: [new URL(request.url).origin] }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('trial voice', r.status, j.code ?? ''); return reply(502, { error: `Fish said no (${r.status}${j.code ? `, ${j.code}` : ''}).` }); }
      if (playing) return reply(200, { token: j.token, voice: b.speaker === 'caller' ? CALLERS[castOf(b.night, 'caller').voice] : RESIDENTS[b.speaker], names: [...Object.keys(CAST).map((id) => nameOf(b.night, id)), 'Marlin', ...b.night.rooms.map((q) => q?.sign)].filter((n) => typeof n === 'string' && n.trim()).map((n) => n.slice(0, 40)).slice(0, 24) });
      return reply(200, { token: j.token, voice: VOICES[Math.max(0, Math.min(VOICES.length - 1, Math.trunc(Number(b.voice)) || 0))], night: Math.floor(Math.random() * FIRSTS.length) });
    }
    let said; try { said = playing ? prompt(b, true) : prompt({ night: structuredClone(FIRSTS[Math.abs(Math.trunc(Number(b.night)) || 0) % FIRSTS.length]), speaker: 'maureen', memory: {} }); } catch { return reply(400, { error: 'No night.' }); } const { system, opening } = said, mark = hands(); client ??= claude();
    const ask = { model: minds[mind], max_tokens: 1500, output_config: { effort: 'low' }, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages: messages(opening, b.turns) };
    const stream = mind === 'clever' ? client.beta.messages.stream({ ...ask, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }) : client.messages.stream(ask);
    const enc = new TextEncoder(), t0 = Date.now(); let first = 0, held = 0, gone = false; const cold = !woken; woken = true;
    // The words as they come, then a record separator and one line of figures.
    const body = new ReadableStream({
      async start(c) {
        const end = (o) => { if (!gone) { c.enqueue(enc.encode(`\x1e${JSON.stringify(o)}`)); c.close(); } };
        try {
          // Claude starts while the money is being counted, but nobody hears a word until it has been.
          stream.done?.().catch(() => {}); if (!(await paid)) { stream.abort(); return end({ error: SPENT }); } held = Date.now() - came;
          for await (const e of stream) if (e.type === 'content_block_delta' && e.delta.type === 'text_delta' && !gone) { first ||= Date.now() - t0; const t = mark.pass(e.delta.text); if (t) c.enqueue(enc.encode(t)); }
          const m = await stream.finalMessage(), rest = mark.pass('', true); if (rest && !gone) c.enqueue(enc.encode(rest)); end({ act: mark.act, held, cold, first, total: Date.now() - t0, stop: m.stop_reason, in: m.usage.input_tokens, wrote: m.usage.cache_creation_input_tokens, read: m.usage.cache_read_input_tokens, out: m.usage.output_tokens });
        } catch (e) { if (!gone) console.error('trial line', e.status ?? '', e.name); end({ error: e.status ? `Claude said no (${e.status}).` : 'Claude went quiet.' }); }
      },
      cancel() { gone = true; stream.abort(); },
    });
    return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
  };
}
