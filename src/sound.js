// All ambience is synthesised, so there is nothing to download.
import { Score } from './score.js';
export let score = null;
let ctx, master, rainGain, windGain, noise, level = 1;
const t = () => ctx.currentTime;
export function startSound() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, freq, q) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(0, Math.random() * 2); return { g: g.gain, f: f.frequency }; };
  score = new Score(ctx, master);
  rainGain = loop('bandpass', 2600, 0.4); windGain = loop('lowpass', 240, 2);
  const lfo = ctx.createOscillator(), a = ctx.createGain(); lfo.frequency.value = 0.09; a.gain.value = 90; lfo.connect(a).connect(windGain.f); lfo.start();
}
export const context = () => ctx;
export function ambience(weather, inside) { if (!ctx) return; const k = inside ? 0.35 : 1; const [r, w] = { rain: [0.05, 0.05], storm: [0.09, 0.2], fog: [0, 0.05], snow: [0, 0.09], still: [0, 0.015] }[weather] ?? [0.05, 0.05]; rainGain.g.setTargetAtTime(r * k, t(), 0.8); windGain.g.setTargetAtTime(w * k, t(), 0.8); }
export function duck(on) { if (ctx) master.gain.setTargetAtTime(on ? 0.22 : 0.5, t(), 0.3); }
function burst({ freq = 200, type = 'lowpass', dur = 0.1, vol = 0.3, q = 1, at = 0, to }) { vol *= level; const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t() + at); if (to) f.frequency.exponentialRampToValueAtTime(to, t() + at + dur); const g = ctx.createGain(); g.gain.setValueAtTime(vol, t() + at); g.gain.exponentialRampToValueAtTime(0.0001, t() + at + dur); s.connect(f).connect(g).connect(master); s.start(t() + at, Math.random() * 2, dur + 0.05); }
function tone({ freq, dur = 0.6, vol = 0.12, type = 'sine', at = 0, to }) { vol *= level; const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t() + at); if (to) o.frequency.exponentialRampToValueAtTime(to, t() + at + dur); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t() + at); g.gain.exponentialRampToValueAtTime(vol, t() + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t() + at + dur); o.connect(g).connect(master); o.start(t() + at); o.stop(t() + at + dur + 0.05); }
const FX = {
  step: () => burst({ freq: 130 + Math.random() * 60, dur: 0.09, vol: 0.22 }),
  door: () => { burst({ freq: 500, type: 'bandpass', q: 14, dur: 0.7, vol: 0.5, to: 900 }); burst({ freq: 160, dur: 0.18, vol: 0.6, at: 0.75 }); },
  locked: () => [0, 0.12, 0.2].forEach((at) => burst({ freq: 1500, type: 'bandpass', q: 6, dur: 0.05, vol: 0.5, at })),
  unlock: () => { burst({ freq: 2400, type: 'bandpass', q: 9, dur: 0.05, vol: 0.6 }); burst({ freq: 900, type: 'bandpass', q: 9, dur: 0.08, vol: 0.7, at: 0.16 }); },
  bell: () => { tone({ freq: 2093, dur: 1.6, vol: 0.14 }); tone({ freq: 5230, dur: 0.8, vol: 0.05 }); },
  phone: () => [0, 0.4, 2, 2.4].forEach((at) => { for (let i = 0; i < 7; i++) { tone({ freq: 1250, dur: 0.05, vol: 0.07, at: at + i * 0.045, type: 'triangle' }); } }),
  thunder: () => { burst({ freq: 900, dur: 0.25, vol: 0.5, to: 200 }); burst({ freq: 180, dur: 2.7, vol: 1.1, at: 0.12, to: 45 }); },
  foghorn: () => { tone({ freq: 87, dur: 3.2, vol: 0.3, type: 'sawtooth', to: 82 }); tone({ freq: 131, dur: 3, vol: 0.08 }); },
  knock: () => [0, 0.22, 0.6].forEach((at) => burst({ freq: 260, dur: 0.1, vol: 0.9, at, q: 4 })),
  footsteps: () => [0, 0.5, 1, 1.5, 2.1].forEach((at, i) => burst({ freq: 120, dur: 0.12, vol: 0.3 - i * 0.045, at })),
  piano: () => [311, 392, 466, 370].forEach((f, i) => tone({ freq: f, dur: 1.9, vol: 0.09, type: 'triangle', at: i * 0.42 })),
  laughter: () => [0, 0.16, 0.31, 0.5].forEach((at) => burst({ freq: 620, type: 'bandpass', q: 7, dur: 0.12, vol: 0.4, at, to: 420 })),
  clock: () => [0, 1.4].forEach((at) => { tone({ freq: 220, dur: 2.6, vol: 0.15, at }); tone({ freq: 553, dur: 1.6, vol: 0.05, at }); }),
  grow: () => { tone({ freq: 55, dur: 2.6, vol: 0.35, to: 82 }); burst({ freq: 300, type: 'bandpass', q: 12, dur: 2.2, vol: 0.5, to: 700 }); FX.knock(); },
  splash: () => { burst({ freq: 900, type: 'bandpass', q: 2, dur: 0.5, vol: 0.4, to: 300 }); burst({ freq: 1400, type: 'bandpass', q: 5, dur: 0.2, vol: 0.2, at: 0.3 }); },
  touch: () => burst({ freq: 700, type: 'bandpass', q: 3, dur: 0.07, vol: 0.35 }),
  click: () => burst({ freq: 1800, type: 'bandpass', q: 5, dur: 0.05, vol: 0.5 }),
  appear: () => { tone({ freq: 220, dur: 0.18, vol: 0.16, to: 660 }); setTimeout(() => tone({ freq: 880, dur: 0.5, vol: 0.09, to: 830 }), 130); burst({ freq: 900, type: 'bandpass', q: 3, dur: 0.22, vol: 0.2, to: 2400 }); },
  pat: () => { burst({ freq: 420, type: 'lowpass', dur: 0.09, vol: 0.22 }); setTimeout(() => burst({ freq: 380, type: 'lowpass', dur: 0.1, vol: 0.2 }), 190); },
  paper: () => burst({ freq: 3800, type: 'highpass', dur: 0.16, vol: 0.16 }),
};
export const play = (name, volume = 1) => { if (!ctx || !FX[name]) return; level = Math.max(0.02, volume); try { FX[name](); } finally { level = 1; } };
