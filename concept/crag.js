// Rock faces in one piece, worn steps, ice and snowy firs, for the second version of the mountain.
import { add, at, ball, blend, clamp, leaf, lin, mat, MODE, newId, ns, pick, r01, ramp, RIGHT, rng, rock, rr, shade, ss, SUN, T, TOCAM, tube, V } from './engine.js';

/** Flat, broken-off faces with sharp ridges between them. Gives how far out it is, and a number for the face. */
function chisel(x, y, seed, k = 1.1) {
  const i = Math.floor(x), j = Math.floor(y); let best = 9, own = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const h = n => { const s = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7 + n * 53.3) * 43758.5453; return s - Math.floor(s); };
    const dx = x - a - .1 - .8 * h(1), dy = y - b - .1 - .8 * h(2), f = h(3) * .55 + (h(4) - .5) * 1.1 * dx + (h(5) - .5) * .9 * dy + k * (dx * dx + dy * dy);
    if (f < best) { best = f; own = h(6); }
  }
  return [best, own];
}
/** A line through [u, v] points, evenly sampled, with the way out of the rock (toward the viewer for a line drawn from left to right). */
function trace(points, each, closed) {
  const c = new T.CatmullRomCurve3(points.map(p => V(p[0], 0, p[1])), closed, 'centripetal'), long = c.getLength(), n = Math.ceil(long / each); c.arcLengthDivisions = n * 2;
  const P = c.getSpacedPoints(n); return P.map((p, i) => { const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { u: p.x, v: p.z, nu: -(b.z - a.z) / l, nv: (b.x - a.x) / l, s: i / n * long, long }; });
}
/** Straight lines between points that lie unevenly far apart. */
function uneven(long, near, far, low, high, r) { const L = [[0, low + (high - low) * r()]]; while (L[L.length - 1][0] < long) L.push([L[L.length - 1][0] + near + (far - near) * Math.pow(r(), 1.6), low + (high - low) * r()]); return s => { let i = 1; while (i < L.length - 1 && L[i][0] < s) i++; const [a, b] = L[i - 1], [c, d] = L[i]; return b + (d - b) * clamp((s - a) / (c - a)); }; }

/** Where rock faces and slabs are, for whoever walks there: [x, y, z] after each other. */
export const faces = [], treads = [];
/** One rock face along a line, from its foot to its rim, with buttresses, clefts and ledges of very different sizes. */
export function cliff(points, o) {
  const { foot, top, seed = 1, color, warm = '#a9a3ac', closed = false, out = .9, lean = .3, rim = [-.12, .4], inward = 1.0, cap = .3, each = .055, taper = 0, calm = null, ledge = 1, chop = 1, fall = null } = o, r = rng(seed * 991 + 7), L = trace(points, each, closed), long = L[0].long, id = newId(), base = lin(color), dark = blend(base, '#5b6685', .55), light = blend(base, warm, .75);
  const big = uneven(long, .5, 4.2, 0, out, r), high = uneven(long, .4, 3.4, rim[0], rim[1], r), clefts = []; for (let s = rr(.4, 2); s < long; s += .9 + 5 * r()) clefts.push([s, (r() - .5) * .5, .05 + .09 * r(), .2 + .4 * r()]);
  const tall = top - foot, ny = Math.ceil((tall + .4) / each), nt = Math.ceil(inward / each), pos = [], idx = [], tone = [], marks = [], begin = [], mx = (a, b, k) => a + (b - a) * k, rows = nt + ny + 1;
  for (const q of L) { const s = q.s, k = calm ? calm(q.u, q.v) : 1, wrap = closed ? ss(0, .8, s) * ss(0, .8, long - s) : 1, up = top + high(s) * k * (closed ? .6 + .4 * wrap : 1) - (fall ? fall(q.u, q.v) : 0);
    const D = y => { const f = clamp((y - foot) / tall), e = s + seed * 31.7, [a, own] = chisel(e / 1.7, y / 2.1 + e * .13, seed), [b, own2] = chisel(e / .62 + y * .2, y / .8, seed + 5); let d = big(s) * k * wrap + a * .55 * chop + b * .15 * chop + lean * Math.pow(1 - f, 1.3);
      const at1 = foot + tall * (.38 + .5 * (ns(e * .55, 3) - .5) + .12 * (own - .5)), at2 = foot + tall * (.72 + .4 * (ns(e * .7, 9) - .5) + .14 * (own2 - .5)); d += ledge * (.42 * ss(.42, .62, ns(e * .75, 21)) * ss(at1 + .05, at1 - .03, y) + .3 * ss(.48, .66, ns(e * .95, 33)) * ss(at2 + .05, at2 - .03, y));
      for (const [c, tilt, w, deep] of clefts) { const g = (s - c - tilt * (y - foot) - .12 * Math.sin(y * 3 + c)) / w; if (Math.abs(g) < 3) d -= deep * k * Math.exp(-g * g) * (o.whole ? .2 + .8 * ss(up + .02, up - .8, y) : 1); } return [Math.max(d, .03) - taper * f * (closed ? 1 : 0), own * .65 + own2 * .35]; };
    const [dt] = D(up), last = closed && o.whole ? ss(long - 1.6, long, s) : 0; // where the end meets the beginning
    for (let i = 0; i < rows; i++) { let y, d, own; if (i < nt) { const w = 1 - i / nt; d = dt - .06 - w * inward; y = up - .03 - Math.pow(w, 1.5) * (high(s) * k + .2) + (chisel((s + d * .4) / .8, d / .8 + seed, seed + 3)[0] - .3) * (o.turf ? .05 : .14) * Math.sin(w * 3.14); own = .5; } else { y = up - (i - nt) / ny * (up - foot + .15); [d, own] = D(y); if (i === nt) { d -= .02; } }
      if (q === L[0]) begin.push([d, y, own]); else if (last) { d = mx(d, begin[i][0], last); y = mx(y, begin[i][1], last); own = mx(own, begin[i][2], last); }
      const [x, z] = at(q.u + q.nu * d, q.v + q.nv * d); pos.push(x, y, z); tone.push(own); if (o.turf) marks.push(o.snowAt ? Math.max(o.snowAt(q.u + q.nu * d, q.v + q.nv * d), o.snowy ? o.snowAt(q.u + q.nu * Math.min(d, -.2), q.v + q.nv * Math.min(d, -.2)) : -9) : -1, -20 - (i < nt ? y : top)); } }
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (closed && o.lid !== false) { const n = pos.length / 3; let x = 0, y = 0, z = 0; for (let i = 0; i < L.length; i++) { x += pos[i * rows * 3]; y += pos[i * rows * 3 + 1]; z += pos[i * rows * 3 + 2]; } pos.push(x / L.length, y / L.length + .1, z / L.length); tone.push(.5); for (let i = 0; i < L.length - 1; i++) idx.push(n, i * rows, (i + 1) * rows); }
  if (o.mark) for (const v of pos) faces.push(v);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (o.turf) g.setAttribute('uv', new T.Float32BufferAttribute(marks, 2)); // How much snow the ground has there, and where its rim is: everything on top of it is ground.
  add(g, null, (p, n, i) => tone[i] < .5 ? blend(dark, base, tone[i] * 2) : blend(base, light, tone[i] * 2 - 1), { id, mode: o.turf ? MODE.turf : MODE.rock, extra: cap, uv: o.turf ? null : [seed % 13, 0], line: o.line ?? .9 });
}
/** What broke off: one large piece at most, and smaller ones around it. */
export function rubble(on, u, v, s, colors, cap = .2) {
  const parts = [[0, 0, s], [s * rr(1, 1.3), rr(-.1, .4) * s, s * rr(.4, .55)], [-s * rr(.9, 1.3), rr(.1, .6) * s, s * rr(.25, .4)], [s * rr(.2, .7), s * rr(.8, 1.1), s * rr(.2, .3)], [-s * rr(.2, .7), s * rr(1, 1.4), s * rr(.12, .2)], [s * rr(1.5, 2), s * rr(.5, 1), s * rr(.12, .22)]];
  for (const [a, b, k] of parts) rock(on(u + a, v + b), [k * rr(.9, 1.25), k * rr(.75, 1.15), k * rr(.75, 1)], pick(colors), { cap, crack: 0, sides: 11, turn: rr(0, 6) });
}

/** A block of stone with worn edges and a few corners knocked off. */
export function slab(x, y, z, size, turn, color, o = {}) {
  const g = new T.BoxGeometry(2, 2, 2, 72, 10, 22), p = g.getAttribute('position'), d = V(), cuts = [], sd = r01() * 90; for (let i = 0; i < 4; i++) { const n = V(rr(-1, 1) > 0 ? 1 : -1, rr(.1, 1), rr(.2, 1)); n.x *= rr(.5, 1.1); cuts.push([n.normalize(), rr(1.3, 1.6)]); }
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i); const e = .055, X = [size[0], size[1], size[2]], w = [d.x * X[0], d.y * X[1], d.z * X[2]], c = w.map((q, a) => clamp(q, -X[a] + e, X[a] - e)), o1 = V(w[0] - c[0], w[1] - c[1], w[2] - c[2]); if (o1.length() > e) o1.setLength(e); d.set((c[0] + o1.x) / X[0], (c[1] + o1.y) / X[1], (c[2] + o1.z) / X[2]); for (const [n, h] of cuts) { const q = n.dot(d) - h; if (q > 0) d.addScaledVector(n, -q); }
    const wx = d.x * size[0], wz = d.z * size[2]; p.setXYZ(i, wx + (ns(wz * 5 + sd, d.y * 2) - .5) * .05, d.y * size[1] + (ns(wx * 2.6 + sd, wz * 3) - .5) * .055 * (d.y > 0 ? 1 : 0), wz + (ns(wx * 3.2 + sd, d.y * 1.4 + 5) - .5) * .11); }
  p.needsUpdate = true; g.deleteAttribute('uv'); g.deleteAttribute('normal'); const h = weld(g); add(h, mat(x, y, z, o.rx ?? 0, turn, o.rz ?? 0), color, { mode: MODE.rock, extra: o.cap ?? 0, uv: [sd % 17, 0], line: .8 });
}
function weld(g) { const p = g.getAttribute('position'), seen = new Map(), pos = [], map = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e3)).join(); if (!seen.has(k)) { seen.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } map.push(seen.get(k)); } const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); h.setIndex([...g.index.array].map(i => map[i])); h.computeVertexNormals(); return h; }

/** Snow that lies along a line: rounded on top, with an uneven edge. */
export function snowOn(points, wide, thick, color = '#f4f8fd', o = {}) {
  const c = new T.CatmullRomCurve3(points), n = o.n ?? 14, m = 8, pos = [], idx = [], sd = r01() * 50, up = o.up ?? V(0, 1, 0);
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), d = c.getTangent(t), side = V().crossVectors(d, up).normalize(), top = V().crossVectors(side, d).normalize(), env = Math.pow(Math.sin(Math.PI * clamp(t * .94 + .04)), .55), l = wide * env * (.72 + .6 * ns(t * 6 + sd, 1)), r = wide * env * (.72 + .6 * ns(t * 6 + sd, 7)), h = thick * env * (.8 + .4 * ns(t * 5 + sd, 4));
    for (let j = 0; j <= m; j++) { const a = j / m * Math.PI, x = Math.cos(a), q = p.clone().addScaledVector(side, x > 0 ? x * l : x * r).addScaledVector(top, Math.pow(Math.sin(a), .7) * h - Math.abs(x) * h * .25 - (o.drape ?? 0) * x * x); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, null, color, { mode: MODE.cloud, line: o.line ?? .3, id: o.id });
}

// ---- ice ----
/** Water that froze as it ran: strands of very different widths that wander, join and end in points. */
export function iceWall(points, foot, top, o = {}) {
  const { strands = 34, thin = .05, wideTo = .34, ends = .5, lean = .5, bulge = .3, each = .028, cap = .3, seed = 1, dome = .25 } = o, r = rng(seed * 77 + 3), L = trace(points, each * 1.2), long = L[0].long, S = [], tall = top - foot;
  for (let i = 0; i < strands; i++) { const w = thin + (wideTo - thin) * Math.pow(r(), 2.4); S.push({ c: (i + r()) / strands * long, w, end: r() < ends ? foot + tall * (.05 + .65 * r() * r()) : foot - .5, k: r() * 9, go: (r() - .5) * .35 }); }
  const tips = [...Array(o.tips ?? 0)].map((_, i) => { const l = .14 + tall * .5 * Math.pow(r(), 1.5); return [(i + r()) / o.tips * long, .045 + .075 * l + .03 * r(), l]; }), points_ = s => { let m = 0; for (const [c, w, l] of tips) m = Math.max(m, l * (1 - Math.pow(Math.abs(s - c) / w, 1.25))); return m; };
  const ny = Math.ceil((tall + .3) / .05), nt = 14, rows = ny + nt + 1, pos = [], uv = [], idx = [];
  for (const q of L) { const side = ss(0, .25, q.s) * ss(0, .25, long - q.s), edge = o.tips ? foot + tall * .74 - points_(q.s) : foot, up = top + (ns(q.s * 1.4, seed) - .5) * dome - (1 - side) * .3;
    const D = y => { const f = clamp((up - y) / (up - foot)); let sum = 0, d = 0; for (const e of S) { const w = e.w * (e.end > foot ? Math.pow(clamp((y - e.end) / (tall * .6)), .7) : .85 + .3 * f) * (1 + .1 * Math.sin(y * 7 + e.k)), x = Math.abs(q.s - e.c - e.go * f - .05 * Math.sin(y * 2.2 + e.k)) / (w + 1e-4); if (x < 1 && w > .004) { const h = Math.sqrt(1 - x * x) * w; d = Math.max(d, h); sum += h; } } return [bulge * (ns(q.s * 1.1 + seed * 5, y * .9) + .35 * ns(q.s * 3, y * 1.7)) * side + d * 1.1 + lean * Math.pow(f, 1.5), clamp(d / .16)]; };
    const [dt, gt] = D(up);
    for (let i = 0; i < rows; i++) { let y, d, g; if (i < nt) { const w = 1 - i / nt; d = dt - .02 - w * .7; y = up - .02 - .12 * w * w; g = gt; } else { const f = (i - nt) / ny; y = up - f * (up - edge + .1); [d, g] = D(y); d -= .06 * Math.pow(1 - f, 12); } const [x, z] = at(q.u + q.nu * d, q.v + q.nv * d); pos.push(x, y, z); uv.push(seed, g); } }
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, null, o.color ?? '#9fd6e2', { mode: o.mode ?? 9, extra: o.mode ? 0 : cap, line: .45 });
}
// ---- firs ----
const FIRS = ['#14303a', '#1d4549', '#2c6059', '#46806c', '#76a585'];
/** A fir grown branch by branch: long ones sweep down and lift at their tips, in no rows, and snow lies along them. */
export function fir(p, s, o = {}) {
  const { snow = .7, slim = 1, bend = rr(-.18, .18), many: few = 74, tones: FIR = FIRS } = o, many = Math.round(few * 1.3), H = 5.3 * s, trunk = t => V(p.x, p.y - .15 + H * t, p.z).addScaledVector(RIGHT, bend * s * t * t);
  tube([trunk(0), trunk(.35), trunk(.65), trunk(.9)], t => .17 * s * (1 - t * .95) + .13 * s * Math.exp(-t * 26), '#7b5f5b', { n: 20, m: 12, mode: MODE.bark }); shade(p.x, p.z, 1.7 * s, .6);
  // Close to the trunk the twigs are short, dark and dense, so that only bits of the trunk show between them.
  for (let i = 0; i < many * 5; i++) { const t = Math.pow((i + .5) / (many * 5), 1.1), a = i * 2.39996 + rr(-.4, .4), out = V(Math.cos(a), 0, Math.sin(a)); if (out.dot(TOCAM) < -.35) continue; const R = (1.72 * Math.pow(1 - t, .82) + .12) * s * slim, q = trunk(.17 + t * .8).addScaledVector(out, R * rr(.10, .46)).add(V(0, rr(-.1, .06) * R, 0)), l = rr(.26, .4) * s * (1 - .5 * t);
    leaf('oval', q, out.clone().multiplyScalar(.8).add(V(rr(-.5, .5), -.55, rr(-.5, .5))).normalize(), V(0, .7, 0).addScaledVector(TOCAM, .8).normalize(), l, l * .5, ramp(FIR, rr(.05, .24) + .14 * Math.max(0, out.dot(SUN))), { bend: .15, line: .12 }); }
  const B = []; for (let i = 0; i < many; i++) { const t = Math.pow((i + .5) / many, 1.18), a = i * 2.39996 + rr(-.45, .45); B.push([t, a]); }
  const missing = rr(0, 6.28);
  for (const [t, a] of B) { const out = V(Math.cos(a), 0, Math.sin(a)); if (out.dot(V(TOCAM.x, 0, TOCAM.z).normalize()) < -.72) continue;
    const R = (1.72 * Math.pow(1 - t, .82) + .12) * s * slim * rr(.74, 1.14) * (1 - .22 * Math.max(0, Math.cos(a - missing)) * ss(0, .3, t) * ss(.8, .5, t)), y = .15 + t * .82, root = trunk(y), side = V(-out.z, 0, out.x), drop = (.42 - .36 * t) * R * rr(.8, 1.25);
    const P = [root.clone(), root.clone().addScaledVector(out, R * .4).add(V(0, -drop * .32, 0)), root.clone().addScaledVector(out, R * .78).addScaledVector(side, rr(-.08, .08) * R).add(V(0, -drop * .95, 0)), root.clone().addScaledVector(out, R).addScaledVector(side, rr(-.1, .1) * R).add(V(0, -drop * 1.0, 0))], c = new T.CatmullRomCurve3(P), sun = out.dot(SUN), n = Math.max(4, Math.round(R / (.15 * s))), id = newId(), hue = rr(-.05, .05);
    for (let i = n; i >= 1; i--) { const f = .16 + .84 * i / n, q = c.getPoint(f), d = c.getTangent(f), L = (.40 * (1 - .5 * f) + .08) * Math.min(s, R * 1.1) * rr(.85, 1.15) * (.7 + .5 * (1 - t)), face = V(0, 1, 0).addScaledVector(out, .35).addScaledVector(TOCAM, .35).normalize(), li = .34 + .34 * sun + .24 * f + hue + .08 * t;
      for (const k of [-1, 1]) { const dir = d.clone().multiplyScalar(.85).addScaledVector(side, k * .8).add(V(0, -.22, 0)).normalize(); leaf('oval', q, dir, face, L, L * .5, ramp(FIR, li + (k > 0 ? .03 : -.03)), { bend: .16, line: .35, id, fold: -.1 }); } }
    { const q = c.getPoint(.96), d = c.getTangent(.96); leaf('oval', q, d.clone().add(V(0, .1, 0)).normalize(), V(0, 1, 0).addScaledVector(TOCAM, .5).normalize(), .26 * s * (1 - .4 * t), .12 * s, ramp(FIR, .6 + .3 * sun + hue), { line: .35, id }); }
    if (r01() < snow) { const a0 = rr(.12, .3), a1 = rr(.72, .97), up = V(0, 1, 0).addScaledVector(out, .15).normalize(); snowOn([0, .33, .66, 1].map(k => c.getPoint(a0 + (a1 - a0) * k).add(V(0, .035 * s, 0))), R * rr(.075, .135) + .025 * s, rr(.045, .075) * s, '#eef4fc', { up, line: .3, n: 12, drape: .05 * s }); } }
  // its tip
  { const e = trunk(1); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = i / 9, q = trunk(.93 + .07 * k); leaf('long', q, V(Math.cos(a) * .7, .5 + k, Math.sin(a) * .7).normalize(), TOCAM, .3 * s * (1 - .4 * k), .11 * s, ramp(FIR, .5 + .3 * k), { line: .35 }); } if (snow > .06) snowOn([e.clone().add(V(-.05 * s, -.2 * s, 0)), e.clone().add(V(0, -.04 * s, 0)), e.clone().add(V(.04 * s, .1 * s, 0))], .08 * s, .07 * s, '#f4f8fd', { up: TOCAM, n: 8 }); }
}
