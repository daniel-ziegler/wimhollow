// @ts-nocheck
// Whole, cared-for stone: blocks, walls, arches, roofs, domes and paving, gathered into one shape, with carvings that are really cut in
// (their light and shade come from a height picture) and real shadows between buildings.
import * as THREE from 'three';
import { custom, INK_VALUES, marks, shadow, SOLID } from '../src/client/view/ink';
import { part } from '../src/client/view/shapes';
import { seeded } from '../src/rules/map';
import { STYLE } from '../src/client/view/forest/style';
import { MID, un, TOCAM, RIGHT } from './kit';
const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = THREE.Matrix4;
export const TONES = { warm: [0xcdbfae, 0xc2b3a5, 0xd6c8b4, 0xb7a9a2, 0xc9b9a6], pale: [0xdfd2bd, 0xd8cab6, 0xe5d9c4], deep: [0xa2969c, 0x978b95, 0xaca0a2], slate: [0x8d86a0, 0x9890a8, 0x827b97, 0xa09aae], floor: [0xc7baa8, 0xbcaea0, 0xd0c3af, 0xb3a69e, 0xc4b4a0], teal: [0x3b9694, 0x46a49e, 0x338a8b, 0x55b0a6], rust: [0xc4654c, 0xcf7354, 0xb85a48, 0xd48362] };
/** The same shades, closer to each other. */
export const calm = (list, k = .5) => { const c = list.map(v => new THREE.Color(v)), m = c.reduce((a, b) => a.add(b), new THREE.Color(0, 0, 0)).multiplyScalar(1 / c.length); return c.map(v => v.lerp(m, k).getHex()); };
for (const k of ['warm', 'pale', 'deep', 'floor']) TONES[k] = calm(TONES[k]);
for (const k of ['teal', 'rust', 'slate']) TONES[k] = calm(TONES[k], .6);
const mat = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new M4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s));

// ---- the sheet of carvings: how deep, and what color lies in them ----
/** How far shadows are worked out, in tiles from the middle. */
const OLD = !!globalThis.__ruin, WIDE = globalThis.__reach ?? 58;
const TO = TOCAM, SD = RIGHT, TAPS = globalThis.__play ? OLD ? 7 : 10 : 20, SHEET = 4096, PX = 120;
class Sheet {
  constructor() { [this.g, this.c] = ['#fff', '#fff'].map(f => { const c = Object.assign(document.createElement('canvas'), { width: SHEET, height: SHEET }), g = c.getContext('2d'); g.fillStyle = f; g.fillRect(0, 0, SHEET, SHEET); return g; }); this.x = this.y = this.row = 0; this.known = new Map(); }
  /** art(g, w, h, c): g cuts (black is deep), c colors. Middle of the bottom is 0, 0, and y goes up. */
  add(key, w, h, art, thick = .07) { if (this.known.has(key)) return this.known.get(key); const W = Math.ceil(w * PX), H = Math.ceil(h * PX); if (this.x + W + 8 > SHEET) { this.x = 0; this.y += this.row + 8; this.row = 0; } if (this.y + H > SHEET) throw new Error('sheet full'); const x = this.x, y = this.y; this.x += W + 8; this.row = Math.max(this.row, H);
    for (const g of [this.g, this.c]) { g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.setTransform(PX, 0, 0, -PX, x + W / 2, y + H); g.lineWidth = thick; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#000'; }
    this.g.filter = 'blur(1.1px)'; art(this.g, w, h, this.c); for (const g of [this.g, this.c]) g.restore();
    const uv = [x / SHEET, 1 - (y + H) / SHEET, (x + W) / SHEET, 1 - y / SHEET]; this.known.set(key, uv); return uv; }
}

/** Six sides, twelve cut edges and eight cut corners. */
const BOX = (() => { const f = [], P = []; const id = (sx, sy, sz, a) => { P.push([sx, sy, sz, a]); return P.length - 1; }, at = {}; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (const a of [0, 1, 2]) at[[sx, sy, sz, a]] = id(sx, sy, sz, a);
  const tri = (...i) => { const p = i.map(k => { const [x, y, z, a] = P[k]; return V(x * (a === 0 ? 1 : .8), y * (a === 1 ? 1 : .8), z * (a === 2 ? 1 : .8)); }), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), m = p[0].clone().add(p[1]).add(p[2]); f.push(n.dot(m) > 0 ? i : [i[0], i[2], i[1]]); };
  for (const a of [0, 1, 2]) for (const s of [-1, 1]) { const c = (u, v) => { const k = [0, 0, 0]; k[a] = s; k[(a + 1) % 3] = u; k[(a + 2) % 3] = v; return at[[...k, a]]; }; tri(c(-1, -1), c(1, -1), c(1, 1)); tri(c(-1, -1), c(1, 1), c(-1, 1)); }
  for (const a of [0, 1, 2]) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const c = (u, w) => { const k = [0, 0, 0]; k[a] = u; k[b] = s; k[d] = t; return at[[...k, w]]; }; tri(c(-1, b), c(1, b), c(1, d)); tri(c(-1, b), c(1, d), c(-1, d)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(...[0, 1, 2].map(a => at[[x, y, z, a]])); return { P, f }; })();

/** A list of numbers that grows, in a small format. */
class Grow { n = 0; constructor(kind, by, size) { this.a = new kind(1 << 22); this.by = by; this.size = size; } push(x, y, z) { if (this.n + 4 > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } const { a, by } = this; a[this.n++] = by === 1 ? x : Math.round(x * by); a[this.n++] = by === 1 ? y : Math.round(y * by); a[this.n++] = by === 1 ? z : Math.round(z * by); if (this.size === 4) this.n++; } }
const earth = () => globalThis.__earth;
const grass = i => { const c = new THREE.Color(STYLE.grass[i]); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join()})`; };
const CELL = 12;
export class Stone {
  p = new Grow(Float32Array, 1, 3); n = new Grow(Int8Array, 127, 4); c = new Grow(Uint8Array, 255, 4); o = new Grow(Int8Array, 127, 4); u = new Grow(Uint16Array, 65535, 4); t = new Grow(Int8Array, 127, 4); m = new M4(); stack = []; sheet = new Sheet(); feet = []; walkers = [];
  constructor(seed = 1) { this.rnd = seeded(seed); }
  r(a = 0, b = 1) { return a + (b - a) * this.rnd(); }
  pick(l) { return Array.isArray(l) ? l[Math.floor(this.rnd() * l.length)] : l; }
  /** Works in a place of its own: x, z, turn and height. */
  in(x, z, turn, y, f) { this.stack.push(this.m); this.m = this.m.clone().multiply(mat(x, y, z, 0, turn)); f(this); this.m = this.stack.pop(); return this; }
  /** Works in a place that is tipped over: toward dir, by so much. */
  tip(x, y, z, dir, much, f) { this.stack.push(this.m); this.m = this.m.clone().multiply(mat(x, y, z, 0, dir)).multiply(mat(0, 0, 0, much)).multiply(mat(0, 0, 0, 0, -dir)); f(this); this.m = this.stack.pop(); return this; }
  /** Where a point of this frame really is: right, toward the viewer, up. */
  spot(x, y, z) { const v = V(x, y, z).applyMatrix4(this.m); return [...un(v.x + MID, v.z + MID), v.y]; }
  casters = [];
  /** Only what is drawn in here opens around someone behind it. Small things don't: whoever is behind those shows as a pale shape. */
  big = false; bigs = []; large(f) { const from = this.p.n, was = this.big; this.big = true; f(this); this.big = was; this.bigs.push([from, this.p.n]); return this; }
  put(P, N, O, color, uv, T, m, line = 1) { const M = m ? this.m.clone().multiply(m) : this.m, e = new THREE.Matrix3().getNormalMatrix(M), v = V(0, 0, 0), k = new THREE.Color(color), { p, n, c, o, u, t } = this;
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M); p.push(v.x, v.y, v.z); v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(e).normalize(); n.push(v.x, v.y, v.z); if (O) { v.set(O[i], O[i + 1], O[i + 2]).applyMatrix3(e).normalize().multiplyScalar(line); o.push(v.x, v.y, v.z); } else o.push(0, 0, 0); c.push(k.r, k.g, k.b);
      if (T) { v.set(...T(i)).transformDirection(M); t.push(v.x, v.y, v.z); } else t.push(1, 0, 0); if (uv) u.push(uv[i], uv[i + 1], uv[i + 2] / 4); else u.push(0, 0, 0); if (this.big) this.u.a[this.u.n - 2] += 4096; } }
  /** One block. j: how uneven, cut: how wide its cut edges are. */
  box(x, y, z, w, h, d, color, { rx = 0, ry = 0, rz = 0, cut = .03, j = .01, line = 1, glow = 0 } = {}) { if (OLD && j > .003 && !glow) { const m = Math.min(w, h, d); j = Math.max(j, Math.min(.07, m * .11)); cut = Math.max(cut, Math.min(.17, m * this.r(.13, .33))); } const half = [w / 2, h / 2, d / 2], c = Math.min(cut, half[0] * .6, half[1] * .6, half[2] * .6), move = {}, pos = BOX.P.map(([a, b, e, k]) => { const s = [a, b, e], q = move[s] ??= OLD && j > .003 && this.rnd() < .2 ? [-a * w * this.r(.04, .22), -b * h * this.r(.05, .4), -e * d * this.r(.03, .2)] : [this.r(-j, j), this.r(-j, j), this.r(-j, j)]; return s.map((g, i) => g * (half[i] - (i === k ? 0 : c)) + q[i]); }), P = [], N = [], O = [];
    for (const f of BOX.f) { const [a, b, e] = f.map(i => pos[i]), n = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V(e[0] - a[0], e[1] - a[1], e[2] - a[2])).normalize(); f.forEach((i, q) => { P.push(...[a, b, e][q]); N.push(n.x, n.y, n.z); O.push(BOX.P[i][0], BOX.P[i][1], BOX.P[i][2]); }); }
    this.put(P, N, O, this.pick(color), glow ? P.map((_, i) => (i % 3 === 2 ? 1 + glow : 0)) : null, null, mat(x, y, z, rx, ry, rz), line); return this; }
  /** Any shape from Three.js. */
  shape(g, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, line = 1, glow = 0 } = {}) { const q = part(g, 0xffffff), P = q.getAttribute('position').array, U = glow ? Array.from(P, (_, i) => (i % 3 === 2 ? 1 + glow : 0)) : null; this.put(P, q.getAttribute('normal').array, line ? q.getAttribute('aOut').array : null, this.pick(color), U, null, mat(x, y, z, rx, ry, rz, s), line); return this; }
  /** A carved face in the plane of x and y, looking along z. Its middle is at x, y. */
  carved(key, w, h, art, x, y, z, color, { rx = 0, ry = 0, rz = 0, bend = 0, thick, keep = 1 } = {}) { const [u0, v0, u1, v1] = this.sheet.add(key, w, h, art, thick), n = bend ? 14 : 1, P = [], N = [], U = []; const at = i => { const s = i / n - .5; if (!bend) return [s * w, 0, 0, 1]; const a = s * w / bend; return [Math.sin(a) * bend, Math.cos(a) * bend - bend, Math.sin(a), Math.cos(a)]; };
    for (let i = 0; i < n; i++) { const [a, az, an, ac] = at(i), [b, bz, bn, bc] = at(i + 1), ua = u0 + (u1 - u0) * i / n, ub = u0 + (u1 - u0) * (i + 1) / n, l = -h / 2, t = h / 2; P.push(a, l, az, b, l, bz, b, t, bz, a, l, az, b, t, bz, a, t, az); N.push(an, 0, ac, bn, 0, bc, bn, 0, bc, an, 0, ac, bn, 0, bc, an, 0, ac); U.push(ua, v0, keep, ub, v0, keep, ub, v1, keep, ua, v0, keep, ub, v1, keep, ua, v1, keep); }
    this.put(P, N, null, this.pick(color), U, i => [N[i + 2], 0, -N[i]], mat(x, y, z, rx, ry, rz)); return this; }
  /** A round carved face that lies flat and is read from the viewer's side. */
  disc(key, rad, art, x, y, z, color, turn = 0, thick, keep = 1) { const [u0, v0, u1, v1] = this.sheet.add(key, rad * 2, rad * 2, art, thick), P = [], N = [], U = [], n = 48; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; for (const [px, py] of [[0, 0], [Math.cos(a), Math.sin(a)], [Math.cos(b), Math.sin(b)]]) { P.push(px * rad, py * rad, 0); N.push(0, 0, 1); U.push(u0 + (u1 - u0) * (px + 1) / 2, v0 + (v1 - v0) * (py + 1) / 2, keep); } } this.put(P, N, null, this.pick(color), U, () => [1, 0, 0], mat(x, y, z, turn === 'up' ? 0 : -Math.PI / 2, turn === 'up' ? 0 : turn)); return this; }

  // ---- walls. x runs along the wall, z out of it ----
  /** Rows of stones of uneven length. gaps: [from, to, bottom, top]. */
  wall(len, y0, h, deep, color = TONES.warm, gaps = [], { row = .5, top = () => 1e9, long = [.65, 1.25] } = {}) { let y = y0, k = 0; while (y < y0 + h - .06) { let t = Math.min(row * this.r(.82, 1.2), y0 + h - y); if (y0 + h - y - t < .14) t = y0 + h - y; const spans = []; let a = 0; for (const [g0, g1, b, c] of [...gaps].sort((q, w) => q[0] - w[0])) { if (y + t * .5 < b || y + t * .5 > c) continue; if (g0 > a) spans.push([a, g0]); a = g1; } spans.push([a, len]);
      for (const [s, e] of spans) { let x = s, first = true; while (x < e - .02) { let w = this.r(...long) * (first && k % 2 ? .62 : 1); if (e - x - w < .3) w = e - x; first = false; if (y + t * .6 < top(x + w / 2)) this.box(x + w / 2, y + t / 2, -deep / 2 + this.r(-.012, .018), w - .012, t - .012, deep, color, { cut: .032, j: .008, line: .8 }); x += w; } } y += t; k++; } return this; }
  /** Larger pale stones up a corner that stands at 0, 0. */
  quoins(y0, h, size = .5, color = TONES.pale) { let y = y0, k = 0; while (y < y0 + h - .1) { const t = Math.min(.42 * this.r(.9, 1.1), y0 + h - y), a = k++ % 2 ? size * 1.35 : size, b = k % 2 ? size * 1.35 : size; this.box(-a / 2 + .05, y + t / 2, -b / 2 + .05, a, t - .012, b, color, { cut: .035 }); y += t; } return this; }
  /** A ring of wedge stones, from angle a0 to a1. */
  voussoirs(x, y, z, near, thick, deep, n, color = TONES.pale, a0 = 0, a1 = Math.PI, key = null) { for (let i = 0; i < n; i++) { const a = a0 + (i + .5) / n * (a1 - a0), mid = near + thick / 2, w = (a1 - a0) / n * mid * 1.0, big = key !== null && i === (n - 1) / 2; this.box(x + Math.cos(a) * (mid + (big ? .04 : 0)), y + Math.sin(a) * (mid + (big ? .04 : 0)), z + (big ? .04 : 0), w - .012, thick + (big ? .1 : 0), deep, big ? key || color : color, { rz: a - Math.PI / 2, cut: .03 }); } return this; }
  /** What fills the corners between an arch and the straight edge above it. */
  spandrel(x, y, z, near, w, h, deep, color = TONES.warm) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-near, 0); s.absarc(0, 0, near, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return this.shape(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 16 }), color, x, y, z - deep, { line: .6 }); }
  column(x, z, y, h, rad = .2, color = TONES.pale) { this.box(x, y + .09, z, rad * 3, .18, rad * 3, color); this.box(x, y + h - .09, z, rad * 3.1, .18, rad * 3.1, color); this.shape(new THREE.CylinderGeometry(rad * .88, rad, h - .5, 14), color, x, y + h / 2, z); this.shape(new THREE.CylinderGeometry(rad * 1.3, rad * .9, .16, 14), color, x, y + h - .26, z); this.shape(new THREE.CylinderGeometry(rad * 1.05, rad * 1.3, .14, 14), color, x, y + .25, z); return this; }
  // ---- roofs ----
  /** One slope of slabs: from x0 to x1, going up from (y, z) to (y2, z2). */
  slope(x0, x1, y, z, y2, z2, color = TONES.slate, { row = .42, thick = .075, wide = [.4, .75], cutAt = null } = {}) { const l = Math.hypot(y2 - y, z2 - z), a = Math.atan2(y2 - y, z - z2), n = Math.round(l / row); for (let i = 0; i < n; i++) { const t = (i + .42) / n, e = cutAt ? cutAt(i / n) : [x0, x1]; let x = e[0] - (i % 2 ? .2 : 0); while (x < e[1] - .02) { let w = this.r(...wide); if (e[1] - x - w < .28) w = e[1] - x; const s = Math.max(x, e[0]), q = x + w - s; if (q > .06) this.box(s + q / 2, y + (y2 - y) * t + .05 + this.r(0, .012), z + (z2 - z) * t, q - .012, thick, l / n * 1.24, color, { rx: a + .09, cut: .02, j: .008, line: .75 }); x += w; } } return this; }
  /** Rounded tiles all over a dome. */
  dome(y, rad, high, color = TONES.teal, { rows = 13, wide = .36, to = .97 } = {}) { this.shape(new THREE.SphereGeometry(rad, 32, 12, 0, 6.2832, 0, Math.PI / 2), color[2] ?? color, 0, y, 0, { s: [1, high / rad, 1], line: 0 }); const tile = new THREE.Shape(); tile.moveTo(-.5, .75); tile.lineTo(-.5, 0); tile.absarc(0, 0, .5, Math.PI, Math.PI * 2, false); tile.lineTo(.5, .75); tile.closePath();
    for (let i = 0; i < rows; i++) { const e = i / rows * to * Math.PI / 2, q = Math.cos(e) * rad, n = Math.max(5, Math.round(6.2832 * q / wide)), w = 6.2832 * q / n, tilt = Math.atan2(Math.sin(e) * rad, Math.cos(e) * high) , long = Math.hypot(rad * Math.sin(e), high * Math.cos(e)) * (to * Math.PI / 2) / rows; for (let k = 0; k < n; k++) { const a = (k + (i % 2) / 2) / n * 6.2832; const g = new THREE.ExtrudeGeometry(tile, { depth: .05, bevelEnabled: false, curveSegments: 5 }); g.scale(w * .98, long * 1.05, 1); this.stack.push(this.m); this.m = this.m.clone().multiply(mat(Math.sin(a) * q, y + Math.sin(e) * high, Math.cos(a) * q, 0, a)).multiply(mat(0, long * .1, .025, -tilt - .13, 0)); this.shape(g, color, 0, 0, 0, { line: .7 }); this.m = this.stack.pop(); } } return this; }
  // ---- ground ----
  /** Flat stones in rows wherever `inside` allows it. */
  paving(x0, x1, z0, z1, inside, y = 0, color = TONES.floor, size = .8, thick = .1) { let z = z0; while (z < z1) { const d = size * this.r(.75, 1.15); let x = x0 - this.r(0, size); while (x < x1) { const w = Math.min(size * this.r(.8, 1.7), Math.max(.3, x1 - x)); if (x + w < x1 + .05 && inside(x + w / 2, z + d / 2)) this.box(x + w / 2, y + .02 - thick / 2 + .03 + this.r(0, .012), z + d / 2, w - .03, thick, d - .03, color, { cut: .03, j: .02, ry: this.r(-.015, .015), line: .6 }); x += w; } z += d; } return this; }
  /** Rings of flat stones. */
  rings(r0, r1, y = 0, color = TONES.floor, size = .7, thick = .1, inside = () => true) { let q = r0, k = 0; while (q < r1 - .1) { const d = Math.min(size * this.r(.85, 1.15), r1 - q), n = Math.max(3, Math.round(6.2832 * (q + d / 2) / (size * 1.35))); const off = this.r(0, 6); for (let i = 0; i < n; i++) { const a = off + i / n * 6.2832, m = q + d / 2; if (inside(Math.sin(a) * m, Math.cos(a) * m)) this.box(Math.sin(a) * m, y + .05 - thick / 2 + this.r(0, .012), Math.cos(a) * m, 6.2832 * m / n - .03, thick, d - .03, color, { ry: a, cut: .03, j: .015, line: .6 }); } q += d; k++; } return this; }
  steps(w, n, rise, run, color = TONES.floor) { for (let i = 0; i < n; i++) { let x = -w / 2; while (x < w / 2 - .02) { let q = this.r(.7, 1.3); if (w / 2 - x - q < .4) q = w / 2 - x; this.box(x + q / 2, (i + .5) * rise, -(i + .5) * run - (n - i - 1) * run / 2 * 0, q - .012, rise, run * 1.06, color, { cut: .03 }); x += q; } this.box(0, i * rise / 2, -(i + .5) * run, w - .06, i * rise + .02, run, color[1] ?? color, { line: 0, j: 0 }); } return this; }
  /** Says that something stands here, so that no plant grows through it (in tiles from this place). */
  foot(x0, x1, z0, z1) { for (let x = x0 + .4; x < x1 + .4; x += .8) for (let z = z0 + .4; z < z1 + .4; z += .8) { const v = V(Math.min(x, x1 - .3), 0, Math.min(z, z1 - .3)).applyMatrix4(this.m); this.feet.push([v.x, v.z, .6]); } return this; }
  round(rad) { const v = V(0, 0, 0).applyMatrix4(this.m); this.feet.push([v.x, v.z, rad]); return this; }
  /** Where a place of this frame is, as right and toward the viewer. */
  ru(x, z) { const v = V(x, 0, z).applyMatrix4(this.m); return un(v.x + MID, v.z + MID); }
  high(y = 0) { return V(0, y, 0).applyMatrix4(this.m).y; }

  build(A) { A.stone = this;
    for (const [x, z, r] of this.feet) { const [a, b] = un(x + MID, z + MID); A.solid(a, b, r); }
    const P = this.p.a, count = this.p.n / 9, cellOf = i => Math.floor(P[i * 9] / CELL) + ',' + Math.floor(P[i * 9 + 2] / CELL), cells = new Map(); for (let i = 0; i < count; i++) { const k = cellOf(i); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(i); }
    const shapes = [...cells].map(([k, list]) => { const g = new THREE.BufferGeometry(); for (const [name, l] of [['position', this.p], ['normal', this.n], ['color', this.c], ['aOut', this.o], ['aCut', this.u], ['aT', this.t]]) { const w = l.size * 3, a = new l.a.constructor(list.length * w); list.forEach((i, q) => a.set(l.a.subarray(i * w, i * w + w), q * w)); g.setAttribute(name, new THREE.BufferAttribute(a, l.size, l.by !== 1)); } const [x, z] = k.split(',').map(v => (+v + .5) * CELL); return { g, x: x + MID, z: z + MID }; });
    this.points = P.subarray(0, this.p.n); this.n = this.c = this.o = this.u = this.t = null; const hole = A.hole = { uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uFolk: { value: Array.from({ length: 12 }, () => new THREE.Vector3(0, -99, 0)) }, uPeel: { value: 0 }, uFront: { value: null }, uGap: { value: 0 } };
    const tex = c => { const t = new THREE.CanvasTexture(c.canvas); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; }, U = { uCut: { value: tex(this.sheet.g) }, uInlay: { value: tex(this.sheet.c) }, uSunMap: { value: null }, uSunView: { value: new M4() }, uTopMap: { value: null }, uTopView: { value: new M4() } };
    const solid = marks(SOLID), paint = custom(/* glsl */`in vec3 color, aCut, aT; out vec3 vColor, vNormal, vAt, vCut, vT; void main() { vColor = color; vCut = aCut*vec3(1., 1., 4.); mat4 pl = PLACE; vNormal = mat3(pl)*normal; vT = mat3(pl)*aT; vec4 w = pl*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`
in vec3 vColor, vNormal, vAt, vCut, vT; uniform vec4 uHole; const vec3 TO = vec3(${TO.toArray().map(v => v.toFixed(5)).join()}), SIDE = vec3(${SD.toArray().map(v => v.toFixed(5)).join()});
uniform int uPeel; uniform sampler2D uFront; uniform float uGap;
/** For the pictures of what is behind something large: without what is up to a tile behind the first thing in view (1), and without anything large (2). */
void peel() { if (uPeel == 0 || fract(vCut.z + .1) < .3) return; if (uPeel == 2 || gl_FragCoord.z < texelFetch(uFront, ivec2(gl_FragCoord.xy), 0).r + uGap) discard; }
void opening(vec3 p) { peel(); if (fract(vCut.z + .1) < .3 || uHole.w <= 0. || p.y < uHole.y - .2) return; vec3 d = p - uHole.xyz; if (dot(d, TO) < .35) return; if (length(vec2(dot(d, SIDE), dot(d, cross(TO, SIDE)))) < uHole.w) discard; }
uniform vec3 uFolk[12];
float folk(vec3 p) { float s = 1.; for (int i = 0; i < 12; i++) { vec3 f = uFolk[i]; if (f.y < -9.) break; vec2 e = f.xz - p.xz; if (dot(e, e) > 4.) continue; float t = max(0., dot(e, uToSun.xz)/dot(uToSun.xz, uToSun.xz)), y = p.y + uToSun.y*t - f.y; if (y < -.1 || y > 1.05) continue; s = min(s, smoothstep(.2, .25, length(e - uToSun.xz*t) + max(0., y - .7)*.5)); } return s; }
uniform sampler2D uCut, uInlay, uSunMap, uTopMap; uniform mat4 uSunView, uTopView;
float h2(vec3 p) { p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
${OLD ? `const vec3 G0 = ${grass(0)}, G1 = ${grass(1)}, G2 = ${grass(2)}, G3 = ${grass(3)};
uniform sampler2D uLand; float shadeAt(vec2 p) { p -= ${MID}.; vec2 a = (vec2(p.x*${earth().rx} + p.y*(${earth().rz}), p.x*${earth().dx} + p.y*(${earth().dz})) - vec2(${earth().from}))/${earth().step}; ivec2 i = clamp(ivec2(floor(a)), ivec2(0), textureSize(uLand, 0) - 2); vec2 f = clamp(a - vec2(i), 0., 1.); return mix(mix(texelFetch(uLand, i, 0).b, texelFetch(uLand, i + ivec2(1, 0), 0).b, f.x), mix(texelFetch(uLand, i + ivec2(0, 1), 0).b, texelFetch(uLand, i + 1, 0).b, f.x), f.y); }` : ''}
float n2(vec3 x) { vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(mix(h2(i), h2(i + vec3(1, 0, 0)), f.x), mix(h2(i + vec3(0, 1, 0)), h2(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h2(i + vec3(0, 0, 1)), h2(i + vec3(1, 0, 1)), f.x), mix(h2(i + vec3(0, 1, 1)), h2(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float lit(vec3 at) { vec3 p = (uSunView*vec4(at, 1.)).xyz*.5 + .5; float s = 0.; for (int i = 0; i < 4; i++) s += step(p.z - .0006, texture(uSunMap, p.xy + (vec2(i & 1, i >> 1) - .5)*.00022).r); return s*.25; }
float open(vec3 at) { vec3 p = (uTopView*vec4(at, 1.)).xyz*.5 + .5; float s = 0.; for (int i = 0; i < ${TAPS}; i++) { float a = float(i)*2.4, r = sqrt((float(i) + .5)/${TAPS}.)*${(.504/WIDE).toFixed(4)}; float x = p.z - texture(uTopMap, p.xy + vec2(cos(a), sin(a))*r).r; s += 1. - smoothstep(.001, .004, x)*(1. - smoothstep(.02, .09, x)); } return s/${TAPS}.; }
void main() { if (vCut.z < 3.5) opening(vAt); vec3 n = normalize(vNormal), c = vColor; if (vCut.z > 1.5 && vCut.z < 3.5 && (vCut.z < 2.5 || uDark > .55)) { if (vCut.z > 2.5) c = vec3(1., .62, .19); o = vec4(screen(c), 1.); return; }
  float wash = n2(vAt*1.9 + floor(vColor.r*90.)*3.7), fleck = n2(vAt*7. + 9.); float deep = 0., held = 0.;
  if (vCut.z > .5 && vCut.z < 1.5) { vec2 e = vec2(1.3/${SHEET}., 0.); vec3 t = normalize(vT), b = cross(n, t); float a = texture(uCut, vCut.xy).r; vec2 d = vec2(texture(uCut, vCut.xy + e).r - texture(uCut, vCut.xy - e).r, texture(uCut, vCut.xy + e.yx).r - texture(uCut, vCut.xy - e.yx).r); vec4 k = texture(uInlay, vCut.xy); ${OLD ? 'float gone = smoothstep(.35, .62, n2(vAt*1.3 + 4.)); held = vCut.z - 1.; if (held > .2) held -= .25; held = clamp(held*6.6, 0., .9); float kept = 1. - held; a = mix(a, 1., (.25 + .7*gone)*kept); d *= mix(1., .8 - .75*gone, kept); k.rgb = mix(k.rgb, vec3(1.), (.72 + .28*gone)*kept);' : ''} c *= mix(vec3(1.), k.rgb, 1.); deep = 1. - a; n = normalize(n - 1.9*(t*d.x + b*d.y)); }
  c *= 1. + .055*(smoothstep(.52, .56, wash) - smoothstep(.36, .32, wash)) - .05*smoothstep(.74, .77, fleck);
${OLD ? `
  // the ground is the game's own grass, see TURF in forest/paint.ts
  bool land = vCut.z > 3.5; if (land) { vec2 p = vAt.xz; float t = shadeAt(p); c = t > .66 ? G1 : t > .4 ? G0 : t > .31 ? G2 : G3;
    float b = n2(vAt*1.3 + 8.), steep = 1. - smoothstep(.34, .5, normalize(vNormal).y + (b - .5)*.3), soil = max(steep, smoothstep(.45, .6, vColor.r + (b - .5)*.5)); c = mix(c, mix(vec3(.31, .205, .115), vec3(.42, .29, .155), smoothstep(.45, .5, n2(vAt*3.1))), soil); }
  else if (vCut.z < 1.5) { float up = normalize(vNormal).y, big = n2(vAt*.55 + 31.), fine = n2(vAt*2.7 + 5.), tiny = n2(vAt*8.5 + 2.), gray = dot(c, vec3(.3, .59, .11));
    c = mix(c, vec3(gray)*vec3(1.06, .99, .93), .3); c *= .99 + .07*smoothstep(.6, .8, big) - .07*smoothstep(.55, .75, n2(vec3(vAt.xz*2.6, vAt.y*.5) + 12.));
    vec3 w = vAt*1.15 + 1.1*vec3(n2(vAt*2.3), n2(vAt*2.3 + 7.), n2(vAt*2.3 + 15.)); float crack = (1. - smoothstep(.005, .022, abs(n2(w) - .5)))*smoothstep(.55, .62, n2(vAt*.62 + 77.)); c *= 1. - .45*crack;
    float moss = max(up, -.1)*.26 + .05 + fine*.42 + big*.62 + .1*tiny - .1*min(vAt.y, 4.)*.18 - .16*held, on = smoothstep(.82, .85, moss); c = mix(c, mix(vec3(.095, .215, .05), vec3(.215, .375, .08), smoothstep(.4, .62, tiny*.6 + .4*up)), on); }` : ''}
  float sun = lit(vAt + normalize(vNormal)*.03), d = dot(n, uToSun), sky = open(vAt + normalize(vNormal)*.05), b = (.1 + .56*smoothstep(-.02, .06, d) + .34*smoothstep(.5, .6, d))*sun*folk(vAt);
  c *= mix(vec3(1.), vec3(.42, .38, .5), deep*.85);
  vec3 dim = uShade*vec3(1.095, .833, .925)*(.86 + .3*max(n.y, 0.) + .1*n.z - .06*n.x)*mix(.68, 1.06, sky);
${OLD ? '  if (land) { o = vec4(screen(inMist(inLight(c*mix(uShade*mix(.82, 1., sky), uSun, sun*folk(vAt)), lightOn(vAt)), mistOn(vAt))), 1.); return; }' : ''}
  c *= mix(mix(.72, 1., sky), 1., .55) * mix(.84, 1., smoothstep(.0, .22, vAt.y + (wash - .5)*.12));
  o = vec4(screen(inMist(inLight(c*mix(dim, uSun*vec3(1.034, 1.009, .989), b), lightOn(vAt)), mistOn(vAt))), 1.); }`, { ...U, ...hole, ...(OLD && { uLand: { value: earth().map } }) }, solid);
    const line = custom(/* glsl */`in vec3 color, aOut, aCut; out vec3 vColor, vAt, vCut; void main() { vCut = aCut*vec3(1., 1., 4.); mat4 pl = PLACE; vec4 w = pl*vec4(position, 1.); w.xyz += mat3(pl)*aOut*uLine*${OLD ? '1.05' : '2.1'}; vColor = color; vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`in vec3 vColor, vAt, vCut; uniform vec4 uHole; const vec3 TO = vec3(${TO.toArray().map(v => v.toFixed(5)).join()}), SIDE = vec3(${SD.toArray().map(v => v.toFixed(5)).join()});
uniform int uPeel; uniform sampler2D uFront; uniform float uGap;
/** For the pictures of what is behind something large: without what is up to a tile behind the first thing in view (1), and without anything large (2). */
void peel() { if (uPeel == 0 || fract(vCut.z + .1) < .3) return; if (uPeel == 2 || gl_FragCoord.z < texelFetch(uFront, ivec2(gl_FragCoord.xy), 0).r + uGap) discard; }
void opening(vec3 p) { peel(); if (fract(vCut.z + .1) < .3 || uHole.w <= 0. || p.y < uHole.y - .2) return; vec3 d = p - uHole.xyz; if (dot(d, TO) < .35) return; if (length(vec2(dot(d, SIDE), dot(d, cross(TO, SIDE)))) < uHole.w) discard; }
void main() { opening(vAt); o = vec4(screen(inMist(inLight(${OLD ? 'vColor*vec3(.44, .38, .47)' : 'mix(uInk, vColor*vec3(.3, .25, .33), .85)'}, lightOn(vAt)), mistOn(vAt))), 1.); }`, hole, { ...solid, side: THREE.BackSide });
    A.cells = []; for (const { g, x, z } of shapes) for (const m of OLD ? [paint, line] : [paint, line, shadow]) { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.position.set(MID, 0, MID); A.adds.push(mesh); A.cells.push({ mesh, x, z }); }
    console.log('triangles', count);
    return (view, scene) => { const dark = new THREE.Scene(); dark.background = new THREE.Color(1, 1, 1); const depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main() { gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(gl_FragCoord.z, 0., 0., 1.); }' }); for (const { g } of shapes) { const m = new THREE.Mesh(g, depth); m.position.set(MID, 0, MID); dark.add(m); }
      for (const g of A.casts ?? []) { const m = new THREE.Mesh(g, depth); m.frustumCulled = false; m.position.set(MID, 0, MID); dark.add(m); }
      for (const [x, y, z, q] of this.casters) { const w = new THREE.Mesh(new THREE.IcosahedronGeometry(q, 1), depth); w.position.set(MID + x, y, MID + z); dark.add(w); }
      for (const [r, u, y] of globalThis.__play ? [] : this.walkers) { const w = new THREE.Mesh(new THREE.ConeGeometry(.3, 1.25, 10), depth); const S = Math.sin(.733), C = Math.cos(.733); w.position.set(MID + r * C + u * S, (y ?? 0) + .64, MID - r * S + u * C); dark.add(w); }
      const MIDDLE = { x: MID, z: MID }, R = view.renderer, shoot = (dir, H, old) => { const FINE = globalThis.__fine ?? 6144, map = old ?? new THREE.WebGLRenderTarget(FINE, FINE, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), eye = new THREE.OrthographicCamera(-H, H, H, -H, 1, 121); eye.position.set(MIDDLE.x, 0, MIDDLE.z).addScaledVector(dir, 60); eye.up.set(0, 0, -1); eye.lookAt(MIDDLE.x, 0, MIDDLE.z); eye.updateMatrixWorld(); eye.updateProjectionMatrix(); R.setRenderTarget(map); R.clear(); R.render(dark, eye); R.setRenderTarget(null); return [map, eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse)]; };
      const set = (what, [map, eye]) => { paint.uniforms['u' + what + 'Map'].value = map.texture; paint.uniforms['u' + what + 'View'].value.copy(eye); return map; };
      let sun = set('Sun', shoot(INK_VALUES.uToSun.value.clone().normalize(), WIDE)); const top = set('Top', shoot(V(0, 1, 0), WIDE)); /** The shadows only reach a little way, so they move along with what is painted. */ A.shadesAt = (x, z) => { MIDDLE.x = x; MIDDLE.z = z; set('Sun', shoot(INK_VALUES.uToSun.value.clone().normalize(), WIDE, sun)); set('Top', shoot(V(0, 1, 0), WIDE, top)); };
      A.sunMoved = () => set('Sun', shoot(INK_VALUES.uToSun.value.clone().normalize(), WIDE, sun)); };
  }
}
