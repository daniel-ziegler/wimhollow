// @ts-nocheck
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bare, boulder, join, put } from '../../src/client/view/shapes';
import { board, petal, rings, soft, surface, times, toward, tube, turned, TONES } from '../../src/client/view/soft';
import { plank } from '../../src/client/view/furniture';
import { ell, cap, all, box, clean, tint, step } from './fields';
export { THREE, bare, boulder, join, put, board, petal, rings, soft, surface, times, toward, tube, turned, TONES, plank, ell, cap, all, box, clean, tint, step };
/** A leaf in the game's flat way: one lighter half, one darker, and a pale rib. */
export const veined = c => { const x = c.l.x; if (Math.abs(x) < 0.05) times(c, 1.3); else times(c, x > 0 ? 1.1 : 0.84); };
export const O = [0, 0, 0], PI = Math.PI, S2 = [-1, 1];
export const range = n => Array.from({ length: n }, (_, i) => i);
/** A cheap number between 0 and 1 that is always the same for i. */
export const rnd = i => { const k = Math.sin(i * 127.1 + 3.7) * 43758.5; return k - Math.floor(k); };
export const T = {
  wood: TONES.wood, bark: TONES.bark, leaf: TONES.leaf, gold: TONES.gold, iron: TONES.iron, cream: [0xb7a08c, 0xf0dfc2, 0xfff3dd], coral: [0x9e3844, 0xe8604e, 0xff9a72], teal: [0x1f5768, 0x3f918f, 0x7cc7b4], blue: [0x3b5478, 0x6d8db3, 0x9db9d2], stone: [0x85786a, 0xb8a992, 0xdccfb4], pale: [0x6a6f94, 0xb0b4ca, 0xe6e5e4], dark: [0x4b2f33, 0x7a4d42, 0xa06f53],
  moss: [0x3f6b41, 0x7fa650, 0xb3cd70], bronze: [0x8a5534, 0xd09a55, 0xf6cf86], navy: [0x242a5a, 0x3f4f92, 0x6d86c4], light: [0x6fd6f6, 0x9fe9ff, 0xe2fcff], crystal: [0x3fa0e6, 0x86d4fb, 0xf2fdff], plum: [0x43305c, 0x71528c, 0xa381b4], lilac: [0x6a5a9c, 0xa694d6, 0xd2c4f0], pink: [0x96506e, 0xdb8aa4, 0xf4bfc6], stalk: [0xa98f92, 0xeedcc6, 0xfff4e2], cap: [0x8a3f4c, 0xd06a58, 0xf0a17e], glow: [0x3f8fd0, 0x74ccec, 0xd0f8f4],
  drift: [0x74584e, 0xb8946e, 0xdabd92], sand: [0xa87848, 0xe2bc7c, 0xf6dba0], sea: [0x17505f, 0x2f8a92, 0x5fb8b0], shell: [0xa84a50, 0xe8806c, 0xffb090], rope: [0x7c5636, 0xc4935a, 0xe4bc80], white: [0xb0aabc, 0xf2ece2, 0xffffff], red: [0x8f3350, 0xd9535a, 0xf58c78], butter: [0xc08a40, 0xf6d67a, 0xfff0b4], flame: [0xf2743a, 0xffb84c, 0xffe89a], rust: [0x8c4530, 0xd4793f, 0xf2aa62],
};
/** One shape in its tones. Clean steps for round things. */
export const S = (g, tones, at = O, turn = O, size = 1, paint) => put(clean(soft(g, tones, paint)), at, turn, size);
/** The same with tones that blend, for cloth and leaves. */
export const M = (g, tones, at = O, turn = O, size = 1, paint) => put(soft(g, tones, paint), at, turn, size);
export const move = (parts, at = O, turn = O, size = 1) => parts.flat(9).map(g => put(g, at, turn, size));
export const P = (w, h, d, at, tones = T.wood, turn = O, shade) => plank(w, h, d, at, shade ?? rnd(at[0] * 3 + at[1] * 7 + at[2] * 5 + w), tones, turn);
export const Bx = (w, h, d, at, tones, turn = O, round = 0.025) => S(board(w, h, d, round), tones, at, turn);
export const Ball = (r, tones, at, size = [1, 1, 1], turn = O, paint) => S(new THREE.SphereGeometry(r, 28, 20), tones, at, turn, size, paint);
export const Ring = (R, r, tones, at = O, turn = O, size = 1) => S(new THREE.TorusGeometry(R, r, 10, 56), tones, at, turn, size);
export const Turn = (pts, tones, at = O, turn = O, size = 1, paint, rows = 30, sides = 40) => S(turned(pts, rows, sides), tones, at, turn, size, paint);
export const even = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))).getSpacedPoints(n).map(p => p.toArray());
export const Rope = (pts, r, tones, rows = 26, sides = 10, paint) => S(tube(pts.length > 2 ? even(pts, Math.max(4, Math.round(rows / 2))) : pts, typeof r === 'function' ? r : () => r, rows, sides), tones, O, O, 1, paint);
export const Leaf = (long, wide, at, turn, tones = T.leaf, more = {}) => M(petal({ long, wide, thick: 0.02, bend: 0.4, cup: 0.18, tip: 1.6, rows: 12, sides: 12, ...more }), tones, at, turn, 1, veined);
/** Moves every corner and works out the light anew. */
export const warp = (g, f) => { const p = g.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
/** A cushion, mattress or blanket: a box with round edges that is thicker in the middle. */
export const pad = (w, h, d, { r = h / 2, puff = 0, n = 44, f } = {}) => {
  let g = new THREE.BoxGeometry(w, h, d, Math.ceil(n * Math.min(1, w)) + 4, 8, Math.ceil(n * Math.min(1, d)) + 4); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const a = [w / 2, h / 2, d / 2], R = Math.min(r, h / 2);
  return warp(g, v => { const q = [v.x, v.y, v.z].map((c, i) => Math.max(-a[i] + R, Math.min(a[i] - R, c))), e = [v.x - q[0], v.y - q[1], v.z - q[2]], l = Math.hypot(...e) || 1, k = R / l; if (l > 1e-6 && Math.max(...e.map(Math.abs)) > 1e-6) { v.set(q[0] + e[0] * k, q[1] + e[1] * k, q[2] + e[2] * k); } v.y *= 1 + puff * Math.cos(v.x / w * PI) * Math.cos(v.z / d * PI); f?.(v); });
};
export const Pad = (w, h, d, tones, at, turn = O, opt = {}, paint) => M(pad(w, h, d, opt), tones, at, turn, 1, paint);
/** Rows of stones, each one a little different. The foot is at y. */
export const stones = (w, h, d, [x, y, z], { rows = Math.round(h / 0.2), each = 0.36, tones = T.stone, seed = 1 } = {}) => range(rows).flatMap(i => { const n = Math.max(1, Math.round(w / each) + (i % 2 && w > each ? 1 : 0)), cuts = [0, ...range(n - 1).map(k => (k + 1 + (i % 2 ? -0.25 : 0.12) + 0.25 * (rnd(seed + i * 9 + k) - 0.5)) / n), 1]; return range(n).map(k => { const a = cuts[k] * w, b = cuts[k + 1] * w, s = 0.9 + 0.2 * rnd(seed * 5 + i * 13 + k); return S(board(b - a - 0.008, h / rows - 0.008, d + 0.02 * rnd(i + k * 3 + seed), 0.028), tones, [x - w / 2 + (a + b) / 2, y + (i + 0.5) * h / rows, z], O, 1, c => times(c, s, s, s * (0.97 + 0.06 * rnd(i * 3 + k)))); }); });
/** Round tiles as on the cottage's roof, lying on a slope: along x, `long` down along +z and falling by `fall`. */
export const tiles = (w, long, tones, at, fall, seed = 1) => { const rows = Math.round(long / 0.1), n = Math.round(w / 0.125); return range(rows).flatMap(i => range(n + (i % 2)).map(k => { const s = 0.86 + 0.26 * rnd(seed + i * 17 + k * 3); return S(new THREE.SphereGeometry(1, 14, 10), tones, [-w / 2 + (k + (i % 2 ? 0 : 0.5)) * w / n, 0.03 - 0.0 * i, i * long / rows + 0.05], [0.13, 0, 0], [w / n * 0.54, 0.02, 0.105], c => times(c, s)); })).map(g => put(g, at, [fall, 0, 0])); };
export const gear = (R, teeth, thick, tones, at, turn = O) => { const s = new THREE.Shape(); range(teeth).forEach(i => { const a = i / teeth * PI * 2, d = PI / teeth; for (const [k, r] of [[-0.55, R * 0.84], [-0.35, R], [0.35, R], [0.55, R * 0.84]]) { const p = [Math.cos(a + k * d) * r, Math.sin(a + k * d) * r]; i || k > -0.5 ? s.lineTo(...p) : s.moveTo(...p); } }); s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, R * 0.56, 0, PI * 2, true); s.holes.push(h);
  const flat = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 30 }).translate(0, 0, -thick / 2); flat.computeVertexNormals(); return [S(flat, tones), ...range(4).map(i => Bx(R * 1.2, R * 0.13, thick * 0.7, O, tones, [0, 0, i * PI / 4])), Turn([[0, -thick], [R * 0.2, -thick], [R * 0.22, 0], [R * 0.2, thick], [0, thick]], tones, O, [PI / 2, 0, 0])].map(g => put(g, at, turn)); };
export const gem = (wide, tall, at, turn = O, tones = T.crystal) => { const g = new THREE.LatheGeometry([[0, -tall / 2], [wide, -tall * 0.07], [wide * 0.94, tall * 0.12], [0, tall / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(); g.computeVertexNormals(); return bare(soft(put(g, at, turn), tones, c => toward(c, new THREE.Color(0xf2fdff), 0.8 * Math.max(0, c.n.y * 0.5 - c.n.x * 0.35 + c.n.z * 0.4)))); };
export const line = (pts, r = 0.012, tones = T.light) => bare(Rope(pts, r, tones, 40, 6));
export const arc = (r, a, b, n = 12, y = 0) => range(n + 1).map(i => { const t = a + (b - a) * i / n; return [Math.cos(t) * r, y, Math.sin(t) * r]; });
export const jar = (at, r, tones, lid = T.wood) => [Turn([[0, 0], [r * 0.7, 0], [r, r * 0.5], [r * 0.95, r * 1.4], [r * 0.62, r * 1.75], [r * 0.7, r * 1.95], [0, r * 1.95]], tones, at), Turn([[0, r * 1.9], [r * 0.74, r * 1.9], [r * 0.7, r * 2.1], [r * 0.2, r * 2.15], [r * 0.18, r * 2.4], [0, r * 2.42]], lid, at)];
export const book = (at, h, tones, turn = O, w = 0.06) => [Bx(w, h, 0.17, [at[0], at[1] + h / 2, at[2]], tones, turn, 0.012), bare(Bx(w + 0.003, h * 0.1, 0.172, [at[0], at[1] + h * 0.8, at[2]], T.butter, turn, 0.004))];
export const mug = (at, r, tones) => [Turn([[0, 0], [r * 0.85, 0], [r, r * 0.4], [r, r * 1.7], [r * 0.85, r * 1.72], [r * 0.82, r * 1.3], [0, r * 1.25]], tones, at), S(new THREE.TorusGeometry(r * 0.55, r * 0.15, 8, 18), tones, [at[0] + r * 1.1, at[1] + r * 0.9, at[2]])];
export const fireShapes = (at, s = 1) => { const drop = (w, h, x, z, tones, bend) => bare(S(rings(18, 16, (t, a) => { const r = w * Math.sin(PI * t ** 0.62) ** 0.9; return new THREE.Vector3(Math.cos(a) * r + bend * Math.sin(t * 5) * t, h * t, Math.sin(a) * r * 0.6); }), tones, [x, 0, z])); return move([drop(0.17, 0.52, 0, 0, [0xe8622e, 0xf58a35, 0xffb04c], 0.05), drop(0.12, 0.34, -0.16, 0.02, [0xe8622e, 0xf58a35, 0xffb04c], -0.05), drop(0.11, 0.3, 0.16, 0.03, [0xe8622e, 0xf58a35, 0xffb04c], 0.05), drop(0.1, 0.34, 0.01, 0.12, [0xffb84c, 0xffd468, 0xffe89a], -0.03), drop(0.05, 0.18, 0.02, 0.18, [0xffe89a, 0xfff3c8, 0xffffff], 0.02)], at, O, s); };

/** A roof with four sides of round tiles, its lower edge at y. */
export const hipped = (w, tall, tones, at, rows = 4, seed = 1) => { const slope = Math.atan2(tall, w / 2), long = Math.hypot(tall, w / 2) / rows; return [S(new THREE.ConeGeometry(w * 0.68, tall, 4, 1).rotateY(PI / 4).toNonIndexed(), [tones[0], tones[0], tones[1]], [at[0], at[1] + tall / 2 - 0.02, at[2]]), ...range(4).flatMap(a => range(rows).flatMap(i => { const k = (i + 0.5) / rows, half = w / 2 * k, n = Math.max(1, Math.round(half * 2 / 0.1)); return range(n).map(j => { const s = 0.88 + 0.24 * rnd(seed + a * 31 + i * 7 + j); return put(put(S(new THREE.SphereGeometry(1, 14, 10), tones, O, [slope - 0.12, 0, 0], [half / n * 1.08, 0.016, long * 0.72], c => times(c, s)), [(j + 0.5) / n * half * 2 - half, tall * (1 - k) + 0.02, half + 0.01]), at, [0, a * PI / 2, 0]); }); })), Ball(0.045, tones, [at[0], at[1] + tall + 0.02, at[2]])]; };
