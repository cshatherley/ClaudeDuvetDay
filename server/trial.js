// A side door for trying another pair of voices: Fish Live 3 listens and speaks, Claude writes what Maureen says. The game itself does not use this.
import Anthropic from '@anthropic-ai/sdk';
import { createHash, timingSafeEqual } from 'node:crypto';
import { liveSession } from './api.js';
import { FIRSTS } from './firsts.js';

export const VOICES = ['80e54c1f74d84bd7a614e826abf8b817', '950a731d548248cc95a0e64b18761de1', '57408cca2e954016be78a255c44031dc', 'c763360a16544385a82701fa34d08af7'];
const MINUTES = 10, COST = { voice: 0.17, clever: 0.02, quick: 0.002 }, DAILY = 3; // dollars: each reserved at its likely most, and this door shuts for the day at DAILY
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** Maureen as she is in the game, less the parts that only the other voice understands. */
export function prompt(night) {
  const s = liveSession({ night, speaker: 'maureen', memory: {} }), at = s.instructions.indexOf('Backchannel policy:'), on = s.instructions.indexOf('You cannot see whether the visitor');
  const system = `${s.instructions.slice(0, at)}${s.instructions.slice(on)}

Everything you write is spoken aloud exactly as written, so write only the words you say: no stage directions, headings, lists, emoji or quotation marks around your line. No colons, semicolons or dashes; use full stops and commas. Write numbers as words. You may put [laugh] or [sigh] where one truly escapes you, rarely. You are hearing the visitor through speech recognition, so if a word looks wrong, go by what they probably said. A line of yours that ends in "..." is where they cut you off: they heard no further, so do not pick the old sentence up again. In this conversation you cannot hand things over, unlock doors or walk about; stay at the desk and talk.`;
  return { system, opening: s.input[0].content[0].text };
}
/** What was said so far, as the model wants it. The visitor's words are only ever the visitor's. */
export function messages(opening, turns) {
  const out = [{ role: 'user', content: `(${opening})` }];
  for (const t of (Array.isArray(turns) ? turns : []).slice(-60)) { const text = String(t?.text ?? '').slice(0, 1500).trim(); if (text) out.push({ role: t.who === 'maureen' ? 'assistant' : 'user', content: text }); }
  return out;
}

export function createTrial({ env, store, claude = () => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20000 }), fetcher = fetch }) {
  const fishy = Object.keys(env).filter((k) => /fish/i.test(k)), fish = env.FISH_SCOPED_KEY || env[fishy.find((k) => String(env[k]).trim())]; // whatever name it was saved under
  const minds = { clever: env.TRIAL_CLEVER_MODEL, quick: env.TRIAL_QUICK_MODEL }; let client, woken = false;
  return async (request) => {
    const route = new URL(request.url).pathname.replace(/^\/trial-api\//, '');
    if (request.method !== 'POST') return reply(405, { error: 'POST only' });
    const text = await request.text(); if (text.length > 120000) return reply(413, { error: 'Too much.' });
    let b; try { b = JSON.parse(text); } catch { return reply(400, { error: 'Bad request.' }); }
    if (!env.INVITE_CODE || !same(b?.code ?? '', env.INVITE_CODE)) { await new Promise((r) => setTimeout(r, 400)); return reply(401, { error: 'That is not the password.' }); }
    if (route === 'keys') { // which keys this site can see and where they lead: names and shapes only, never a value
      const host = (u) => { try { return new URL(u).host; } catch { return null; } }, own = { ANTHROPIC: /^sk-ant-/, OPENAI: /^sk-/, FISH: /^sk-fish-|^[0-9a-f]{32}$/ };
      let account = null; try { client ??= claude(); const r = await client.models.list({ limit: 1 }).asResponse(); account = { status: r.status, organisation: r.headers.get('anthropic-organization-id') }; } catch (e) { account = { status: e.status ?? 0 }; }
      const ends = /^[\w-]{4}$/.test(b.ends ?? '') ? String(env.ANTHROPIC_API_KEY ?? '').trim().endsWith(b.ends) : null;
      return reply(200, { ends, account, keys: Object.keys(env).filter((k) => /anthropic|claude|openai|fish/i.test(k) && !/URL|MODEL/i.test(k)).sort().map((k) => ({ name: k, looksRight: Object.entries(own).some(([n, r]) => k.toUpperCase().includes(n) && r.test(String(env[k]).trim())) })), leadsTo: { anthropic: host(env.ANTHROPIC_BASE_URL), openai: host(env.OPENAI_BASE_URL) } });
    }
    if (route === 'warm') { client ??= env.ANTHROPIC_API_KEY ? claude() : undefined; await new Promise((r) => setTimeout(r, 250)); return reply(200, { ok: true }); } // several at once wake several copies, so an early ask and its replacement never queue behind a cold start
    if (route !== 'voice' && route !== 'line') return reply(404, { error: 'No such door.' });
    const mind = b.mind === 'quick' ? 'quick' : 'clever'; const missing = route === 'voice' ? !fish : !env.ANTHROPIC_API_KEY || !minds[mind]; if (missing) return reply(503, { error: `The ${route} is not set up yet.`, ...(route === 'voice' ? { names: fishy } : {}) });
    const came = Date.now(), paid = store.reserve(`trial-${new Date().toISOString().slice(0, 10)}`, route === 'voice' ? COST.voice : COST[mind], DAILY).catch(() => false), SPENT = 'The trial has had its allowance for today.';
    if (route === 'voice') {
      if (!(await paid)) return reply(429, { error: SPENT });
      const r = await fetcher('https://api.fish.audio/v1/auth/tokens', { method: 'POST', headers: { Authorization: `Bearer ${fish.trim()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ scopes: ['realtime:write'], ttl_seconds: 60, max_session_duration_seconds: MINUTES * 60, allowed_origins: [new URL(request.url).origin] }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('trial voice', r.status, j.code ?? ''); return reply(502, { error: `Fish said no (${r.status}${j.code ? `, ${j.code}` : ''}).` }); }
      return reply(200, { token: j.token, voice: VOICES[Math.max(0, Math.min(VOICES.length - 1, Math.trunc(Number(b.voice)) || 0))], night: Math.floor(Math.random() * FIRSTS.length) });
    }
    const night = FIRSTS[Math.abs(Math.trunc(Number(b.night)) || 0) % FIRSTS.length], { system, opening } = prompt(structuredClone(night)); client ??= claude();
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
          for await (const e of stream) if (e.type === 'content_block_delta' && e.delta.type === 'text_delta' && !gone) { first ||= Date.now() - t0; c.enqueue(enc.encode(e.delta.text)); }
          const m = await stream.finalMessage(); end({ held, cold, first, total: Date.now() - t0, stop: m.stop_reason, in: m.usage.input_tokens, wrote: m.usage.cache_creation_input_tokens, read: m.usage.cache_read_input_tokens, out: m.usage.output_tokens });
        } catch (e) { if (!gone) console.error('trial line', e.status ?? '', e.name); end({ error: e.status ? `Claude said no (${e.status}).` : 'Claude went quiet.' }); }
      },
      cancel() { gone = true; stream.abort(); },
    });
    return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
  };
}
