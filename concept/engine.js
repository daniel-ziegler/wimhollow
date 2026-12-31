// Draws one still of a place in the game's look: its camera and sun, flat color in clean steps, crisp shadows, fine lines close to each thing's own color.
import * as THREE from 'three';
export const T = THREE, V = (x, y, z) => new THREE.Vector3(x, y, z);
const YAW = 42 * Math.PI / 180, PITCH = 40 * Math.PI / 180;
export const RX = Math.cos(YAW), RZ = -Math.sin(YAW), DX = Math.sin(YAW), DZ = Math.cos(YAW);
/** u: tiles to the right on the screen, v: tiles toward the viewer. */
export const at = (u, v) => [u * RX + v * DX, u * RZ + v * DZ], un = (x, z) => [x * RX + z * RZ, x * DX + z * DZ];
export const P3 = (u, y, v) => { const [x, z] = at(u, v); return V(x, y, z); };
export const SUN = V(-.6, .86, .42).normalize(), RIGHT = V(RX, 0, RZ), TOCAM = V(DX * Math.cos(PITCH), Math.sin(PITCH), DZ * Math.cos(PITCH)), UPS = V(0, 1, 0).addScaledVector(TOCAM, -TOCAM.y).normalize();
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let rand = rng(1), first = 1, calls = 0; const counted = f => () => { calls++; return f(); }; export const seed = s => { first = s; calls = 0; rand = counted(rng(s)); };
/** How many random numbers and ids were used so far, and a way to go on from such a point: so one part of a picture can change while the rest stays as it was. */
export const spot = () => [calls, ids], jump = (n, id) => { calls = n; rand = counted(rng((first + Math.imul(n, 0x6d2b79f5)) >>> 0)); ids = id; };
export const r01 = () => rand(), rr = (a, b) => a + (b - a) * rand(), pick = a => a[Math.floor(rand() * a.length)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const h2 = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
export const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
export const lin = c => { if (Array.isArray(c)) return c; const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
export const mul = (c, k) => { const a = lin(c); return typeof k === 'number' ? a.map(v => v * k) : a.map((v, i) => v * k[i]); };
export const blend = (a, b, t) => { a = lin(a); b = lin(b); return a.map((v, i) => v + (b[i] - v) * t); };
/** A color out of a list that goes from shade to light, in clean steps. */
export const ramp = (list, t, steps = true) => { t = clamp(t, 0, .9999) * (list.length - 1); const i = Math.floor(t); let f = t - i; if (steps) f = ss(.3, .7, f); return blend(list[i], list[i + 1], f); };
export const MODE = { solid: 0, rock: 1, bark: 2, leaf: 3, glow: 4, strata: 6, cloud: 7, soft: 8, /** Rock with the ground's own grass over its rim, for a cliff in turf. */ turf: 10, /** The game's ruin: five tones from violet shade to warm sun, worn edges, and one crack that branches. uv: how far from the crack, and how far along it. */ ruin: 11, /** Water, uv.x: how far from the shore. */ water: 12, /** Falling water. uv.x: how far down it is. */ fall: 13 };

/** Numbers one after another, without the weight of a plain list. */
class Row {
  constructor(Kind) { this.Kind = Kind; this.a = new Kind(1 << 20); this.length = 0; }
  push(...v) { if (this.length + v.length > this.a.length) { const b = new this.Kind(this.a.length * 2); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.length++] = v[i]; }
  done() { return this.a.subarray(0, this.length); }
}
class Buf {
  constructor() { this.p = new Row(Float32Array); this.n = new Row(Float32Array); this.c = new Row(Float32Array); this.a = new Row(Float32Array); this.u = new Row(Float32Array); this.s = new Row(Float32Array); this.i = new Row(Uint32Array); this.count = 0; }
  /** Takes away everything after that many corners and points. */
  cut(corners, points) { this.i.length = corners; this.count = points; for (const [k, n] of Object.entries({ p: 3, n: 3, c: 3, a: 4, u: 2, s: 1 })) this[k].length = points * n; }
  vert(x, y, z, nx, ny, nz, c, id, line, mode, extra, u = 0, v = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.a.push(id, line, mode, extra); this.u.push(u, v); this.s.push(moves ? Math.max(.002, moves(x, y, z)) : 0); return this.count++; }
}
/** How far the wind moves a point of what is made next, in tiles, or null for what keeps still. */
let moves = null; export const windy = (f, make, card = null) => { moves = f; const from = solids.i.length; make(); moves = null; if (card) cards.push({ ...card, from, count: solids.i.length - from }); };
/** What the wind moves, each to be drawn as a picture of its own. at: the point it turns around, kind: 0 bends from its foot, 1 is a crown with strands below it, more: how much it gives way, or how large the crown is, tree: a number that all crowns of one tree share. */
export const cards = [];
/** Small plants that the game draws one by one, because they bend away from whoever walks there: where each stands, and its piece of `solids`. */
export const singles = []; export const single = (root, make, stiff = 0) => { const from = solids.i.length; make(); singles.push({ root, from, count: solids.i.length - from, stiff }); };
let ids = 1; export const newId = () => ++ids;
export const solids = new Buf();
const m3 = new THREE.Matrix3(), v = V(), w = V();
/** color: one color, or a function of the point. */
export function add(g, matrix, color, o = {}) {
  const b = solids, { id = newId(), line = 1, mode = 0, extra = 0 } = o, p = g.getAttribute('position'), n = g.getAttribute('normal') ?? (g.computeVertexNormals(), g.getAttribute('normal')), uv = g.getAttribute('uv'), from = b.count, fixed = typeof color === 'function' ? null : lin(color);
  if (matrix) m3.getNormalMatrix(matrix);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i); if (matrix) { v.applyMatrix4(matrix); w.applyMatrix3(m3).normalize(); }
    const own = o.marks ? o.marks(i) : null; b.vert(v.x, v.y, v.z, w.x, w.y, w.z, fixed ?? color(v, w, i), own ? own[0] : id, own ? own[1] : line, mode, extra, o.uv ? o.uv[0] : uv ? uv.getX(i) : 0, o.uv ? o.uv[1] : uv ? uv.getY(i) : 0); }
  const flip = matrix && matrix.determinant() < 0, idx = g.index ? g.index.array : null, m = idx ? idx.length : p.count;
  for (let i = 0; i < m; i += 3) { const a = idx ? idx[i] : i, c = idx ? idx[i + 1] : i + 1, d = idx ? idx[i + 2] : i + 2; b.i.push(from + a, from + (flip ? d : c), from + (flip ? c : d)); }
  return id;
}
export const mat = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
export const ballG = (() => { const c = {}; return d => c[d] ??= (() => { const g = new THREE.SphereGeometry(1, d, Math.round(d * .7)); return g; })(); })();
export const ball = (p, r, color, o = {}) => add(ballG(o.d ?? 20), mat(p.x, p.y, p.z, o.rx, o.ry, o.rz, r, r * (o.sy ?? 1), r * (o.sz ?? 1)), color, o);
/** A tube along points, as wide as rad(t) says. `shape(t, a)` can swell its sides. */
export function tubeG(points, rad, n = 28, m = 12, shape = null, closed = true) {
  const c = new THREE.CatmullRomCurve3(points), F = c.computeFrenetFrames(n), pos = [], idx = [], uv = [], R = typeof rad === 'function' ? rad : () => rad;
  for (let i = 0; i <= n; i++) { const t = i / n, o = c.getPointAt(t); for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, k = R(t) * (shape ? shape(t, a, o) : 1), d = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); pos.push(o.x + d.x * k, o.y + d.y * k, o.z + d.z * k); uv.push(a / 6.2832, t); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  if (closed) for (const [i, s] of [[0, 1], [n, -1]]) { const o = c.getPointAt(i / n), k = pos.length / 3; pos.push(o.x, o.y, o.z); uv.push(0, i / n); for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; if (s > 0) idx.push(k, a, a + 1); else idx.push(k, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.getAttribute('normal'); for (let i = 0; i <= n; i++) { const a = i * (m + 1), b = a + m; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  g.curve = c; return g;
}
export const tube = (points, rad, color, o = {}) => { const g = tubeG(points, rad, o.n, o.m, o.shape, o.closed); add(g, o.matrix ?? null, color, o); return g.curve; };
export const latheG = (prof, n = 40) => { const pts = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(...p))).getPoints(prof.length * 8); return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), n); };

/** Whatever `make` draws around 0, 0 stands `du` to the right and `dv` toward the viewer instead. */
let aside = [0, 0]; export const moved = (du, dv, make) => { const [x, z] = at(du, dv), from = solids.count, n = singles.length; aside = [x, z]; make(); aside = [0, 0]; const { a } = solids.p; for (let i = from; i < solids.count; i++) { a[i * 3] += x; a[i * 3 + 2] += z; } for (const s of singles.slice(n)) { s.root = s.root.clone(); s.root.x += x; s.root.z += z; } };

// ---- shade right under things, painted flat on the ground ----
const AO = document.createElement('canvas'), AO_S = +(new URLSearchParams(location.search).get('ao') || 64), AO_N = AO_S > 64 ? 4096 : 2048; AO.width = AO.height = AO_N; const ag = AO.getContext('2d'); ag.fillStyle = '#fff'; ag.fillRect(0, 0, AO_N, AO_N);
export const shade = (x, z, r, k = .5) => { x += aside[0]; z += aside[1]; const u = (x / AO_S + .5) * AO_N, q = (z / AO_S + .5) * AO_N, s = r / AO_S * AO_N, g = ag.createRadialGradient(u, q, 0, u, q, s); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(.6, `rgba(0,0,0,${k * .65})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ag.fillStyle = g; ag.fillRect(u - s, q - s, s * 2, s * 2); };

// ---- leaves ----
/** Outlines of leaves, from the stem at 0,0 up to 0,1. */
const LEAVES = {
  oval: [[.0, 0], [.2, .18], [.3, .42], [.26, .68], [.12, .9], [0, 1]], round: [[0, 0], [.26, .12], [.46, .38], [.44, .68], [.24, .92], [0, 1]], long: [[0, 0], [.09, .2], [.13, .5], [.09, .8], [0, 1]],
  blade: [[.05, 0], [.055, .3], [.04, .65], [0, 1]], heart: [[0, .1], [.2, -.02], [.42, .12], [.46, .38], [.28, .72], [0, 1]], petal: [[0, 0], [.14, .2], [.34, .6], [.3, .86], [0, 1]], broad: [[0, 0], [.3, .22], [.42, .46], [.3, .74], [0, 1]], needle: [[.03, 0], [.05, .5], [0, 1]], fan: [[0, 0], [.2, .22], [.44, .55], [.5, .8], [.34, .97], [0, .93]], notch: [[0, 0], [.3, .15], [.45, .42], [.3, .5], [.4, .72], [.18, .76], [0, 1]],
};
/** One leaf: from p along `dir`, facing `face`. bend droops its tip. halves: how light its two halves are. */
export function leaf(kind, p, dir, face, long, wide, color, o = {}) {
  const b = solids, id = o.id ?? newId(), { line = .8, mode = MODE.leaf, bend = 0, halves = [1.05, .9], extra = 0, fold = 0 } = o, pts = LEAVES[kind], c = lin(color), side = V().crossVectors(dir, face).normalize(), up = V().crossVectors(side, dir).normalize(), nrm = o.normal ?? up, n = pts.length;
  const spot = (x, y) => V().copy(p).addScaledVector(dir, y * long).addScaledVector(side, x * wide).addScaledVector(up, Math.abs(x) * fold * wide - bend * y * y * long);
  for (const s of [-1, 1]) { const k = mul(c, s < 0 ? halves[0] : halves[1]), tip = o.tip ? lin(o.tip) : null, mid = [], out = []; for (let i = 0; i < n; i++) { const [x, y] = pts[i], q = tip ? blend(k, tip, ss(.35, 1, y)) : k, a = spot(0, y), e = spot(x * s, y); mid.push(b.vert(a.x, a.y, a.z, nrm.x, nrm.y, nrm.z, q, id, line, mode, extra, 0, y)); out.push(b.vert(e.x, e.y, e.z, nrm.x, nrm.y, nrm.z, q, id, line, mode, extra, x * s, y)); }
    for (let i = 0; i < n - 1; i++) b.i.push(mid[i], out[i], out[i + 1], mid[i], out[i + 1], mid[i + 1]); }
  return id;
}
/** A leafy mass around some balls [x, y, z, r]. tones go from shade to light. */
export function crown(balls, tones, o = {}) {
  const { size = .5, kind = 'oval', dense = 1, hang = .25, lift = 0, line = .8, tone = null, squash = 1 } = o, sx = balls.reduce((s, b) => s + b[0], 0) / balls.length, sz = balls.reduce((s, b) => s + b[2], 0) / balls.length, sy = balls.reduce((s, b) => s + b[1], 0) / balls.length, big = Math.max(...balls.map(b => Math.hypot(b[0] - sx, b[1] - sy, b[2] - sz) + b[3])), core = newId();
  for (const [x, y, z, r] of balls) add(ballG(18), mat(x, y, z, 0, 0, 0, r * .9, r * .86 * squash, r * .9), (p, n) => ramp(tones, .02 + .16 * Math.max(0, n.dot(SUN))), { id: core, mode: MODE.leaf, line: .5 });
  for (const b of balls) { const m = Math.ceil(b[3] * b[3] * 17 * dense / (size * size) * .62); for (let i = 0; i < m; i++) {
    const h = 1 - (i + .5) / m * 1.8, a = i * 2.39996 + rr(-.35, .35), q = Math.sqrt(Math.max(0, 1 - h * h)), N = V(Math.cos(a) * q, h, Math.sin(a) * q); if (N.dot(TOCAM) < -.25) continue;
    const k = b[3] * rr(.9, 1.05), p = V(b[0] + N.x * k, b[1] + N.y * k * squash, b[2] + N.z * k); let deep = 1, inside = false;
    for (const c of balls) if (c !== b) { const d = Math.hypot(p.x - c[0], (p.y - c[1]) / squash, p.z - c[2]) / c[3]; if (d < .9) { inside = true; break; } deep = Math.min(deep, (d - .88) / .35); } if (inside) continue;
    const G = V(p.x - sx, (p.y - sy) * 1.2, p.z - sz).multiplyScalar(1 / big), t = .3 + .4 * N.dot(SUN) + .2 * G.dot(SUN) + .06 * N.y - .3 * (1 - Math.max(0, deep)) + (ns(p.x * 1.1 + 9, p.z * 1.1 + p.y) - .5) * .16 + rr(-.035, .035) + lift, sizeOf = size * rr(.8, 1.2);
    const face = N.clone().addScaledVector(TOCAM, .9).normalize(), out = N.clone().addScaledVector(V(0, -1, 0), hang * 2).add(V(rr(-.5, .5), rr(-.4, .4), rr(-.5, .5))), dir = out.addScaledVector(face, -out.dot(face)).normalize();
    leaf(kind, p.addScaledVector(dir, -sizeOf * .5), dir, face, sizeOf, sizeOf * (o.wide ?? 1.1), tone ? tone(t, p, N) : ramp(tones, t), { line, normal: N, halves: [1.05, .91], tip: null }); } }
}

// ---- rocks ----
/** Flat sides with worn edges, like the game's big rocks. Its foot is at y. size: half width, height, half depth. */
export function rockG(size, seedOf, { sides = 13, soft = 22, detail = 26, flat = 0, wob = .07, taper = 0 } = {}) {
  const r = rng(seedOf * 97 + 13), planes = [], many = sides; for (let i = 0; i < many; i++) { const h = 1 - (i + .5) / many * 1.5, a = i * 2.39996 + r() * .9, q = Math.sqrt(Math.max(0, 1 - h * h)); planes.push([V(Math.cos(a) * q, h * (1 - taper), Math.sin(a) * q).normalize(), .8 + r() * .2]); }
  if (flat) planes.push([V((r() - .5) * .08, 1, (r() - .5) * .08).normalize(), flat]);
  const g = new THREE.SphereGeometry(1, detail * 2, detail), p = g.getAttribute('position'), d = V();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); let s = 0; for (const [n, k] of planes) s += Math.pow(Math.max(0, n.dot(d)) / k, soft); const R = Math.min(1.25, Math.pow(s + 1e-9, -1 / soft)) * (1 + (ns(d.x * 3 + seedOf, d.z * 3 + d.y * 4) - .5) * wob); p.setXYZ(i, d.x * R * size[0], (d.y * R * .5 + .5) * size[1], d.z * R * size[2]); }
  g.computeVertexNormals(); const N = g.getAttribute('normal'), c = detail * 2 + 1; for (let i = 0; i <= detail; i++) { const a = i * c, b = a + c - 1; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
let rocks = 5;
export const rock = (p, size, color, o = {}) => { const s = o.seed ?? rocks++; add(rockG(size, s, o), mat(p.x, p.y - size[1] * (o.sunk ?? .12), p.z, o.rx ?? 0, o.turn ?? s * 1.7, o.rz ?? 0), color, { mode: o.mode ?? MODE.rock, extra: o.cap ?? 0, uv: [s % 17, o.crack ?? 1], line: o.line ?? 1, id: o.id }); if (o.ground !== false) shade(p.x, p.z, Math.max(size[0], size[2]) * 1.35, .55); };

// ---- the ground ----
export const GLSL_NOISE = `float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float h3(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p)*.55 + n3(p*2.1 + 7.)*.29 + n3(p*4.3 + 3.)*.16; }
const vec2 AX = vec2(${RX.toFixed(5)}, ${RZ.toFixed(5)}), AY = vec2(${DX.toFixed(5)}, ${DZ.toFixed(5)});
vec2 seen(vec2 p) { return vec2(dot(p, AX), dot(p, AY)); }
/** How far a value is past an edge, as clean as the picture allows. */
float edge(float e, float v) { return smoothstep(e - .012, e + .012, v); }
`;
const HEAD = `precision highp float; precision highp sampler2D; uniform sampler2D uSunMap, uAo; uniform mat4 uSunAt; uniform vec3 uToSun, uSun, uShade, uCap, uCapShade, uStrata[7]; uniform vec4 uHaze, uMist; uniform float uSunTexel, uMistTo; uniform int uPass; ${GLSL_NOISE}
float sunlit(vec3 p, float bias) { vec4 q = uSunAt*vec4(p, 1.); vec3 c = q.xyz*.5 + .5; if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1.) return 1.; float s = 0.; for (int i = 0; i < 9; i++) s += step(c.z - bias/80., texture(uSunMap, c.xy + vec2(i%3 - 1, i/3 - 1)*uSunTexel*.75).r); return smoothstep(.3, .7, s/9.); }
float under(vec2 p) { return texture(uAo, vec2(p.x/${AO_S}. + .5, .5 - p.y/${AO_S}.)).r; }
vec3 misty(vec3 c, float y) { return mix(c, uMist.rgb, smoothstep(uMist.a, uMistTo, y)*.97); }
`;
const glsl3 = c => { const [r, g, b] = lin(c); return `vec3(${r.toFixed(5)}, ${g.toFixed(5)}, ${b.toFixed(5)})`; };
export const G = glsl3;
const OUT = `layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;`;

const SOLID_V = `in vec3 color; in vec4 aA; in vec2 uv; in float aS; out float vS; out vec3 vC, vN, vP; out vec2 vU; flat out vec4 vA; out float vZ; out float vL;
void main() { vS = aS; vC = color; vN = normal; vP = position; vU = uv; vA = aA; vL = aA.y; vec4 q = viewMatrix*vec4(position, 1.); vZ = -q.z; gl_Position = projectionMatrix*q; }`;
const solidF = (body, rimSnow = -1) => `in float vS; in vec3 vC, vN, vP; in vec2 vU; flat in vec4 vA; in float vZ, vL; ${OUT} ${body}
vec3 toned(vec3 c, float t, float sh, float soft) { t = mix(min(t, .12*t - .06), t, sh); float e = mix(.03, .16, soft);
  vec3 dk = c*vec3(.60, .57, .74), md = c, lt = min(c*1.13 + .02, vec3(1.)); vec3 k = mix(dk*mix(.8, 1., smoothstep(-.55, -.2, t)), md, smoothstep(.06 - e, .06 + e, t)); k = mix(k, lt, smoothstep(.62 - e, .62 + e, t)); return k*mix(uShade, uSun, smoothstep(-.05, .2, t)*.75 + .25*sh); }
void main() { if (uPass == 1 && vS > 0.) discard; if (uPass == 2) { o0 = vec4(vS, 0., 0., 1.); o1 = vec4(0.); return; } if (uPass == 3) { if (vS > 0.) discard; int m = int(vA.z + .5); o0 = m == 12 || m == 13 ? vec4(clamp(vU.x/2.55, 0., 1.), m == 12 ? 1. : .5, sunlit(vP + vec3(0., .06, 0.), .1), 1.) : vec4(0., 0., 0., 1.); o1 = vec4(0.); return; } vec3 n = normalize(vN); int mode = int(vA.z + .5); if (!gl_FrontFacing && mode != 3) n = -n; float t = dot(n, uToSun); vec3 c = vC; float line = vL, flag = 0., edgeId = vA.x;
  if (mode == 0 || mode == 8) { float sh = mode == 8 && vA.w > .5 ? sunlit(vP + n*.2 + uToSun*.1, .25) : sunlit(vP + n*.05, .06); c = toned(c, t, sh, mode == 8 ? 1. : .25); }
  else if (mode == 12) { float sh = sunlit(vP + vec3(0., .06, 0.), .1); c = wet(seen(vP.xz), vP.xz, vU.x)*mix(uShade*1.12, uSun, sh); line = 0.; }
  else if (mode == 4 || mode == 13) { c = c*(.9 + .2*step(.3, t)); }
  else if (mode == 3) { float sh = sunlit(vP + uToSun*.5, .1); c = c*mix(uShade*vec3(.95, .92, 1.), uSun, sh); if (abs(vU.x) < .012 + .02*(1. - vU.y) && vA.y > .7) c *= .9; }
  else if (mode == 2) { float sh = sunlit(vP + n*.05, .06); float a = vU.x*6.2832, g = n3(vec3(cos(a)*2.6, vU.y*5., sin(a)*2.6) + vA.x)*.6 + n3(vec3(cos(a)*7., vU.y*9., sin(a)*7.) + vA.x)*.4; t += (g - .5)*.55; c = toned(c, t, sh, .1); float groove = edge(.66, n3(vec3(cos(a)*8., vU.y*4.5, sin(a)*8.) + vA.x*3.)); c *= mix(vec3(1.), vec3(.8, .76, .84), groove); }
  else if (mode == 7) { float sh = sunlit(vP + n*.1, .3); t = t + (n3(vP*1.3) - .5)*.12; t = mix(min(t, .1*t + .02), t, sh); vec3 dk = c*vec3(.74, .73, .93), md = c*vec3(.92, .9, 1.), lt = min(c*1.12 + .05, vec3(1.)); c = mix(dk, md, smoothstep(-.12, .1, t)); c = mix(c, lt, smoothstep(.42, .56, t)); }
  else if (mode == 9) { // ice: deep blue between its strands, pale where they are thick
    float sh = sunlit(vP + n*.08, .1), g = vU.y + (n3(vP*vec3(5., 1.4, 5.)) - .5)*.35; vec3 dp = c*vec3(.34, .60, .76), hi = mix(c, vec3(.93, .99, 1.), .68);
    c = mix(dp, c*vec3(.80, .93, .98), smoothstep(.08, .34, g)); c = mix(c, hi, smoothstep(.02, .22, t*sh + .5*g - .42)); float st = n3(vec3(vP.x*13., vP.y*1.1, vP.z*13.)); c = mix(c, vec3(.97, 1., 1.), smoothstep(.66, .72, st)*smoothstep(.3, .6, g)*(.35 + .5*sh));
    c *= mix(mix(uShade, vec3(1.), .42), uSun, sh); float k = n.y + (fbm(vP*2.6) - .5)*.6; if (vA.w > 0. && k > 1. - vA.w) c = mix(uCapShade, uCap, step(.2, t*sh))*mix(uShade, uSun, sh); }
  else { // rock, and rock in layers
    float sh = sunlit(vP + n*.07, .07); vec3 q = vP + (mode == 10 ? mod(vA.x, 13.) : vU.x)*7.31; float rough = fbm(q*1.7) - .5;
    if (mode == 6) { float y = vP.y*1.55 + (n3(vec3(vP.x*.35, vP.y*.2, vP.z*.35)) - .5)*1.1 + (n3(q*2.2) - .5)*.16, i = floor(y), f = y - i, own = h3(vec3(i, 3., 7.)); int k = int(own*6.99); vec3 a = uStrata[k], b = uStrata[(k + 2)%7]; c = mix(a, b, step(.55 + .3*h3(vec3(i, 9., 2.)), f)); c *= 1. - .16*step(f, .07); }
    float s = t + rough*.42; s = mix(min(s, .16*s - .1), s, sh);
    vec3 dk = c*vec3(.46, .44, .60), d2 = c*vec3(.68, .66, .78), md = c*vec3(.9, .9, .94), lt = min(c*vec3(1.12, 1.09, 1.02) + .01, vec3(1.));
    c = mix(dk, d2, smoothstep(-.17, -.11, s)); c = mix(c, md, smoothstep(.1, .15, s)); c = mix(c, lt, smoothstep(.5, .56, s));
    c *= 1. - .09*edge(.6, fbm(q*.8 + 5.)); // broad worn patches
    if (vU.y > .5) { float w = fbm(q*.62 + 21.) - .5, where = n3(q*.55 + 40.); float cr = abs(w + (n3(q*3.) - .5)*.05); c = mix(c, c*vec3(.55, .5, .6), smoothstep(.011, .006, cr)*edge(.52, where)); }
    c *= mix(uShade, uSun, smoothstep(-.1, .2, s)*.8 + .2*sh);
    if (mode == 11) { float sd = mod(vA.x*.618, 41.); vec3 p = vP + sd; float own = h3(floor(n*2.2 + 9.) + sd), t2 = t*.92 + (own - .5)*.16 + (fbm(p*2.4) - .5)*.34 + (fbm(p*8.) - .5)*.16; t2 = mix(min(t2, .02 + .28*(t2 - .02)), t2, sh);
      vec3 k0 = vec3(.074, .063, .100), k1 = vec3(.165, .144, .195), k2 = vec3(.332, .283, .275), k3 = vec3(.552, .440, .314), k4 = vec3(.716, .584, .402);
      c = mix(k0, k1, edge(-.30, t2)); c = mix(c, k2, edge(.10, t2)); c = mix(c, k3, edge(.46, t2)); c = mix(c, k4, edge(.80, t2)); c *= .86 + .22*h3(vec3(sd, 1., 2.));
      float w = fbm(p*3.4 + 40.); c = mix(c, c*vec3(1.08, .96, .90), edge(.57, w)*.8); c = mix(c, c*vec3(.90, .97, 1.04), (1. - edge(.40, w))*.8);
      float pit = n3(p*17.); c *= 1. - .16*edge(.80, pit);
      vec2 cr = vU; float jag = (n3(vec3(cr.y*5., sd, 2.)) - .5)*.16 + (n3(vec3(cr.y*17., sd, 6.)) - .5)*.06 + (n3(p*30.) - .5)*.014, dd = cr.x + jag, end = .16 + .3*h3(vec3(sd, 4., 4.)), tail = clamp((end - cr.y)/.22, 0., 1.), wd = .013*tail*(.5 + n3(vec3(cr.y*11., sd, 3.)));
      float b0 = end - .3, d3 = cr.y - b0 - cr.x*.55 + (n3(vec3(cr.x*6., sd, 8.)) - .5)*.14 + (n3(vec3(cr.x*19., sd, 5.)) - .5)*.05, t3 = clamp((.26 - cr.x)/.2, 0., 1.)*step(0., dd);
      float seam = max(tail > 0. ? 1. - smoothstep(wd - .003, wd + .003, abs(dd)) : 0., t3 > 0. ? 1. - smoothstep(.009*t3 - .003, .009*t3 + .003, abs(d3)) : 0.); float lipOf = tail > 0. ? step(0., -dd - wd)*step(-dd - wd, .011*tail) : 0.;
      c = mix(c, min(c*1.22 + .02, vec3(1.)), lipOf*sh*.8); c = mix(c, k0*.75, seam*.92);
      c *= mix(vec3(.88, .96, .98), vec3(1.03, 1., .93), sh); if (vC.g > 2.) c *= vC.r; }
    float cap = vA.w; if (cap != 0.) { float k = n.y + (fbm(q*1.9 + 3.) - .5)*.85 + (n3(q*9.) - .5)*.1, e = 1. - cap; if (k > e) { vec3 m = mix(uCapShade, uCap, smoothstep(.2, .27, mix(-.1, t + rough*.25, sh))); if (k < e + .05) m *= .86; c = m*mix(uShade, uSun, sh); } }
    flag = 2.;
    if (mode == 10) { float TY = vP.y + vU.y + 20.; // grass that grows over the rim, hangs down in tongues and sits on the upper ledges
      float hang = .04 + .5*pow(n3(vec3(vP.x*1.5, 4., vP.z*1.5)), 2.2) + .16*n3(vec3(vP.x*7., vP.y*1.5, vP.z*7.)), rag = (n3(q*2.3) - .5)*.8 + (n3(q*11.) - .5)*.25; line *= mix(.35, 1., smoothstep(-.4, -1.4, TY));
      if (TY > -hang || (TY > -2.6 && n.y + rag > 1.02 + .12*max(0., -TY))) { vec3 g = ground(vec3(vP.x, vP.y - TY, vP.z), vec3(0., 1., 0.), vec4(.5, 0., -1., max(vU.x, ${rimSnow}.))).rgb; float low = smoothstep(-hang + .07, -hang + .02, TY), k = mix(.8, 1., smoothstep(-.2, -.1, TY)); c = g*mix(k, .62, low*step(TY, -.05))*mix(uShade, uSun, sh); flag = 0.; if (TY > -.12) edgeId = .5; n = vec3(0.); } } }
  vec2 e = n.xy; c = misty(c, vP.y); o0 = vec4(c, clamp(line, 0., 1.)*(1. - .8*smoothstep(uMist.a, uMistTo, vP.y)) + flag); o1 = vec4(edgeId, vZ, n.x, n.y); if (mode == 3) o1.zw = vec2(0.); }`;
const GROUND_V = `in vec4 aAux; out vec4 vAux; out vec3 vP, vN; out float vZ; void main() { vAux = aAux; vP = position; vN = normal; vec4 q = viewMatrix*vec4(position, 1.); vZ = -q.z; gl_Position = projectionMatrix*q; }`;
const groundF = body => `in vec4 vAux; in vec3 vP, vN; in float vZ; ${OUT} ${body}
#ifndef FLOE
#define FLOE(q) 0.
#endif
float floe(vec2 q) { return FLOE(q); }
void main() { if (uPass == 3 && vAux.z > 0. && vAux.x > 0.) { o1 = vec4(0., vZ, 0., 0.); o0 = vec4(min(1., vAux.z/2.55), 1. - floe(seen(vP.xz)), sunlit(vP + vec3(0., .06, 0.), .1), 0.); return; } if (uPass >= 2) { o0 = o1 = vec4(0.); return; } vec3 n = normalize(vN); vec4 g = ground(vP, n, vAux); if (g.a < -.5) discard; float t = dot(n, uToSun); vec2 j = (vec2(ns(vP.xz*4.), ns(vP.xz*4. + 9.)) - .5)*.22; float sh = sunlit(vP + vec3(j.x, .03, j.y) + n*.08, .22); if (g.a > 1.7 && g.a < 1.9) sh = 1.; vec3 c = g.rgb*mix(uShade, uSun, sh); if (g.a < 1.5) c *= mix(vec3(.45, .47, .62), vec3(1.), smoothstep(.35, .95, under(vP.xz))); o0 = vec4(c, 0.); o1 = vec4(g.a > .5 && g.a < 1.5 ? .5 : 0., vZ, 0., 0.); }`;
/** Blades of grass that take the ground's own color where they grow. */
const TUFT_V = `in vec4 aAux; in vec4 aRoot; in vec3 aTint; out vec3 vC; out vec3 vP; out float vZ; `;
const tuftV = body => TUFT_V + body + `void main() { vec3 root = vec3(aRoot.x, position.y - aRoot.z, aRoot.y); vec4 g = ground(root, vec3(0., 1., 0.), aAux); float up = aRoot.w; vC = g.rgb*mix(1., 1.2, up)*mix(vec3(1.), aTint, smoothstep(.1, .7, up)); vC *= mix(mix(vec3(.6, .62, .75), vec3(1.), smoothstep(.35, .95, under(root.xz))), vec3(1.), up*.5); vP = root + vec3(0., .05, 0.); vec4 q = viewMatrix*vec4(position, 1.); vZ = -q.z; gl_Position = projectionMatrix*q; if (g.a < -.5 || g.a > 1.5) gl_Position = vec4(3., 3., 3., 1.); }`;
const TUFT_F = `in vec3 vC, vP; in float vZ; ${OUT} void main() { if (uPass >= 2) { o0 = o1 = vec4(0.); return; } float sh = sunlit(vP, .06); o0 = vec4(vC*mix(uShade, uSun, sh), 0.); o1 = vec4(0., vZ, 0., 0.); }`;
export const POST = `precision highp float; uniform sampler2D uColor, uData; uniform vec4 uHaze, uHaze2; uniform vec2 uSize; uniform vec3 uSkyHigh, uSkyLow; uniform float uScale, uWide; out vec4 o;
vec3 lineOf(vec3 c) { return mix(vec3(.018, .012, .03), c*vec3(.44, .4, .48), .86); }
vec3 one(ivec2 p) { vec4 c = texelFetch(uColor, p, 0), d = texelFetch(uData, p, 0); vec3 col = d.y == 0. ? mix(uSkyLow, uSkyHigh, float(p.y)/uSize.y) : c.rgb; float best = 0.; vec3 ink = col; float lip = 0.;
  for (int i = 0; i < 12; i++) { float a = float(i)*.5236; vec2 off = vec2(cos(a), sin(a))*uWide*(i%2 == 0 ? 1. : .6); ivec2 q = clamp(p + ivec2(round(off)), ivec2(0), ivec2(uSize) - 1); vec4 e = texelFetch(uData, q, 0), k = texelFetch(uColor, q, 0);
    float sc = mod(c.a, 2.), sk = mod(k.a, 2.); if (c.a >= 2.) sc = c.a - 2.; if (k.a >= 2.) sk = k.a - 2.; bool other = abs(e.x - d.x) > .25, gap = abs(e.y - d.y) > .32;
    if (other || gap) { bool mine = d.y < e.y; float s = gap ? (mine ? sc : sk) : max(sc, sk); vec3 b = gap ? (mine ? c.rgb : k.rgb) : (sc >= sk ? c.rgb : k.rgb); if (s > best) { best = s; ink = b; } }
    else if (c.a >= 1.99 && length(e.zw - d.zw) > .30) lip = max(lip, .5); }
  col = mix(col, min(col*1.18 + .03, vec3(1.)), lip); col = mix(col, lineOf(ink), best); return col; }
void main() { ivec2 p = ivec2(gl_FragCoord.xy*uScale); int n = int(uScale); vec3 c = vec3(0.); for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { vec3 k = clamp(one(ivec2(gl_FragCoord.xy - .5)*n + ivec2(x, y)), 0., 1.); c += mix(k*12.92, 1.055*pow(max(k, 1e-5), vec3(1./2.4)) - .055, step(.0031, k)); } c /= float(n*n);
  float up = gl_FragCoord.y*uScale/uSize.y; c = mix(c, uHaze.rgb, uHaze.a*smoothstep(.55, 1.05, up)); c = mix(c, uHaze2.rgb, uHaze2.a*smoothstep(.4, -.05, up)); o = vec4(c, 1.); }`;

/** scene: { height(x, z), aux(x, z) -> 4 numbers, ground: GLSL `vec4 ground(vec3 p, vec3 n, vec4 aux)` (a: 1 ground, 2 water, 0 no edge, -1 nothing), tufts, sun, shade, tall, middle, sky } */
export async function draw(scene, W, H, scale = 2) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), gl = renderer.getContext(); renderer.setSize(W, H, false); renderer.autoClear = true;
  const { height, aux, tall = 15, middle = [0, 0] } = scene, wide = tall * W / H;
  const cam = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall / 2, -tall / 2, .1, 120), c = P3(middle[0], 0, middle[1]); cam.position.copy(c).addScaledVector(TOCAM, 50); cam.lookAt(c); cam.updateMatrixWorld();
  const SM = 8192, sunCam = new THREE.OrthographicCamera(-23, 23, 23, -23, .1, 80); sunCam.position.copy(c).addScaledVector(SUN, 40); sunCam.lookAt(c); sunCam.updateMatrixWorld();
  const depth = new THREE.WebGLRenderTarget(SM, SM, { depthTexture: new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat });
  const ao = new THREE.CanvasTexture(AO); ao.colorSpace = THREE.NoColorSpace; ao.generateMipmaps = false; ao.minFilter = THREE.LinearFilter;
  const strata = (scene.strata ?? Array(7).fill('#888')).map(k => V(...lin(k))), hz = a => new THREE.Vector4(...(a ? [...['r', 'g', 'b'].map(k => new THREE.Color().setStyle(a[0], THREE.LinearSRGBColorSpace)[k]), a[1]] : [0, 0, 0, 0]));
  const u = { /** 0 draws everything, 1 leaves out what the wind moves, 2 shows only how far it moves it. */ uPass: { value: 0 }, uSunMap: { value: depth.depthTexture }, uAo: { value: ao }, uSunAt: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) }, uToSun: { value: SUN }, uSun: { value: V(...(scene.sun ?? [1.16, 1.09, .93])) }, uShade: { value: V(...(scene.shade ?? [.42, .6, .735])) }, uCap: { value: V(...lin(scene.cap ?? '#a3c25a')) }, uCapShade: { value: V(...lin(scene.capShade ?? '#6f9d48')) }, uStrata: { value: strata }, uSunTexel: { value: 1 / SM }, uMist: { value: new THREE.Vector4(...(scene.mist ? lin(scene.mist[0]) : [0, 0, 0]), scene.mist?.[1] ?? -90) }, uMistTo: { value: scene.mist?.[2] ?? -99 } };
  const make = (vs, fs, more = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide, vertexShader: HEAD + 'uniform mat4 viewMatrix, projectionMatrix; in vec3 position, normal; ' + vs, fragmentShader: HEAD + fs, ...more });
  const world = new THREE.Scene(), casters = new THREE.Scene(), b = solids, sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(b.p.done(), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(b.n.done(), 3)); sg.setAttribute('color', new THREE.BufferAttribute(b.c.done(), 3)); sg.setAttribute('aA', new THREE.BufferAttribute(b.a.done(), 4)); sg.setAttribute('uv', new THREE.BufferAttribute(b.u.done(), 2)); sg.setAttribute('aS', new THREE.BufferAttribute(b.s.done(), 1)); sg.setIndex(new THREE.BufferAttribute(b.i.done(), 1));
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), put = (to, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };
  // What the game draws by itself only throws its shadow here.
  const all = b.i.done(), rest = new Uint32Array(all.length - singles.reduce((n, s) => n + s.count, 0)), shown = sg.clone(), loose = new THREE.Scene(), solid = make(SOLID_V, solidF(scene.ground, scene.rimSnow)); { let from = 0, n = 0; for (const s of [...singles, { from: all.length, count: 0 }]) { rest.set(all.subarray(from, s.from), n); n += s.from - from; from = s.from + s.count; } }
  shown.setIndex(new THREE.BufferAttribute(rest, 1));
  if (scene.big) { // Cut into squares, so that each picture draws only what is near it. What stands at many places throws its shadow at each.
    const P = b.p.done(), cells = new Map(), C = 14, cellOf = k => { const [p, q] = un(P[k * 3], P[k * 3 + 2]); return `${Math.floor(p / C)},${Math.floor(q / C)}`; }; let was = -1, key = ''; for (let i = 0; i < rest.length; i += 3) { const k = rest[i]; if (k !== was) { key = cellOf(k); was = k; } let list = cells.get(key); if (!list) cells.set(key, list = []); list.push(k, rest[i + 1], rest[i + 2]); }
    for (const list of cells.values()) { const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(sg.attributes)) g.setAttribute(name, a); g.setIndex(list); const box = new THREE.Box3(); for (const k of list) box.expandByPoint(v.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2])); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); put(world, g, solid).frustumCulled = true; put(casters, g, flat).frustumCulled = true; }
    for (const [n, spots] of scene.big.stands) { const s = singles[n], g = new THREE.BufferGeometry(); g.setAttribute('position', sg.attributes.position); g.setIndex(new THREE.BufferAttribute(all.slice(s.from, s.from + s.count), 1)); const o = new THREE.InstancedMesh(g, flat, spots.length); o.frustumCulled = false; spots.forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x - s.root.x, p.y - s.root.y, p.z - s.root.z))); casters.add(o); } put(loose, sg, solid); }
  else { put(world, scene.bake ? shown : sg, solid); put(casters, sg, flat); put(loose, sg, solid); }
  // the ground, as fine as the picture needs
  const step = scene.step ?? .085; const lay = (middle, hw, v0, v1) => { const laid = [], put = (to, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; to.add(o); laid.push([to, o]); return o; }, nu = Math.ceil(hw * 2 / step), nv = Math.ceil((v1 - v0) / step), pos = new Float32Array((nu + 1) * (nv + 1) * 3), nor = new Float32Array(pos.length), ax = new Float32Array((nu + 1) * (nv + 1) * 4), idx = new Uint32Array(nu * nv * 6); 
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const [x, z] = at(middle[0] - hw + i * step, v0 + j * step), y = height(x, z), e = .06, nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz); pos.set([x, y, z], k * 3); nor.set([nx / l, 2 * e / l, nz / l], k * 3); ax.set(aux(x, z), k * 4); }
  for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++, k += 6) { const a = j * (nu + 1) + i, d = a + nu + 1; idx.set([a, d, a + 1, a + 1, d, d + 1], k); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); gg.setAttribute('aAux', new THREE.BufferAttribute(ax, 4)); gg.setIndex(new THREE.BufferAttribute(idx, 1));
  put(world, gg, make(GROUND_V, groundF(scene.ground))); if (scene.landCasts) put(casters, gg, flat);
  // blades
  if (scene.tufts) { const TP = [], TA = [], TR = [], TT = []; let n = 0; const { many, tall: high, where, tint = () => [1, 1, 1], blades = 5, wide: bw = .035 } = scene.tufts;
    const sq = scene.big ? 2 : 0, count = sq ? Math.ceil(hw * 2 / sq + 1) * Math.ceil((v1 - v0) / sq + 1) * many : many, across = sq ? Math.ceil(hw * 2 / sq + 1) : 1, was = rand; for (let i = 0; i < count; i++) { const cell = sq ? Math.floor(i / many) : 0, cu = sq ? Math.floor((middle[0] - hw) / sq) + cell % across : 0, cv = sq ? Math.floor(v0 / sq) + Math.floor(cell / across) : 0; if (sq && i % many === 0) rand = rng(cu * 7919 + cv * 104729 + 17); const uu = sq ? (cu + rand()) * sq : middle[0] + rr(-hw, hw), vv = sq ? (cv + rand()) * sq : rr(v0, v1), [x, z] = at(uu, vv), k = where(x, z, uu, vv); if (k <= 0 || rand() > k) continue; const y = (scene.tufts.on ?? height)(x, z), a4 = aux(x, z), tn = lin(tint(x, z)), s = high * rr(.6, 1.25) * mix(.6, 1, k);
      for (let q = 0; q < blades; q++) { const o = rr(-.16, .16), l = o * 1.1 + rr(-.12, .12), hh = s * rr(.6, 1), wd = bw * rr(.7, 1.2), bx = x + RX * o, bz = z + RZ * o, tip = V(bx, y, bz).addScaledVector(UPS, hh).addScaledVector(RIGHT, l * hh * 2.2), md = V(bx, y, bz).addScaledVector(UPS, hh * .55).addScaledVector(RIGHT, l * hh * .75), P = [V(bx - RX * wd, y - .02, bz - RZ * wd), V(bx + RX * wd, y - .02, bz + RZ * wd), md.clone().addScaledVector(RIGHT, wd * .75), md.clone().addScaledVector(RIGHT, -wd * .75), tip];
        for (const [f, h] of [[0, 0], [1, 0], [2, .55], [0, 0], [2, .55], [3, .55], [3, .55], [2, .55], [4, 1]]) { TP.push(P[f].x, P[f].y, P[f].z); TA.push(...a4); TR.push(x, z, P[f].y - y, h); TT.push(...tn); n++; } } }
    rand = was; const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(TP, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(TP.length), 3)); tg.setAttribute('aAux', new THREE.Float32BufferAttribute(TA, 4)); tg.setAttribute('aRoot', new THREE.Float32BufferAttribute(TR, 4)); tg.setAttribute('aTint', new THREE.Float32BufferAttribute(TT, 3)); if (n) put(world, tg, make(tuftV(scene.ground), TUFT_F)); }
  return () => { for (const [to, o] of laid) { to.remove(o); o.geometry.dispose(); } }; };
  if (!scene.big || !scene.bake) { const hw = scene.span ? scene.span[0] : wide / 2 + 1.5, hv = tall / 2 / Math.sin(PITCH) + 2, v0 = scene.span ? scene.span[1] : middle[1] - hv - (scene.back ?? 0), v1 = scene.span ? scene.span[2] : middle[1] + hv + (scene.front ?? 0); lay(middle, hw, v0, v1); }
  if (scene.bake) return scene.bake({ renderer, world, loose, casters, cam, sunCam, depth, u, POST, H, W, scale, tall, make, lay });
  renderer.setRenderTarget(depth); renderer.clear(); renderer.render(casters, sunCam);
  const buf = new THREE.WebGLRenderTarget(W * scale, H * scale, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); buf.textures[0].type = THREE.HalfFloatType;
  renderer.setRenderTarget(buf); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(world, cam); renderer.setRenderTarget(null);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { uColor: { value: buf.textures[0] }, uData: { value: buf.textures[1] }, uSize: { value: new THREE.Vector2(W * scale, H * scale) }, uScale: { value: scale }, uSkyHigh: { value: V(...lin(scene.sky?.[0] ?? '#000')) }, uSkyLow: { value: V(...lin(scene.sky?.[1] ?? '#000')) }, uWide: { value: 1.15 * scale * H / 1440 * .85 }, uHaze: { value: hz(scene.haze) }, uHaze2: { value: hz(scene.haze2) } }, vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: POST })), ps = new THREE.Scene(); quad.frustumCulled = false; ps.add(quad);
  renderer.render(ps, cam); gl.finish();
  // lights and specks, on top
  const out = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = out.getContext('2d'); g.drawImage(renderer.domElement, 0, 0); const px = H / tall;
  const spot = p => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; }; scene.over?.({ g, px, spot, W, H });
  window.__info = { tris: b.i.length / 3, err: gl.getError() }; return out;
}
/** A soft light around a point, and a bright dot in it. */
export const glow = ({ g, px, spot }, p, r, color, k = .6, dot = 0) => { const [x, y] = spot(p), s = r * px, c = new THREE.Color(color).getStyle().match(/\d+/g), q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(${c},${k})`); q.addColorStop(.4, `rgba(${c},${k * .35})`); q.addColorStop(1, `rgba(${c},0)`); g.globalCompositeOperation = 'screen'; g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); g.globalCompositeOperation = 'source-over'; if (dot) { g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(x, y, dot * px, 0, 7); g.fill(); } };
