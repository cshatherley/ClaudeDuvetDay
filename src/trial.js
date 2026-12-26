import { encode, decode } from '@msgpack/msgpack';
import { FishCall } from './fishcall.js';

const $ = (s) => document.querySelector(s), code = new URLSearchParams(location.search).get('key') ?? '', pick = (n) => document.querySelector(`input[name=${n}]:checked`).value;
let call = null; const figures = (window.figures = []);
const line = (who, text) => { const d = document.createElement('div'), b = document.createElement('b'), p = document.createElement('span'); b.textContent = who; p.textContent = text; d.append(b, p); $('#said').prepend(d); return { p, d }; };
$('#go').onclick = async () => {
  if (call) return call.end();
  $('#said').replaceChildren(); $('#state').textContent = 'Connecting. Say yes to the microphone.'; $('#go').textContent = 'Hang up'; let hers = null;
  call = new FishCall({ encode, decode, code, mind: pick('mind'), voice: pick('voice'),
    onState: (s) => { $('#state').textContent = s; },
    onHeard: (text) => line('You', text),
    onSaying: (id, text) => { if (hers?.id !== id) hers = { id, ...line('Maureen', '') }; hers.p.textContent = text; },
    onUnsaid: (id) => { if (hers?.id === id) { hers.d.remove(); hers = null; } },
    onTimed: (f) => { figures.push(f); if (hers && f.wait) { const s = document.createElement('small'); s.textContent = `Answered in ${(f.wait / 1000).toFixed(1)} seconds`; hers.d.append(s); } },
    onEnd: (why) => { call = null; $('#go').textContent = 'Start talking'; $('#state').textContent = why; } });
  try { await call.start(); } catch (e) { call?.end(e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page and try again.' : e.message); }
};
