// @ts-nocheck
// Old ruins for the eight areas, broken and painted like the ruin near the start (client/view/ruin/, scripts/rocks/ruin.js), but drawn live and in many shapes.
// Every piece has its own middle [r, u] and turn. In it, x runs along its front and z toward whoever looks at it.
import * as THREE from 'three';
import { Batch, INK_VALUES, marks, shadow, SOLID } from '../src/client/view/ink';
import { SKY_GLSL } from '../src/client/view/sky';
import { Dice } from '../src/client/view/ruin/breaking';
import { wedge } from '../src/client/view/ruin/ruin';
import { broken, ROUND, solidOf, tabletStones } from '../src/client/view/ruin/stones';
import { cracksOf, paint, surface } from '../scripts/rocks/ruin.js';
import { GREEN, HEAD, LOOK, sun } from '../scripts/rocks/rock.js';
import { at, un, V, mat, seeded, noise, chance, round, green, ball, tube, bare, part, join, lathe } from './kit';
import { petal } from '../src/client/view/soft';

const block = (w, t, d) => new THREE.BoxGeometry(w, t, d), drum = (r, h, n = 9) => new THREE.CylinderGeometry(r, r, h, n);
const SMOOTH = { ...LOOK, facet: .04, uneven: .16, patch: .45, stroke: .35, pits: .05, wobble: .05 };
const LIT = `precision highp float; uniform vec3 uToSun; uniform sampler2D uMap; uniform vec4 uMapBox; ${SKY_GLSL}
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
vec3 litBy(vec3 c, vec3 at) { return screen(inMist(inLight(c, lightOn(at)), mistOn(at))); }`;
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not in the paint: ' + a); return s.replace(a, b); };

export class Piece {
  laid = []; extra = []; solids = []; feet = []; leaves = new Map();
  constructor(r, u, turn = .373, seed = 1, o = {}) { Object.assign(this, { r, u, turn, o }); this.dice = new Dice(seeded(seed)); this.seed = seed; const [x, z] = at(r, u); this.at = V(x, 0, z); this.q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn); }
  tone() { return this.dice.between(0, 1); }
  lay(shape, spot, turn = [0, 0, 0], damage = {}, tone = this.tone()) { this.laid.push({ shape, tone, spot: V(...spot), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), damage }); return this; }
  wall([x0, z0], [x1, z1], top, deep = .6) {
    const { dice } = this, all = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(z0 - z1, x1 - x0), tall = .36, long = .72;
    for (let row = 0; row < 12; row++) for (let a = row % 2 ? -long / 2 : 0; a < all - .05;) { const wide = long * dice.between(.8, 1.2), left = Math.max(0, a), right = all - (a + wide) < .22 ? all : a + wide, t = (left + right) / 2 / all, y = (row + .5) * tall; a = right === all ? all : a + wide; if (right - left < .14 || y > top(t)) continue;
      const open = y + tall > top(t), out = dice.chance(.16) ? dice.between(.05, .12) : dice.between(-.04, .04); this.lay(block(right - left - .012, tall - .01, deep), [x0 + (x1 - x0) * t + Math.sin(turn) * out, y - .03, z0 + (z1 - z0) * t + Math.cos(turn) * out], [dice.either(0, .03), turn + dice.either(0, .045), dice.either(0, open ? .07 : .025)], { half: open ? .8 : .36, split: .26 }); }
    return this; }
  /** A round wall. Angles count from the viewer's side; top(a) says how high it still stands. */
  tower(rad, top, deep = .55) { const { dice } = this, n = Math.round(rad * 6.283 / .74); for (let row = 0; row < 12; row++) for (let i = 0; i < n; i++) { const a = (i + (row % 2) / 2) / n * 6.283, y = (row + .5) * .36, t = top(a > Math.PI ? a - 6.283 : a); if (y > t) continue; const open = y + .36 > t; this.lay(block(6.283 * rad / n - .01, .35, deep), [Math.sin(a) * rad, y - .03, Math.cos(a) * rad], [dice.either(0, .03), a + dice.either(0, .04), dice.either(0, open ? .07 : .02)], { half: open ? .8 : .3, split: .22 }); } return this; }
  arch(which, x, y, z, near = 1.08, deep = .72, n = 11, thick = .56) { const step = Math.PI / n; for (const i of which) this.lay(wedge(near, thick, deep, step), [x + Math.cos((i + .5) * step) * (near + thick / 2), y + Math.sin((i + .5) * step) * (near + thick / 2), z], [0, 0, (i + .5) * step - Math.PI / 2], n === 9 ? { half: 0, split: 0, worn: .6 } : { half: .3, split: .15 }); return this; }
  heap(x, z, wide, high, count) { const { dice } = this; for (let i = 0; i < count; i++) { const out = Math.sqrt((i + dice.between(0, 1)) / count), a = dice.between(0, 6.283), s = dice.between(.16, .3) + (i % 4 ? 0 : .16); this.lay(block(s * dice.between(1, 1.6), s * dice.between(.6, 1), s), [x + Math.cos(a) * out * wide, high * (1 - out) * dice.between(.75, 1) + s * .12, z + Math.sin(a) * out * wide * .85], [dice.either(0, .6), dice.between(0, 6.2), dice.either(0, .6)], { half: .3, split: .1 }); }
    for (let i = 0; i < count * .4; i++) { const a = dice.between(0, 6.283), out = wide * dice.between(1, 1.5), s = dice.between(.08, .17); this.lay(block(s * 1.4, s, s), [x + Math.cos(a) * out, s * .15, z + Math.sin(a) * out * .85], [dice.either(0, .5), a * 3, dice.either(0, .5)], { half: 0, split: 0 }); } return this; }
  paving(x0, x1, z0, z1, gone = .25) { const { dice } = this; for (let i = 0; x0 + i * .96 <= x1; i++) for (let j = 0; z0 + j * .9 <= z1; j++) { if (dice.chance(gone)) continue; this.lay(block(.94, .1, .86), [x0 + i * .96 + (j % 2 ? -.2 : .12), .015 + dice.either(0, .02), z0 + j * .9], [dice.either(0, .03), dice.either(0, .05), dice.either(0, .03)], { half: 0, split: .45, worn: 1.1, floor: true }); } return this; }
  /** Single stones that fell: [x, z, size]. */
  fallen(list) { const { dice } = this; for (const [x, z, s] of list) this.lay(block(s * 1.4, s * .85, s), [x, s * .2, z], [dice.either(.08, .3), dice.between(0, 3), dice.either(.08, .3)], { half: .5, split: .25 }); return this; }
  /** A standing stone, narrower at its top. */
  menhir(x, z, w, h, turn = 0, lean = [0, 0]) { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w * .46, h * .7], [w * .22, h], [-w * .3, h * .94], [-w * .47, h * .62]].map(p => new THREE.Vector2(...p))); return this.lay(new THREE.ExtrudeGeometry(s, { depth: w * .55, bevelEnabled: false }).translate(0, -h / 2, -w * .27), [x, h / 2 - .15, z], [lean[0], turn, lean[1]], { half: .12, split: 0, worn: 1.2 }); }
  world(p) { return p.clone().applyQuaternion(this.q).add(this.at); }
  build() { const k = this.o.size ?? 1; for (const l of this.laid) { l.shape.scale(k, k, k); l.spot.multiplyScalar(k); } const wide = list => list.map(([x, y, z, d]) => [x, y, z, d * k]);
    this.extra = this.extra.map(s => ({ ...s, cut: { planes: wide(s.cut.planes), ledges: s.cut.ledges.map(wide) }, half: s.half.clone().multiplyScalar(k), spot: s.spot.clone().multiplyScalar(k) }));
    if (this.o.hang) this.o.hang = this.o.hang.map(([n, w, l]) => [Math.round(n * k), w * k, l.map(p => p.map(v => v * k))]);
    this.stones = [...broken(this.laid, new Dice(seeded(4021 + this.seed))), ...this.extra]; for (const s of this.stones) { const shape = solidOf(s), box = new THREE.Box3().setFromPoints(shape.flatMap(t => t.points)); if (s.kind === 'floor') continue; this.solids.push(shape); if (box.min.y < .1 && box.max.y > .12) this.feet.push(box); } }
  /** Spots on its stones where something can grow, at least `apart` from each other. */
  tops(n, apart, salt = 1, least = .8, low = .15) { const q = seeded(this.seed * 31 + salt), all = []; for (const s of this.solids) for (const { points: [a, b, c] } of s) { const nn = b.clone().sub(a).cross(c.clone().sub(a)), size = nn.length() / 2; if (size > .008 && nn.normalize().y > least) all.push([a, b, c, nn, size]); }
    const out = []; for (let k = 0; k < 900 && out.length < n && all.length; k++) { const [a, b, c, nn] = all[Math.floor(q() * all.length)]; let s = q(), t = q(); if (s + t > 1) { s = 1 - s; t = 1 - t; } s = .15 + s * .7; t = .15 + t * .7 * (1 - s); const p = a.clone().lerp(b, s).lerp(c, t); if (p.y < low || out.some(o => o.p.distanceTo(p) < apart)) continue; if (this.solids.some(o => o.some(tr => tr.points.some(w => w.y > p.y + .25 && Math.hypot(w.x - p.x, w.z - p.z) < .12)))) continue; out.push({ p, n: nn, w: this.world(p) }); } return out; }
}

const wave = (p, k) => Math.sin(p.x * 1.7 + p.z * .8 + .4 + k) + Math.sin(p.z * 1.9 - p.y * 1.1 + 2 + k * 2) + Math.sin(p.y * 1.6 + p.x * .9 + 4 + k);
/** One leaf. round: how plump. */
export const leafOf = color => { const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(.3, -.55, .62, -.25, .42, .05); s.bezierCurveTo(.3, .28, .1, .35, 0, .62); s.bezierCurveTo(-.1, .35, -.3, .28, -.42, .05); s.bezierCurveTo(-.62, -.25, -.3, -.55, 0, -.5); return part(new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: false, curveSegments: 2 }), color); };
function ivy(b, colors, more = 1, size = .19, hang = []) {
  const { dice } = b, leaves = new Map(colors.map(c => [c, []]));
  const leaf = (p, facing, w) => { const out = facing.clone().add(V(dice.either(0, .3), dice.between(0, .45), dice.either(0, .3))).normalize(), right = V(dice.either(0, .6), -1, dice.either(0, .3)).cross(out).normalize(), up = out.clone().cross(right), s = w * dice.between(.75, 1.25); leaves.get(dice.pick(colors)).push(new THREE.Matrix4().makeBasis(right, up, out).scale(V(s, s, s)).setPosition(p.clone().addScaledVector(out, .02))); };
  const list = []; let area = 0; for (const stone of b.solids) for (const { points } of stone) { const n = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])), a = n.length() / 2; if (a < 1e-4 || n.normalize().y < -.2) continue; list.push({ to: area += a, points, n }); }
  for (let i = 0, n = Math.min(2600, area * 15); i < n; i++) { const k = dice.between(0, area), { points: [p, q, r], n: nn } = list.find(l => l.to >= k) ?? list[0]; let s = dice.between(0, 1), t = dice.between(0, 1); if (s + t > 1) { s = 1 - s; t = 1 - t; } const spot = p.clone().addScaledVector(q.clone().sub(p), s).addScaledVector(r.clone().sub(p), t); if (!b.o.bare?.(spot) && wave(spot, b.seed) + (spot.y < .7 ? .3 : 0) > 1.25 - more * .3) leaf(spot, nn, size); }
  for (const [n, wide, line] of hang) { const c = new THREE.CatmullRomCurve3(line.map(p => V(...p))); for (let i = 0; i < n; i++) { const t = dice.between(0, 1) ** 1.15; leaf(c.getPoint(t).add(V(dice.either(0, wide) * (1.15 - t * .75), dice.either(0, .05), 0)), V(0, .1, 1), size * .95); } }
  return leaves;
}
function earth(b) {
  if (!b.feet.length) return null; const all = b.feet.reduce((a, f) => a.union(f), new THREE.Box3()), step = .1, x0 = all.min.x - 1, z0 = all.min.z - 1, across = Math.ceil((all.max.x + 1 - x0) / step), down = Math.ceil((all.max.z + 1 - z0) / step), high = new Float32Array(across * down), pos = [], idx = [];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const x = x0 + i * step, z = z0 + j * step, rough = noise(x * 2.1 + 40, z * 2.1 + 40, 3 + b.seed), fine = noise(x * 6 + 40, z * 6 + 40, 4); let most = Math.min(.15, (rough - .58) * .75);
    for (const { min, max } of b.feet) { const off = Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z)), reach = .24 + .46 * rough; if (off < reach) { const t = 1 - off / reach; most = Math.max(most, (.08 + .42 * rough * rough + .13 * fine) * Math.min(1, (max.y - Math.max(0, min.y)) * 3.2) * t * t * (3 - 2 * t)); } }
    high[j * across + i] = most * Math.min(1, Math.max(0, Math.min(i, j, across - 1 - i, down - 1 - j) / 4)) - .02; pos.push(x, high[j * across + i], z); }
  for (let j = 0; j < down - 1; j++) for (let i = 0; i < across - 1; i++) { const a = j * across + i; if ([a, a + 1, a + across, a + across + 1].some(c => high[c] > .001)) idx.push(a, a + across, a + 1, a + 1, a + across, a + across + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

/** Puts pieces into an area, before its own things. o: moss, leaves, dress(r, u, roll) for the plants around them. */
export function place(A, pieces, make, o) {
  for (const b of pieces) b.build();
  const spots = []; // what the stones cover
  for (const b of pieces) for (const f of b.feet) { const w = f.max.x - f.min.x, d = f.max.z - f.min.z, rad = Math.min(w, d) / 2 + .1, n = Math.max(1, Math.ceil((Math.max(w, d) - rad) / rad)); for (let i = 0; i < n; i++) { const k = n === 1 ? .5 : i / (n - 1), p = b.world(w > d ? V(f.min.x + rad + (w - 2 * rad) * k, 0, (f.min.z + f.max.z) / 2) : V((f.min.x + f.max.x) / 2, 0, f.min.z + rad + (d - 2 * rad) * k)); spots.push([...un(p.x, p.z), rad]); } }
  const room = (r, u, more) => (o.gone ?? []).every(([a, c, w]) => Math.hypot(a - r, c - u) > w) && spots.every(([a, c, w]) => Math.hypot(a - r, c - u) > w + more);
  // What stood where the ruins are now goes away.
  for (const f of ['many', 'batches']) { const old = A[f].bind(A); A[f] = (s, list, ...m) => { const l = list.filter(([r, u, size = 1], i) => (r === 0 && u === 0) || room(r, u, .25 + .2 * Math.min(2, size))); return l.length ? old(s, l, ...m) : A; }; }
  const wild = A.wild.bind(A); A.wild = (k, r, u, q = {}) => { if (k !== 'vine' && !room(r, u, (q.size ?? 1) * .45)) { wild(k, 60, 60, q); return A; } return wild(k, r, u, q); };
  const set = make(A); delete A.many; delete A.batches; A.wild = wild;
  for (const [r, u, w] of spots) A.solid(r, u, w);
  const flora = set.flora; set.flora = (r, u, roll, l, x, z) => { let d = 9; for (const [a, c, w] of spots) d = Math.min(d, Math.hypot(a - r, c - u) - w); if (d < .9) { const got = o.dress?.(r, u, roll, d, noise(x * .9 + 9, z * .9 + 9, 6)); if (got) return got; } return flora(r, u, roll, l, x, z); };
  o.more?.(A, pieces);
  const group = new THREE.Group(), dark = new THREE.Scene(), all = [], grounds = []; dark.background = new THREE.Color(1, 1, 1);
  const depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main() { vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\ngl_Position = projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(gl_FragCoord.z, 0., 0., 1.); }' });
  const turned = (list, q) => list.map(([x, y, z, d]) => [...V(x, y, z).applyQuaternion(q).toArray(), d]);
  for (const b of pieces) {
    for (const { cut, half, spot, turn, kind, look } of b.stones) {
      const q = b.q.clone().multiply(turn), p0 = spot.clone().applyQuaternion(b.q), big = Math.max(.12, Math.cbrt(half.x * half.y * half.z) * .65 + Math.max(half.x, half.z) * .35), shape = { planes: turned(cut.planes, q), ledges: cut.ledges.map(l => turned(l, q)) }, wide = Math.max(half.x, half.y, half.z), floor = kind === 'floor';
      const g = surface(shape, half, q, wide > .6 ? 44 : wide > .25 ? 26 : 14, (look.round ?? ROUND) / big), moss = Math.min(.36, (look.moss || (chance(look.seed, 3, 2) < .4 ? .16 : 0)) * (o.mossy ?? 1.12));
      paint(shape, { big, up: p0.y + (b.o.below ?? 0), seed: look.seed, moss, splits: cracksOf(shape, big, look.rolls ?? []), own: look.tone, lift: (look.lift ?? 0) + (o.lift ?? 0), look: look.smooth ? SMOOTH : LOOK, solid: !floor, green: o.moss ?? GREEN, ...(floor && { buried: .55, mossRim: .25 }) }).forEach((m, i) => {
        m.fragmentShader = swap(swap(m.fragmentShader, HEAD, LIT), i ? 'vec4(screen(mix(uDeep, uSunny, smoothstep(-.1, .45, vSun))), 1.)' : 'o = vec4(screen(c), 1.);', i ? 'vec4(litBy(mix(uDeep, uSunny, smoothstep(-.1, .45, vSun)), vAt), 1.)' : 'o = vec4(litBy(c, vAt), 1.);');
        m.fragmentShader = m.fragmentShader.replace('vec3 litBy(vec3 c, vec3 at) {', `vec3 litBy(vec3 c, vec3 at) { c *= vec3(${(o.tint ?? [1, 1, 1]).map(v => v.toFixed(2))});`); m.uniforms = { ...INK_VALUES, ...m.uniforms }; if (!floor) Object.assign(m, marks(SOLID)); m.needsUpdate = true; all.push(m);
        const mesh = new THREE.Mesh(g, m); mesh.position.copy(p0).add(b.at); mesh.frustumCulled = false; mesh.renderOrder = floor ? -1 : 0; group.add(mesh);
        if (!i && !floor) { const c = new THREE.Mesh(g, depth); c.position.copy(mesh.position); c.frustumCulled = false; dark.add(c); } }); }
    const inner = new THREE.Group(); inner.position.copy(b.at); inner.quaternion.copy(b.q); group.add(inner);
    const flat = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(b.solids.flatMap(s => s.flatMap(t => t.points.flatMap(p => p.toArray()))), 3)), fall = new THREE.Mesh(flat, shadow); fall.frustumCulled = false; inner.add(fall);
    for (const [color, places] of ivy(b, o.leaves, b.o.ivy ?? 1, o.leaf ?? .19, b.o.hang)) { if (!places.length) continue; const shape = leafOf(color), l = new Batch(shape); l.place(places); inner.add(l.group); const m = new THREE.InstancedMesh(shape, depth, places.length); places.forEach((p, i) => m.setMatrixAt(i, p)); m.position.copy(b.at); m.quaternion.copy(b.q); m.frustumCulled = false; dark.add(m); }
    const e = b.o.wet ? null : earth(b); if (e) { const m = new THREE.Mesh(e); m.frustumCulled = false; m.renderOrder = -2; inner.add(m); grounds.push(m); }
  }
  A.adds.push(group);
  const after = set.after; set.after = (view, scene) => { after?.(view, scene); view.earth.push(...grounds); view.paintEarth();
    const S = 4096, H = 13, map = new THREE.WebGLRenderTarget(S, S, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), eye = new THREE.OrthographicCamera(-H, H, H, -H, 1, 40), [x, z] = at(...(o.eye ?? [0, 0])); eye.position.set(x, .8, z).addScaledVector(sun, 20); eye.lookAt(x, .8, z); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
    const r = view.renderer; r.setRenderTarget(map); r.clear(); r.render(dark, eye); r.setRenderTarget(null); const m = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse); for (const p of all) { p.uniforms.uSunMap.value = map.texture; p.uniforms.uSunView.value.copy(m); } };
  return set;
}

/** A small open flower that looks up along y. */
export const bloom = (color, middle = 0xf2b63d, n = 5, wide = .8) => [...Array.from({ length: n }, (_, i) => round(petal({ long: 1, wide, thick: .06, cup: .15, tip: .5, belly: .62, rows: 6, sides: 7 }).rotateX(1.2).rotateY(i / n * 6.283), green(color, 1.5))), bare(round(ball(8).scale(.26, .16, .26), green(middle)).translate(0, .1, 0))];
/** Things that grow on the stones, turned with them. */
export function grow(A, piece, shapes, spots, size, tilt = .6) { const q = seeded(piece.seed + 5), places = spots.map(({ n, w }) => { const up = V(0, 1, 0).lerp(n.clone().applyQuaternion(piece.q), tilt).normalize(), s = size * (.7 + .6 * q()); return new THREE.Matrix4().compose(w, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), q() * 6.28)), V(s, s, s)); });
  if (!places.length) return; for (const b of Array.isArray(shapes) && shapes[0]?.place ? shapes : [new Batch(join(shapes))]) { b.place(places); A.adds.push(b.group); } }
export { tabletStones, wedge, block, drum };
