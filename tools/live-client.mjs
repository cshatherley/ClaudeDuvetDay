// Test-only client: runs a GPT-Live session over WebSocket with synthetic caller audio.
import WebSocket from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const KEY = process.env.OPENAI_API_KEY;
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
export const BYTES_PER_MS = 48; // 24 kHz, 16-bit, mono

export async function speech(text, voice = 'ash') {
  mkdirSync('.cache', { recursive: true });
  const file = `.cache/${createHash('sha1').update(voice + text).digest('hex')}.pcm`;
  if (existsSync(file)) return readFileSync(file);
  const r = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice, input: text, response_format: 'pcm', instructions: 'A natural British man, conversational.' }),
  });
  if (!r.ok) throw new Error(`tts ${r.status} ${await r.text()}`);
  const pcm = Buffer.from(await r.arrayBuffer());
  writeFileSync(file, pcm);
  return pcm;
}

export class LiveCall {
  constructor(session) {
    this.t0 = Date.now(); this.log = []; this.audio = []; this.queue = Buffer.alloc(0);
    this.handlers = []; this.lastAudioAt = 0;
    this.ws = new WebSocket('wss://api.openai.com/v1/live/sessions', {
      headers: { Authorization: `Bearer ${KEY}` }, agent: proxy ? new HttpsProxyAgent(proxy) : undefined,
    });
    this.ready = new Promise((res, rej) => { this.res = res; this.rej = rej; });
    this.ws.on('open', () => this.send({ type: 'session.start', session: { ...session, audio: { format: { type: 'audio/pcm', rate: 24000 }, ...session.audio } } }));
    this.ws.on('unexpected-response', (_q, r) => { let b = ''; r.on('data', d => b += d); r.on('end', () => this.rej(new Error(`${r.statusCode} ${b}`))); });
    this.ws.on('error', this.rej);
    this.ws.on('message', d => this.onEvent(JSON.parse(d)));
  }
  now() { return Date.now() - this.t0; }
  send(e) { this.ws.send(JSON.stringify(e)); }
  on(fn) { this.handlers.push(fn); }
  onEvent(e) {
    if (e.type === 'session.started') { this.startMic(); this.res(e); }
    if (e.type === 'session.output_audio.delta') {
      const b = Buffer.from(e.delta, 'base64'); this.audio.push({ at: this.now(), b });
      let peak = 0; for (let i = 0; i + 1 < b.length; i += 2) peak = Math.max(peak, Math.abs(b.readInt16LE(i)));
      if (peak > 500) this.lastAudioAt = this.now();
      this.audio.at(-1).peak = peak;
    } else this.log.push({ at: this.now(), e });
    if (e.type === 'error' && !this.started) this.rej(new Error(JSON.stringify(e)));
    if (e.type === 'session.closed') { this.usage = e.usage; this.closedRes?.(e); }
    for (const h of this.handlers) h(e);
  }
  startMic() {
    this.started = true; let sent = 0; const begin = Date.now();
    this.mic = setInterval(() => {
      const due = (Date.now() - begin) - sent; if (due < 20) return;
      const n = due * BYTES_PER_MS; sent += due;
      const chunk = Buffer.alloc(n); this.queue.copy(chunk, 0, 0, Math.min(n, this.queue.length));
      this.queue = this.queue.subarray(Math.min(n, this.queue.length));
      if (this.ws.readyState === 1) this.send({ type: 'session.input_audio.append', audio: chunk.toString('base64') });
    }, 40);
  }
  say(pcm) { this.queue = Buffer.concat([this.queue, pcm]); return pcm.length / BYTES_PER_MS; }
  async quiet(ms = 1500, max = 25000) { // resolves when the character has been silent for ms
    const start = this.now();
    while (this.now() - start < max) { await new Promise(r => setTimeout(r, 100)); if (this.lastAudioAt > start && this.now() - this.lastAudioAt > ms && !this.queue.length) return true; }
    return false;
  }
  async close() {
    clearInterval(this.mic); const p = new Promise(r => { this.closedRes = r; setTimeout(r, 8000); });
    this.send({ type: 'session.close' }); await p; this.ws.close(); return this.usage;
  }
  transcript() {
    const out = [];
    for (const { at, e } of this.log) {
      const who = e.type === 'session.input_transcript.delta' ? 'YOU' : e.type === 'session.output_transcript.delta' ? 'THEM' : null;
      if (!who) continue;
      if (out.at(-1)?.who === who) out.at(-1).text += e.delta; else out.push({ who, at, text: e.delta });
    }
    return out;
  }
}
