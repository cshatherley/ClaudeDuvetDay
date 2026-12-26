// The painted furniture. Each piece stands where its plain model stood; the model still says what you can bump into and where its light falls.
import * as T from 'three';
import { SHAPE } from './painted.js';

/** Height in metres; then how brightly it glows by itself, how high it hangs, and how it moves. */
const SIZE = {
  bed: [1.5], wardrobe: [2.3], armchair: [1.18], table: [0.88], chair: [0.98], lamp: [1.68, 0.75], piano: [1.45], phone: [1.08], suitcase: [0.62], suitcases: [1.55], boat: [1.02], lighthouse_lamp: [1.95, 0.8], tree: [2.7], birdcage: [1.8],
  mirror: [2], clock: [2.3], clocks: [1.45, 0.28, 0.95, 'flat'], radio: [1.2, 0.5], bathtub: [1.12], candles: [0.5, 0.85], books: [2.3], typewriter: [1.1], easel: [1.85], stage: [2.85], curtain: [2.75], mannequin: [1.65], train_seats: [2.15], signpost: [2.45], telescope: [1.7],
  fish_tank: [1.5, 0.75], cake: [1.4, 0.45], long_table: [1.5, 0.4], filing_cabinet: [1.42], ladder: [2.3], umbrellas: [0.98], balloons: [2.35], coffin: [1.2], cradle: [0.92, 0.28, 0, 'rock'], carousel_horse: [2.75], safe: [1.02], workbench: [1.65, 0.4],
  moon: [1.2, 0.62, 1.15, 'bob'], desk: [1.32, 0.45], rocks: [0.6], flowers: [0.98], gravestone: [0.92], tv: [1.4, 0.6], window: [1.95, 0.4, 0.55, 'flat'],
  notestand: [1.08, 0.5], chandelier: [1.25, 0.85, 2.36], fireplace: [1.72, 0.6, 0, 'flat'], radiator: [0.78, 0.28, 0, 'flat'], coatstand: [1.9], aspidistra: [1.3], gull: [0.62, 0.28, 1.72, 'flat'],
};
export const isPainted = (name) => Boolean(SIZE[name] && SHAPE[name]);

/** Stops a lamp standing right in front of a painting from bleaching it white. */
export function neverBleach(m, most = 1.12) { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = min(outgoingLight, diffuseColor.rgb * ${most.toFixed(2)} + totalEmissiveRadiance);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => `painted${most}`; return m; }
/** A cut-out that turns towards the visitor: all the way round if it stands in the open, only a little if its back is to a wall. */
export function paintedProp(name, map, wall) {
  const [h, glow = 0.28, lift = 0, move] = SIZE[name], w = h * SHAPE[name], card = new T.Group(), sway = new T.Group();
  const m = new T.MeshStandardMaterial({ map, color: glow > 0.6 ? '#4a4a4a' : glow > 0.35 ? '#9a9a9a' : '#ffffff', emissiveMap: map, emissive: '#ffffff', emissiveIntensity: glow, transparent: true, alphaTest: 0.35, side: T.DoubleSide, roughness: 1 });
  neverBleach(m, glow > 0.35 ? 1.5 : 1.12); const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.y = lift + h / 2; const flat = move === 'flat'; if (move && !flat) sway.userData[move] = true; sway.add(p); card.add(sway); card.position.z = flat ? (lift ? 0.05 : 0.14) : wall ? 0.2 + Math.min(0.3, w * 0.13) : 0; card.userData = { card: true, flat, wall, glow, mat: m };
  if (!lift) { const sh = new T.Mesh(new T.CircleGeometry(0.5, 28), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.024, 0.02); sh.scale.set(w * 1.02, Math.min(0.8, 0.28 + w * 0.2), 1); card.add(sh); }
  return card;
}
/** Turns a card to face (x, z), given in the same space as the prop it belongs to. */
export function face(card, prop, x, z) {
  const want = Math.atan2(x - prop.position.x, z - prop.position.z) - prop.rotation.y, a = Math.atan2(Math.sin(want), Math.cos(want)); card.rotation.y = card.userData.flat ? 0 : card.userData.wall ? Math.max(-0.3, Math.min(0.3, a * 0.4)) : a;
}
/** A beam of light that thins out along its length and at its edges. */
export function softBeam(o) {
  o.material = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { tint: { value: new T.Color('#ffdf9a') } },
    vertexShader: 'varying vec3 n; varying vec3 v; varying float t; void main() { t = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 n; varying vec3 v; varying float t; void main() { float e = pow(abs(dot(normalize(n), normalize(v))), 1.8); gl_FragColor = vec4(tint, e * t * t * 0.2); }' });
}
