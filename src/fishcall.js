// One conversation: Fish Live 3 listens, speaks and keeps the timing; our server asks Claude for the words.
const RATE = 24000, spoken = (t) => t.replace(/\[\w+\]\s*/g, '');
export class FishCall {
  constructor(o) { Object.assign(this, o); this.turns = []; this.playing = new Set(); this.at = 0; this.n = 0; this.asks = new Map(); this.loud = 0; }
  async post(route, body, signal) { const r = await fetch(`/trial-api/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: this.code, ...body }), signal }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'The line went dead.'); return r; }
  async start() {
    for (let i = 0; i < 3; i++) this.post('warm', {}).catch(() => {});
    this.ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' }); this.ctx.resume();
    const [mic] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }).then((m) => { if (this.over) m.getTracks().forEach((t) => t.stop()); return (this.mic = m); }), this.ctx.audioWorklet.addModule('/mic.js')]);
    const { token, voice, night } = await (await this.post('voice', { voice: this.voice })).json(); this.night = night; if (this.over) return;
    this.ws = new WebSocket('wss://api.fish.audio/v1/duplex/converse', ['bearer', token]); this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => this.send({ type: 'session.start', audio: { encoding: 'pcm_s16le', sample_rate: RATE, output_sample_rate: RATE }, voice: { reference_id: voice }, language: 'en', turns: { eager: true, backchannel: true }, playback: { delay_ms: Math.round(((this.ctx.outputLatency || 0.03) + 0.06) * 1000) }, keyterms: ['Maureen', 'Marlin', 'Colin', 'Dot', 'Desmond', 'Priya', 'Samir', 'Bev', 'Elsie', 'Nerys'] });
    this.ws.onmessage = ({ data }) => this.hear(this.decode(new Uint8Array(data)));
    this.ws.onclose = (e) => this.end(e.code === 4008 ? 'That was ten minutes. Start again whenever you like.' : this.started ? 'The call ended.' : `The voice line would not open (${e.code}).`);
    const src = this.ctx.createMediaStreamSource(mic), node = new AudioWorkletNode(this.ctx, 'mic', { numberOfOutputs: 0 }); src.connect(node);
    node.port.onmessage = ({ data }) => { const x = new Int16Array(data); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 900) this.loud = performance.now(); if (this.started) this.send({ type: 'audio', data: new Uint8Array(data) }); };
  }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(this.encode(o)); }
  hear(e) {
    if (e.type === 'audio') return this.play(e.data);
    if (e.type === 'session.started') { this.started = true; this.onState('Maureen is on her way.'); return this.ask({}); }
    if (e.type === 'turn.eager') return this.ask({ heard: e.text, eager: e.eager_id });
    if (e.type === 'turn.resumed') return this.drop(e.eager_id);
    if (e.type === 'turn.committed' && e.kind !== 'aside' && e.text) { const a = e.approved_eager_id && this.asks.get(e.approved_eager_id); this.turns.push({ who: 'visitor', text: e.text }); this.onHeard(e.text); if (a && !a.failed) { a.approved = true; a.since = this.loud; this.show(a); } else this.ask({ heard: e.text, committed: true }); return; }
    if (e.type === 'turn.dropped') { for (const [id, a] of this.asks) if (!a.approved) this.drop(id); return; }
    if (e.type === 'reply.started') { this.speaking = e.reply_id; this.fresh = true; return; }
    if (e.type === 'reply.interrupted') { this.hush(); return; }
    if (e.type === 'reply.done') { const a = [...this.asks.values()].find((x) => x.id === e.reply_id); if (a) { a.stop.abort(); this.asks.delete(a.key); if (e.heard_text?.trim() && e.status !== 'completed') { const cut = `${e.heard_text.trim()}...`; const t = this.turns.find((x) => x.id === a.id); if (t) t.text = cut; this.onSaying(a.id, spoken(cut)); } else if (e.status !== 'completed') { this.turns = this.turns.filter((x) => x.id !== a.id); this.onUnsaid(a.id); } } return; }
    if (e.type === 'error') { console.warn('fish', e.code, e.message); if (e.recoverable === false) this.end('The voice line failed.'); }
  }
  /** Asks for the next line. An early ask is made while they may still be mid-thought, and is thrown away if they carry on. */
  async ask({ heard, eager, committed }) {
    const id = `m${++this.n}`, key = eager ?? id, a = { id, key, text: '', approved: !eager, stop: new AbortController(), since: this.loud, began: performance.now(), opened: !heard }; this.asks.set(key, a);
    const turns = [...this.turns.map(({ who, text }) => ({ who, text }))]; if (heard && !committed) turns.push({ who: 'visitor', text: heard });
    try {
      const r = await this.post('line', { mind: this.mind, night: this.night, turns }, a.stop.signal), rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let raw = '', sent = 0, tail = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; raw += value; const cut = raw.indexOf('\x1e'), words = cut < 0 ? raw : raw.slice(0, cut); if (cut >= 0) tail = raw.slice(cut + 1);
        if (words.length > sent) { a.first ??= performance.now(); const t = words.slice(sent), flush = !a.breath && /[.,?!](\s|$)/.test(words); a.breath ||= flush; this.send({ type: 'reply.text', reply_id: id, text: t, ...(flush ? { flush } : {}), ...(!sent && !a.approved && eager ? { for: eager } : {}) }); sent = words.length; a.text = words; if (a.approved) this.show(a); } }
      const f = tail ? JSON.parse(tail) : { error: 'Claude went quiet.' }; a.figures = f; if (!sent || f.error) throw new Error(f.error ?? 'Claude had nothing to say.'); this.send({ type: 'reply.text', reply_id: id, text: '', last: true });
    } catch (e) { a.failed = true; if (e.name !== 'AbortError') { if (a.approved) this.onState(e.message); if (a.text) this.send({ type: 'reply.text', reply_id: id, text: '', last: true }); } }
  }
  show(a) { if (!a.text) return; let t = this.turns.find((x) => x.id === a.id); if (!t) this.turns.push(t = { who: 'maureen', id: a.id }); t.text = a.text; this.onSaying(a.id, spoken(a.text)); }
  drop(key) { const a = this.asks.get(key); if (!a) return; a.stop.abort(); if (a.text) this.send({ type: 'reply.cancel', reply_id: a.id }); this.asks.delete(key); }
  play(bytes) {
    const n = bytes.byteLength >> 1, v = new DataView(bytes.buffer, bytes.byteOffset, n * 2), b = this.ctx.createBuffer(1, n, RATE), x = b.getChannelData(0); let m = 0; for (let i = 0; i < n; i++) { x[i] = v.getInt16(i * 2, true) / 32768; m = Math.max(m, Math.abs(x[i])); }
    const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); this.at = Math.max(this.at, this.ctx.currentTime + 0.06); s.start(this.at); const when = this.at; this.at += b.duration; this.playing.add(s); s.onended = () => this.playing.delete(s);
    if (this.fresh && m > 0.02) { this.fresh = false; const a = [...this.asks.values()].find((q) => q.id === this.speaking); const now = performance.now() + (when - this.ctx.currentTime) * 1000; this.onState('Talk whenever you like.'); if (a) this.onTimed({ mind: this.mind, wait: a.opened ? 0 : Math.round(now - a.since), claude: Math.round((a.first ?? 0) - a.began), early: a.key !== a.id, get usage() { return a.figures; } }); }
  }
  hush() { for (const s of this.playing) try { s.stop(); } catch { /* already done */ } this.playing.clear(); this.at = 0; }
  end(why = 'You hung up.') { if (this.over) return; this.over = true; for (const a of this.asks.values()) a.stop.abort(); this.hush(); this.mic?.getTracks().forEach((t) => t.stop()); if (this.ws && this.ws.readyState < 2) this.ws.close(1000); this.ctx?.close(); this.onEnd(why); }
}
