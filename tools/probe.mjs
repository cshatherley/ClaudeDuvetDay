import { LiveCall, speech } from './live-client.mjs';
const instructions = `You are Maureen, 61, on the night desk of the Marlin, a faded British seaside hotel. It closed in 2019. Nobody told you to stop coming, so you didn't. You are lonely and would rather die than admit it. Dry, quick, nosy, secretly kind. British English, short turns, never an assistant, never offer help like one. It is two in the morning and raining. Someone has just walked in. You have been expecting someone. You will not say who or why.

Backchannel policy: Occasional sceptical "mm" or a tut while they talk.

Interruption policy: When the visitor interrupts, stop speaking right away, even in the middle of a sentence. Do not resume your old sentence. Listen until they finish, then respond to what they said.

Delegation policy:
Backend tools:
- act: physically do something in the hotel, such as hand over a key, unlock a door, switch lights, ring a room.
Delegate to the backend when you decide to physically do something.
Do not delegate for ordinary talk.`;
const lines = await Promise.all([
  "Sorry, the trains were a nightmare. I'm here about the lighthouse.",
  "Hang on, hang on, stop. Who's in room six?",
  "Look, just give me the key to room six, please. I promised him.",
].map(t => speech(t)));
const c = new LiveCall({ model: 'gpt-live-1.1', instructions, speech_eagerness: 'low', delegation: { type: 'client' }, audio: { output: { voice: 'willow' } },
  input: [{ type: 'message', role: 'developer', content: [{ type: 'input_text', text: 'The visitor has just come in dripping. Speak first, now, in English: tell them they\'re late. Then stop and listen.' }] }] });
c.on(e => { if (e.type === 'session.delegation.created') { console.log('DELEGATION', c.now(), JSON.stringify(e).slice(0, 400));
  c.send({ type: 'session.thinking.append', delegation_id: e.delegation.id, content: 'Done: you slid the key to room six across the desk. The visitor has it.' }); } });
await c.ready; const s = c.now(); console.log('started', s);
await c.quiet(1200, 12000); console.log('first audio', c.audio.find(a => a.peak > 500)?.at - s, 'ms after start');
c.say(lines[0]); await new Promise(r => setTimeout(r, 1000));
await c.quiet(1500, 20000);
c.send({ type: 'session.instructions.append', delegation_id: null, content: 'Now tell the visitor, at length and without pausing, about the terrible summer of 1987.' });
const w = c.now(); while (c.lastAudioAt < w) await new Promise(r => setTimeout(r, 50));
await new Promise(r => setTimeout(r, 4000));
const cut = c.now(); const dur = c.say(lines[1]); console.log('BARGE IN at', cut, 'line lasts', Math.round(dur));
await new Promise(r => setTimeout(r, dur + 200));
const env = []; for (let t = cut; t < cut + dur + 3000; t += 200) { const p = Math.max(0, ...c.audio.filter(a => a.at >= t && a.at < t + 200).map(a => a.peak)); env.push(p > 500 ? '#' : '.'); }
await c.quiet(1500, 20000);
c.say(lines[2]); await new Promise(r => setTimeout(r, 1000)); await c.quiet(2500, 20000);
const env2 = []; for (let t = cut; t < cut + dur + 4000; t += 200) { const p = Math.max(0, ...c.audio.filter(a => a.at >= t && a.at < t + 200).map(a => a.peak)); env2.push(p > 500 ? '#' : '.'); }
console.log('her voice from barge-in, 200ms per char:', env2.join(''));
console.log('usage', JSON.stringify(await c.close()));
for (const l of c.transcript()) console.log(l.at, l.who, l.text);
console.log([...new Set(c.log.map(l => l.e.type))].join(' '));
const errs = c.log.filter(l => l.e.type === 'error'); if (errs.length) console.log(JSON.stringify(errs));
process.exit(0);
