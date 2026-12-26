// Six small creatures to drift around where the butterflies were. Built around 0, looking along +z, about 2 units wide, and shrunk by `size` to tiles.
import * as THREE from 'three';
import { ball, onEgg, petal, piece, spot } from '../src/client/view/face';
import { inkFill, inkLine, marks, shadow, SOLID } from '../src/client/view/ink';
import { bare, fine, join, part, put } from '../src/client/view/shapes';

const INK = 0x1d1830, F = [0, 0, 0], sides = [-1, 1], { sin, cos, PI, abs } = Math;
const PAINTS = [[shadow, 0], [inkFill(marks(SOLID)), 1], [inkLine(marks(SOLID)), 1]];
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
/** A big dark eye with a light in it, and one cheek. */
const eye = (r, iris) => [bare(piece(ball(20, 14), INK, F, F, [r, r * 1.12, r * .5])), spot(iris, [0, -r * .4, r * .3], [r * .62, r * .5, r * .3]), spot(0xffffff, [-r * .3, r * .42, r * .42], [r * .34, r * .34, r * .16]), spot(0xffffff, [r * .36, -r * .3, r * .47], [r * .14, r * .14, r * .08])];
/** An eye that is only a small slit, thin at both ends. */
const slit = r => [spot(INK, F, [r, r * .2, r * .3])];
const face = (egg, { x, y, r, iris, cheek, smile = -.12, cx = 1.5, cy = -1.05, q = r, only = false }) => [
  ...sides.flatMap(s => [...onEgg(egg, s * x, y, -.01, only ? slit(r).map(p => put(p, F, [0, 0, -s * .16])) : eye(r, iris)), ...onEgg(egg, s * x * cx, y + r * cy, 0, [spot(cheek, F, [q * .5, q * .3, .03])])]),
  ...onEgg(egg, 0, y + smile, .012, [bare(piece(new THREE.TorusGeometry(q * .34, q * .09, 6, 12, PI).rotateZ(PI), INK))])];
/** A flat shape with a soft edge, lying down. Points go from its root along +x. */
const pane = (points, color, thick = .05, y = 0) => { const s = new THREE.Shape(); s.moveTo(...points[0]); s.splineThru(points.slice(1).map(p => new THREE.Vector2(...p))); s.closePath();
  return part(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: .025, bevelSize: .03, bevelSegments: 2, curveSegments: 40 }).rotateX(PI / 2), color, 0, y + thick / 2, 0); };
const shrink = (points, k, cx, cz) => points.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
const tube = (points, r, color, n = 24) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n, r, 7), color);

class Figure {
  constructor(size) { this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.rotation.order = this.body.rotation.order = 'YXZ'; this.group.add(this.body); this.body.scale.setScalar(size); }
  add(shape, to = this.body, at) { const g = new THREE.Group(); for (const [paint, order] of PAINTS) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.frustumCulled = false; g.add(m); } if (at) g.position.set(...at); g.rotation.order = 'YXZ'; g.shape = shape; to.add(g); return g; }
  /** A part that bends: `bend(v)` moves each corner of its shape at rest. */
  soft(shape) { const g = this.add(shape.clone()), p = g.shape.getAttribute('position'), rest = p.array.slice(), v = new THREE.Vector3(); return bend => { for (let i = 0; i < p.count; i++) { v.set(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]); bend(v); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; }; }
}
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };

// ---- 1 Flapkin: a fluffy ball that flies with its ears ----
const EAR = [[0, .1], [.22, .42], [.62, .72], [1.1, .66], [1.38, .2], [1.24, -.34], [.76, -.56], [.28, -.36], [0, -.12]];
function flapkin(c, key) {
  const s = once('flap' + key, () => { const egg = { at: F, size: [.56, .53, .54] }; return {
    body: join([piece(ball(28, 20), c.a, F, F, egg.size), spot(c.pale, [0, -.16, .13], [.42, .37, .44]), ...face(egg, { x: .19, y: .06, r: .075, q: .125, only: true, iris: c.iris, cheek: c.cheek, smile: -.1, cx: 1.62, cy: -1.5 }),
      ...[-.5, 0, .5].map(a => piece(petal(8, 5), c.a, [0, .47, .1], [-.5, 0, a], [.07, .24, .07])), ...sides.map(s => piece(ball(12, 8), c.dark, [s * .2, -.53, .1], F, [.11, .08, .15])), piece(ball(14, 10), c.pale, [0, -.05, -.58], F, [.19, .19, .19])]),
    ears: sides.map(s => { const g = join([pane(EAR, c.a), bare(pane(shrink(EAR, .64, .78, .08), c.inner, .05, .022)), bare(pane(shrink(EAR, .64, .78, .08), c.inner, .05, -.022))]); return s > 0 ? g : mirrored(g); }) }; });
  const f = new Figure(.13); f.add(s.body); const ears = s.ears.map((g, i) => f.add(g, f.body, [sides[i] * .43, .14, -.04]));
  f.pose = t => { const w = t * 15, k = sin(w); ears.forEach((e, i) => { e.rotation.z = sides[i] * (.2 + k * .62); e.rotation.y = -sides[i] * .12; }); f.body.position.y = -k * .025; f.body.rotation.x = -.22 - cos(w) * .05; };
  return f;
}
/** The same shape for the other side. */
function mirrored(g) { const m = g.clone(); for (const n of ['position', 'normal', 'aOut']) { const a = m.getAttribute(n); for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const x = m.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; return m; }

// ---- 2 Skippet: a tiny fish that swims through the air ----
function skippet(c, key) {
  const s = once('skip' + key, () => { const egg = { at: [0, 0, .1], size: [.36, .42, .68] }, fin = [[0, .1], [.3, .26], [.8, .5], [1.05, .72], [.86, .3], [.72, 0], [.86, -.3], [1.05, -.72], [.8, -.5], [.3, -.26], [0, -.1]];
    const stripe = (z, w) => { const r = Math.sqrt(1 - ((z - .1) / .68) ** 2); return bare(piece(new THREE.TorusGeometry(1, .16, 6, 30).scale(1, 1, 1), c.stripe, [0, .012, z], F, [.36 * r * .9, .42 * r * .9, w])); };
    return join([piece(ball(28, 20), c.a, egg.at, F, egg.size), spot(c.pale, [0, -.1, .13], [.33, .335, .62]), stripe(-.02, .38), stripe(-.27, .32),
      ...sides.flatMap(s => [...onEgg(egg, s * .245, .06, -.015, eye(.15, c.iris)), ...onEgg(egg, s * .26, -.13, 0, [spot(c.cheek, F, [.075, .045, .03])])]), bare(piece(new THREE.TorusGeometry(.05, .014, 6, 12, PI).rotateZ(PI), INK, [0, -.07, .765])),
      put(pane(fin, c.fin), [0, 0, -.5], [0, PI / 2, PI / 2]), put(bare(pane(shrink(fin, .6, .55, 0), c.tip, .07)), [0, 0, -.5], [0, PI / 2, PI / 2]),
      ...sides.map(s => put(pane([[0, .1], [.35, .16], [.72, -.12], [.6, -.34], [.2, -.2], [0, -.1]], c.fin), [s * .3, -.08, .12], [0, s > 0 ? .25 : PI - .25, s > 0 ? -.35 : -.35])),
      put(pane([[0, .3], [.36, .12], [.5, -.3], [.28, -.42], [0, -.35]], c.fin), [0, .34, .02], [0, 0, PI / 2])]); });
  const f = new Figure(.235), bend = f.soft(s);
  f.pose = t => { const w = t * 9; bend(v => { const k = Math.max(0, .55 - v.z); v.x += sin(w + v.z * 2.1) * .13 * k * k + sin(w + .9) * .03; if (abs(v.x) > .4 && v.z > -.4) v.y += sin(w * 1.3) * (abs(v.x) - .4) * .5; }); f.body.rotation.y = sin(w) * .07; };
  return f;
}

// ---- 3 Kitelet: a small ray that glides like a kite ----
function kitelet(c, key) {
  const s = once('kite' + key, () => { const plan = (g, lift = 0) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = abs(x); p.setXYZ(i, x * 1.18, y * .2 * (1 - .72 * a) + lift, z * .78 * (1 - .52 * a ** .8) - .42 * a * a + (z > 0 ? .05 * (1 - a) : 0)); } return g; };
    const top = (x, z, r, color, up = .015) => { const a = abs(x) / 1.18, q = Math.max(0, 1 - a * a - ((z + .42 * a * a) / (.78 * (1 - .52 * a ** .8))) ** 2); return spot(color, [x, Math.sqrt(q) * .2 * (1 - .72 * a) + up - .012, z], [r, .022, r]); };
    return { body: join([part(plan(new THREE.SphereGeometry(1, 40, 24)), c.a), bare(part(plan(new THREE.SphereGeometry(1, 40, 24).scale(1.0, 1.02, 1.0), -.018), c.pale)),
      top(0, -.12, .13, c.spot), top(-.33, -.02, .1, c.spot), top(.33, -.02, .1, c.spot), top(-.24, -.34, .07, c.spot), top(.24, -.34, .07, c.spot), top(-.62, -.16, .075, c.spot), top(.62, -.16, .075, c.spot),
      ...sides.flatMap(s => [piece(ball(18, 12), c.a, [s * .25, .15, .5], F, [.19, .19, .19]), ...onEgg({ at: [s * .25, .15, .5], size: [.19, .19, .19] }, s * .02, .055, -.01, eye(.142, c.iris)), spot(c.cheek, [s * .42, .035, .62], [.07, .035, .05])]),
      bare(piece(new THREE.TorusGeometry(.055, .015, 6, 12, PI).rotateZ(PI), INK, [0, .055, .8], [-.4, 0, 0]))]),
      tail: join([tube([[0, 0, -.65], [0, .02, -1.1], [0, 0, -1.6], [0, 0, -1.95]], .038, c.dark), piece(petal(10, 8), c.spot, [0, 0, -1.9], [-PI / 2, 0, .55], [.12, .4, .05]), piece(petal(10, 8), c.spot, [0, 0, -1.9], [-PI / 2, 0, -.55], [.12, .4, .05])]) }; });
  const f = new Figure(.23), wings = f.soft(s.body), tail = f.soft(s.tail);
  f.pose = t => { const w = t * 5; wings(v => { const a = abs(v.x) / 1.18; v.y += sin(w - a * 1.5) * .62 * a ** 1.6 + .1 * a; v.x *= 1 - .1 * a * abs(sin(w - 1)); }); tail(v => { const k = -v.z - .6; v.x += sin(t * 3 + v.z * 2.2) * .2 * k; v.y += sin(w * .5 + v.z * 2) * .14 * k; }); f.body.position.y = -sin(w - .6) * .02; };
  return f;
}

// ---- 4 Spinnet: a berry with a maple seed on its head, which it turns to hover ----
function spinnet(c, key) {
  const s = once('spin' + key, () => { const egg = { at: F, size: [.46, .5, .46] }, blade = [[0, .07], [.4, .2], [.95, .4], [1.3, .3], [1.38, .05], [1.1, -.12], [.5, -.1], [0, -.07]];
    const one = turn => [put(pane(blade, c.blade), [Math.cos(turn) * .1, 0, -Math.sin(turn) * .1], [-.16, turn, .08]), ...[.1, .26].map((z, i) => put(bare(tube([[.25, .045, .04], [.7, .045, z * .75], [1.12 - i * .08, .045, z]], .02, c.vein, 10)), [Math.cos(turn) * .1, 0, -Math.sin(turn) * .1], [-.16, turn, .08]))];
    return { body: join([piece(ball(28, 20), c.a, F, F, egg.size), spot(c.pale, [0, -.17, .1], [.34, .315, .375]), ...face(egg, { x: .2, y: .04, r: .135, iris: c.iris, cheek: c.cheek, smile: -.12 }), ...[0, 1, 2, 3, 4].map(i => piece(petal(8, 6), c.leaf, [0, .46, 0], [1.75, i * 1.2566 + .3, 0], [.12, .36, .05])),
      piece(new THREE.CylinderGeometry(.045, .06, .46, 10), c.dark, [0, .68, 0]), ...sides.map(s => piece(ball(12, 8), c.dark, [s * .17, -.53, .04], F, [.09, .13, .09])), ...sides.map(s => piece(petal(8, 6), c.a, [s * .4, -.06, .1], [.3, 0, -s * 2.0], [.07, .2, .07]))]),
      rotor: join([piece(ball(12, 8), c.dark, F, F, [.12, .08, .12]), ...one(0), ...one(PI)]) }; });
  const f = new Figure(.215); f.add(s.body); const r = f.add(s.rotor, f.body, [0, .92, 0]);
  f.pose = t => { r.rotation.y = t * 11; f.body.rotation.z = sin(t * 2.3) * .13; f.body.rotation.x = -.34 + sin(t * 1.7 + 1) * .07; };
  return f;
}

// ---- 5 Floff: rides the wind under a tuft of dandelion down ----
function floff(c, key) {
  const s = once('floff' + key, () => { const egg = { at: [0, -.42, 0], size: [.36, .38, .35] }, tufts = [[1, 0], [6, .42], [11, .84], [14, 1.26], [14, 1.62]].flatMap(([n, tilt], row) => Array.from({ length: n }, (_, i) => { const a = (i + row * .5) / n * PI * 2, long = .84 + (i % 2) * .07, x = sin(tilt) * sin(a), y = cos(tilt), z = sin(tilt) * cos(a), color = [c.tip, c.tip, c.down2, c.down, c.down][row];
      return join([bare(piece(new THREE.CylinderGeometry(.018, .018, long, 5).translate(0, long / 2, 0), c.down, [0, .42, 0], [tilt, a, 0])), fine(piece(ball(9, 7), color, [x * long, .42 + y * long * .86, z * long], F, [.135, .125, .135]), .7)]); }));
    return { body: join([piece(ball(26, 18), c.a, egg.at, F, egg.size), spot(c.pale, [0, -.53, .08], [.265, .245, .28]), ...face(egg, { x: .155, y: .03, r: .118, iris: c.iris, cheek: c.cheek, smile: -.105 }), tube([[0, -.1, 0], [.02, .15, 0], [0, .45, 0]], .045, c.stem, 8),
      ...sides.map(s => tube([[s * .3, -.32, .05], [s * .33, -.12, .1], [s * .06, .08, .06]], .05, c.a, 10)), ...sides.map(s => piece(ball(10, 8), c.dark, [s * .13, -.82, .03], F, [.075, .1, .075]))]), down: join(tufts) }; });
  const f = new Figure(.225); f.add(s.body); const d = f.soft(s.down);
  f.pose = t => { const p = sin(t * 2.6); d(v => { const r = Math.hypot(v.x, v.z); v.y += p * .13 * r * r - .1 * r * r; v.x *= 1 - p * .05; v.z *= 1 - p * .05; }); f.body.rotation.z = sin(t * 1.9) * .2; f.body.rotation.x = -.3 + sin(t * 1.3 + 2) * .08; f.body.position.y = p * .015; };
  return f;
}

// ---- 6 Noodlewisp: a ribbon of a creature that wriggles through the air ----
function noodlewisp(c, key) {
  const s = once('nood' + key, () => { const L = 2.7, n = c.bands.length, g = new THREE.CylinderGeometry(1, 1, L, 18, 54, true).rotateX(PI / 2).translate(0, 0, -L / 2), p = g.getAttribute('position'), R = z => { const k = -z / L; return (.27 - .16 * k) * (k > .97 ? .5 : 1); };
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = R(z); p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, z); }
    const body = part(g, c.bands[0]), q = body.getAttribute('position'), col = body.getAttribute('color'), k = new THREE.Color(); for (let i = 0; i < q.count; i += 3) { const z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3; k.set(c.bands[Math.min(n - 1, Math.floor(-z / L * n))]); for (let j = 0; j < 3; j++) col.setXYZ(i + j, k.r, k.g, k.b); }
    const egg = { at: [0, .05, .12], size: [.42, .38, .42] };
    return join([body, piece(ball(26, 18), c.bands[0], egg.at, F, egg.size), spot(c.pale, [0, -.06, .19], [.33, .27, .36]), ...face(egg, { x: .18, y: .06, r: .135, iris: c.iris, cheek: c.cheek, smile: -.13 }),
      ...sides.flatMap(s => [tube([[s * .16, .36, .1], [s * .25, .6, .05], [s * .42, .72, .0]], .026, c.dark, 8), piece(ball(10, 8), c.bands[2], [s * .44, .73, 0], F, [.09, .09, .09])]),
      ...Array.from({ length: 7 }, (_, i) => { const z = -.18 - i * .34; return piece(petal(8, 6), c.crest, [0, R(z) * .8, z], [-.7, 0, 0], [.05, .3 - i * .02, .1]); }),
      ...sides.map(s => piece(petal(10, 6), c.crest, [s * .22, -.02, -.3], [-.35, 0, -s * 1.45], [.13, .5, .04])),
      ...[-.6, 0, .6].map(a => piece(petal(10, 6), c.crest, [0, 0, -L + .06], [-PI / 2, 0, a], [.1, .5, .05]))]); });
  const f = new Figure(.2), bend = f.soft(s);
  f.pose = t => { const w = t * 6; bend(v => { const k = Math.max(0, -v.z), a = .3 * Math.min(1, k * .7); v.x += sin(w + v.z * 2.5) * a; v.y += sin(w * .7 + v.z * 1.9 + 1) * a * .75 + (v.z > -.6 && abs(v.x) > .3 && v.z < 0 ? sin(w * 2) * .12 : 0); v.z *= .94; v.z += .9; }); f.body.rotation.y = -sin(w) * .08; f.body.rotation.x = -.12; };
  return f;
}

// ---- Kitelet, second round: a little head of its own, a soft body and a thin sail on each side, with another tail in each version ----
/** The sail: rings of the same distance from the middle, so that its stripes are clean. back(a): how far it reaches behind, front(a): ahead. */
function sail(wide, front, back, colorAt) {
  const n = 44, m = 26, at = [], cols = [], k = new THREE.Color(), P = (i, j) => { const x = i / n * 2 - 1, a = abs(x), t = j / m * PI * 2, f = cos(t), z = f > 0 ? f * front(a) : f * back(a), thick = .055 * (1 - .75 * a) * Math.sqrt(Math.max(0, 1 - f * f)) + (1 - a) ** 2 * .03; return [x * wide, sin(t) * thick + .16 * a * a, z - .16 * a]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; k.set(colorAt(abs((i + .5) / n * 2 - 1))); for (const c of [0, 1, 2, 0, 2, 3]) { at.push(...q[c]); cols.push(k.r, k.g, k.b); } }
  const g = part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), 0); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g;
}
/** A soft tail, thick in the middle, with a tip of another color. */
const brush = (points, color, tip, wide = t => .05 + .25 * sin(PI * Math.min(1, t ** 1.25)) ** .8 - .05 * t ** 6, from = .68) => { const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), N = 48, M = 18, g = new THREE.TubeGeometry(curve, N, 1, M), p = g.getAttribute('position'), c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const t = i / N, R = wide(t); curve.getPointAt(t, c); for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(Math.max(.002, R)).add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  const out = part(g, color), col = out.getAttribute('color'), k = new THREE.Color(tip); for (let i = 0; i < col.count; i++) if (Math.floor(i / (M * 6)) > N * from) col.setXYZ(i, k.r, k.g, k.b); return out; };
const TAILS = {
  // a kite's own tail: a long string with little bows
  bows: c => [tube([[0, 0, -.35], [0, .02, -.9], [0, 0, -1.5], [0, 0, -2.3]], .03, c.dark), ...[-1.05, -1.7].flatMap((z, i) => [...sides.map(s => piece(petal(10, 7), i % 2 ? c.trim : c.pop, [0, .01, z], [0, .25 * s, -s * PI / 2], [.045, .44 - i * .06, .19 - i * .02])), piece(ball(10, 8), c.dark, [0, .02, z], F, [.055, .055, .055])]), piece(petal(10, 7), c.trim, [0, 0, -2.25], [-PI / 2, 0, 0], [.1, .32, .05])],
  // one big soft tail, like a squirrel's
  plume: c => [brush([[0, .04, -.3], [0, .1, -.65], [0, .28, -1.0], [0, .62, -1.2], [0, .98, -1.08], [0, 1.14, -.9]], c.a, c.trim)],
  // two long feathers that cross and end in a drop
  feathers: c => sides.flatMap(s => [tube([[s * .06, .02, -.35], [s * .2, .04, -.8], [s * .42, .02, -1.3], [s * .4, 0, -1.85]], .03, c.dark), piece(petal(12, 9), c.trim, [s * .42, 0, -1.65], [-PI / 2, 0, s * .12], [.17, .6, .045]), spot(c.pop, [s * .4, .03, -1.98], [.1, .035, .13])]),
};
const SHAPES = {
  bows: { wide: 1.12, front: a => .34 * (1 - a), back: a => .72 * (1 - a) ** .85 + .06 * abs(sin(a * PI * 3)) * (1 - a), ears: 'leaf' },
  plume: { wide: .98, front: a => .3 * Math.sqrt(Math.max(0, 1 - a ** 2.4)), back: a => .5 * Math.sqrt(Math.max(0, 1 - a ** 3)) + .06 * abs(sin(a * PI * 2.5)), ears: 'round' },
  feathers: { wide: 1.2, front: a => .32 * (1 - a) ** .7, back: a => .42 * (1 - a) ** .6 + .3 * Math.max(0, sin(a * PI)) * (1 - a), ears: 'curl' },
};
const glider = tail => function (c, key) {
  const s = once('glide' + tail + key, () => { const q = SHAPES[tail], egg = { at: [0, .13, .5], size: [.31, .29, .29] };
    const ears = { leaf: s => [piece(petal(10, 8), c.a, [s * .17, .33, .44], [-.35, 0, -s * .55], [.1, .34, .05]), bare(piece(petal(10, 8), c.pop, [s * .18, .355, .475], [-.35, 0, -s * .55], [.055, .22, .035]))], round: s => [piece(ball(14, 10), c.a, [s * .22, .37, .44], F, [.12, .12, .06]), spot(c.pop, [s * .22, .375, .485], [.07, .07, .035])], curl: s => [tube([[s * .1, .38, .5], [s * .17, .58, .5], [s * .3, .68, .52]], .028, c.dark, 8), piece(ball(12, 9), c.pop, [s * .32, .69, .52], F, [.075, .075, .075])] }[q.ears];
    return { wings: sail(q.wide, q.front, q.back, a => a > .8 ? c.pop : a > .62 ? c.trim : c.a), body: join([piece(ball(22, 16), c.a, [0, .05, .02], F, [.23, .19, .48]), piece(ball(26, 18), c.a, egg.at, F, egg.size), spot(c.pale, [0, .055, .57], [.225, .185, .235]),
      ...face(egg, { x: .12, y: .045, r: .048, q: .085, only: true, iris: c.iris, cheek: c.cheek, smile: -.065, cx: 1.62, cy: -1.5 }), ...sides.flatMap(ears), ...sides.map(s => piece(ball(10, 8), c.dark, [s * .14, -.1, .27], F, [.055, .06, .075]))]), tail: join(TAILS[tail](c)) }; });
  const f = new Figure(.15), wings = f.soft(s.wings), end = f.soft(s.tail); f.add(s.body);
  f.pose = t => { const w = t * 4.4; wings(v => { const a = abs(v.x) / 1.1; v.y += sin(w - a * 1.4) * .36 * a ** 1.5; }); end(v => { const k = Math.max(0, -v.z - .35), soft = tail === 'plume' ? .35 : 1; v.x += sin(t * 2.6 + v.z * 2.1) * .2 * k * soft; v.y += sin(t * 2.1 + v.z * 1.8) * .13 * k * soft; }); f.body.rotation.x = -.2 + sin(w) * .03; f.body.position.y = -sin(w - .5) * .015; };
  return f;
};

const LILAC = { a: 0xa996ee, pale: 0xf4eaff, inner: 0xf7a8c8, dark: 0x6d5fc0, iris: 0x6a55b8, cheek: 0xf28db4 }, w = 0xfff3dc;
/** fly: how each one gets around. home: how high it keeps. */
export const KINDS = [
  { id: 'flapkin', name: 'Flapkin', make: flapkin, high: .95, speed: .8, flock: 5, colors: [LILAC, { a: 0xf58fb4, pale: 0xffeaf0, inner: 0xffd27a, dark: 0xc94f86, iris: 0x9c3f74, cheek: 0xf0634a }, { a: 0xffb35c, pale: 0xfff0d2, inner: 0xf0745a, dark: 0xc9763a, iris: 0x8a4a2c, cheek: 0xf0745a }] },
  { id: 'skippet', name: 'Skippet', make: skippet, high: .85, speed: 1.3, flock: 7, colors: [{ a: 0xff7a55, pale: 0xffe3bd, stripe: 0xfff3dc, fin: 0xffc04d, tip: 0xffe08a, iris: 0x8f3352, cheek: 0xf0566a }, { a: 0x4fa8ea, pale: 0xe2f4ff, stripe: 0xfff3c0, fin: 0xf58fb4, tip: 0xfcc6d8, iris: 0x2c5c9c, cheek: 0xf28db4 }, { a: 0xffc93f, pale: 0xfff6cf, stripe: 0xffffff, fin: 0x8b78d8, tip: 0xb9a8f2, iris: 0x8a5a24, cheek: 0xf08a5a }] },
  { id: 'kitelet', name: 'Kitelet', make: kitelet, high: 1.05, speed: 1.05, flock: 4, colors: [{ a: 0x55b4ee, pale: 0xfff3dc, spot: 0xffd45e, dark: 0x3a78c0, iris: 0x2c5c9c, cheek: 0xf79ab8 }, { a: 0xf78bb0, pale: 0xfff0e4, spot: 0xfff1b8, dark: 0xc4527f, iris: 0x9c3f74, cheek: 0xf0634a }, { a: 0x8f7fe6, pale: 0xf3ecff, spot: 0x8fe8e0, dark: 0x5a4cb0, iris: 0x4a3f9c, cheek: 0xf28db4 }] },
  { id: 'spinnet', name: 'Spinnet', make: spinnet, high: .95, speed: .5, flock: 5, colors: [{ a: 0xe8486a, pale: 0xffdccb, blade: 0xffc94f, vein: 0xe8963a, leaf: 0xa3c763, dark: 0x8f3352, iris: 0x8f3352, cheek: 0xffa08a }, { a: 0x5f86e6, pale: 0xe4ecff, blade: 0xff9a7a, vein: 0xe0664f, leaf: 0xa3c763, dark: 0x3f4a90, iris: 0x34509c, cheek: 0xf28db4 }, { a: 0xffa53f, pale: 0xffefc9, blade: 0xf27fa8, vein: 0xc94f86, leaf: 0xa3c763, dark: 0xa8542c, iris: 0x8a4a2c, cheek: 0xf0634a }] },
  { id: 'floff', name: 'Floff', make: floff, high: 1.15, speed: .38, flock: 5, colors: [{ a: 0xf58fb4, pale: 0xffeaf0, down: 0xffffff, down2: 0xffeef4, tip: 0xffc2d8, stem: 0xc94f86, dark: 0xc94f86, iris: 0x9c3f74, cheek: 0xf0634a }, { a: 0x6db4f0, pale: 0xe8f6ff, down: 0xffffff, down2: 0xe6f4ff, tip: 0xa8d8fa, stem: 0x3f74b8, dark: 0x3f74b8, iris: 0x2c5c9c, cheek: 0xf28db4 }, { a: 0xffc04d, pale: 0xfff3cf, down: 0xfffdf0, down2: 0xfff3c0, tip: 0xffdc7a, stem: 0xb8743c, dark: 0xb8743c, iris: 0x8a4a2c, cheek: 0xf0745a }] },
  { id: 'noodlewisp', name: 'Noodlewisp', make: noodlewisp, high: .95, speed: .95, flock: 4, colors: [{ bands: [0xff7d7d, 0xff9f5e, 0xffcf57, 0xfff0a8, 0x86dcd2, 0x6cb2f0, 0x8f86ea, 0xc493ea], pale: w, crest: 0xfff3c0, dark: 0xa83f5c, iris: 0x8f3352, cheek: 0xff9ab0 }, { bands: [0x64b6f2, 0x86c8f6, 0xb0dcfa, 0xdcefff, 0xf8d6ea, 0xf8b0d2, 0xf58fb4, 0xe0709c], pale: 0xf2faff, crest: 0xffd45e, dark: 0x3a78c0, iris: 0x2c5c9c, cheek: 0xf79ab8 }, { bands: [0x9a86ea, 0xb39cf0, 0xcfb6f6, 0xf0d2f4, 0xffd9b8, 0xffc47c, 0xffa95a, 0xf5874f], pale: 0xf7f0ff, crest: 0xff9ab0, dark: 0x5a4cb0, iris: 0x4a3f9c, cheek: 0xf28db4 }] },
];
const SKY = { a: 0x5bb8ef, pale: 0xfff3dc, trim: 0xffe08a, pop: 0xff9a7a, dark: 0x3a78c0, iris: 0x2c5c9c, cheek: 0xf79ab8 }, ROSE = { a: 0xf78bb0, pale: 0xfff0e4, trim: 0xfff1c4, pop: 0x9a86ea, dark: 0xb8487a, iris: 0x9c3f74, cheek: 0xf0634a }, PLUM = { a: 0x9a86ea, pale: 0xf6eeff, trim: 0xa8ece2, pop: 0xffc04d, dark: 0x5a4cb0, iris: 0x4a3f9c, cheek: 0xf28db4 };
for (const [id, name] of [['bows', 'Kite tail'], ['plume', 'Fluffy tail'], ['feathers', 'Two feathers']]) KINDS.push({ id, name, make: glider(id), high: 1.05, speed: 1, flock: 4, colors: [SKY, ROSE, PLUM] });
// ---- Third round: no faces, two colors each (a and b), and head, body and wings in one smooth skin ----
/** Like `sail`, with a body in the middle that swells out of it. */
function skin({ wide, front, back, deep, lift = .16, colorAt }) {
  const n = 110, m = 30, at = [], cols = [], k = new THREE.Color(), P = (i, j) => { const q = i / n * 2 - 1, x = Math.sign(q) * abs(q) ** 1.5, a = abs(x), t = j / m * PI * 2, f = cos(t), z = f > 0 ? f * front(a) : f * back(a); return [x * wide, sin(t) * deep(a, f) + lift * a * a, z - .16 * a]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], a = abs((i + .5) / n * 2 - 1) ** 1.5; k.set(colorAt(a)); for (const c of [0, 1, 2, 0, 2, 3]) { at.push(...q[c]); cols.push(k.r, k.g, k.b); } }
  const g = part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), 0); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g;
}
const bump = (a, w) => Math.exp(-((a / w) ** 2));
/** A long slim ear that starts at the crown and sweeps up and out, clear of the head. */
const tubeLeaf = (s, color) => put(pane([[0, .035], [.25, .1], [.52, .06], [.78, -.12], [.5, -.09], [.22, -.06], [0, -.035]], color, .03), [s * .06, .13, .42], [0, s > 0 ? .62 : PI - .62, .62], .8);
function plainKitelet(c, key) {
  const s = once('plainkite' + key, () => ({
    skin: skin({ wide: 1.12, front: a => .26 * (1 - a) ** .9 + .42 * Math.exp(-((a / .19) ** 4)), back: a => .74 * (1 - a) ** .85 + .05 * abs(sin(a * PI * 3)) * (1 - a), deep: (a, f) => .05 * (1 - .75 * a) * Math.sqrt(Math.max(0, 1 - f * f)) + .2 * bump(a, .15) * Math.sqrt(Math.max(0, f > 0 ? 1 - f ** 4 : (1 - f * f) * (1 + .75 * f))), colorAt: a => a > .66 ? c.b : c.a }),
    ears: join(sides.map(s => tubeLeaf(s, c.b))),
    tail: join([tube([[0, 0, -.6], [0, .02, -1.0], [0, 0, -1.6], [0, 0, -2.15]], .034, c.a), ...[-1.12, -1.7].flatMap((z, i) => sides.map(s => piece(petal(10, 7), c.b, [0, .01, z], [0, .25 * s, -s * PI / 2], [.045, .42 - i * .07, .18 - i * .02]))), piece(petal(10, 7), c.b, [0, 0, -2.08], [-PI / 2, 0, 0], [.1, .34, .05])]) }));
  const f = new Figure(.128), wings = f.soft(s.skin), end = f.soft(s.tail); f.add(s.ears);
  f.pose = t => { const w = t * 4.4; wings(v => { const a = abs(v.x) / 1.12; v.y += sin(w - a * 1.4) * .36 * a ** 1.5; }); end(v => { const k = Math.max(0, -v.z - .6); v.x += sin(t * 2.6 + v.z * 2.1) * .22 * k; v.y += sin(t * 2.1 + v.z * 1.8) * .13 * k; }); f.body.rotation.x = -.2 + sin(w) * .03; f.body.position.y = -sin(w - .5) * .015; };
  return f;
}
function plainFlapkin(c, key) {
  const s = once('plainflap' + key, () => { return { body: brush([[0, 0, .5], [0, .02, .2], [0, 0, -.25], [0, -.04, -.75], [0, .0, -1.2], [0, .22, -1.6], [0, .58, -1.68]], c.a, c.b, t => t < .2 ? .36 * Math.sqrt(1 - (1 - t / .2) ** 2) : .36 * (1 - (t - .2) / .8) ** 1.15 * (1 + .25 * sin((t - .2) / .8 * PI)), .7), ears: sides.map(s => { const e = join([pane(EAR, c.a), bare(pane(shrink(EAR, .64, .78, .08), c.b, .05, .022)), bare(pane(shrink(EAR, .64, .78, .08), c.b, .05, -.022))]); return s > 0 ? e : mirrored(e); }) }; });
  const f = new Figure(.112), bend = f.soft(s.body); const ears = s.ears.map((g, i) => f.add(g, f.body, [sides[i] * .2, .2, .14]));
  f.pose = t => { const w = t * 15, k = sin(w); ears.forEach((e, i) => { e.rotation.z = sides[i] * (.2 + k * .62); e.rotation.y = -sides[i] * .08; }); f.body.position.y = -k * .02; f.body.rotation.x = -.15 - cos(w) * .05; bend(v => { const q = Math.max(0, -v.z - .2); v.x += sin(t * 5 + v.z * 2) * .2 * q; v.y += sin(t * 4 + v.z * 1.6) * .07 * q; }); };
  return f;
}
KINDS.push({ id: 'plain-flapkin', name: 'Flapkin', make: plainFlapkin, high: .95, speed: .8, flock: 5, colors: [{ a: 0xa996ee, b: 0xffc2d6 }, { a: 0xf58fb4, b: 0xffdf8a }, { a: 0xffb35c, b: 0xfff0d2 }] },
  { id: 'plain-kitelet', name: 'Kitelet', make: plainKitelet, high: 1.05, speed: 1, flock: 4, colors: [{ a: 0x5bb8ef, b: 0xffe08a }, { a: 0xf78bb0, b: 0xfff1d6 }, { a: 0x9a86ea, b: 0xa8ece2 }] });
export const makeCritter = (kind, color = 0) => { const k = KINDS[kind], f = k.make(k.colors[color], color); f.pose(0); return f; };
