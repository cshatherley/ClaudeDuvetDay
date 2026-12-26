// The facts of the hotel. Characters may say anything; only this file decides what is true.

export const GUESTS = {
  maureen: { name: 'Maureen', home: 'lobby' },
  desmond: { name: 'Desmond' }, nerys: { name: 'Nerys' }, colin: { name: 'Colin' },
  bev: { name: 'Bev' }, kit: { name: 'Kit' }, dot: { name: 'Dot' }, priya: { name: 'Priya' }, samir: { name: 'Samir' }, winnie: { name: 'Winnie' },
};
export const GUEST_IDS = Object.keys(GUESTS);
/** A caller is someone new each time, on the telephone or outside the front door. They live in night.guests.caller. */
export const nameOf = (night, id) => (id === 'caller' ? night.guests?.caller?.name || 'The voice' : GUESTS[id]?.name ?? 'Somebody');
export const KIT = {
  walls: ['teal', 'red', 'green', 'panel', 'bare', 'stone', 'night'],
  floors: ['carpet', 'boards', 'tiles', 'sand', 'water', 'grass', 'snow'],
  lights: ['warm', 'cold', 'red', 'green', 'candle', 'moon', 'none'],
  props: ['bed', 'wardrobe', 'armchair', 'table', 'chair', 'lamp', 'piano', 'phone', 'suitcase', 'suitcases', 'boat', 'lighthouse_lamp',
    'tree', 'birdcage', 'mirror', 'clock', 'clocks', 'radio', 'bathtub', 'candles', 'books', 'typewriter', 'easel', 'stage', 'curtain',
    'mannequin', 'train_seats', 'signpost', 'telescope', 'fish_tank', 'cake', 'long_table', 'filing_cabinet', 'ladder', 'umbrellas',
    'balloons', 'coffin', 'cradle', 'carousel_horse', 'safe', 'workbench', 'moon', 'desk', 'rocks', 'flowers', 'gravestone', 'tv', 'window'],
  weather: ['rain', 'storm', 'fog', 'snow', 'still'],
  mood: ['normal', 'dim', 'flicker', 'red', 'out'],
  shapes: ['key', 'paper', 'box', 'bottle', 'cloth', 'tool', 'toy', 'jewel', 'food', 'book'],
  sounds: ['bell', 'phone', 'thunder', 'foghorn', 'knock', 'footsteps', 'piano', 'laughter', 'door', 'clock'],
};
export const LIMITS = { rooms: 8, items: 8, facts: 24, knows: 10, notes: 10, keepsakes: 12, portraits: 4, callers: 8, arrivals: 2, pets: 2 };
/** "the white rabbit", but "Susan the penguin". */
export const called = (name) => { const n = String(name ?? '').replace(/^(the|a|an) /i, ''); return /^[A-Z].* the /.test(n) ? n : `the ${/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}`; };
export const capital = (s) => s[0].toUpperCase() + s.slice(1);
export const BODIES = ['small creature', 'large creature', 'small thing', 'large thing'];
export const NIGHT_MINUTES = 14; // real minutes from arrival to dawn

/** Door signs: long enough to be odd, short enough to paint, and never cut in the middle of a word. */
const SIGN = 26, words = (s, n) => { const t = clip(s, 300); if (t.length <= n) return t; const cut = t.slice(0, n + 1).replace(/\s+\S*$/, ''); return (cut.length > n ? t.slice(0, n) : cut).replace(/(\s+(the|an?|of|and|in|on|to|for|with|at))+$/i, '').replace(/[\s,:;\u2013\u2014-]+$/, ''); };
const clip = (s, n = 200) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const pick = (v, list, d) => (list.includes(v) ? v : d ?? list[0]);
const list = (v) => (Array.isArray(v) ? v : []);

export function rng(seed) {
  let a = [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(items, r) { const a = [...items]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- the corridor: a winding walk on a grid, different every night ----
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const key = (x, z) => `${x},${z}`;
export function makeLayout(seed, length = 11 + Math.floor(rng(`len${seed}`)() * 5)) {
  const r = rng(`layout${seed}`); let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const cells = [[0, 0]], has = new Set(['0,0']); let [x, z] = [0, 0], d = 0, run = 0;
    const free = (nx, nz) => !has.has(key(nx, nz)) && nz <= 0 && DIRS.filter(([a, b]) => has.has(key(nx + a, nz + b))).length <= 1;
    while (cells.length < length) {
      const turns = shuffle([(d + 1) % 4, (d + 3) % 4], r); const order = run < 2 || r() < 0.35 ? [d, ...turns] : [...turns, d];
      const next = order.find((k) => free(x + DIRS[k][0], z + DIRS[k][1])); if (next === undefined) break;
      run = next === d ? run + 1 : 1; d = next; x += DIRS[d][0]; z += DIRS[d][1]; cells.push([x, z]); has.add(key(x, z));
    }
    for (let i = 0; i < 2; i++) { // side passages
      const [bx, bz] = cells[2 + Math.floor(r() * (cells.length - 3))] ?? [0, 0];
      const k = shuffle([0, 1, 2, 3], r).find((q) => free(bx + DIRS[q][0], bz + DIRS[q][1])); if (k === undefined) continue;
      let [sx, sz] = [bx, bz]; for (let n = 0; n < 2; n++) { const nx = sx + DIRS[k][0], nz = sz + DIRS[k][1]; if (!free(nx, nz)) break; cells.push([nx, nz]); has.add(key(nx, nz)); [sx, sz] = [nx, nz]; }
    }
    if (!best || cells.length > best.length) best = cells;
    if (cells.length >= length + 2) break;
  }
  const has = new Set(best.map(([a, b]) => key(a, b))); const walls = [];
  for (const [cx, cz] of best) DIRS.forEach(([dx, dz], side) => { if (!has.has(key(cx + dx, cz + dz)) && !(cx === 0 && cz === 0 && side === 2)) walls.push({ x: cx, z: cz, side }); });
  return { cells: best, walls, slots: shuffle(walls.filter((w) => !(w.x === 0 && w.z === 0)), r) };
}

// ---- building and changing a night ----
export function cleanItem(raw, from) { const name = clip(raw?.name, 60); return name && !/^(none|nothing|n\/a)$/i.test(name) ? { name, text: clip(raw?.text, 220), shape: pick(raw?.shape, KIT.shapes, 'box'), from } : null; }
export function cleanRoom(raw, i) {
  return {
    id: `room${i + 1}`, sign: words(raw?.sign, SIGN) || String(6 + i * 3), name: clip(raw?.name, 60) || 'A room',
    wall: pick(raw?.wall, KIT.walls), floor: pick(raw?.floor, KIT.floors), light: pick(raw?.light, KIT.lights),
    props: [...new Set(list(raw?.props).filter((p) => KIT.props.includes(p)))].slice(0, 7),
    note: clip(raw?.note, 260), noteOn: clip(raw?.note_on, 90) || 'a scrap of paper', sense: clip(raw?.sense, 140), locked: Boolean(raw?.locked), visited: false, find: cleanItem(raw?.find, 'the room'),
  };
}
export function buildNight(raw, { number, seed, cards }) {
  const rooms = list(raw?.rooms).slice(0, 4).map(cleanRoom);
  while (rooms.length < 3) rooms.push(cleanRoom({ props: ['bed', 'lamp', 'window'], name: 'A made-up bedroom' }, rooms.length));
  if (rooms.every((r) => r.locked)) rooms[0].locked = false;
  const guests = {};
  for (const g of list(raw?.guests)) {
    if (!GUESTS[g?.id] || guests[g.id]) continue;
    const roomN = Math.trunc(Number(g.room)); const where = g.id === 'maureen' ? 'lobby' : rooms[roomN - 1] ? rooms[roomN - 1].id : 'corridor';
    guests[g.id] = { id: g.id, where, want: clip(g.want, 300), secret: clip(g.secret, 300), lie: clip(g.lie, 240), mood: clip(g.mood, 140), opinion: clip(g.opinion, 240), opening: clip(g.opening, 200), trust: 0, knows: [], notes: [], met: false };
  }
  if (!guests.maureen) guests.maureen = { id: 'maureen', where: 'lobby', want: 'Someone to stay until morning without having to ask.', secret: 'She has been signing the register herself.', mood: 'prickly', opinion: '', opening: '', trust: 0, knows: [], notes: [], met: false };
  return {
    v: 1, number, seed, cards, title: clip(raw?.title, 60), truth: clip(raw?.truth, 500), expected: clip(raw?.expected, 300), question: clip(raw?.question, 160) || 'Who should have the last word tonight?', claim: '',
    weather: pick(raw?.weather, KIT.weather), mood: 'normal', rooms, guests, items: [], facts: [], arrivals: [], growths: 0, elapsed: 0, ended: null,
  };
}

const ACTION_NAMES = ['unlock', 'lock', 'lights', 'weather', 'give', 'take', 'move', 'follow', 'grow_room', 'appear', 'sound', 'fact', 'end_night'];
export { ACTION_NAMES };
export const findRoom = (night, ref) => { const q = clip(ref, 60).toLowerCase(); return q ? night.rooms.find((r) => r.id === q || r.sign.toLowerCase() === q || r.name.toLowerCase() === q) : undefined; };

export function shapeOf(name) { const n = String(name).toLowerCase(); const m = [[/key|fob/, 'key'], [/letter|note|card|photo|ticket|map|envelope|form|receipt|telegram|page|slip|list|menu|paper|licence|passport/, 'paper'], [/bottle|flask|jar|glass|cup|mug|thermos|lamp|tin/, 'bottle'], [/towel|sock|scarf|coat|hat|glove|cloth|shoe|blanket|wig|apron|ribbon/, 'cloth'], [/ring|watch|badge|medal|brooch|coin|pin|earring|whistle|aid/, 'jewel'], [/book|ledger|diary|register|album/, 'book'], [/cake|biscuit|sandwich|sweet|toast|egg|marrow|jam|tea/, 'food'], [/doll|toy|gull|figure|bear|puppet/, 'toy'], [/torch|spanner|hammer|fuse|rod|tool|screw|tiller|brush|knife/, 'tool']].find(([r]) => r.test(n)); return m ? m[1] : 'box'; }
export function hears(night, id, text) { const g = night.guests[id]; if (!g) return; g.knows.push(clip(text, 260)); g.knows = g.knows.slice(-LIMITS.knows); }
/** Everybody else within earshot remembers the gist, in the actual words. */
export function overhear(night, speaker, lines) {
  const me = night.guests[speaker]; const said = list(lines).filter((l) => l?.text?.trim()).slice(-4).map((l) => `${l.who === 'visitor' ? 'visitor' : nameOf(night, speaker)}: ${clip(l.text, 90)}`).join(' / '); if (!me || !said) return [];
  const place = speaker === 'caller' ? 'lobby' : me.where; const near = Object.values(night.guests).filter((g) => g.id !== speaker && g.id !== 'caller' && g.where === place); for (const g of near) { g.knows.push(`You overheard this yourself just now: ${said}`.slice(0, 460)); g.knows = g.knows.slice(-LIMITS.knows); } return near.map((g) => g.id);
}
/** Someone new is on the line, or on the step. */
export function admitCaller(night, raw) {
  const text = clip(raw?.who, 500); if (!text) return null; const voices = ['beacon', 'gleam', 'meridian', 'quartz', 'aabha', 'stone', 'vesper', 'halo'];
  return (night.guests.caller = { id: 'caller', name: clip(raw.name, 40) || 'A voice', who: text, voice: pick(raw.voice, voices), medium: pick(raw.kind, ['phone', 'door']), where: raw.kind === 'door' ? 'doorstep' : 'line', want: clip(raw.want, 300), secret: clip(raw.secret, 300), mood: clip(raw.mood, 140), opinion: '', opening: clip(raw.opening, 200), trust: 0, knows: [], notes: [], met: false });
}
/** Calls everyone to the lobby for the last word. The challenger is whoever likes the visitor least of those they have met. */
export function gather(night) {
  if (night.gathering) return night.gathering; const all = Object.values(night.guests).filter((g) => GUESTS[g.id]); for (const g of all) { g.where = 'lobby'; g.following = false; }
  const rivals = all.filter((g) => g.id !== 'maureen').sort((a, b) => Number(b.met) - Number(a.met) || a.trust - b.trust); const challenger = rivals[0]?.id ?? null;
  const sides = Object.fromEntries(rivals.map((g) => [g.id, g.trust >= 3 ? 'with' : g.id === challenger || g.trust <= -2 ? 'against' : 'unsure'])); return (night.gathering = { stage: 'question', speaker: 'maureen', challenger, sides, moved: [], called: [] });
}
export const SIDES = ['with', 'against', 'unsure'];
/** Residents cross the carpet as the argument wins or loses them. At most two at a time, so each one is seen. */
export function sway(night, moves) {
  const s = night.gathering; if (!s?.sides || night.ended) return []; const out = [];
  for (const m of list(moves)) { if (out.length >= 2 || !Object.hasOwn(s.sides, String(m?.id)) || !SIDES.includes(m.side) || s.sides[m.id] === m.side) continue; s.sides[m.id] = m.side; const e = { type: 'side', guest: m.id, side: m.side, text: clip(m.why, 160) }; s.moved = [...s.moved, `${GUESTS[m.id].name} went ${m.side === 'with' ? 'over to the visitor' : m.side === 'against' ? 'against the visitor' : 'back to undecided'}: ${e.text}`].slice(-8); out.push(e); }
  return out;
}
/** Whoever is least convinced gets the floor. */
export function objector(night) { const s = night.gathering, heard = s.called ?? [], by = (side) => Object.keys(s.sides).filter((id) => s.sides[id] === side && !heard.includes(id)).sort((a, b) => Number(night.guests[b].met) - Number(night.guests[a].met) || night.guests[a].trust - night.guests[b].trust); return by('against')[0] ?? by('unsure')[0] ?? (heard.includes(s.challenger) ? null : s.challenger); }
/** "Priya, do you want to go back?" hands Priya the floor at once. "Priya wants to go back" does not. */
/** Whose name the visitor has just called: "Colin, what do you want?", "Priya, save us a slice", "Oi, Bev!" but not "Colin wants a lift" or "Bev, Dot and Colin". */
export function addressed(text, ids) {
  const tail = String(text ?? '').slice(-160), names = Object.values(GUESTS).map((g) => g.name).join('|');
  return ids.find((id) => { const n = GUESTS[id].name; return new RegExp(`\\b${n}\\b\\s*,?\\s+(and |so |love,? |then,? )?((do|would|are|did|can|could|will|have|were) you|what|how|why|tell)\\b`, 'i').test(tail) || new RegExp(`(^|[.!?…]\\s*|\\b(?:oi|hey|here|right|so|well|and|but|now),?\\s+)${n}\\s*[,.!?]+\\s*(?!(?:and|or|who|${names})\\b)\\w`, 'i').test(tail) || new RegExp(`\\b(?:oi|hey),?\\s+${n}\\b`, 'i').test(tail); }) ?? null;
}
export function spokenTo(night, text) { const s = night.gathering; return addressed(text, Object.keys(s?.sides ?? {}).filter((id) => id !== s.speaker && !s.called.includes(id))); }
/** Who the question is about, if they live here: they should not be talked over all night and never asked. */
export function subject(night) { const q = night.question.toLowerCase(); return Object.keys(night.gathering?.sides ?? {}).map((id) => ({ id, at: q.search(new RegExp(`\\b${GUESTS[id].name.toLowerCase()}\\b`)) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.id ?? null; }
const names = (ids) => { const n = ids.map((id) => GUESTS[id].name); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
export function stood(night) { const s = night.gathering?.sides; if (!s) return ''; const w = Object.keys(s).filter((id) => s[id] === 'with'), a = Object.keys(s).filter((id) => s[id] === 'against'); return w.length ? `${names(w)} stood with you.${a.length ? ` ${names(a)} did not.` : ''}` : a.length ? `Nobody stood with you. ${names(a)} stood against.` : 'Nobody could make up their minds about you.'; }
export function drop(night, name) { const i = night.items.findIndex((x) => x.name === name); return i < 0 ? null : night.items.splice(i, 1)[0]; }

/** Applies what the director proposed. Returns { events, refused }: only events happened. */
export function applyTurn(night, turn, speaker, where = 'lobby', talking = null) {
  const events = [], refused = []; const me = night.guests[speaker];
  if (night.ended) return { events, refused: ['the night is over'] };
  if (turn?.claim) night.claim = clip(turn.claim, 200);
  if (me) {
    me.met = true; me.trust = Math.max(-5, Math.min(5, me.trust + Math.max(-2, Math.min(2, Number(turn?.trust_change) || 0))));
    if (turn?.mood) me.mood = clip(turn.mood, 80);
    if (turn?.note) { me.notes.push(clip(turn.note, 200)); me.notes = me.notes.slice(-LIMITS.notes); }
  }
  for (const g of list(turn?.gossip).slice(0, 3)) {
    const to = night.guests[g?.to]; if (!to || g.to === speaker || !g.text) continue;
    hears(night, g.to, `${nameOf(night, speaker)} says: ${clip(g.text, 200)}`);
  }
  for (const a of list(turn?.actions).slice(0, 4)) {
    const no = (why) => refused.push(`${clip(a?.type, 20)}: ${why}`); const room = findRoom(night, a?.target);
    if (night.gathering && ['move', 'follow', 'grow_room'].includes(a?.type)) { no('everybody is staying in the lobby until this is settled'); continue; }
    switch (a?.type) {
      case 'unlock': case 'lock': {
        if (!room) { no('no such room'); break; } const lock = a.type === 'lock';
        if (lock && where === room.id) { no('the visitor is inside'); break; }
        if (room.locked === lock) { no(`already ${lock ? 'locked' : 'open'}`); break; }
        room.locked = lock; events.push({ type: a.type, room: room.id, sign: room.sign }); break;
      }
      case 'lights': night.mood = pick(a.target, KIT.mood); events.push({ type: 'lights', mood: night.mood }); break;
      case 'weather': night.weather = pick(a.target, KIT.weather); events.push({ type: 'weather', weather: night.weather }); break;
      case 'give': { const name = clip(a.target, 60); if (!name) { no('nothing named'); break; } if (night.items.length >= LIMITS.items) { no('their hands are full'); break; }
        if (night.items.some((i) => i.name.toLowerCase() === name.toLowerCase())) { no('they already have it'); break; }
        const item = { name, text: clip(a.detail, 220), shape: shapeOf(name), from: speaker }; night.items.push(item); events.push({ type: 'give', item }); break; }
      case 'take': { const i = night.items.findIndex((x) => x.name.toLowerCase() === clip(a.target, 60).toLowerCase()); if (i < 0) { no('the visitor does not have that'); break; }
        const item = night.items.splice(i, 1)[0]; if (me) me.has = [...(me.has ?? []), item.name].slice(-6); events.push({ type: 'take', item }); break; }
      case 'move': { const id = clip(a.target, 20).toLowerCase(); const g = night.guests[id]; const dest = clip(a.detail, 60).toLowerCase(); const to = findRoom(night, dest)?.id ?? (['lobby', 'corridor'].includes(dest) ? dest : null);
        if (!g || !to) { no('no such guest or place'); break; } if (g.where === to) { no('already there'); break; } if (night.rooms.find((r) => r.id === to)?.locked) { no('that door is locked'); break; }
        if (id === talking && GUESTS[id]) { /* nobody dissolves in the middle of a conversation: they lead the visitor there instead */ if (to === where) { no('you are both there already'); break; } if (g.following && g.leading === to) { no('already leading the visitor there'); break; } g.leading = to; if (!g.following) { for (const o of Object.values(night.guests)) o.following = false; g.following = true; } events.push({ type: 'follow', guest: id, on: true, to }); break; }
        g.where = to; g.following = false; events.push({ type: 'move', guest: id, to }); break; }
      case 'follow': { const id = clip(a.target, 20).toLowerCase(), g = night.guests[id]; if (!g || !GUESTS[id]) { no('no such guest'); break; } const on = !/^(stop|no|off|stay)/i.test(clip(a.detail, 20)); if (Boolean(g.following) === on) { no(on ? 'already coming along' : 'not following anyway'); break; }
        if (on) for (const o of Object.values(night.guests)) o.following = false; g.following = on; events.push({ type: 'follow', guest: id, on }); break; }
      case 'grow_room': { if (night.rooms.length >= LIMITS.rooms) { no('the hotel has no more walls'); break; } if (!a.room) { no('no room described'); break; }
        const made = cleanRoom(a.room, night.rooms.length); if (night.rooms.some((r) => r.sign.toLowerCase() === made.sign.toLowerCase())) made.sign = `${made.sign} ½`.slice(0, 26);
        night.rooms.push(made); night.growths++; events.push({ type: 'grow', room: made }); break; }
      case 'appear': { const name = clip(a.target, 50); night.arrivals ??= []; if (!name || !a.detail) { no('nothing named'); break; } const same = (x) => x.name.toLowerCase().replace(/^(the|a|an) /, ''); if (night.arrivals.some((x) => same(x) === same({ name }))) { no('already here'); break; } if (night.arrivals.filter((x) => !x.kept).length >= LIMITS.arrivals) { no('enough has turned up for one night'); break; }
        const arrival = { name, text: clip(a.detail, 220), body: pick(a.body, BODIES) }; night.arrivals.push(arrival); events.push({ type: 'appear', arrival }); break; }
      case 'sound': if (KIT.sounds.includes(a.target)) events.push({ type: 'sound', sound: a.target }); else no('no such sound'); break;
      case 'fact': { const f = clip(a.detail || a.target, 320); if (f) { night.facts.push(f); night.facts = night.facts.slice(-LIMITS.facts); events.push({ type: 'fact', text: f }); } break; }
      case 'end_night': if (!night.gathering) { /* a story that comes to a head early is settled in front of everybody, never skipped */ if (night.elapsed < 300) { no('too early'); break; } events.push({ type: 'muster' }); break; } night.ended = clip(a.detail || a.target, 200) || 'You left.'; events.push({ type: 'end', reason: night.ended }); break;
      default: no('unknown');
    }
  }
  return { events, refused };
}

export const describe = (e, night) => { const sign = e.sign ?? night.rooms.find((r) => r.id === e.room)?.sign; return ({
  unlock: `The door marked "${sign}" is now unlocked.`, lock: `The door marked "${sign}" is now locked.`, lights: `The lights are now: ${e.mood}.`, weather: `Outside: ${e.weather}.`,
  give: `The visitor now has: ${e.item?.name}.`, take: `The visitor no longer has: ${e.item?.name}.`, move: `${nameOf(night, e.guest)} has gone to ${night.rooms.find((r) => r.id === e.to)?.name ?? `the ${e.to}`}.`, follow: e.on ? `${nameOf(night, e.guest)} is now walking with the visitor${e.to ? `, and wants to show them ${night.rooms.find((r) => r.id === e.to)?.name ?? `the ${e.to}`}. You are still together, wherever you both are now; you get there when the visitor walks there` : ''}.` : `${nameOf(night, e.guest)} has stopped following the visitor.`,
  grow: `Down the corridor a door that was not there before is working its way out of the wall, marked "${e.room?.sign}": ${e.room?.name}. It only shows itself when somebody walks down there to look.`, appear: `${capital(called(e.arrival?.name))} is about to turn up, in a few seconds. Do not describe it yet; you will be told the moment it is there.`, sound: `A sound: ${e.sound}.`, fact: `Now true: ${e.text}`, muster: 'Maureen is about to ring for everybody, so that it can be settled in the lobby.', end: `The night ends: ${e.reason}` })[e.type] ?? ''; };

// ---- memory between nights ----
/** Rooms the visitor talked into being stay in the hotel. One of them is standing open on each later night. */
export function reopen(night, memory) {
  const kept = list(memory?.rooms); if (!kept.length || night.rooms.length >= LIMITS.rooms) return null; const k = kept[(night.number + kept.length) % kept.length];
  const room = { ...cleanRoom({ ...k, note: '', find: null }, night.rooms.length), locked: false, find: null, vista: 'kept', view: clip(k.view, 260), madeOn: k.night };
  night.rooms.push(room); night.facts.push(`"${room.sign}" (${room.name}) was not in the hotel until the visitor described it into being on their night ${k.night}, when they said they were ${clip(k.claim, 90)}. It has been here ever since. Residents have been using it.`); return { room, image: k.image };
}
/** An animal that turned up on an earlier night never quite left. */
export function lodger(night, memory) {
  const k = list(memory?.pets).at(-1); if (!k?.name || !k.image) return null; const a = { name: clip(k.name, 50), text: clip(k.text, 220), body: pick(k.body, BODIES), kept: Number(k.night) || 1 }; (night.arrivals ??= []).push(a);
  night.facts.push(`${capital(called(a.name))} turned up on the visitor's night ${a.kept}, when they said they were ${clip(k.claim, 90) || 'nobody in particular'}, and has lived in the hotel ever since. Everybody is used to it by now and has opinions about it. It always goes to the visitor.`); return { ...a, image: k.image, ratio: k.ratio };
}
export const newMemory = () => ({ v: 1, id: Math.random().toString(36).slice(2, 10), nights: 0, guests: {}, past: [], keepsakes: [], portraits: [], callers: [], pets: [] });
/** Whatever the browser kept, in a shape the rest of the game can rely on. */
export function mend(raw) { const ok = (v) => v && typeof v === 'object' && !Array.isArray(v), fresh = newMemory(); if (!ok(raw)) return fresh; const m = { ...fresh, ...raw, nights: Math.max(0, Math.floor(Number(raw.nights)) || 0), guests: ok(raw.guests) ? raw.guests : {} }; for (const k of ['past', 'keepsakes', 'portraits', 'callers', 'rooms', 'pets']) m[k] = list(m[k]).filter(ok); return m; }
export function remember(memory, night, dawn) {
  memory.nights = Math.max(memory.nights, night.number);
  for (const d of list(dawn?.diaries)) { if (!night.guests[d?.id]?.met) continue; const g = (memory.guests[d.id] ??= { diary: [], met: 0, feeling: '' }); g.met++; g.feeling = clip(d.feeling, 120); g.diary = [...g.diary, `Night ${night.number}: ${clip(d.entry, 420)}`].slice(-6); }
  memory.past = [...memory.past, { n: night.number, title: night.title, claim: night.claim, summary: clip(dawn?.summary, 200), settled: clip(dawn?.settled, 200) }].slice(-14);
  const kept = cleanItem(dawn?.keepsake, 'the night'); if (kept) memory.keepsakes = [...(memory.keepsakes ?? []), { ...kept, night: night.number }].slice(-LIMITS.keepsakes);
  const c = night.guests.caller; if (c?.met) memory.callers = [...(memory.callers ?? []).filter((x) => x.name !== c.name), { name: c.name, who: clip(c.who, 300), voice: c.voice, night: night.number, notes: clip(c.notes.slice(-2).join(' '), 300) }].slice(-LIMITS.callers);
  return memory;
}
