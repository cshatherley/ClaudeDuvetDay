import * as T from 'three';
import { makeLayout, rng, GUESTS, GUEST_IDS } from '../shared/world.js';
import { makeProp, mat, PROPS, animate, trinket } from './props.js';
import { face, isPainted, neverBleach, paintedProp, softBeam } from './furniture.js'; import { SHAPE } from './painted.js';

const CELL = 3, H = 2.9, ROOM = 7, VIEW = -2.3; // VIEW: where a room with a far view stops being a room
const loader = new T.TextureLoader(); const cache = new Map();
export function texture(name, rx = 1, ry = 1) { const k = `${name}|${rx}|${ry}`; if (cache.has(k)) return cache.get(k); const x = loader.load(`/art/${name}.webp`); x.colorSpace = T.SRGBColorSpace; x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx, ry); x.anisotropy = 8; cache.set(k, x); return x; }
const WALL = { teal: ['wallpaper', '#ffffff', 1.6], red: ['wallpaper-red', '#ffffff', 1.6], green: ['wallpaper-green', '#ffffff', 1.6], panel: ['panel', '#ffffff', 2.4], bare: ['wallpaper-green', '#9b8f7d', 6], stone: ['boards', '#7d8486', 3], night: [null, '#0a1220', 1] };
const FLOOR = { carpet: ['carpet', '#ffffff', 2], boards: ['boards', '#ffffff', 2.4], tiles: ['tiles', '#ffffff', 2.4], sand: [null, '#b39a6b', 1], water: [null, '#123c46', 1], grass: [null, '#2c4a2c', 1], snow: [null, '#cfd9df', 1] };
const LIGHT = { warm: ['#ffb870', 1.0, '#5a4636'], cold: ['#b8d8e8', 1.0, '#3c4c58'], red: ['#ff5a44', 1.0, '#4a2020'], green: ['#8be0a0', 0.9, '#234034'], candle: ['#ff9b45', 0.75, '#33241c'], moon: ['#a9c4e8', 0.8, '#26344c'], none: ['#8090a8', 0.16, '#151a24'] };
const surface = ([tex, color, size], w, h) => new T.MeshStandardMaterial({ map: tex ? texture(tex, +(w / size).toFixed(2), +(h / size).toFixed(2)) : null, color, roughness: 0.88 });
const plane = (w, h, m) => new T.Mesh(new T.PlaneGeometry(w, h), m);

function label(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#a98238'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#4a3414'; g.lineWidth = 8; g.strokeRect(12, 12, 488, 136);
  g.fillStyle = '#23170a'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 92; do { g.font = `600 ${s}px Georgia, serif`; s -= 4; } while (g.measureText(text).width > 450 && s > 24); g.fillText(text, 256, 84);
  const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map: x, metalness: 0.35, roughness: 0.4, emissive: '#6a5020', emissiveIntensity: 0.25 });
}

const inside = (x, z, a, b, c, d) => x > a - 0.22 && x < b + 0.22 && z > c - 0.22 && z < d + 0.22;
/** The part of a piece of furniture you could bump into: not beams of light, rugs, or anything overhead. */
function bounds(g) { const all = new T.Box3(), b = new T.Box3(); g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || o.material.depthWrite === false) return; o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); if (b.min.y < 1.8 && b.max.y > 0.12) all.union(b); }); return all; }
export class Hotel {
  constructor(scene, night, memory = {}) {
    this.memory = memory; this.things = []; this.finds = []; this.shelf = [];
    this.scene = scene; this.night = night; this.root = new T.Group(); scene.add(this.root); this.zones = {}; this.doors = []; this.people = {}; this.blocks = { main: [] }; this.notes = [];
    this.layout = makeLayout(night.seed); this.slots = [...this.layout.slots]; const r = rng(`look${night.seed}`); this.theme = ['teal', 'red', 'green'][Math.floor(r() * 3)]; this.r = r;
    this.main = this.zone('main', 0); this.buildLobby(); this.buildCorridor(); for (const room of night.rooms) this.addRoom(room);
    for (const id of Object.keys(night.guests)) if (GUESTS[id]) this.addPerson(id);
    this.hangPast();
    this.pool = Array.from({ length: 9 }, () => { const l = new T.PointLight('#ffb870', 0, 11, 1.7); this.root.add(l); return l; });
    this.hemi = new T.HemisphereLight('#8a7a68', '#1c1a1e', 0.55); this.root.add(this.hemi); this.show('main');
  }
  zone(id, x) { const g = new T.Group(); g.position.x = x; this.root.add(g); this.zones[id] = { id, group: g, x, lights: [] }; this.blocks[id] ??= []; return this.zones[id]; }
  show(id) { this.current = id; for (const z of Object.values(this.zones)) z.group.visible = z.id === id; }
  wall(z, w, h, m, x, y, zz, ry) { const p = plane(w, h, m); p.position.set(x, y, zz); p.rotation.y = ry; z.group.add(p); return p; }
  sconce(z, x, y, zz, ry, color = '#ffb870', power = 1) {
    const g = new T.Group(); g.position.set(x, y, zz); g.rotation.y = ry; z.group.add(g); g.userData.lamp = true;
    const map = texture('p/sconce'), bulbM = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffe3b8', emissiveIntensity: 1, transparent: true, alphaTest: 0.35, side: T.DoubleSide, roughness: 1 }); const s = plane(0.52 * SHAPE.sconce, 0.52, bulbM); s.position.set(0, 0.06, 0.1); g.add(s);
    z.lights.push({ pos: new T.Vector3(x + Math.sin(ry) * 0.85, y + 0.1, zz + Math.cos(ry) * 0.85), color: new T.Color(color), power, bulbs: [bulbM], seed: Math.random() * 100 }); g.userData.light = z.lights.at(-1);
  }
  prop(z, name, x, zz, ry) {
    const g = makeProp(name); g.position.set(x, 0, zz); g.rotation.y = ry; const solid = bounds(g); if (isPainted(name)) { const beams = []; g.traverse((o) => { if (o.isMesh) { if (o.material.depthWrite === false) { beams.push(o); softBeam(o); } else o.visible = false; } }); if (!beams.length) g.clear(); const card = paintedProp(name, texture(`p/${name}`), PROPS[name].wall); g.add(card); (z.cards ??= []).push({ card, prop: g }); } z.group.add(g); if (g.getObjectByName('sea')) g.getObjectByName('sea').material = new T.MeshBasicMaterial({ map: texture('sea'), color: '#b8c4c8' });
    this.things.push({ zone: z.id, name, x, z: zz });
    const cv = g.getObjectByName('canvas'); if (cv) cv.material = new T.MeshStandardMaterial({ map: texture(`painting-${1 + Math.floor(this.r() * 6)}`) });
    for (const l of g.userData.lights ?? []) { const p = new T.Vector3(l.x, l.y, l.z).applyAxisAngle(new T.Vector3(0, 1, 0), ry).add(new T.Vector3(x, 0, zz)); z.lights.push({ pos: p, color: new T.Color(l.color), power: l.power, bulbs: [], seed: Math.random() * 100 }); }
    if (!['candles', 'moon', 'balloons'].includes(name)) { if (!solid.isEmpty()) this.blocks[z.id].push([solid.min.x, solid.max.x, solid.min.z, solid.max.z]); } return g;
  }
  /** Something painted that is only there to be looked at, or poked. */
  dress(z, name, x, zz, ry, wall = true, called = name) { const g = new T.Group(); g.position.set(x, 0, zz); g.rotation.y = ry; const card = paintedProp(name, texture(`p/${name}`), wall); g.add(card); z.group.add(g); (z.cards ??= []).push({ card, prop: g }); if (called) this.things.push({ zone: z.id, name: called, x, z: zz }); return g; }
  /** Plaster moulding where the walls meet the ceiling. */
  cornice(z, w, d, h, cz) { const m = mat('#a59372'); for (const [x, zz, l, turn] of [[0, cz - d / 2, w, 0], [0, cz + d / 2, w, 0], [-w / 2, cz, d, 1], [w / 2, cz, d, 1]]) for (const [y, t] of [[h - 0.05, 0.2], [h - 0.14, 0.1]]) { const b = new T.Mesh(new T.BoxGeometry(turn ? t : l, 0.1, turn ? l : t), m); b.position.set(x, y, zz); z.group.add(b); } }
  painting(z, x, y, zz, ry, name, s = 0.95) { const g = new T.Group(); g.position.set(x, y, zz); g.rotation.y = ry; const f = new T.Mesh(new T.BoxGeometry(s + 0.14, s + 0.14, 0.05), mat('#8a6a2c', { metalness: 0.6, roughness: 0.45 })); f.position.z = 0.025; const p = plane(s, s, new T.MeshStandardMaterial({ map: typeof name === 'string' ? texture(name) : name, roughness: 0.6 })); p.position.z = 0.056; g.add(f, p); g.userData.canvas = p; z.group.add(g); return g; }

  buildLobby() {
    const z = this.main, W = 10, D = 9, HH = 3.6, side = surface(WALL[this.theme], D, HH - 1.1), end = surface(WALL[this.theme], W, HH - 1.1), pan = surface(['panel', '#ffffff', 1.1], D, 1.1), panE = surface(['panel', '#ffffff', 1.1], W, 1.1);
    const f = plane(W, D, surface(FLOOR.tiles, W, D)); f.rotation.x = -Math.PI / 2; f.position.set(0, 0, D / 2); z.group.add(f); const c = plane(W, D, surface(['ceiling', '#c9bb9c', 2.4], W, D)); c.rotation.x = Math.PI / 2; c.position.set(0, HH, D / 2); z.group.add(c); this.cornice(z, W, D, HH, D / 2);
    for (let i = 0; i < 3; i++) { const rug = plane(3, 2.25, surface(['carpet', '#ffffff', 1.5], 3, 2.25)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 1.35 + i * 2.25); z.group.add(rug); }
    for (const [x, ry] of [[-W / 2, Math.PI / 2], [W / 2, -Math.PI / 2]]) { this.wall(z, D, HH - 1.1, side, x, 1.1 + (HH - 1.1) / 2, D / 2, ry); this.wall(z, D, 1.1, pan, x, 0.55, D / 2, ry); }
    this.wall(z, W, HH - 1.1, end, 0, 1.1 + (HH - 1.1) / 2, D, Math.PI); this.wall(z, W, 1.1, panE, 0, 0.55, D, Math.PI);
    for (const s of [-1, 1]) { const w = W / 2 - CELL / 2, x = s * (CELL / 2 + w / 2); this.wall(z, w, HH - 1.1, surface(WALL[this.theme], w, HH - 1.1), x, 1.1 + (HH - 1.1) / 2, 0, 0); this.wall(z, w, 1.1, surface(['panel', '#ffffff', 1.1], w, 1.1), x, 0.55, 0, 0); const post = new T.Mesh(new T.BoxGeometry(0.18, HH, 0.22), mat('#4a2c1a')); post.position.set(s * 1.55, HH / 2, 0.05); z.group.add(post); }
    const lintel = new T.Mesh(new T.BoxGeometry(CELL + 0.3, HH - H + 0.2, 0.2), mat('#4a2c1a')); lintel.position.set(0, H + (HH - H) / 2, 0.05); z.group.add(lintel);
    // the desk, angled so Maureen sees the front door
    const wood = surface(['panel', '#ffffff', 1.15], 3, 1.15), desk = new T.Mesh(new T.BoxGeometry(3, 1.08, 0.6), wood); desk.position.set(-2.9, 0.54, 3); z.group.add(desk); const top = new T.Mesh(new T.BoxGeometry(3.2, 0.06, 0.78), mat('#5a3520', { roughness: 0.62 })); top.position.set(-2.9, 1.1, 3); z.group.add(top); this.blocks.main.push([-5, -1.35, 0.4, 3.45]);
    const rack = texture('p/keyrack'), keys = plane(2.5, 2.5 / SHAPE.keyrack, new T.MeshStandardMaterial({ map: rack, emissiveMap: rack, emissive: '#ffffff', emissiveIntensity: 0.12, transparent: true, alphaTest: 0.35, roughness: 1 })); keys.position.set(-3.1, 2, 0.05); z.group.add(keys);
    const bell = new T.Mesh(new T.SphereGeometry(0.07, 16, 8, 0, 7, 0, 1.6), mat('#d0a850', { metalness: 0.9, roughness: 0.2 })); bell.position.set(-1.9, 1.13, 3.1); z.group.add(bell); this.bell = bell;
    const book = new T.Mesh(new T.BoxGeometry(0.5, 0.04, 0.34), mat('#e6dcc0')); book.position.set(-2.7, 1.15, 3.1); book.rotation.y = 0.1; const pages = plane(0.54, 0.36, new T.MeshStandardMaterial({ map: texture('ledger'), roughness: 0.9 })); pages.rotation.x = -Math.PI / 2; pages.position.y = 0.022; book.add(pages); z.group.add(book);
    // front door
    const d = plane(1.7, 2.5, new T.MeshStandardMaterial({ map: texture('door'), color: '#8fa0a0' })); d.position.set(0, 1.25, D - 0.03); d.rotation.y = Math.PI; z.group.add(d); this.front = { x: 0, z: D };
    for (const x of [-2.6, 2.6]) { const w = plane(1.5, 1.5, new T.MeshBasicMaterial({ map: texture('sea'), color: '#9fb0b8' })); w.position.set(x, 1.95, D - 0.03); w.rotation.y = Math.PI; z.group.add(w); const fr = this.painting(z, x, 1.95, D - 0.01, Math.PI, 'sea', 1.5); fr.userData.canvas.material = w.material; w.visible = false; }
    this.prop(z, 'armchair', 3.6, 6.6, -2.2); this.prop(z, 'armchair', 3.7, 4.6, -1.1); this.prop(z, 'table', 4.35, 7.75, 0); this.dress(z, 'fireplace', 4.99, 5.6, -Math.PI / 2); this.blocks.main.push([4.55, 5, 4.7, 6.5]); this.dress(z, 'chandelier', 0, 5.2, 0, false); this.dress(z, 'gull', -4.99, 1.7, Math.PI / 2, true, 'the stuffed gull'); this.dress(z, 'coatstand', -4.3, 0.55, 0.6, false, 'coat_stand'); this.prop(z, 'clock', 4.98, 2.4, -Math.PI / 2); this.prop(z, 'flowers', ...(this.memory.keepsakes?.length ? [-4.45, 8.4, 0] : [3.9, 0.6, 0])); this.prop(z, 'umbrellas', 1.6, 8.5, 0); this.prop(z, this.r() < 0.5 ? 'piano' : 'fish_tank', -4.98, 6.6, Math.PI / 2);
    this.prop(z, 'phone', -4.98, 4.15, Math.PI / 2); this.spots = { phone: { x: -4.55, z: 4.15 }, door: { x: 0, z: 8.6 }, book: { x: -2.7, z: 3.1 }, bell: { x: -1.9, z: 3.1 } }; if (this.memory.keepsakes?.length) this.buildShelf(z); else this.painting(z, 2.9, 1.95, 0.01, 0, 'painting-4', 1.1); this.painting(z, 4.99, 2.5, 5.6, -Math.PI / 2, `painting-${1 + Math.floor(this.r() * 3)}`, 1.1);
    this.sconce(z, -4.97, 2.2, 5.3, Math.PI / 2, '#ffb870', 0.7); this.sconce(z, 4.97, 2.2, 7.6, -Math.PI / 2); this.sconce(z, 1.85, 2.2, 0.03, 0); this.sconce(z, -1.75, 2.2, 0.03, 0, '#ffc480', 1.1); this.sconce(z, 1.3, 2.3, D - 0.03, Math.PI, '#ffb870', 0.9);
    z.lights.push({ pos: new T.Vector3(-2.6, 2.3, 3.9), color: new T.Color('#ffc98c'), power: 0.8, bulbs: [], seed: 3 }, { pos: new T.Vector3(0, 2.3, 5.2), color: new T.Color('#ffcf98'), power: 1.2, bulbs: [], seed: 5 }, { pos: new T.Vector3(4.2, 0.7, 5.6), color: new T.Color('#ff8a3c'), power: 0.8, bulbs: [], seed: 9, fire: true });
  }
  wallAt({ x, z, side }) { const cx = x * CELL, cz = z * CELL - CELL / 2, h = CELL / 2; return [[cx, cz - h, 0], [cx + h, cz, -Math.PI / 2], [cx, cz + h, Math.PI], [cx - h, cz, Math.PI / 2]][side]; }
  buildCorridor() {
    const z = this.main, w1 = surface(WALL[this.theme], CELL, H - 1), w2 = surface(['panel', '#ffffff', 1], CELL, 1), fl = surface(FLOOR.carpet, CELL, CELL), ce = surface(['ceiling', '#a39678', 2.4], CELL, CELL);
    for (const [x, zz] of this.layout.cells) { const f = plane(CELL, CELL, fl); f.rotation.x = -Math.PI / 2; f.position.set(x * CELL, 0, zz * CELL - CELL / 2); const c = plane(CELL, CELL, ce); c.rotation.x = Math.PI / 2; c.position.set(x * CELL, H, zz * CELL - CELL / 2); z.group.add(f, c); }
    const reserved = new Set(this.slots.slice(0, 9).map((s) => `${s.x},${s.z},${s.side}`)); this.portraits = [];
    this.layout.walls.forEach((s, i) => { const [x, zz, ry] = this.wallAt(s); this.wall(z, CELL, H - 1, w1, x, 1 + (H - 1) / 2, zz, ry); this.wall(z, CELL, 1, w2, x, 0.5, zz, ry); const rail = new T.Mesh(new T.BoxGeometry(CELL, 0.06, 0.05), mat('#3a2114')); rail.position.set(x, 1, zz); rail.rotation.y = ry; z.group.add(rail);
      const nx = Math.sin(ry), nz = Math.cos(ry); if (reserved.has(`${s.x},${s.z},${s.side}`)) { if (i % 2 === 0) this.sconce(z, x + nz * 1.15 + nx * 0.02, 2.05, zz - nx * 1.15 + nz * 0.02, ry); return; }
      if (i % 3 === 0) this.portraits.push(this.painting(z, x + nx * 0.01, 1.75, zz + nz * 0.01, ry, `painting-${1 + Math.floor(this.r() * 6)}`)); else if (i % 3 === 1) this.sconce(z, x + nx * 0.02, 2.05, zz + nz * 0.02, ry); else if (this.r() < 0.45) this.dress(z, 'radiator', x, zz, ry); });
  }
  addRoom(room, avoid) {
    // A grown door appears on a wall the visitor is not looking at.
    let i = 0; if (avoid) { const far = this.slots.map((s, n) => { const [x, z] = this.wallAt(s); return { n, d: Math.hypot(x - avoid.x, z - avoid.z) }; }).filter((q) => q.d > 4).sort((a, b) => a.d - b.d)[0]; i = far?.n ?? 0; } else { const used = this.doors.map((d) => d.slot); i = Math.max(0, this.slots.findIndex((s) => !used.some((u) => Math.abs(u.x - s.x) + Math.abs(u.z - s.z) < 2))); }
    const slot = this.slots.splice(i, 1)[0]; if (!slot) return null; const [x, z, ry] = this.wallAt(slot); const nx = Math.sin(ry), nz = Math.cos(ry); const g = new T.Group(); g.position.set(x + nx * 0.02, 0, z + nz * 0.02); g.rotation.y = ry; this.main.group.add(g);
    for (const o of [...this.main.group.children]) if (o.userData.canvas && Math.hypot(o.position.x - x, o.position.z - z) < 0.6) { this.main.group.remove(o); this.portraits = this.portraits.filter((p) => p !== o); }
    for (const o of [...this.main.group.children]) if (o.userData.lamp && Math.hypot(o.position.x - x, o.position.z - z) < 0.75) { this.main.group.remove(o); this.main.lights = this.main.lights.filter((l) => l !== o.userData.light); }
    const frame = mat('#3a2114'); for (const s of [-1, 1]) { const f = new T.Mesh(new T.BoxGeometry(0.12, 2.24, 0.12), frame); f.position.set(s * 0.56, 1.12, 0.04); g.add(f); } const t = new T.Mesh(new T.BoxGeometry(1.24, 0.12, 0.12), frame); t.position.set(0, 2.24, 0.04); g.add(t);
    const dark = plane(1.02, 2.2, new T.MeshBasicMaterial({ color: LIGHT[room.light][2] })); dark.position.set(0, 1.1, 0.012); g.add(dark); const hinge = new T.Group(); hinge.position.set(-0.51, 0, 0.03); g.add(hinge); const leaf = new T.Mesh(new T.BoxGeometry(1.02, 2.18, 0.05), [frame, frame, frame, frame, new T.MeshStandardMaterial({ map: texture('door'), roughness: 0.6 }), frame]); leaf.position.set(0.51, 1.1, 0); hinge.add(leaf); const sign = plane(0.44, 0.14, label(room.sign)); sign.position.set(0.51, 1.72, 0.028); hinge.add(sign);
    const door = { room, slot, group: g, hinge, open: 0, target: 0, pos: new T.Vector3(x + nx * 0.1, 1.4, z + nz * 0.1), out: { x: x + nx * 1.1, z: z + nz * 1.1, yaw: Math.atan2(nx, nz) } }; this.doors.push(door); this.buildRoom(room); return door;
  }
  buildRoom(room) {
    const z = this.zone(room.id, 200 + Object.keys(this.zones).length * 60), W = ROOM, h = 3.2, r = rng(this.night.seed + room.id), L = LIGHT[room.light]; const open = room.wall === 'night' && !room.vista; const wm = surface(WALL[room.wall], W, h);
    const fd = room.vista ? W / 2 - VIEW : W; const fl = plane(open ? 40 : W, open ? 40 : fd, surface(FLOOR[room.floor], W, fd)); if (room.vista) fl.position.z = (W - fd) / 2; if (room.floor === 'water') { fl.material.roughness = 0.08; fl.material.metalness = 0.4; } fl.rotation.x = -Math.PI / 2; z.group.add(fl); z.fog = open ? 0.05 : 0.03; z.ambient = new T.Color(L[2]);
    if (open) { const sky = new T.Mesh(new T.SphereGeometry(24, 24, 12), new T.MeshBasicMaterial({ color: '#0a1220', side: T.BackSide, fog: false })); const pts = new Float32Array(900); for (let i = 0; i < 300; i++) { const a = r() * 6.283, e = 0.08 + r() * 1.4; pts.set([Math.cos(a) * Math.cos(e) * 23, Math.sin(e) * 23, Math.sin(a) * Math.cos(e) * 23], i * 3); } const st = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pts, 3)), new T.PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, fog: false })); z.group.add(sky, st); }
    else { for (const [x, zz, ry] of [[0, -W / 2, 0], [W / 2, 0, -Math.PI / 2], [0, W / 2, Math.PI], [-W / 2, 0, Math.PI / 2]]) { if (!room.vista || zz > 0) this.wall(z, W, h, wm, x, h / 2, zz, ry); else if (zz === 0) this.wall(z, W / 2 - VIEW, h, surface(WALL[room.wall], W / 2 - VIEW, h), x, h / 2, (W / 2 + VIEW) / 2, ry); } const cd = room.vista ? W / 2 - VIEW : W, c = plane(W, cd, surface(['ceiling', '#a89b7c', 2.4], W, cd)); c.rotation.x = Math.PI / 2; c.position.set(0, h, (W - cd) / 2); z.group.add(c); }
    if (!open && ['boards', 'tiles', 'concrete', 'lino'].includes(room.floor)) { const rug = plane(3.6, 2.8, surface(['carpet', ['#b9a2a0', '#8fa3a8', '#b3a27a'][Math.floor(r() * 3)], 1.5], 3.6, 2.8)); rug.rotation.x = -Math.PI / 2; rug.rotation.z = r() * 0.24 - 0.12; rug.position.set(0, 0.015, -0.4); z.group.add(rug); }
    if (room.vista) this.vista(z, room, wm);
    const dr = new T.Group(); dr.position.set(0, 0, W / 2 - 0.03); dr.rotation.y = Math.PI; const dp = plane(1.02, 2.18, new T.MeshStandardMaterial({ map: texture('door'), side: T.DoubleSide })); dp.position.y = 1.09; const fr = new T.Mesh(new T.BoxGeometry(1.26, 2.32, 0.05), mat('#3a2114')); fr.position.set(0, 1.16, -0.03); dr.add(fr, dp); z.group.add(dr);
    const walls = [[-1.9, -3.45, 0], [1.9, -3.45, 0], [-3.45, -1.2, Math.PI / 2], [3.45, -1.2, -Math.PI / 2], [-3.45, 1.7, Math.PI / 2], [3.45, 1.7, -Math.PI / 2], [0, -3.45, 0]], centre = [[-1.9, 0.6], [1.9, 0.6], [2, -1.6], [-2, -1.7], [2.5, 2.7], [-2.5, 2.7]]; if (room.vista) centre.splice(0, 4, [-2.1, 0.9], [2.1, 0.9], [2.4, -1.1], [-2.4, -1.1]); const wallQ = room.vista ? walls.filter((q) => q[1] > -3) : [...walls], ctr = [...centre]; let bigUsed = false;
    const order = [...room.props].sort((a, b) => (PROPS[b].big ? 1 : 0) - (PROPS[a].big ? 1 : 0));
    for (const p of order) { const d = PROPS[p]; let s; if (d.big && !d.wall && !bigUsed) { bigUsed = true; if (room.vista) { const s = r() < 0.5 ? -1 : 1; this.prop(z, p, s * 2, -0.5, s * -0.6); ctr.splice(0, ctr.length, [-s * 2.1, 0.9], [-s * 2.4, -1.1], [2.5, 2.7], [-2.5, 2.7]); } else this.prop(z, p, 0, -1.3, r() * 0.8 - 0.4); const mid = wallQ.findIndex((q) => q[0] === 0); if (mid >= 0) wallQ.splice(mid, 1); continue; }
      if (d.wall) { s = d.big ? wallQ.splice(wallQ.findIndex((q) => q[0] === 0) >= 0 ? wallQ.findIndex((q) => q[0] === 0) : 0, 1)[0] : wallQ.splice(Math.floor(r() * Math.min(4, wallQ.length)), 1)[0]; if (s) { this.prop(z, p, ...s); if (d.big) for (const n of [-1.9, 1.9]) { const i = wallQ.findIndex((q) => q[0] === n && q[1] < -3); if (i >= 0) wallQ.splice(i, 1); } } }
      else { s = ctr.splice(Math.floor(r() * Math.min(3, ctr.length)), 1)[0]; if (s) this.prop(z, p, s[0], s[1], Math.atan2(-s[0], 1.5 - s[1]) + r() * 0.4 - 0.2); } }
    z.lights.push({ pos: new T.Vector3(0, open ? 3.4 : 2.15, 1.3), color: new T.Color(L[0]), power: L[1] * (room.vista ? 1.35 : 2.1), bulbs: [], seed: 7 }); if (!open && room.light !== 'none' && room.light !== 'moon') { this.sconce(z, -0.95, 2.1, W / 2 - 0.03, Math.PI, L[0], L[1] * 0.7); }
    if (!open) { this.painting(z, W / 2 - 0.01, 1.9, 0.25, -Math.PI / 2, `painting-${1 + Math.floor(r() * 6)}`, 0.8); }
    if (room.note) { const g = new T.Group(); g.position.set(-3.05, 0, 0.25); const st = paintedProp('notestand', texture('p/notestand'), false), p = plane(0.2, 0.27, neverBleach(new T.MeshStandardMaterial({ color: '#c9bd9c', emissive: '#a08a50', emissiveIntensity: 0.35, side: T.DoubleSide }), 0.9)); p.position.set(-0.05, 0.96, 0.05); p.rotation.set(-0.16, 0, 0.09); st.add(p); g.add(st); z.group.add(g); (z.cards ??= []).push({ card: st, prop: g }); z.lights.push({ pos: new T.Vector3(-2.5, 1.3, 0.8), color: new T.Color('#ffc27a'), power: 0.28, bulbs: [], seed: 4 }); this.blocks[z.id].push([-3.35, -2.75, -0.05, 0.55]); this.notes.push({ room, zone: z.id, pos: new T.Vector3(z.x - 3.05, 0.85, 0.25), paper: p }); }
    if (room.find && !room.find.taken) { const g = new T.Group(); g.position.set(3.05, 0, 0.25); const st = paintedProp('notestand', texture('p/notestand'), false), it = trinket(room.find.shape); it.position.set(-0.03, 0.85, 0.09); st.add(it); g.add(st); z.group.add(g); (z.cards ??= []).push({ card: st, prop: g }); this.blocks[z.id].push([2.75, 3.35, -0.05, 0.55]); this.finds.push({ room, zone: z.id, x: 3.05, z: 0.25, mesh: it }); }
    z.group.visible = false; return z;
  }
  /** The far wall gives way to somewhere else: an arch, a little more floor, and a curved painting well beyond it. */
  vista(z, room, wm) {
    const W = ROOM, h = 3.2, top = 3.08, side = 0.06, back = VIEW, wood = mat('#3a2114'); const R = 5.6;
    const head = plane(W, h - top, wm); head.position.set(0, (h + top) / 2, back); z.group.add(head); for (const s of [-1, 1]) { const j = plane(side, top, wm); j.position.set(s * (W / 2 - side / 2), top / 2, back); z.group.add(j); const t = new T.Mesh(new T.BoxGeometry(0.14, top, 0.3), wood); t.position.set(s * (W / 2 - side), top / 2, back); z.group.add(t); } const lintel = new T.Mesh(new T.BoxGeometry(W - side * 2 + 0.14, 0.16, 0.3), wood); lintel.position.set(0, top, back); z.group.add(lintel);
    const fade = document.createElement('canvas'); fade.width = 4; fade.height = 64; const q = fade.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff'); q.fillStyle = gr; q.fillRect(0, 0, 4, 64); const fm = surface(FLOOR[room.floor], W, 1.6).clone(); fm.alphaMap = new T.CanvasTexture(fade); fm.transparent = true; fm.depthWrite = false; const f = plane(W, 1.6, fm); f.rotation.x = -Math.PI / 2; f.position.set(0, 0, back - 0.8); f.renderOrder = 2; z.group.add(f);
    const m = new T.MeshBasicMaterial({ color: '#05070a', side: T.BackSide, fog: false }); const geo = new T.CylinderGeometry(R, R, (Math.PI * R * 2) / 3, 48, 1, true, Math.PI / 2, Math.PI); const c = new T.Mesh(geo, m); c.position.set(0, 1.62, back); z.group.add(c); z.view = m; this.blocks[z.id].push([-W / 2, W / 2, back - 0.5, back + 0.55]);
    if (/^\d+$/.test(room.vista)) this.hangView(room.id, loader.load(`/art/v/${room.vista}.webp`));
  }
  hangView(id, t) { const m = this.zones[id]?.view; if (!m) return; t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.x = -1; t.anisotropy = 4; m.map = t; m.shown = 0; const z = this.zones[id], c = document.createElement('canvas'); c.width = c.height = 1; const lit = () => { const q = c.getContext('2d'); q.drawImage(t.image, 0, 0, 1, 1); const [r, g, b] = q.getImageData(0, 0, 1, 1).data; z.lights.push({ pos: new T.Vector3(0, 2, VIEW + 0.5), color: new T.Color(r / 255, g / 255, b / 255).multiplyScalar(1.4), power: 1.7, bulbs: [], seed: 7 }); }; if (t.image?.complete) lit(); else t.image ? t.image.addEventListener('load', lit) : (t.onUpdate = () => { t.onUpdate = null; lit(); }); m.needsUpdate = true; }
  /** What earlier nights left behind. */
  buildShelf(z) {
    const wood = mat('#4a2c1a'), g = new T.Group(); g.position.set(3.2, 0, 0.2); for (const y of [0.75, 1.3, 1.85]) { const b = new T.Mesh(new T.BoxGeometry(2, 0.04, 0.3), wood); b.position.y = y; g.add(b); } for (const x of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(0.05, 2.1, 0.32), wood); b.position.set(x, 1.05, 0); g.add(b); } z.group.add(g); this.blocks.main.push([2.2, 4.2, 0, 0.4]);
    this.memory.keepsakes.slice(-12).forEach((k, i) => { const it = trinket(k.shape), x = -0.72 + (i % 4) * 0.48, y = [1.32, 0.77, 1.87][Math.floor(i / 4)]; it.position.set(x, y, 0.02); g.add(it); this.shelf.push({ k, x: 3.2 + x, z: 0.2, y }); });
    z.lights.push({ pos: new T.Vector3(3.2, 2.3, 0.9), color: new T.Color('#ffc98c'), power: 0.3, bulbs: [], seed: 5 });
  }
  hangPast() { (this.memory.portraits ?? []).forEach((p, i) => { const q = this.portraits[i]; if (!q || !p.image) return; const t = loader.load(p.image); t.colorSpace = T.SRGBColorSpace; q.userData.canvas.material = new T.MeshStandardMaterial({ map: t, roughness: 0.6 }); q.userData.you = `Night ${p.night}. ${p.claim}`; }); }
  addPerson(id) {
    const tex = Object.fromEntries(['', '-talk', '-warm', '-cross'].map((s) => [s.slice(1) || 'base', texture(id + s)])); const h = { maureen: 1.66, desmond: 1.86, nerys: 1.72, colin: 1.7, bev: 1.7, kit: 1.74, dot: 1.54, priya: 1.68, samir: 1.79, winnie: 1.77 }[id];
    const m = new T.MeshStandardMaterial({ map: tex.base, emissiveMap: tex.base, emissive: '#ffffff', emissiveIntensity: 0.28, transparent: true, alphaTest: 0.35, side: T.DoubleSide, roughness: 1 }); neverBleach(m); const p = plane((h * 2) / 3, h, m); p.geometry.translate(0, h / 2, 0); const g = new T.Group(); g.add(p); const sh = new T.Mesh(new T.CircleGeometry(0.42, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.022; sh.scale.y = 0.55; g.add(sh);
    this.people[id] = { id, name: GUESTS[id].name, group: g, plane: p, shadow: sh, tex, mat: m, height: h, face: 'base', mouth: 0, fade: 1, seed: this.r() * 9 }; this.place(id);
  }
  cellAt([cx, cz]) { return { x: cx * CELL, z: cz * CELL - CELL / 2 }; }
  spot(id, where) {
    const n = GUEST_IDS.indexOf(id) - 1; if (this.night.gathering) { const all = Object.values(this.night.guests).filter((g) => GUESTS[g.id] && g.id !== 'maureen'); const i = all.findIndex((g) => g.id === id); if (id === this.night.gathering.speaker) return { zone: 'main', x: 0.05, z: 4.7 }; return id === 'maureen' ? { zone: 'main', x: -0.55, z: 3.9 } : { zone: 'main', x: [0.75, -1.75, 1.9, -2.8][i] ?? 2.8, z: [3.6, 4.35, 4.2, 5.2][i] ?? 5 }; }
    if (where === 'lobby') { if (id === 'maureen') return { zone: 'main', x: -2.9, z: 2.25 }; const [x, z] = [[2.4, 3.2], [2.3, 6.9], [-3.2, 5.9], [1.9, 1.5], [-2.2, 7.6]][n % 5]; return { zone: 'main', x, z }; }
    if (where === 'corridor') { const c = this.layout.cells; const p = this.cellAt(c[Math.min(c.length - 1, 3 + ((n * 2) % 9))]); return { zone: 'main', x: p.x + 0.55, z: p.z - 0.4 }; }
    const i = Object.values(this.night.guests).filter((g) => g.where === where).findIndex((g) => g.id === id); return { zone: this.zones[where] ? where : 'main', x: [-0.9, 0.6, -2][i] ?? 1.6, z: [0.75, 0.2, 1.8][i] ?? 1.6 };
  }
  put(p, s) { this.zones[s.zone].group.add(p.group); p.group.position.set(s.x, 0, s.z); p.zone = s.zone; }
  place(id) { const p = this.people[id], where = this.night.guests[id].where; this.put(p, this.spot(id, where)); p.fade = 0; p.seen = where; p.path = null; }
  doorOf(roomId) { return this.doors.find((d) => d.room.id === roomId); }
  /** Way-points through the corridor between two points in the main zone. */
  walkway(from, to) {
    const cells = this.layout.cells, near = (p) => cells.reduce((b, c, i) => { const q = this.cellAt(c), d = Math.hypot(q.x - p.x, q.z - p.z); return d < b.d ? { i, d } : b; }, { i: 0, d: 1e9 }).i;
    const a = near(from), b = near(to), out = [], inLobby = (p) => p.z > 0; const desk = (p) => p.x < -1.3 && p.z < 3 && p.z > 0; if (desk(from)) out.push({ x: -1.05, z: 0.95 });
    if (!inLobby(from) || !inLobby(to)) { const idx = new Map(cells.map((c, i) => [String(c), i])), start = inLobby(from) ? 0 : a, end = inLobby(to) ? 0 : b, prev = new Map([[start, null]]), q = [start]; while (q.length) { const i = q.shift(); if (i === end) break; for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const j = idx.get(`${cells[i][0] + dx},${cells[i][1] + dz}`); if (j !== undefined && !prev.has(j)) { prev.set(j, i); q.push(j); } } } const way = []; for (let i = end; i !== null && i !== undefined; i = prev.get(i)) way.unshift(this.cellAt(cells[i])); if (inLobby(from)) out.push({ x: 0, z: 0.8 }); out.push(...way); if (inLobby(to)) out.push({ x: 0, z: 0.8 }); }
    if (desk(to)) out.push({ x: -1.05, z: 0.95 }); out.push({ x: to.x, z: to.z }); return out;
  }
  /** Residents walk where they can be seen walking, and simply arrive where they cannot. */
  setOff(p) {
    const where = this.night.guests[p.id].where, from = p.zone === 'main' ? p.group.position : this.doorOf(p.zone)?.out, dest = this.spot(p.id, where), to = dest.zone === 'main' ? dest : this.doorOf(where)?.out; p.seen = where;
    if (this.current !== 'main' || !from || !to) { p.vanish = true; return; } const path = this.walkway(from, to); if (path.length > (this.night.gathering ? 7 : 15)) { p.vanish = true; return; } if (p.zone !== 'main') this.put(p, { zone: 'main', x: from.x, z: from.z }); p.path = path; p.into = dest.zone === 'main' ? null : where;
  }
  step(p, dt, held) {
    const g = this.night.guests[p.id], pos = p.group.position; p.walking = false;
    if (g.following) { if (p.zone !== this.current) { const y = this.you, at = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: y.x + Math.cos(k * 0.785) * 0.95, z: y.z + Math.sin(k * 0.785) * 0.95 })).find((q) => this.free(q.x, q.z)) ?? y; this.put(p, { zone: this.current, x: at.x, z: at.z }); p.fade = 0; this.trail.length = 0; } p.path = null; p.vanish = false; const d = Math.hypot(this.you.x - pos.x, this.you.z - pos.z); if (d > 1.7) { let t = this.trail.find((q) => Math.hypot(q.x - this.you.x, q.z - this.you.z) < Math.max(1.5, d - 0.35)) ?? this.you; this.go(p, t, dt, d > 4 ? 4 : 2.6); } g.where = this.current === 'main' ? (pos.z > 0 ? 'lobby' : 'corridor') : this.current; p.seen = g.where; return; }
    if (g.where !== p.seen) this.setOff(p); if (p.vanish) { p.fade -= dt * 1.4; if (p.fade <= 0) { p.vanish = false; this.place(p.id); } return; }
    if (p.path && (!held || this.night.gathering)) { if (this.go(p, p.path[0], dt, this.night.gathering ? 2.6 : 1.5)) p.path.shift(); if (!p.path.length) { p.path = null; if (p.into) { p.into = null; p.vanish = true; } } }
  }
  go(p, t, dt, speed) { const pos = p.group.position, dx = t.x - pos.x, dz = t.z - pos.z, d = Math.hypot(dx, dz), s = Math.min(d, speed * dt); if (d > 0.001) { pos.x += (dx / d) * s; pos.z += (dz / d) * s; } p.walking = true; p.stride = (p.stride ?? 0) + s; return d - s < 0.08; }
  worldPos(p, out) { return out.set(p.group.position.x + this.zones[p.zone].x, p.height * 0.88, p.group.position.z); }
  free(x, z, zone = this.current) {
    const R = 0.3; const inMain = (a, b) => (a > -5 && a < 5 && b > 0 && b < 9) || (b <= 0 && this.cellSet.has(`${Math.round(a / CELL)},${Math.round((b + CELL / 2) / CELL)}`)); this.cellSet ??= new Set(this.layout.cells.map(String));
    if (zone === 'main') { for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) if (!inMain(x + a, z + b)) return false; } else if (Math.abs(x) > ROOM / 2 - R || Math.abs(z) > ROOM / 2 - R) return false;
    for (const [a, b, c, d] of this.blocks[zone]) if (inside(x, z, a, b, c, d) && !(this.you && zone === this.current && inside(this.you.x, this.you.z, a, b, c, d))) return false;
    for (const p of Object.values(this.people)) if (p.zone === zone && !p.path && !p.vanish && !this.night.guests[p.id].following && Math.hypot(p.group.position.x - x, p.group.position.z - z) < Math.min(0.55, this.you && zone === this.current ? Math.hypot(p.group.position.x - this.you.x, p.group.position.z - this.you.z) : 0.55)) return false; return true;
  }
  update(time, dt, cam, mood, talking) {
    const z = this.zones[this.current], local = cam.clone(); local.x -= z.x; if (this.trailZone !== this.current) { this.trail = []; this.trailZone = this.current; } this.you = { x: local.x, z: local.z }; const lt = this.trail.at(-1); if (!lt || Math.hypot(lt.x - local.x, lt.z - local.z) > 0.35) { this.trail.push({ ...this.you }); if (this.trail.length > 60) this.trail.shift(); } const flick = (s) => (mood === 'flicker' ? (Math.sin(time * 23 + s) * Math.sin(time * 7.1 + s * 3) > 0.35 ? 0.1 : 1) : 1); const k = { normal: 1, dim: 0.4, flicker: 0.95, red: 0.8, out: 0.05 }[mood] ?? 1;
    const near = z.lights.map((l) => ({ l, d: l.pos.distanceToSquared(local) })).sort((a, b) => a.d - b.d).slice(0, this.pool.length);
    this.pool.forEach((p, i) => { const q = near[i]; if (!q) { p.intensity = 0; return; } const l = q.l; p.position.set(l.pos.x + z.x, l.pos.y, l.pos.z); mood === 'red' ? p.color.set('#ff4030') : p.color.copy(l.color); const edge = Math.min(1, Math.max(0, (13 - Math.sqrt(q.d)) / 4)); p.intensity = 8.5 * l.power * (l.fire ? 0.85 + Math.sin(time * 11) * 0.08 + Math.sin(time * 6.1 + 2) * 0.09 : k) * (l.fire ? 1 : flick(l.seed)) * edge * (0.96 + Math.sin(time * 9 + l.seed) * 0.02); });
    for (const l of z.lights) for (const b of l.bulbs) b.emissiveIntensity = 2.2 * k * flick(l.seed); this.hemi.intensity = (this.current === 'main' ? 0.85 : 1.5) * Math.max(0.28, k); this.hemi.color.set(this.current === 'main' ? '#8a7a68' : z.ambient ?? '#8a7a68'); if (this.current !== 'main') this.hemi.color.multiplyScalar(2);
    const view = this.zones[this.current]?.view; if (view?.map?.image) { view.shown = Math.min(1, (view.shown ?? 0) + dt / 1.8); view.color.setScalar(view.shown * (mood === 'out' ? 0.3 : mood === 'dim' ? 0.6 : 0.95)); }
    for (const d of this.doors) { d.open += (d.target - d.open) * Math.min(1, dt * 4); d.hinge.rotation.y = -d.open * 1.7; if (d.rise !== undefined) { d.rise = Math.min(1, d.rise + dt / 2.4); d.group.scale.y = d.rise; } }
    for (const p of Object.values(this.people)) { this.step(p, dt, talking === p.id); if (!p.vanish) p.fade = Math.min(1, p.fade + dt * 1.2); p.mat.opacity = p.fade; p.mat.alphaTest = 0.35 * p.fade; if (p.zone !== this.current) continue;
      p.group.rotation.y = Math.atan2(local.x - p.group.position.x, local.z - p.group.position.z); const br = Math.sin(time * 1.5 + p.seed); p.plane.scale.set(1 - br * 0.002, 1 + br * 0.0045, 1); p.plane.position.y = p.walking ? Math.abs(Math.sin(p.stride * 3.6)) * 0.035 : 0; p.plane.rotation.z = Math.sin(time * 0.6 + p.seed) * 0.006 + p.mouth * 0.007 + (p.walking ? Math.sin(p.stride * 3.6) * 0.025 : 0); const face = p.mouth > 0.2 ? 'talk' : p.face; if (p.shown !== face) { p.shown = face; p.mat.map = p.mat.emissiveMap = p.tex[face]; } p.mat.emissiveIntensity = 0.28 * Math.max(0.35, k); }
    for (const { card, prop } of z.cards ?? []) { face(card, prop, local.x, local.z); card.userData.mat.emissiveIntensity = card.userData.glow * (card.userData.glow > 0.35 ? 0.94 + Math.sin(time * 7.3 + prop.position.x * 5) * 0.06 : Math.max(0.35, k)); }
    animate(z.group, time, dt);
  }
  dispose() { this.scene.remove(this.root); this.root.traverse((o) => { o.geometry?.dispose(); }); }
}
