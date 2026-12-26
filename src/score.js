// The hotel's piano. Each night has its own five-note tune, and everything played that night is made from it.
import { rng } from '../shared/world.js';
const MODES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10] };
// mode, seconds per beat, how often it rests between phrases, brightness
const MOODS = { 'warm farce': ['major', 0.42, 0.35, 1], 'ghost story': ['phrygian', 0.95, 0.65, 0.6], tender: ['major', 0.85, 0.45, 0.7], 'paranoid thriller': ['phrygian', 0.5, 0.5, 0.8], 'melancholy comedy': ['dorian', 0.6, 0.4, 0.85], 'seaside noir': ['minor', 0.7, 0.5, 0.65], 'domestic absurdity': ['lydian', 0.48, 0.4, 1], 'romance gone sideways': ['lydian', 0.75, 0.45, 0.75], 'cosy crime': ['dorian', 0.45, 0.35, 0.95], 'dream logic': ['lydian', 0.95, 0.5, 0.8], 'quietly heroic': ['major', 0.7, 0.45, 0.8], 'bitter and very funny': ['minor', 0.5, 0.45, 0.9], heist: ['dorian', 0.36, 0.4, 0.9] };
// how loud, how many octaves up, chance a phrase is answered low, extra rest
const SCENES = { street: [0.5, 0, 0.5, 1.6], lobby: [0.62, 0, 0.6, 1], corridor: [0.5, -1, 0.7, 1.8], room: [0.6, 0, 0.5, 1], view: [0.78, 1, 0.7, 0.6], court: [0.7, -1, 0.95, 0.35], dawn: [1, 0, 1, 0.15] };
export class Score {
  constructor(ctx, out) {
    this.ctx = ctx; this.gain = ctx.createGain(); this.gain.gain.value = 0; this.gain.connect(out); this.talk = ctx.createGain(); this.talk.connect(this.gain);
    const n = Math.floor(ctx.sampleRate * 3.2), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * (0.5 - 0.4 * (i / n)); d[i] = low * (1 - i / n) ** 3.2; } }
    const v = ctx.createConvolver(); v.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.85; this.bus = ctx.createGain(); this.bus.connect(this.talk); this.bus.connect(v).connect(wet).connect(this.talk);
  }
  night(seed, tone) { this.r = rng(`${seed}score`); [this.mode, this.beat, this.rest, this.bright] = MOODS[tone] ?? MOODS['melancholy comedy']; this.root = 50 + Math.floor(this.r() * 8); let d = Math.floor(this.r() * 5); this.tune = Array.from({ length: 5 }, (_, i) => { const at = d; d += [-2, -1, 1, 1, 2, 3][Math.floor(this.r() * 6)]; d = Math.max(-2, Math.min(8, d)); return { d: at, len: i === 4 ? 3 : [1, 1, 1.5, 0.5, 2][Math.floor(this.r() * 5)] }; }); this.shift = 0; this.next = 0; this.turn = 0; }
  scene(name) { if (this.name === name || !SCENES[name]) return; this.name = name; if (name === 'dawn') { this.mode = 'major'; this.beat = 0.78; this.shift = 0; this.next = 0; } this.gain.gain.setTargetAtTime(SCENES[name][0], this.ctx.currentTime, 1.2); }
  /** Each resident hears the tune from their own place in the scale. */
  with(n) { this.shift = n; this.talk.gain.setTargetAtTime(n === 0 ? 1 : 0.3, this.ctx.currentTime, 0.9); }
  note(degree, at, len, vel, celesta) {
    const { ctx } = this, scale = MODES[this.mode], k = ((degree % 7) + 7) % 7, midi = this.root + scale[k] + 12 * Math.floor(degree / 7), f = 440 * 2 ** ((midi - 69) / 12), end = at + Math.max(1.6, len * this.beat + 1.4);
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.setValueAtTime(Math.min(5200, f * (celesta ? 9 : 5) * this.bright * (0.6 + vel)), at); lp.frequency.exponentialRampToValueAtTime(Math.max(160, f * 1.3), at + 1.1);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vel * 0.2, at + (celesta ? 0.004 : 0.014)); g.gain.exponentialRampToValueAtTime(vel * 0.07, at + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, end); g.connect(this.bus); lp.connect(g);
    for (const [m, a, t] of celesta ? [[1, 1, 'sine'], [4, 0.22, 'sine']] : [[1, 1, 'triangle'], [1.0025, 0.6, 'sine'], [2.003, 0.16, 'sine']]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = t; o.frequency.value = f * m; q.gain.value = a; o.connect(q).connect(lp); o.start(at); o.stop(end + 0.05); }
  }
  /** Called often; writes the next phrase a moment before it is needed. */
  tick() {
    const now = this.ctx.currentTime; if (!this.tune || !this.name || now < (this.next || 0) - 0.4) return; const [, oct, answer, gap] = SCENES[this.name], r = this.r; let at = Math.max(now + 0.1, this.next || 0);
    const v = this.turn++ % 4, dawn = this.name === 'dawn', celesta = this.name === 'view'; let t = this.tune; if (!dawn) { if (v === 1) t = t.slice(0, 3); if (v === 2) t = t.map((n) => ({ ...n, d: t[0].d * 2 - n.d })); if (v === 3) t = [...t].reverse(); }
    const base = oct * 7 + this.shift, bass = [0, 5, 3, 4][v] - 7; if (r() < answer) { this.note(bass, at, 5, 0.42); this.note(bass + 4, at + this.beat, 4, 0.26); if (dawn) this.note(bass + 9, at + this.beat * 2, 4, 0.26); }
    for (const n of t) { const soft = 0.4 + r() * 0.25; this.note(base + n.d + 7, at + r() * 0.03, n.len, soft, celesta); if (r() < 0.18) this.note(base + n.d + 9, at + 0.02, n.len, soft * 0.55, celesta); at += n.len * this.beat; }
    this.next = at + this.beat * (1 + (r() < this.rest ? 8 : 2) * gap);
  }
}
