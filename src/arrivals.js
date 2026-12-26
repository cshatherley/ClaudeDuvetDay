// Whatever the visitor talks into being: an animal that follows them about, or a thing that now stands there.
import * as T from 'three';
import { neverBleach } from './furniture.js';

const TALL = { 'small creature': 0.42, 'large creature': 1.35, 'small thing': 0.46, 'large thing': 1.55 };
/** Crops a painting on a transparent background to the thing itself. */
export async function cutOut(src, most = 300) {
  const im = new Image(); im.src = src; await im.decode(); const N = 512, c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = N; q.drawImage(im, 0, 0, N, N);
  const px = q.getImageData(0, 0, N, N).data; let l = N, t = N, r = 0, b = 0; for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) if (px[(y * N + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } if (r - l < 20 || b - t < 20) return null;
  const w = Math.min(N - l, r - l + 2), h = Math.min(N - t, b - t + 2), s = most / Math.max(w, h), o = document.createElement('canvas'); o.width = Math.round(w * s); o.height = Math.round(h * s); o.getContext('2d').drawImage(c, l, t, w, h, 0, 0, o.width, o.height); return { image: o.toDataURL('image/webp', 0.82), ratio: +(o.width / o.height).toFixed(3) };
}
export class Arrivals {
  constructor(hotel) { this.hotel = hotel; this.all = []; }
  /** Somewhere the visitor can see, near enough to be startled by. */
  spot(me, reach = 2) { for (const d of [reach, reach * 0.75, reach * 1.35]) for (const a of [0.25, -0.25, 0.6, -0.6, 1.1, -1.1, 2, -2, 3.1]) { const x = me.x - Math.sin(me.yaw + a) * d, z = me.z - Math.cos(me.yaw + a) * d; if (this.hotel.free(x, z)) return { x, z }; } return { x: me.x, z: me.z }; }
  async add(a, me) {
    const map = await new T.TextureLoader().loadAsync(a.image); map.colorSpace = T.SRGBColorSpace; const R = Math.max(0.25, Math.min(4, Number(a.ratio) || 1)), h = Math.min(TALL[a.body] ?? 0.5, 2.1 / R), w = h * R;
    const mat = neverBleach(new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.32, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: 1 })), plane = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), mat), group = new T.Group();
    const shade = new T.Mesh(new T.CircleGeometry(0.5, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.023; shade.scale.set(w * 0.95, Math.min(0.5, 0.12 + w * 0.3), 1); group.add(shade, plane);
    const o = { a, group, plane, shade, h, alive: /creature/.test(a.body), age: 0, step: 0, side: 1, rest: 1.5, to: null }; const s = this.spot(me, h < 0.8 ? 3 : 2.5); this.put(o, this.hotel.current, s.x, s.z); this.all.push(o); return o;
  }
  put(o, zone, x, z) { this.hotel.zones[zone].group.add(o.group); o.zone = zone; o.group.position.set(x, 0, z); o.to = null; }
  here() { return this.all.filter((o) => o.zone === this.hotel.current); }
  /** Stroked, prodded or spoken to. */
  startle(o) { o.jump = 1; }
  update(time, dt, me) {
    for (const o of this.all) {
      const p = o.group.position; o.age += dt;
      if (o.alive && o.zone !== this.hotel.current) { o.lag = (o.lag ?? 0) + dt; if (o.lag > 1.6) { o.lag = 0; const s = this.spot({ ...me, yaw: me.yaw + Math.PI }, 1.6); this.put(o, this.hotel.current, s.x, s.z); o.rest = 0.4; } else continue; }
      if (o.zone !== this.hotel.current) continue; o.lag = 0; const dx = me.x - p.x, dz = me.z - p.z, far = Math.hypot(dx, dz) || 1;
      if (o.alive) {
        if (far > 9) { const s = this.spot({ ...me, yaw: me.yaw + Math.PI }, 2); p.set(s.x, 0, s.z); o.to = null; }
        if (!o.to && (far > 4.2 || (o.rest -= dt) < 0)) { o.rest = 2.5 + Math.random() * 6; /* mostly where the visitor is looking */ const a = me.yaw + (Math.random() - 0.5) * (Math.random() < 0.8 ? 1.5 : 5), d = 2.2 + Math.random() * 1.3, x = me.x - Math.sin(a) * d, z = me.z - Math.cos(a) * d; if (this.hotel.free(x, z)) o.to = { x, z }; }
        if (o.to) { const tx = o.to.x - p.x, tz = o.to.z - p.z, left = Math.hypot(tx, tz), v = Math.min(left, (far > 4.2 ? 3 : o.h > 0.8 ? 1.1 : 1.5) * dt); if (left < 0.06) o.to = null; else { const x = p.x + (tx / left) * v, z = p.z + (tz / left) * v; if (this.hotel.free(x, z) || !this.hotel.free(p.x, p.z)) { p.x = x; p.z = z; o.step += v; const across = (tx * dz - tz * dx) / (left * far); if (Math.abs(across) > 0.25) o.side = across > 0 ? -1 : 1; } else o.to = null; } }
      }
      o.group.rotation.y = Math.atan2(dx, dz); const small = o.h < 0.8, hop = o.to ? Math.abs(Math.sin(o.step * (small ? 5.2 : 3))) * (small ? 0.13 : 0.05) : 0; if (o.jump) o.jump = Math.max(0, o.jump - dt * 1.9);
      const in_ = Math.min(1, o.age / 0.7), pop = 1 + 2.2 * (in_ - 1) ** 3 + 1.2 * (in_ - 1) ** 2, breath = o.alive ? Math.sin(time * 2.6 + o.h * 9) * 0.012 : 0;
      o.plane.position.y = hop + Math.sin((o.jump ?? 0) * Math.PI) * 0.22 * (o.alive ? 1 : 0.15); o.plane.scale.set(o.side * pop * (1 - breath), pop * (1 + breath), 1); o.plane.rotation.z = o.to ? Math.sin(o.step * 5.2) * 0.06 : (o.jump ?? 0) * Math.sin(time * 26) * 0.05; o.shade.material.opacity = 0.42 * in_ * (1 - hop * 2);
    }
  }
}
