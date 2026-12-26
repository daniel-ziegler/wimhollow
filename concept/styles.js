// Very different styles for the main character: no hoods, a head of their own, and other cuts of coat. The coats are slim but still hide the chest and legs.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';
import { bare, join, part, put } from '../src/client/view/shapes';
import { onEgg } from '../src/client/view/face';
import { TOOLS } from './designs.js';
import { KIT } from './outfits.js';

const { ball, lathe, mixed, smooth, tube, lined, both } = TOOLS;
const { TAU, toward, solid, rod, coat, COAT, flat, FEATHER, star, around, outfit, blade } = KIT;
const { golds, teals, corals, woods, roses, skin } = COLORS, STEEL = 0xe9eff6, DOWN = new THREE.Vector3(0, -1, 0);

/** A patch of cloth on a coat, between two angles and from one height down to another. Angles can be functions of how far down it is, heights of how far across. */
function patch(c, a0, a1, y0, y1, out = 0.35, { rows = 14, cols = 12, thick = 0.7 } = {}) {
  const f = (v, t) => (typeof v === 'function' ? v(t) : v), at = [], index = [], w = cols + 1, n = (rows + 1) * w;
  for (const o of [0, -thick]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const t = i / rows, q = j / cols, a = f(a0, t) + (f(a1, t) - f(a0, t)) * q; at.push(...c.on(a, f(y0, q) + (f(y1, q) - f(y0, q)) * t, out + o)); }
  const face = (a, b, d, e) => index.push(a, b, d, d, b, e); // a corner, the one below it, the one beside it, and the last
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * w + j; face(a, a + w, a + 1, a + w + 1); face(n + a, n + a + 1, n + a + w, n + a + w + 1); }
  for (let j = 0; j < cols; j++) { const b = rows * w + j; face(n + j, j, n + j + 1, j + 1); face(b, n + b, b + 1, n + b + 1); }
  for (let i = 0; i < rows; i++) { const a = i * w, b = a + cols; face(n + a, n + a + w, a, a + w); face(b, b + w, n + b, n + b + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); return g;
}
/** The same all the way around. */
const round = (c, y0, y1, out, rows = 8) => patch(c, -Math.PI, Math.PI, y0, y1, out, { rows, cols: 96 });

const EGG = { at: [0, -0.8, 0.9], size: [7.3, 7.1, 7] };
/** A whole head without a hood: the same plain face, with ears. */
function plain() {
  const dab = (color, size) => bare(part(put(ball(1), [0, 0, 0], [0, 0, 0], size), color)), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const parts = [bare(part(put(ball(1, 40, 30), EGG.at, [0, 0, 0], EGG.size), skin)), ...both(s => onEgg(EGG, s * 2.7, 0.3, 0, [dab(0x5f3537, [0.86, 1, 0.25])])), ...both(s => onEgg(EGG, s * 4.2, -1.5, -0.1, [dab(0xd4775c, [1, 0.62, 0.2])])), ...onEgg(EGG, 0, -0.8, 0, [dab(0xb06a48, [0.62, 0.44, 0.25])])];
  for (const g of parts) { const p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { v.set((p.getX(i) - EGG.at[0]) / EGG.size[0], (p.getY(i) - EGG.at[1]) / EGG.size[1], (p.getZ(i) - EGG.at[2]) / EGG.size[2]).normalize().lerp(up, 0.74).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  return [solid(ball(0.98, 40, 30), skin, EGG.at, [0, 0, 0], EGG.size), ...parts, ...both(s => solid(ball(1, 14, 10), skin, [s * 7.1, -1.2, 0], [0, 0, 0], [1, 1.5, 1.1]))];
}
/** Hair close to the head. It comes down to `front` over the face and to `back` behind, from 1 at the top of the head to -1. */
function cap(color, front, back = -0.75, r = 1.1) {
  // Rows run from the top of the head to the hairline and then turn in under it, so that the edge is smooth.
  const g = new THREE.SphereGeometry(1, 96, 30), p = g.getAttribute('position'), w = 97;
  for (let i = 0; i < p.count; i++) { const row = Math.floor(i / w), a = ((i % w) / 96) * TAU + Math.PI, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), end = Math.acos(front + (back - front) * smooth(0.7, 1.45, off)), t = Math.min(1, row / 27) * end, k = r * (row <= 27 ? 1 : 1 - (row - 27) * 0.06), q = Math.sin(t); p.setXYZ(i, Math.sin(a) * q * EGG.size[0] * k, EGG.at[1] + Math.cos(t) * EGG.size[1] * k, EGG.at[2] - 0.4 + Math.cos(a) * q * EGG.size[2] * k); }
  g.computeVertexNormals(); return lined(part(g, color));
}
/** A lock of hair: where its root is, by angle and height, how long it is and which way it hangs. */
const lock = (a, y, long, w, color, { roll = 0, out = 0.35 } = {}) => {
  const q = Math.sqrt(1 - y * y) * 1.1;
  if (y <= 0.7) { // beside or behind the face: a soft strand that ends in a point
    const at = (k, down) => [Math.sin(a) * q * EGG.size[0] * k + down * roll * long * 0.6, EGG.at[1] + y * EGG.size[1] * 1.1 - down * long, EGG.at[2] - 0.4 + Math.cos(a) * q * EGG.size[2] * k];
    return rod([at(0.9, -0.12), at(0.97, 0.25), at(0.98, 0.65), at(0.9, 1)], [w * 0.34, w * 0.44, w * 0.38, 0.25], color);
  }
  return solid(flat(long, t => w * (t < 0.45 ? 0.8 + t * 0.45 : Math.max(0, 1 - ((t - 0.45) / 0.55) ** 1.3)), 0.9, 12, -out), color, [Math.sin(a) * q * EGG.size[0], EGG.at[1] + y * EGG.size[1] * 1.1, EGG.at[2] - 0.4 + Math.cos(a) * q * EGG.size[2]], [-0.75 * y, a, roll]);
};
const ringY = (r, t, y, color, tilt = 0, z = 0) => solid(new THREE.TorusGeometry(r, t, 9, 48), color, [0, y, z], [Math.PI / 2 + tilt, 0, 0]);
const NECK = color => solid(new THREE.TorusGeometry(4.6, 1.7, 12, 32), color, [0, 25.7, 0.4], [Math.PI / 2 - 0.1, 0, 0]);
const stripe = (c, from, to, y0, y1, half, out, color) => solid(patch(c, t => from + (to - from) * t - half, t => from + (to - from) * t + half, y0, y1, out, { cols: 4 }), color);

function drifter() {
  const sand = 0xe3c79a, rust = 0xb9563a, deep = 0x7a3b3a, blue = 0x2f7f83, c = coat(COAT, 5, 0.04), over = coat([[8.4, 8], [8.1, 11], [7.2, 16], [6.4, 21.5], [4.8, 25], [4, 26.5], [3.4, 27.4]], 4, 0.03), left = [-3.6, -8, 5.8];
  const hem = up => q => 13.4 + 4.4 * Math.cos(q * TAU) + up, cloth = (from, to, color, out) => solid(round(over, from, to, out), color);
  const dagger = () => [solid(blade(12.4, 2.3, 0.7, -3.4, 0.3), STEEL, [0, 2.6, 0]), solid(new THREE.CapsuleGeometry(0.6, 3.6, 5, 10), golds[1], [0, 2.3, 0], [0, 0, Math.PI / 2]), solid(new THREE.CylinderGeometry(0.7, 0.7, 4.8, 10), deep), solid(new THREE.OctahedronGeometry(1), blue, [0, -3, 0])];
  return outfit({ c, color: deep, trim: golds[1], sleeve: sand, cuff: rust, wide: 3, hoodless: true, boots: woods[0], free: left,
    body: [solid(c.band(4, 1.2, 0.3), golds[1]), cloth(26.9, hem(-1.1), rust, 0.4), cloth(26.9, hem(0.4), sand, 0.65), cloth(hem(3.4), hem(1.8), blue, 0.9), cloth(hem(5.4), hem(4.6), rust, 0.9), NECK(rust), solid(flat(12, t => 3 + t, 0.6), rust, [-2.6, 25, -6.6], [0.2, 0, -0.1])],
    head: [...plain(), cap(rust, 0.3, -0.5, 1.12), ringY(7.5, 1.5, 3, sand, -0.2, -0.4), ringY(6.6, 1.6, 5, sand, 0.16, -0.4), ringY(4.8, 1.7, 6.9, sand, -0.12, -0.4), solid(ball(1, 16, 12), rust, [0, 7.9, -0.4], [0, 0, 0], [3.6, 1.9, 3.6]), solid(new THREE.OctahedronGeometry(1.4), blue, [0, 4.6, 8.2], [-0.2, 0, 0], [0.9, 1.2, 0.6]), solid(flat(10, t => 2.4 + t * 1.2, 0.5), sand, [5.6, 2, -5], [0.25, 0.3, 0.12])],
    weapon: dagger(), lean: [0.35, 0.2, -0.35], offhand: dagger().map(p => put(p, left, [0.7, Math.PI + 0.3, -0.75])) });
}

function pirate() {
  const navy = 0x2b4a73, cream = 0xf3e7cf, wine = 0xa63d4a, gold = golds[1], hair = 0x6b3a2c, half = 0.36, c = coat([[8.4, 4.4], [8.3, 4.8], [7.1, 10], [6, 15.4], [5.9, 18], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 6, 0.05);
  const brim = lathe([[5.6, 4.6], [10.6, 4.6], [10.8, 5.2], [5.6, 6.4]], 90), p = brim.getAttribute('position'); // folded up on three sides
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, r - 5.6) / 5.2, side = 0.5 - 0.5 * Math.cos(a * 3), f = 1 - k * side * 0.36; p.setXYZ(i, p.getX(i) * f * 1.12, p.getY(i) + k * side * 5.4, p.getZ(i) * f); }
  const on = q => put(q, [0, -1.3, -1], [-0.3, 0, 0.05]);
  return outfit({ c, color: navy, trim: gold, cuff: gold, hoodless: true, boots: woods[0], wide: 3.5,
    body: [solid(c.band(4.4, 1.3, 0.3), gold), solid(patch(c, -half, half, 23.5, 4.2, 0.45), cream), ...both(s => stripe(c, s * (half + 0.05), s * (half + 0.05), 24, 4.2, 0.07, 0.7, gold)), ...both(s => solid(patch(c, t => (s > 0 ? half : -half - 0.55 * (1 - t) - 0.12), t => (s > 0 ? half + 0.55 * (1 - t) + 0.12 : -half), 24.4, 16, 1), gold)), solid(c.band(13, 2.2, 1), wine), solid(new THREE.TorusGeometry(1.35, 0.42, 8, 4), gold, c.on(0, 14.1, 1.6), [0, 0, Math.PI / 4]), solid(flat(8, t => 2.2 + t * 1.4, 0.6), wine, c.on(-0.85, 14, 1.2), [-0.12, -0.85, 0.05]), ...[11, 8.6, 6.4].flatMap(y => both(s => solid(ball(0.6, 12, 8), gold, c.on(s * 0.64, y, 0.4)))), ...[0, 1, 2].map(i => solid(flat(3.6 - i * 0.3, FEATHER(4 - i * 0.7), 0.7), i % 2 ? 0xe3d3b4 : cream, [0, 25 - i * 2, 5.4 + i * 0.7], [-0.4, 0, 0])), ...both(s => solid(ball(1, 18, 12), gold, [s * 5.6, 23, 0.4], [0, 0, -s * 0.4], [2.7, 1, 2.9]))],
    head: [...plain(), cap(hair, 0.5), ...[-1.15, -1.6, -2.1, -2.7, 2.7, 2.1, 1.6, 1.15].map((a, i) => lock(a, -0.35, 7.4 - (i % 3), 3.6, hair, { out: -0.6, roll: i % 2 ? 0.1 : -0.1 })), on(lined(part(brim, navy))), on(solid(ball(1, 28, 18), navy, [0, 5.4, 0], [0, 0, 0], [6.4, 5, 6.2])), on(ringY(6.35, 0.5, 6.3, gold)), ...[corals[2], cream].map((color, i) => on(solid(flat(12.5 - i * 2.5, FEATHER(3), 0.6, 14, -4), color, [-5.8, 7.4, -1 - i], [-0.5, 0.3, Math.PI + 0.55 + i * 0.32])))],
    weapon: [solid(blade(20, 2.7, 0.8, 4, 0.2), STEEL, [0, 2.8, 0]), solid(new THREE.CylinderGeometry(0.75, 0.75, 5, 10), woods[0]), solid(new THREE.CylinderGeometry(2.1, 2.1, 0.7, 20), gold, [0, 2.6, 0]), solid(new THREE.TorusGeometry(2.7, 0.42, 8, 20, Math.PI), gold, [0.4, -0.1, 0], [0, 0, -Math.PI / 2]), solid(ball(1), gold, [0, -2.9, 0])], lean: [0.15, 0, -0.34] });
}

function fox() {
  const white = 0xf7f1e6, red = 0xc9433f, ink = 0x2b2740, c = coat([[7.2, 4], [7.1, 4.4], [6.7, 10], [6.2, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 9, 0.045);
  const fan = Array.from({ length: 9 }, (_, i) => [solid(flat(13, t => 1.1 + t * 3.1, 0.35), i % 2 ? 0xf2dfc6 : white), solid(flat(4.2, t => 3.3 + t * 0.9, 0.5), red, [0, -8.8, 0.12]), solid(new THREE.CylinderGeometry(0.22, 0.3, 13.6, 6), ink, [0, -5.6, -0.35])].map(p => put(p, [0, 1, 0], [0, 0, Math.PI - (i - 4) * 0.27]))).flat();
  const mask = [solid(ball(1, 24, 18), white, [0, 0, 0], [0, 0, 0], [3.9, 3.7, 1.5]), solid(new THREE.ConeGeometry(1.7, 3.4, 14), white, [0, -1.4, 1.7], [Math.PI / 2 + 0.25, 0, 0], [1, 1, 0.8]), solid(ball(0.6, 10, 8), ink, [0, -1.8, 3.3]), ...both(s => [solid(new THREE.ConeGeometry(1.5, 4, 4), white, [s * 2.5, 3.9, 0], [0, 0, -s * 0.2]), solid(new THREE.ConeGeometry(0.8, 2.4, 4), red, [s * 2.45, 3.7, 0.75], [0, 0, -s * 0.2]), solid(new THREE.CapsuleGeometry(0.3, 1.5, 4, 8), ink, [s * 1.7, 0.4, 1.35], [0, 0, s * 1.1]), solid(new THREE.CapsuleGeometry(0.22, 1.5, 4, 8), red, [s * 2.5, -1, 1], [0, 0, s * 1.2])])].map(p => put(p, [-7.3, 4.4, 1.2], [-0.3, -1.2, 0.1], 0.92));
  return outfit({ c, color: red, trim: red, sleeve: white, cuff: red, wide: 4.7, hoodless: true, boots: ink, free: [-2.2, -8.6, 4.6],
    body: [solid(round(c, 27, 14, 0.4), white), ...both(s => stripe(c, s * 0.72, 0, 24.8, 17, 0.13, s > 0 ? 0.8 : 1.05, red)), solid(c.band(13.4, 3.6, 0.8), ink), solid(c.band(14.7, 0.9, 1.05), golds[1]), solid(ball(1, 14, 10), golds[1], c.on(0, 15.1, 1.4), [0, 0, 0], [1.3, 1.3, 0.7]), ...both(s => solid(flat(9, t => 1.7 + t * 0.9, 0.5), red, c.on(s * 0.09, 14, 1.3), [-0.08, s * 0.1, s * 0.12])), ...both(s => solid(ball(1, 16, 12), ink, [s * 2.7, 15.4, -7.6], [0, 0, s * 0.35], [3, 1.9, 1.2])), solid(ball(1.2), golds[1], [0, 15.4, -8.2])],
    head: [...plain(), cap(ink, 0.62), ...[-0.62, -0.32, 0, 0.32, 0.62].map(a => lock(a, 0.74, 4.6, 3.1, ink, { out: -0.8 })), ...both(s => lock(s * 1.3, 0.1, 8.6, 2.7, ink, { out: -0.6 })), solid(ball(2.2, 16, 12), ink, [0, 6.4, -5.6]), solid(new THREE.TorusGeometry(1.7, 0.7, 8, 20), red, [0, 6.6, -6.8], [0.7, 0, 0]), rod([[0, 6.4, -6.6], [0, 5, -11], [1, -4, -12], [0.4, -15, -9.6]], [1.6, 2.5, 2.3, 0.4], ink), ...mask, rod([[-7.6, 5, 1.8], [-5, 7.4, -1], [0, 8.2, -2.4], [6, 5, -1.6]], [0.28, 0.28, 0.28], red)],
    weapon: [...fan, solid(new THREE.CylinderGeometry(0.85, 0.7, 4.4, 10), ink), solid(ball(0.9), golds[1], [0, 1.4, 0.5]), rod([[0, -2, 0], [0.4, -4.6, 0.4], [0.2, -7, 0.5]], [0.28, 0.28, 0.28], red), solid(flat(3, t => 1 + t, 0.6), red, [0.2, -6.6, 0.5])], lean: [-0.12, -0.15, -0.3] });
}

function tinker() {
  const leather = 0x9a5b3a, dark = 0x5b3a35, brass = 0xe0a93f, copper = 0xc7703f, hair = 0xe8743a, green = 0x4f8a72, c = coat([[7.6, 4.2], [7.5, 4.6], [6.7, 10], [6.1, 16], [5.7, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 4, 0.05), FLAT = [Math.PI / 2, 0, 0];
  const cog = (r, thick) => join([solid(new THREE.CylinderGeometry(r, r, thick, 28), brass, [0, 0, 0], FLAT), ...around(9, a => solid(new THREE.BoxGeometry(r * 0.42, r * 0.5, thick), brass, [Math.sin(a) * r * 1.12, Math.cos(a) * r * 1.12, 0], [0, 0, -a])), solid(new THREE.CylinderGeometry(r * 0.45, r * 0.45, thick * 1.3, 18), dark, [0, 0, 0], FLAT)]);
  const tuft = (a, y, long) => { const q = Math.sqrt(1 - y * y), way = [Math.sin(a) * q, y + 0.3, Math.cos(a) * q - 0.15]; return solid(new THREE.ConeGeometry(2.5, long, 7).translate(0, long / 2, 0), hair, [Math.sin(a) * q * 6.6, -0.6 + y * 6.6, Math.cos(a) * q * 6.2], toward(new THREE.Vector3(0, 1, 0), way)); };
  return outfit({ c, color: leather, trim: brass, sleeve: green, cuff: dark, glove: dark, hoodless: true, boots: dark, wide: 3,
    body: [solid(patch(c, -0.95, 0.95, 20.6, 6.2, 0.55), dark), ...both(s => stripe(c, s * 0.45, s * 0.7, 25.8, 19.8, 0.09, 0.9, dark)), ...both(s => solid(ball(0.75, 12, 8), brass, c.on(s * 0.66, 20.2, 1))), solid(c.band(14.2, 1.7, 0.95), copper), put(cog(1.7, 0.8), c.on(0, 15, 1.7)), ...both(s => solid(patch(c, s * 0.56 - 0.29, s * 0.56 + 0.29, 12, 8, 0.95), copper)), solid(new THREE.CylinderGeometry(0.4, 0.4, 5, 8), 0xd5dcf0, c.on(0.48, 12.4, 1.1), [0, 0, 0.12]), solid(new THREE.CylinderGeometry(0.4, 0.4, 4.4, 8), corals[2], c.on(0.68, 12.2, 1.1), [0, 0, -0.1]),
      solid(new THREE.CapsuleGeometry(4, 6.4, 8, 24), copper, [0, 17, -8.4]), ringY(4.05, 0.5, 13.4, brass, 0, -8.4), ringY(4.05, 0.5, 20.6, brass, 0, -8.4), rod([[2.4, 22, -9], [7, 23.4, -10], [9.4, 26, -10], [9.8, 33, -10]], [0.9, 0.9, 0.9], brass), solid(new THREE.CylinderGeometry(1.7, 1, 2.4, 16), brass, [9.8, 33.6, -10]), NECK(corals[1])],
    head: [...plain(), cap(hair, 0.55), ...Array.from({ length: 34 }, (_, i) => { const y = 0.92 - i * 0.043, a = (i * 2.4) % TAU, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return y < 0.72 && off < 1.35 ? null : tuft(a, y, 6.4 - (i % 3) * 0.8); }).filter(Boolean), ...[-0.5, 0, 0.45].map((a, i) => tuft(a, 0.9, 5.4 - i * 0.5)), ...both(s => [solid(new THREE.CylinderGeometry(2.3, 2.5, 1.8, 24), brass, [s * 2.9, 5.1, 6.5], [Math.PI / 2 - 0.55, 0, -s * 0.22]), solid(ball(1, 18, 12), teals[3], [s * 3, 5.6, 7.3], [-0.55, s * 0.22, 0], [1.75, 1.75, 0.7])]), ringY(7.75, 0.75, 2.9, dark, -0.42, 0.1)],
    weapon: [solid(new THREE.CylinderGeometry(0.85, 0.85, 24, 12), dark, [0, 5, 0]), solid(new THREE.CylinderGeometry(3.1, 3.1, 9.4, 20), copper, [0, 17.6, 0], [0, 0, Math.PI / 2]), ...both(s => solid(new THREE.CylinderGeometry(3.7, 3.7, 1.7, 20), brass, [s * 4.6, 17.6, 0], [0, 0, Math.PI / 2])), put(cog(2.3, 1), [0, 17.6, 3.3]), solid(new THREE.CylinderGeometry(1.3, 1.3, 2, 12), brass, [0, 13.4, 0]), solid(ball(1.2), brass, [0, -7.2, 0])], lean: [0.1, -0.1, -0.2] });
}

function shaman() {
  const bone = 0xf0e4c8, hide = 0x8c5a43, fur = 0x5d4038, teal = 0x3f9c93, ochre = 0xe0953c, dark = 0x3a2a38, c = coat(COAT, 5, 0.04), saw = q => 0.9 * Math.abs(((q * 14) % 1) * 2 - 1);
  const zig = (y, color) => solid(round(c, q => y + saw(q), q => y - 1.1 + saw(q), 0.4, 2), color);
  const tufts = (n, y, r, long, color, shift = 0) => around(n, a => solid(flat(long, t => 3.6 * (1 - t) ** 0.55, 1, 6), color, [Math.sin(a + shift) * r, y, Math.cos(a + shift) * r * 0.9 + 0.3], [-0.45, a + shift, 0]));
  const beads = Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.22; return solid(ball(i % 2 ? 0.7 : 0.9, 10, 8), i % 2 ? bone : teal, [Math.sin(a) * 7.6, 20.4 + Math.abs(a) * 2.6, Math.cos(a) * 7.4 + 0.6]); });
  return outfit({ c, color: hide, trim: ochre, sleeve: hide, cuff: fur, wide: 3.1, boots: fur, hoodless: true,
    body: [zig(8.4, ochre), zig(10.6, teal), solid(c.band(3.9, 1.3, 0.35), fur), solid(patch(c, -0.36, 0.36, 17, q => 4.4 + 2 * Math.abs(q * 2 - 1), 0.75), teal), ...[14, 11.4, 8.8].map(y => solid(new THREE.OctahedronGeometry(1.1), ochre, c.on(0, y, 1.2), [0, 0, 0], [1, 1, 0.5])), ...tufts(13, 21.4, 5.7, 6, fur), ...tufts(12, 23.4, 4.9, 5.4, mixed(fur, hide, 0.5), 0.2), ...tufts(10, 25.4, 3.9, 4.6, fur, 0.1), ...beads],
    head: [...plain(), cap(fur, 0.35, -0.9), ...[-1.35, -1.8, -2.4, 3.14, 2.4, 1.8, 1.35].map((a, i) => lock(a, -0.2, 9 - (i % 2) * 2, 3.8, i % 2 ? fur : mixed(fur, hide, 0.4), { out: -0.8 })),
      // A beast's skull, worn like a cap.
      solid(ball(1, 26, 18), bone, [0, 6.2, 2.4], [0.1, 0, 0], [5.6, 3.8, 5.2]), solid(ball(1, 22, 16), bone, [0, 6, 7.6], [0.2, 0, 0], [2.7, 2, 3.6]), ...both(s => [solid(ball(1, 16, 12), dark, [s * 3, 7, 6], [0, s * 0.5, 0], [1.35, 1.25, 0.8]), solid(ball(0.5, 8, 6), dark, [s * 0.8, 6.6, 10.8]), solid(new THREE.ConeGeometry(0.6, 1.9, 8), bone, [s * 1.7, 4.2, 9.4], [Math.PI, 0, 0]), rod([[s * 4.4, 8, -0.4], [s * 8.6, 9.8, -1.2], [s * 10.4, 14, -0.6], [s * 8.6, 18.4, 0]], [1.5, 1.3, 0.95, 0.3], bone), solid(new THREE.TorusGeometry(1.45, 0.45, 8, 18), teal, [s * 7.4, 9.2, -1], [0, s * 1.2, 0])]),
      ...both(s => onEgg(EGG, s * 4.6, -0.5, 0.02, [0, 1].map(i => bare(part(put(new THREE.CapsuleGeometry(0.24, 1.6, 4, 8), [0, -i * 1.05 - 0.3, 0], [0, 0, Math.PI / 2 - s * 0.2]), teal))))), ...both(s => solid(flat(4.4, FEATHER(1.7), 0.4), ochre, [s * 7.6, -3.4, 1.6]))],
    weapon: [rod([[0, -9, 0], [0.4, -2, 0], [-0.3, 6, 0], [0, 12.6, 0]], [0.95, 0.9, 1.05, 1.4], bone), ...both(s => [solid(ball(1.45), bone, [s, -9.6, 0]), solid(ball(2.7, 18, 14), bone, [s * 2, 14.6, 0])]), ...[4.4, 6, 7.6].map((y, i) => ringY(1.15, 0.42, y, i % 2 ? ochre : teal)), ...[-0.4, 0, 0.4].map((a, i) => solid(flat(6, FEATHER(2), 0.4), [ochre, corals[2], teal][i], [1, 7.6, 0.4], [0, 0, 0.5 + a])), ...[[-4.2, 15.6, 1.2], [4.2, 15.6, -1.2], [0, 18, 0]].map(([x, y, turn]) => solid(new THREE.ConeGeometry(0.8, 3, 8), dark, [x, y, 0], [0, 0, turn]))], lean: [0.08, 0, -0.22] });
}

function duelist() {
  const rose = 0xb23a5c, black = 0x35304a, white = 0xf6eee4, gold = golds[1], hair = 0xd9d3e6, shade = 0xc4bcd8, c = coat([[7, 4.2], [6.9, 4.6], [6.3, 10], [5.4, 15.6], [5.5, 19], [5.5, 21.8], [4.3, 25], [3.2, 27], [0, 28]], 5, 0.05), over = coat([[8.4, 6], [7.8, 11], [7.1, 16], [6.6, 21.5], [5, 25], [4.2, 26.8]], 7, 0.05);
  const wave = up => q => 6.6 - 1.4 * Math.sin(q * 3.1) + up, cape = (y0, y1, out, rows) => patch(over, -3.5, -0.62, y0, y1, out, { rows, cols: 48 });
  return outfit({ c, color: white, trim: gold, sleeve: white, cuff: gold, glove: black, wide: 2.7, hoodless: true, boots: black,
    body: [solid(c.band(4.2, 1.2, 0.3), gold), ...both(s => stripe(c, s * 0.3, s * 0.3, 24, 4.6, 0.06, 0.7, gold)), solid(patch(c, -0.24, 0.24, 24, 4.8, 0.4), rose), solid(c.band(14.8, 1.5, 0.8), black), solid(new THREE.TorusGeometry(1.1, 0.38, 8, 4), gold, c.on(0, 15.5, 1.3), [0, 0, Math.PI / 4]), ...[22, 19.6, 17.2].map(y => solid(new THREE.CapsuleGeometry(0.4, 4.6, 4, 8), gold, c.on(0, y, 0.9), [0, 0, Math.PI / 2])),
      // The cape hangs from one shoulder only.
      solid(cape(26.6, wave(0), 0.9, 16), rose), solid(cape(wave(1.3), wave(-0.3), 1.2, 2), gold), rod([[-4.4, 23.6, 5.2], [0, 21.2, 6.9], [4.6, 23.8, 4.2]], [0.36, 0.36, 0.36], gold), solid(ball(1.3), gold, [-4.6, 23.8, 5.2]), solid(new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), gold, [6, 21.6, 0.6], [0, 0, -0.4], [2.9, 1.7, 3]), solid(lathe([[4.6, 24.4], [5.6, 27.6], [5.1, 27.8], [4, 25]]), rose)],
    head: [...plain(), cap(hair, 0.6), lock(-0.62, 0.86, 7.4, 4.4, hair, { roll: -0.5, out: -1 }), lock(-0.2, 0.9, 6.2, 4, hair, { roll: -0.75, out: -1 }), lock(0.45, 0.86, 6.4, 3.8, shade, { roll: 0.6, out: -1 }), ...both(s => lock(s * 1.25, 0.05, 6.6, 3, hair, { out: -0.6 })), ...[-2.2, -2.7, 3.14, 2.7, 2.2].map((a, i) => lock(a, -0.1, 7.5, 4, i % 2 ? shade : hair, { out: -0.7 })), rod([[0, -4, -6.8], [2.6, -8, -9], [1, -13, -9.8], [2.4, -18, -9.4]], [1.9, 1.8, 1.5, 0.4], hair), solid(new THREE.TorusGeometry(1.7, 0.6, 8, 18), rose, [0.9, -6, -8.2], [1.1, 0, 0.5]), ...around(5, a => solid(ball(1, 10, 8), roses[2], [6 + Math.sin(a) * 1.1, 4 + Math.cos(a) * 1.1, 4.6], [0, 0, 0], [1, 1, 0.7])), solid(ball(0.7, 10, 8), golds[2], [6.1, 4, 5.4])],
    weapon: [solid(new THREE.ConeGeometry(0.55, 25, 8), STEEL, [0, 15, 0]), solid(new THREE.SphereGeometry(2.4, 20, 10, 0, TAU, 0, Math.PI * 0.42), gold, [0, 0.6, 0]), solid(new THREE.CylinderGeometry(0.65, 0.65, 5, 10), black, [0, -0.4, 0]), solid(new THREE.TorusGeometry(2.5, 0.34, 8, 20, Math.PI), gold, [0, 0, 0], [0, 0, Math.PI / 2]), solid(new THREE.CapsuleGeometry(0.4, 6, 4, 8), gold, [0, 2.7, 0], [0, 0, Math.PI / 2]), solid(ball(1), gold, [0, -3.2, 0])], lean: [0.25, 0, -0.42] });
}

function oracle() {
  const night = 0x2a2558, pale = 0xe8ecfb, silver = 0xbcc6e6, c = coat([[7.4, 3.4], [7.2, 3.9], [5.9, 9], [5.2, 15], [5.2, 21.5], [4.2, 25], [3.2, 27], [0, 28]], 8, 0.05);
  const mist = [0x5b49a8, 0x8b78d8].map((color, i) => solid(round(c, q => 9.8 - i * 2.6 + 1.3 * Math.sin(q * TAU * 5 + i), 3.4, 0.25 + i * 0.25, 6), color));
  const hair = new THREE.LatheGeometry([[7.4, 3], [6.6, 2], [7.2, -4], [6.8, -14], [6, -21], [6.6, -21], [7.4, -16], [8.1, -8], [8.5, 0], [7.4, 3]].map(p => new THREE.Vector2(...p)), 48, 1.25, TAU - 2.5).scale(1, 1, 0.95);
  const dots = [[-0.5, 13], [0.5, 15.6], [0.2, 11.4], [-0.2, 17.6], [0.8, 12], [-0.9, 16.4], [0.05, 14.4], [2.4, 13], [-2.4, 15], [3.1, 11]];
  return outfit({ c, color: night, trim: silver, sleeve: night, cuff: silver, wide: 4.4, hoodless: true, boots: silver, free: [-2.4, -8.2, 5],
    body: [...mist, solid(lathe([[6, 22.4], [6.2, 22.8], [5.3, 24.4], [4.4, 26.6], [3.4, 26.8]]), golds[1], [0, 0, 0.1]), solid(star(1.9, 8, 0.6), golds[2], [0, 22.2, 6.6])],
    head: [...plain(), solid(hair, pale, [0, 0, -0.4]), cap(pale, 0.66), ...both(s => lock(s * 1.22, 0.1, 13, 3.4, pale, { out: -0.5 })), ...both(s => lock(s * 0.36, 0.86, 5.4, 4.2, pale, { roll: s * 0.55, out: -0.9 })), ringY(7.95, 0.34, 2.7, golds[1], -0.3, 0.1)],
    glow: { body: dots.map(([a, y], i) => solid(star(i % 3 ? 0.7 : 1.1, 4, 0.3), 0xf4f0ff, c.on(a, y, 0.3), [0, a, 0])), head: [solid(new THREE.OctahedronGeometry(1.2), 0xbfe0ff, [0, 5, 7.9], [-0.3, 0, 0], [0.8, 1.3, 0.6]), ringY(9.4, 0.42, 11.4, golds[2], -0.25, -1.4), ...[[0.4, 1.3, 0xffdf86], [2.2, 0.9, 0xf484b2], [3.9, 1.1, 0x8fd8c4], [5.3, 0.7, 0xf4f0ff]].map(([a, r, color]) => solid(ball(r, 14, 10), color, [Math.sin(a) * 9.4, 11.4 + Math.cos(a) * 2.3, -1.4 + Math.cos(a) * 9.1]))] },
    weapon: [...[[5.6, [0, 0, 0]], [5, [0, 1.1, 0.4]], [4.4, [1.2, 0.3, 0]]].map(([r, turn], i) => solid(new THREE.TorusGeometry(r, 0.42, 8, 44), i === 1 ? golds[1] : silver, [0, 9.4, 0], turn)), solid(new THREE.CylinderGeometry(0.7, 0.55, 7, 10), silver, [0, 0.6, 0]), solid(ball(0.9), golds[1], [0, 3.6, 0]), solid(new THREE.ConeGeometry(0.9, 2.6, 8), silver, [0, -3.8, 0], [Math.PI, 0, 0])], shine: [solid(ball(2.7, 20, 16), 0x9fc4ff, [0, 9.4, 0])], lean: [0, 0, -0.16] });
}

function rain() {
  const slate = 0x55708c, deep = 0x34465f, straw = 0xe2bf74, dry = 0xb98d4a, rust = 0xd0573f, paper = 0xf6e6c8, hair = 0x3b2f3a, c = coat([[7, 4], [6.9, 4.4], [6.5, 10], [6.1, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 4, 0.035);
  const on = q => put(q, [0, 0.6, -1.6], [-0.4, 0, 0.04]), canopy = Array.from({ length: 12 }, (_, i) => solid(new THREE.CylinderGeometry(0.4, 11, 5, 3, 3, false, i / 12 * TAU, TAU / 12), i % 2 ? paper : rust, [0, 19.4, 0]));
  return outfit({ c, color: slate, trim: deep, sleeve: slate, cuff: deep, wide: 4.4, hoodless: true, boots: straw, free: [-1.6, -9, 4],
    body: [solid(patch(c, -0.12, 0.62, 25, 4.2, 0.35), mixed(slate, deep, 0.35)), stripe(c, -0.62, 0, 25.4, 16, 0.12, 0.65, paper), stripe(c, 0.62, -0.3, 25.4, 15.4, 0.12, 0.9, paper), solid(c.band(13.2, 2.8, 0.9), rust), solid(c.band(14.3, 0.6, 1.15), golds[2]), solid(c.band(4, 1.3, 0.3), deep), ...[[2.2, 8], [-1.9, 9], [-0.7, 7.6], [1.3, 9.4]].map(([a, y]) => solid(new THREE.TorusGeometry(1.35, 0.3, 6, 24), paper, c.on(a, y, 0.35), [c.lean(y), a, 0])), solid(ball(1, 18, 12), woods[2], [-6.8, 11.4, 3.2], [0, 0, 0.1], [1.7, 1.7, 1.5]), solid(ball(1, 16, 12), woods[2], [-6.6, 13.7, 3.1], [0, 0, 0], [1.1, 1.1, 1])],
    head: [...plain(), cap(hair, 0.5, -0.6, 1.09), ...both(s => lock(s * 1.2, 0.1, 6.4, 3, hair, { out: -0.6 })), on(solid(lathe([[0, 3.4], [12.4, 2.6], [12.7, 3.3], [8, 6.4], [4, 9.4], [0.8, 11.6], [0, 11.8]], 72), straw)), ...[[10.4, 4.85], [7, 7.15], [3.8, 9.6]].map(([r, y]) => on(ringY(r, 0.3, y, dry))), ...both(s => rod([[s * 8.2, 5, 0], [s * 8.1, 0, 1.6], [s * 6.6, -4.8, 4.4], [0, -8.4, 6]], [0.3, 0.3, 0.3, 0.3], rust)), solid(ball(0.8), rust, [0, -8.4, 6])],
    weapon: [solid(new THREE.CylinderGeometry(0.5, 0.5, 27, 10), woods[1], [0, 9, 0]), ...canopy, solid(ball(1), golds[1], [0, 22.4, 0]), solid(new THREE.CylinderGeometry(0.85, 0.85, 5, 10), deep, [0, -0.4, 0]), solid(new THREE.ConeGeometry(0.6, 3.6, 8), STEEL, [0, -6, 0], [Math.PI, 0, 0]), ringY(10.95, 0.34, 16.9, deep)], lean: [-0.35, 0, -0.62] });
}

export const STYLES = { drifter, pirate, fox, tinker, shaman, duelist, oracle, rain };

/** For library.js. */
export const HEADS = { patch, round, plain, cap, lock, ringY, NECK, stripe };
