// The same conversation as Call in call.js, carried by another pair: Fish Live 3 listens, speaks and keeps the timing, and Claude writes the words by way of our server.
import { decode, encode } from '@msgpack/msgpack';
const RATE = 24000, RATES = [48000, 44100, 24000, 16000], clean = (t) => t.replace(/\[[^\]]*\]?\s*/g, '');
let out = null; /** Phones only allow sound that began with a tap, so the voice's own output is opened then and kept. */
export function openVoice() { out ??= new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); out.resume(); return out; }
async function side(route, body, signal) { const r = await fetch(`/trial-api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }); if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error ?? 'The line went dead.'), { status: r.status }); return r; }
export class FishLive {
  constructor({ code, mic, onText, onEnd, onAct }) { Object.assign(this, { code, mic, onText, onEnd, onAct }); this.open = false; this.level = 0; this.turns = []; this.asks = new Map(); this.playing = new Set(); this.held = []; this.at = 0; this.n = 0; this.loud = 0; this.waits = []; }
  async start(payload) {
    this.payload = payload; const o = openVoice(); this.gain = o.createGain(); this.gain.gain.value = this.vol ?? 1; this.meter = o.createAnalyser(); this.meter.fftSize = 512; this.gain.connect(this.meter); this.meter.connect(o.destination); if (o.state !== 'running') await Promise.race([o.resume(), new Promise((r) => setTimeout(r, 800))]);
    const started = new Promise((res, rej) => { this.started = res; this.failed = rej; }); started.catch(() => {});
    const line = side('voice', { code: this.code, ...payload }).then((r) => r.json()); this.ask({}); // she thinks of her first words while the line is still being connected
    const { token, voice, names } = await line; if (this.ended) return; await this.listen(); if (this.ended) return this.deaf();
    this.ws = new WebSocket('wss://api.fish.audio/v1/duplex/converse', ['bearer', token]); this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => this.ws.send(encode({ type: 'session.start', audio: { encoding: 'pcm_s16le', sample_rate: this.rate, output_sample_rate: RATE }, voice: { reference_id: voice }, language: 'en', turns: { eager: true, backchannel: true }, playback: { delay_ms: Math.round(((o.outputLatency || 0.03) + 0.06) * 1000) }, keyterms: names }));
    this.ws.onmessage = ({ data }) => { try { this.event(decode(new Uint8Array(data))); } catch (e) { console.warn(e); } }; this.ws.onclose = () => this.end('closed');
    const timer = setTimeout(() => this.failed(new Error('No answer.')), 12000); try { await started; } finally { clearTimeout(timer); }
  }
  /** Takes the microphone through the game's own sound, at whatever rate that runs. */
  async listen() {
    const ctx = this.ctx; await (ctx.micReady ??= ctx.audioWorklet.addModule('/mic.js')); this.rate = RATES.includes(ctx.sampleRate) ? ctx.sampleRate : null; if (!this.rate) throw new Error('This device\'s sound will not work with these voices.'); if (this.ended) return;
    this.node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 }); this.plug();
    this.node.port.onmessage = ({ data }) => { const x = new Int16Array(data); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 900) this.loud = performance.now(); if (this.open) this.send({ type: 'audio', data: new Uint8Array(data) }); };
  }
  plug() { this.track = this.mic.getAudioTracks()[0].clone(); this.track.enabled = !this.quiet; this.source = this.ctx.createMediaStreamSource(new MediaStream([this.track])); this.source.connect(this.node); }
  deaf() { this.source?.disconnect(); this.track?.stop(); if (this.node) this.node.port.onmessage = null; }
  tick() { let v = 0; if (this.playing.size) { const d = (this.buf ??= new Uint8Array(512)); this.meter.getByteTimeDomainData(d); let s = 0; for (const x of d) s += (x - 128) ** 2; v = Math.min(1, Math.sqrt(s / d.length) / 26 / Math.max(0.25, this.vol ?? 1)); } this.level += (v - this.level) * (v > this.level ? 0.65 : 0.4); return this.level; }
  volume(v) { this.vol = Math.max(0, Math.min(1, v)); if (this.gain) this.gain.gain.value = this.vol; }
  mute(on) { this.quiet = on; if (this.track) this.track.enabled = !on; }
  async rewire(mic) { this.mic = mic; if (this.ended || !this.node) return; this.source.disconnect(); this.track.stop(); this.plug(); }
  send(o) { if (this.ws?.readyState === 1 && this.open) this.ws.send(encode(o)); else if (!this.ended && o.type.startsWith('reply')) this.held.push(o); }
  // ---- what the game says to them ----
  /** Something they now know. They speak of it only if it matters when they next open their mouth. */
  tell(content) { this.turns.push({ who: 'note', text: content.slice(0, 1500) }); }
  /** Something they should say now, or as soon as they have finished what they are saying. */
  direct(content) { if (this.busy()) { if (this.turns.some((t) => t.who === 'guest' || t.who === 'visitor')) { this.tell(content); this.next = true; } return; } this.tell(content); this.ask({ committed: true }); }
  typed(text) { this.onText('visitor', text); this.turns.push({ who: 'visitor', text }); this.quit(); this.ask({ committed: true }); }
  busy() { return [...this.asks.values()].some((a) => a.approved && !a.failed); }
  /** Stops whatever they are saying, or were about to. */
  quit() { for (const [k, a] of [...this.asks]) { if (a.speaking) { this.settle(a, { status: 'cut' }); this.send({ type: 'reply.cancel', reply_id: a.id }); } else this.drop(k); } this.hush(); this.next = false; }
  // ---- what comes down the line ----
  event(e) {
    if (e.type === 'audio') return this.play(e.data);
    const by = (id) => [...this.asks.values()].find((a) => a.id === id);
    if (e.type === 'session.started') { this.open = true; for (const o of this.held.splice(0)) this.send(o); return this.started(); }
    if (e.type === 'turn.eager') return this.ask({ heard: e.text, eager: e.eager_id });
    if (e.type === 'turn.resumed') return this.drop(e.eager_id);
    if (e.type === 'turn.committed' && e.kind !== 'aside' && e.text) {
      this.next = false; const a = e.approved_eager_id && this.asks.get(e.approved_eager_id); for (const [k, o] of [...this.asks]) if (o !== a && !o.speaking) this.drop(k); this.turns.push({ who: 'visitor', text: e.text }); this.onText('visitor', `${e.text} `);
      if (a && !a.failed) { a.approved = true; a.since = this.loud; if (a.text) this.note(a); if (a.act) this.act(a); } else this.ask({ committed: true }); return;
    }
    if (e.type === 'turn.dropped') { for (const [k, a] of [...this.asks]) if (!a.approved) this.drop(k); return; }
    if (e.type === 'reply.started') { const a = by(e.reply_id); if (a) { a.speaking = true; this.fresh = a; } return; }
    if (e.type === 'reply.progress') { const a = by(e.reply_id); if (a) { const n = e.spoken_chars, on = a.text.slice(n).search(/\s|$/) + n; this.reveal(a, a.text.length - on < 14 ? a.text.length : on); } return; } // whole words, and no last word left to turn up on its own
    if (e.type === 'reply.interrupted') return this.hush();
    if (e.type === 'reply.done') { const a = by(e.reply_id); if (a) this.settle(a, e); if (this.next && !this.busy()) { this.next = false; this.ask({ committed: true }); } return; }
    if (e.type === 'error') { console.warn('voice', e.code, e.message); if (e.recoverable === false) this.end('dropped'); }
  }
  /** Asks for their next words. An early ask is made while the visitor may still be mid-thought, and is thrown away if they carry on. */
  async ask({ heard, eager }) {
    const id = `m${++this.n}`, key = eager ?? id, a = { id, key, text: '', shown: 0, approved: !eager, stop: new AbortController(), since: heard ? this.loud : performance.now() }; this.asks.set(key, a); const turns = this.turns.map(({ who, text }) => ({ who, text })); if (heard) turns.push({ who: 'visitor', text: heard });
    try {
      const rd = (await side('line', { code: this.code, mind: 'quick', ...this.payload, turns }, a.stop.signal)).body.pipeThrough(new TextDecoderStream()).getReader(); let raw = '', sent = 0, tail = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; raw += value; const cut = raw.indexOf('\x1e'), words = cut < 0 ? raw : raw.slice(0, cut); if (cut >= 0) tail = raw.slice(cut + 1);
        if (words.length > sent) { const flush = !a.breath && /[.,?!](\s|$)/.test(words); a.breath ||= flush; this.send({ type: 'reply.text', reply_id: id, text: words.slice(sent), ...(flush ? { flush } : {}), ...(!sent && !a.approved && eager ? { for: eager } : {}) }); sent = words.length; a.text = words; if (a.approved) this.note(a); } }
      const f = tail ? JSON.parse(tail) : { error: 'The line went quiet.' }; if (f.error || (!sent && !f.act)) throw new Error(f.error ?? 'Nothing to say.'); this.misses = 0; if (f.act) { a.act = true; if (a.approved) this.act(a); } if (sent) this.send({ type: 'reply.text', reply_id: id, text: '', last: true }); else this.asks.delete(key);
    } catch (e) { if (e.name === 'AbortError') return; a.failed = true; console.warn('line', e.message); if (a.text) this.send({ type: 'reply.text', reply_id: id, text: '', last: true }); else { this.asks.delete(key); if (!this.open) this.failed(e); else if ((this.misses = (this.misses ?? 0) + 1) > 1) this.end('dropped'); } }
  }
  /** They have decided to do something with their hands. The game works out what, and tells them how it went. */
  act(a) { if (a.acted) return; a.acted = true; this.onAct(a.id); }
  note(a) { let t = this.turns.find((x) => x.id === a.id); if (!t) this.turns.push((t = { who: 'guest', id: a.id })); t.text = a.text; }
  /** Puts their words on screen as they are said, never before. */
  reveal(a, n) { const t = clean(a.text.slice(0, n)); if (t.length > a.shown) { this.onText('guest', (a.shown ? '' : ' ') + t.slice(a.shown)); a.shown = t.length; } }
  settle(a, { status, heard_text }) {
    this.asks.delete(a.key); if (status === 'completed') return this.reveal(a, a.text.length); a.stop.abort(); const heard = heard_text === undefined ? clean(a.text).slice(0, a.shown).trim() : heard_text.trim(), t = this.turns.find((x) => x.id === a.id);
    if (heard) { if (heard_text) this.reveal(a, heard_text.length); if (t) t.text = `${heard}...`; } else this.turns = this.turns.filter((x) => x.id !== a.id);
  }
  drop(key) { const a = this.asks.get(key); if (!a) return; a.stop.abort(); if (a.text) this.send({ type: 'reply.cancel', reply_id: a.id }); this.asks.delete(key); if (!a.speaking) this.turns = this.turns.filter((x) => x.id !== a.id); }
  play(bytes) {
    const n = bytes.byteLength >> 1; if (!n || this.ended) return; const v = new DataView(bytes.buffer, bytes.byteOffset, n * 2), b = out.createBuffer(1, n, RATE), x = b.getChannelData(0); let m = 0; for (let i = 0; i < n; i++) { x[i] = v.getInt16(i * 2, true) / 32768; m = Math.max(m, Math.abs(x[i])); }
    const s = out.createBufferSource(); s.buffer = b; s.connect(this.gain); this.at = Math.max(this.at, out.currentTime + 0.06); s.start(this.at); if (this.fresh && m > 0.02) { this.waits.push(Math.round(performance.now() + (this.at - out.currentTime) * 1000 - this.fresh.since)); this.fresh = null; } this.at += b.duration; this.playing.add(s); s.onended = () => this.playing.delete(s);
  }
  hush() { for (const s of this.playing) try { s.stop(); } catch { /* already over */ } this.playing.clear(); this.at = 0; }
  end(why = 'left') {
    if (this.ended) return; this.ended = true; this.failed?.(new Error('Ended.')); this.open = false; this.level = 0; for (const a of this.asks.values()) a.stop.abort(); this.asks.clear(); this.hush(); this.deaf(); const g = this.gain; setTimeout(() => g?.disconnect(), 300); if (this.ws && this.ws.readyState < 2) this.ws.close(1000); this.onEnd(why);
  }
}
/** Wakes the server before anybody has to wait for it. */
export const warm = (code) => { for (let i = 0; i < 3; i++) side('warm', { code }).catch(() => {}); };
