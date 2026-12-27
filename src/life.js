// The things that happen whether or not the visitor asks for them: callers, incidents, wandering residents, the last word.
import { admitCaller, applyTurn, gather, objector, spokenTo, subject, sway, GUESTS, hears, nameOf, rng, shuffle } from '../shared/world.js';
import { play } from './sound.js';

const BEATS = [130, 300, 470]; // seconds into the night
export const GATHER_AT = 600;
export class Life {
  constructor(api) { Object.assign(this, api); const r = rng(`beats${this.night.seed}`); this.kinds = shuffle(['phone', 'door', 'incident'], r); this.shift = r() * 60 - 30; this.next = BEATS.filter((b) => b + this.shift < this.t).length; /* a night picked up again does not replay what has been */ this.wander = this.t + 55 + r() * 30; this.ring = null; this.busy = false; }
  get t() { return this.night.elapsed; }
  tick(now) {
    const { night, game, hotel } = this; if (night.ended) return;
    if (this.ring) { const r = this.ring; const far = hotel.current !== 'main' ? 0.35 : Math.max(0.3, 1 - Math.hypot(hotel.spots[r.at].x - game.x, hotel.spots[r.at].z - game.z) / 22); if (now > r.sound) { play(r.at === 'phone' ? 'phone' : 'knock', far); r.sound = now + (r.at === 'phone' ? 4600 : 5200); } if (now > r.until) { this.ring = null; if (night.news) night.told = false; for (const g of Object.values(night.guests)) if (g.where === 'lobby') hears(night, g.id, `${r.at === 'phone' ? 'The telephone rang for the visitor' : 'Somebody knocked for the visitor'} and they never answered.`); this.toast(r.at === 'phone' ? 'The telephone gives up.' : 'Whoever it was has gone.'); } }
    if (night.gathering) { this.summon(now); return; }
    if (this.t > GATHER_AT && !this.ring && game.talking !== 'caller') { this.lastWord(); return; }
    if (!this.ring && !this.busy && this.next < BEATS.length && this.t > BEATS[this.next] + this.shift && this.t < GATHER_AT - 70 && game.talking !== 'caller') this.beat(this.kinds[this.next++]);
    if (this.t > this.wander) { this.wander = this.t + 60 + Math.random() * 60; this.stroll(); }
  }
  async beat(kind) {
    this.busy = true; const { night, game } = this;
    try {
      const { beat } = await this.post('beat', { night: this.snapshot(), kind, heard: [...game.all, ...game.log].map(({ who, text }) => ({ who, text })).slice(-30), memory: { callers: this.memory.callers ?? [] } }); if (night !== this.live() || night.ended || night.gathering) return;
      const caller = beat.caller && admitCaller(night, beat.caller);
      if (caller) { const at = caller.medium === 'door' ? 'door' : 'phone'; this.ring = { at, until: performance.now() + 60000, sound: 0 }; const line = at === 'phone' ? 'The telephone in the lobby is ringing.' : 'Somebody is knocking at the front door.'; this.toast(line, 7000); game.call?.tell(`${line} It seems to be for the visitor.`); }
      const { events } = applyTurn(night, { actions: beat.actions }, null, this.where(), game.talking); for (const e of events) this.happen(e, true); if (beat.announce && !caller) this.toast(beat.announce, 7000);
      if (beat.news) { night.news = String(beat.news).slice(0, 300); night.told = Boolean(caller); /* a caller brings it themselves */ if (!caller && game.call?.open && game.talking !== 'caller') { game.call.direct?.(`Something has just come out: ${night.news} Tell the visitor that now, plainly, in your own words, and ask what they make of it.`); night.told = true; } }
      if (beat.whisper) { for (const g of Object.values(night.guests)) if (g.id !== 'caller') hears(night, g.id, `You noticed: ${beat.whisper}`); game.call?.tell(`Just now: ${beat.announce || ''} ${beat.whisper}`); }
    } catch (e) { console.warn('beat', e.message); } finally { this.busy = false; }
  }
  /** Residents have their own errands. Nobody walks off in the middle of a conversation. */
  stroll() {
    const { night, game } = this; const able = Object.values(night.guests).filter((g) => GUESTS[g.id] && g.id !== 'maureen' && g.id !== game.talking && !g.following); if (!able.length) return; const g = able[Math.floor(Math.random() * able.length)];
    const places = ['lobby', 'corridor', ...night.rooms.filter((r) => !r.locked).map((r) => r.id)].filter((p) => p !== g.where); const locked = night.rooms.find((r) => r.id === g.where)?.locked; if (!locked) g.where = places[Math.floor(Math.random() * places.length)];
  }
  lastWord() {
    const { night, game } = this; if (night.gathering) return; const g = gather(night); this.ring = null; game.call?.end('bell'); play('bell'); setTimeout(() => play('bell'), 900); this.stageAt = 0; this.said = 0; this.rangAt = performance.now(); this.rings = 0; game.cool = performance.now() + 2500; this.toast(`Maureen is ringing for everybody. ${night.question}`, 11000); this.happen({ type: 'gather', g }, true);
  }
  /** Nobody misses the last word by dawdling: the bell goes again, and then Maureen comes and gets them. */
  summon(now) {
    const { night, game, hotel } = this, s = night.gathering; if (s.stage === 'done' || game.call || game.passing || document.hidden || !document.getElementById('paper').hidden) { this.rangAt = now; return; } if (hotel.current === 'main' && game.z > 0.5 && game.z < 8.5) { this.rangAt = now; return; }
    if (now - this.rangAt < 15000) return; this.rangAt = now; play('bell'); if (++this.rings === 1) this.toast('The bell again. They are all waiting for you in the lobby.', 8000); else this.fetch();
  }
  /** The whole room listens. Now and then somebody crosses the carpet. */
  async weigh() {
    const { night, game } = this; if (this.weighing || !night.gathering?.sides) return; this.weighing = true; game.unjudged = false;
    try { const { moves, calls_on: on } = await this.post('sway', { night: this.snapshot(), transcript: [...game.all.slice(-14), ...game.log].slice(-14).map(({ who, guest, text }) => ({ who, guest, text })) }); if (night !== this.live() || night.ended) return;
      const s = night.gathering; if (on && Object.hasOwn(s.sides, on) && on !== s.speaker && !s.called.includes(on) && s.called.length < 2 && s.stage !== 'verdict' && s.stage !== 'done' && !this.closing) s.handTo = on;
      sway(night, moves).forEach((e, i) => setTimeout(() => { if (night !== this.live() || night.ended) return; this.happen(e); game.call?.tell(`Everybody has just seen this: ${e.text}`); }, i * 3600));
    } catch (e) { console.warn('sway', e.message); } finally { this.weighing = false; }
  }
  /** While the room is gathered, moves the floor from Maureen to the challenger to the verdict. */
  court(now) {
    const { night, game } = this, s = night.gathering; if (!s || s.stage === 'done') return; const call = game.call; if (!call?.open || game.talking !== s.speaker) return; if (this.stageCall !== call) { this.stageCall = call; this.stageAt = now; this.closing = 0; }
    const mine = game.log.filter((l) => l.who === 'visitor').length, theirs = game.log.filter((l) => l.who === 'guest').length, len = now - this.stageAt, quiet = call.busy?.() ? 0 /* they are drawing breath, or still talking */ : now - (game.textAt ?? now);
    if (s.stage === 'verdict') { if ((theirs && len > 9000 && quiet > 3000) || len > 40000) { call.end('floor'); s.stage = 'done'; s.speaker = null; night.ended = 'Maureen gave her ruling.'; setTimeout(() => this.dawn(), 2200); } return; }
    const last = game.log.at(-1), asked = last?.who === 'guest' && /\?\W*$/.test(last.text) && quiet < 12000; /* nobody asks a question and then gives the floor away before it is answered */ const brief = s.stage === 'witness';
    const enough = !asked && ((brief ? mine >= 2 && theirs >= 2 && len > 24000 : mine >= 3 && theirs >= 4 && len > 45000) && quiet > 1800 || (theirs && len > (brief ? 9000 : 15000) && quiet > (brief ? 9000 : 20000)));
    if (!s.handTo && !this.closing && s.called.length < 2) { const mineLast = game.log.findLast((l) => l.who === 'visitor'); if (mineLast) s.handTo = spokenTo(night, mineLast.text); }
    if (!this.closing && (s.handTo || enough || len > { question: 130000, challenge: 100000, witness: 75000 }[s.stage])) { this.closing = now; const o = s.stage === 'question' && !s.handTo && objector(night); call.direct(s.handTo ? `The visitor wants to hear it from ${nameOf(night, s.handTo)}. Say only a few words, such as telling them to go on. Never answer for them. Then stop talking.` : o ? `Say in a few words that ${nameOf(night, o)} has something to say about that, and give them the floor. Then stop talking.` : 'That is your turn over. End on one short, concrete sentence about what you want to happen to the people involved, in words nobody has used yet. Then stop talking.'); }
    const patience = s.handTo ? [2000, 1200, 6500] : [3500, 2200, 13000]; if (this.closing && now - this.closing > patience[2] || (this.closing && now - this.closing > patience[0] && quiet > patience[1])) { this.closing = 0; call.end('floor'); game.cool = performance.now() + 300; this.passFloor(); }
  }
  /** Who speaks next: whoever the visitor turned to, then the objector, then the person it is all about, then Maureen. */
  passFloor() {
    const { night } = this, s = night.gathering; let next = s.stage === 'witness' ? s.then : s.stage === 'question' ? 'challenge' : 'verdict', who = s.handTo; s.handTo = null;
    if (!who && next === 'challenge') { who = objector(night); if (who) { s.stage = 'challenge'; s.speaker = s.challenger = who; this.happen({ type: 'gather' }, true); return; } next = 'verdict'; }
    if (!who && next === 'verdict' && !s.called.length) { const about = subject(night); if (about && about !== s.challenger) who = about; }
    if (who) { s.called.push(who); s.then = next; s.stage = 'witness'; s.speaker = who; this.toast(`Everybody looks at ${nameOf(night, who)}.`, 4500); } else { s.stage = 'verdict'; s.speaker = 'maureen'; play('bell'); this.toast('Maureen has made up her mind.', 5000); }
    this.happen({ type: 'gather' }, true);
  }
}
