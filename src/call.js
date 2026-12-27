// Phones only let a page make a sound through something the visitor's own tap started, so one speaker is opened then and kept.
let speaker = null; export function openSpeaker(ctx) { speaker ??= Object.assign(new Audio(), { autoplay: true }); speaker.setAttribute('playsinline', ''); speaker.srcObject = ctx.createMediaStreamDestination().stream; speaker.play().catch(() => {}); }
/** The other pair of voices runs at its own rate, so it has an output of its own, opened by the same tap. */
let voice = null; export function openVoice() { voice ??= new AudioContext({ sampleRate: 24000, latencyHint: 'interactive' }); voice.resume(); return voice; }
/** How loud the visitor is, from 0 to 1, so they can see they are being heard. */
export function ear(ctx, stream) { const a = ctx.createAnalyser(); a.fftSize = 512; ctx.createMediaStreamSource(stream).connect(a); const d = new Uint8Array(a.fftSize); return () => { a.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; return Math.min(1, Math.sqrt(s / d.length) / 20); }; }
// One live conversation. The browser holds the microphone and the audio; the server holds the key and writes the persona.
export class Call {
  constructor({ post, mic, onText, onEnd, onAct }) { Object.assign(this, { post, mic, onText, onEnd, onAct }); this.open = false; this.level = 0; }
  async start(payload) {
    const pc = (this.pc = new RTCPeerConnection()); this.audio = speaker ?? Object.assign(new Audio(), { autoplay: true });
    pc.ontrack = (e) => { const stream = e.streams[0] ?? new MediaStream([e.track]); this.stream = stream; this.audio.srcObject = stream; this.audio.play().catch(() => {}); this.meter(stream); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.end('dropped'); };
    this.track = this.mic.getAudioTracks()[0].clone(); this.track.enabled = !this.quiet; pc.addTrack(this.track, new MediaStream([this.track]));
    const dc = (this.dc = pc.createDataChannel('oai-events')); dc.onmessage = (m) => { try { this.event(JSON.parse(m.data)); } catch (e) { console.warn(e); } };
    const started = new Promise((res, rej) => { this.started = res; this.failed = rej; });
    started.catch(() => {});
    await pc.setLocalDescription(await pc.createOffer());
    if (pc.iceGatheringState !== 'complete') await Promise.race([new Promise((r) => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())), new Promise((r) => setTimeout(r, 1200))]);
    if (this.ended) return; const { sdp, call } = await this.post('talk', { ...payload, sdp: pc.localDescription.sdp }); this.id = call; if (this.ended) this.bye();
    if (this.ended) return; await pc.setRemoteDescription({ type: 'answer', sdp });
    const timer = setTimeout(() => this.failed(new Error('No answer.')), 12000); try { await started; } finally { clearTimeout(timer); }
  }
  meter(stream) { const ctx = this.ctx; if (!ctx) return; const a = ctx.createAnalyser(); a.fftSize = 512; this.source = ctx.createMediaStreamSource(stream); this.source.connect(a); const d = new Uint8Array(a.fftSize); this.read = () => { a.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; return Math.min(1, Math.sqrt(s / d.length) / 26); }; }
  tick() { const v = this.read ? this.read() : 0; this.level += (v - this.level) * (v > this.level ? 0.65 : 0.4); return this.level; }
  volume(v) { if (this.audio) this.audio.volume = Math.max(0, Math.min(1, v)); }
  mute(on) { this.quiet = on; if (this.track) this.track.enabled = !on; }
  /** Carries on the same conversation through a different microphone. */
  async rewire(mic) { this.mic = mic; if (this.ended || !this.pc) return; const old = this.track, next = mic.getAudioTracks()[0].clone(); next.enabled = !this.quiet; this.track = next; await this.pc.getSenders().find((s) => s.track?.kind === 'audio' || s.track === old)?.replaceTrack(next); old?.stop(); if (this.ended) next.stop(); }
  event(e) {
    if (e.type === 'session.started') { this.open = true; this.started(); }
    else if (e.type === 'session.input_transcript.delta') this.onText('visitor', e.delta);
    else if (e.type === 'session.output_transcript.delta') this.onText('guest', e.delta);
    else if (e.type === 'session.delegation.created') { this.tell('', e.delegation.id); this.onAct(e.delegation.id); }
    else if (e.type === 'session.closed') this.end('closed');
    else if (e.type === 'error') console.warn('live', e.error?.code, e.error?.message);
  }
  send(o) { if (this.dc?.readyState === 'open' && this.open) this.dc.send(JSON.stringify(o)); }
  tell(content, delegation = null) { this.send({ type: 'session.thinking.append', delegation_id: delegation, content: content.slice(0, 1500) }); }
  direct(content) { this.send({ type: 'session.instructions.append', delegation_id: null, content: content.slice(0, 1500) }); }
  typed(text) { this.onText('visitor', text); this.tell(`The visitor says to you: "${text}"`); this.direct('Reply aloud now to what the visitor just said.'); }
  /** Tells the server it is over, so the minutes nobody used go back in the pot. */
  bye() { if (this.id) this.post('bye', { call: this.id }, true).catch(() => {}); this.id = null; }
  end(why = 'left') {
    if (this.ended) return; this.ended = true; this.failed?.(new Error('Ended.')); this.send({ type: 'session.close' }); this.open = false; this.read = null; this.level = 0;
    this.track?.stop(); this.source?.disconnect(); this.bye(); const pc = this.pc; setTimeout(() => { pc?.close(); if (this.stream && this.audio?.srcObject === this.stream) this.audio.srcObject = null; }, 300); this.onEnd(why);
  }
}
export async function openMic() {
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
}
/** Silence, for people who would rather type. */
export const silentMic = (ctx) => { const out = ctx.createMediaStreamDestination(), hush = ctx.createGain(), tone = ctx.createOscillator(); hush.gain.value = 0; tone.connect(hush).connect(out); tone.start(); return out.stream; }; // real silence has to keep flowing, or nobody on the other end speaks first
