// @ts-nocheck
// One small ruin for every sub-biome of the divided land, and how it is built. Where each stands and what it says is in src/rules/small-ruins.ts. After a change here run "node scripts/small-ruins/paint.mjs", or name the ruins to paint. In a piece x runs right along its front, z toward the viewer.
import * as THREE from 'three';
import { V, bare, join, part, seeded, Batch } from './kit';
import { Piece, bloom, grow, block, drum, wedge } from './pieces';
import { scribbled } from '../../src/client/view/ruin/carving';
import { Dice } from '../../src/client/view/ruin/breaking';
import { water } from './water';
import { MARKS } from './marks.js';
const FACE = .733;
/** A smooth slab with worn corners whose front is exactly flat, so that words can be cut into it. rows: how many lines. */
function plate(p, w, h, [x, y, z], [rx, ry, rz], { t = .16, rows = 4, loaf = false, broke = .16, seed = 3, gone = null, top = 'worn', size = .085 } = {}) {
  const d = p.dice, k = p.o.size ?? 1, n = (a, b, c, far) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l, far / l]; }, W = w / 2, H = h / 2, T = t / 2;
  const corner = (sx, sy, c) => n(sx, sy, 0, W + H - c), planes = [n(0, 0, 1, T), n(0, 0, -1, T), n(1, d.either(0, .03), 0, W), n(-1, d.either(0, .03), 0, W), n(0, -1, 0, H), n(d.either(0, .05), 1, 0, H), n(1, 0, 1, W + T - .02), n(-1, 0, 1, W + T - .02), n(0, 1, 1, H + T - .025), n(0, -1, 1, H + T - .02)];
  if (top === 'round') for (const a of [.45, .8, 1.15]) for (const s of [-1, 1]) planes.push(n(Math.sin(a) * s, Math.cos(a), 0, H - W + W * 1.0 > 0 ? (H - W) * Math.cos(a) + W : H * Math.cos(a) + W * Math.sin(a) * .8));
  else planes.push(corner(1, 1, broke * d.between(.6, 1.6)), corner(-1, 1, broke * d.between(.2, .8)), corner(1, -1, broke * .4), corner(-1, -1, broke * .5));
  const spot = V(x, y, z), turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  p.extra.push({ cut: { planes, ledges: [] }, half: V(W, H, T), spot, turn, kind: 'tablet', look: { seed: 300 + seed * 17, tone: .85, moss: .1, lift: .3, round: 60, smooth: true } });
  // The words, seen from afar: worn scratches. A loaf stands over them.
  const up0 = H - (loaf ? h * .4 : .17), step = Math.min(.17, (up0 + H - .1) / rows), words = []; for (let i = 0; i < rows; i++) { const long = w * (.72 - .22 * d.between(0, 1) * (i === rows - 1 ? 2 : .6)); if (gone && i >= gone[0] && i <= gone[1]) continue; words.push({ from: -long / 2, to: long / 2, up: up0 - .06 - i * step }); }
  (p.cuts ??= []).push({ w: W * k + .06, h: H * k + .06, spot, turn, t: T, shape: scribbled(new Dice(seeded(seed + 70)), words, size), loaf: loaf && { y: H - h * .2, r: Math.min(.17, h * .15) }, gone: gone && { y: up0 - .03 - (gone[0] + gone[1]) / 2 * step, w: w * .8, h: step * (gone[1] - gone[0] + 1) } });
  return p;
}
const flat = (pts, c) => bare(part(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: .002, bevelEnabled: false }), c));
export function cutsOf(p, tint) {
  const g = new THREE.Group(), k = p.o.size ?? 1; g.position.copy(p.at); g.quaternion.copy(p.q);
  for (const c of p.cuts ?? []) {
    const inner = new THREE.Group(); inner.position.copy(c.spot).multiplyScalar(k); inner.quaternion.copy(c.turn); inner.scale.setScalar(k); g.add(inner);
    const col = c.shape.getAttribute('color'); for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * tint[0], col.getY(i) * tint[1], col.getZ(i) * tint[2]);
    const m = new THREE.Mesh(c.shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); m.position.z = c.t + .006; inner.add(m);
    if (c.loaf) for (const [color, dx, dy, dz] of [[0xe9d9bb, .012, -.012, .003], [0x5b5160, 0, 0, .005]]) { const b = new Batch(join(MARKS.loaf.map(l => flat(l.map(([x, y]) => [x * c.loaf.r + dx, y * c.loaf.r + c.loaf.y + dy]), color)))); b.place([new THREE.Matrix4().makeTranslation(0, 0, c.t + dz)]); inner.add(b.group); }
    if (c.gone) { const q = seeded(8), list = []; for (let i = 0; i < 46; i++) { const x = (q() - .5) * c.gone.w, y = c.gone.y + (q() - .5) * c.gone.h, a = .8 + q() * .7, l = .05 + q() * .06, w = .014 + q() * .012; list.push(flat([[-l, 0], [0, -w], [l, 0], [0, w]].map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]), q() < .5 ? 0xe6d8c2 : 0x86797d)); } const b = new Batch(join(list)); b.place([new THREE.Matrix4().makeTranslation(0, 0, c.t + .005)]); inner.add(b.group); }
  }
  for (const w of p.waters ?? []) { const m = water(w, k, p.q); m.position.set(...w.at.map(v => v * k)); g.add(m); }
  for (const [shape, at] of p.adds ?? []) { const b = new Batch(shape); b.place([new THREE.Matrix4().makeTranslation(...at.map(v => v * k)).scale(V(k, k, k))]); g.add(b.group); }
  return g;
}
const disc = (r, color) => bare(part(new THREE.CylinderGeometry(r, r, .02, 28), color));
const wet = (p, o) => { (p.waters ??= []).push(o); return p; };
const add = (p, shape, at) => { (p.adds ??= []).push([shape, at]); return p; };
const col = (p, x, z, n, r = .3, h = .5, tilt = 0) => { for (let i = 0; i < n; i++) p.lay(drum(r, h), [x + tilt * i * h, .1 + h / 2 + i * h, z], [0, p.dice.between(0, 6), -tilt], { half: i === n - 1 ? .9 : .1, split: .12, worn: .6 }); return p; };
const post = (p, x, z, n, w = .5, h = .42) => { for (let i = 0; i < n; i++) p.lay(block(w - (i % 2) * .05, h, w), [x, h / 2 - .04 + i * h, z], [0, p.dice.either(0, .07), 0], { half: i === n - 1 ? .5 : .12, split: .15 }); return p; };
const IVY = [0x3a8152, 0x4f9450, 0x67a457], DUSK = [0x7a3f86, 0xa14a8e, 0x5a4694], TEAL = [0x2c5170, 0x3f7a90, 0x5fa3ab], DEEP = [0x2f5f9a, 0x3f7fb0, 0x4a56a8], SNOW = [0xb9c9e6, 0xe4ebf6, 0xffffff], FIR = [0x2f7360, 0x3c8a68, 0x57a077], GOLD = [0xb8782a, 0xd99a34, 0x4f9468];
const purple = { moss: TEAL, tint: [1, .9, 1.16] }, white = { moss: SNOW, mossy: 2.1, high: true, leaves: FIR };

export const SMALL = {
  // 1. A round well with one post of its roof still up
  woods: { open: [[-2.3, 1.6, 1.0]], o: { leaves: IVY, mossy: 1.3 }, make() {
    const p = new Piece(0, 0, FACE - .12, 3, { size: 1.15, ivy: 1.1 }); p.tower(1.0, () => .8, .36); wet(p, { at: [0, .36, 0], round: .74, half: [.86, .86], rim: .36 });
    post(p, -1.45, -.25, 5, .4, .44); post(p, 1.45, -.25, 2, .4, .44); p.lay(block(1.5, .26, .4), [2.35, .16, .75], [.08, .5, .05], { half: .5, split: .5 });
    plate(p, .95, 1.0, [-1.85, .52, .95], [-.2, .1, .03], { rows: 5, seed: 1 }); p.fallen([[1.5, 1.5, .3], [-2.3, .7, .3], [.3, 1.6, .2]]); return [p]; } },
  // 2. The stand that a lamp was taken from
  hollow: { o: { leaves: DUSK, ...purple }, make() {
    const p = new Piece(0, 0, FACE - .16, 7, { size: 1.15, mound: .12, ivy: .7, bare: q => q.z > .6 && Math.abs(q.x) < .7 });
    for (const [w, h, y] of [[3.0, .26, .08], [2.3, .28, .34]]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.lay(block(w / 3 - .01, h, w / 3 - .01), [(i - 1) * w / 3, y, (j - 1) * w / 3], [0, p.dice.either(0, .015), 0], { half: i === 2 && j === 2 ? .9 : .12, split: .2, worn: .6 });
    p.lay(block(1.3, 1.05, 1.0), [0, .98, -.12], [0, 0, 0], { half: 0, split: 0, worn: .5 }); p.lay(block(1.55, .2, 1.25), [0, 1.58, -.12], [0, .02, 0], { half: 0, split: 0, worn: .45 });
    p.lay(drum(.5, .12, 12), [0, 1.72, -.12], [0, 0, 0], { half: 0, split: 0, worn: .3 }); add(p, disc(.34, 0x3b3350), [0, 1.79, -.12]); for (const a of [.8, 2.36, 3.9, 5.5]) add(p, disc(.055, 0x3b3350), [Math.sin(a) * .6, 1.69, -.12 + Math.cos(a) * .52]);
    plate(p, 1.02, .92, [0, 1.0, .44], [0, 0, .01], { rows: 4, loaf: true, seed: 2, t: .12 }); p.fallen([[-1.9, 1.2, .4], [2.0, -.3, .36], [-2.2, .2, .24]]); return [p]; } },
  // A huge spool of stone without its thread, and the needle that leans on it
  spool: { o: { leaves: DUSK, ...purple }, make() {
    const p = new Piece(0, 0, FACE - .14, 13, { size: 1.1, mound: .2, ivy: .4, bare: q => (q.z > .3 && q.x < .2) || q.x > 1.3 || (q.y > .4 && q.y < 1.5 && q.z > 0) }), x = .62, z = -.35;
    p.lay(drum(.7, .18, 14), [x, .1, z], [0, .2, 0], { half: .1, split: .2, worn: .5 }); for (let i = 0; i < 8; i++) p.lay(drum(i % 2 ? .4 : .47, .17, 14), [x, .27 + i * .16, z], [0, i * .7, 0], { half: 0, split: 0, worn: .25 }); p.lay(drum(.68, .18, 14), [x, 1.56, z], [.05, .5, .03], { half: .25, split: .2, worn: .5 }); add(p, disc(.13, 0x3b3350), [x, 1.665, z]);
    // The needle stands with its point in the ground. Its eye is a dark oval on a flat head.
    const lean = [-.12, 0, -.16], up = V(0, 1, 0).applyEuler(new THREE.Euler(...lean, 'YXZ')), foot = V(1.52, -.1, .3), on = n => foot.clone().addScaledVector(up, n).toArray();
    p.lay(new THREE.CylinderGeometry(.1, .035, 2.0, 7), on(1.0), lean, { half: 0, split: 0, worn: .2 }); p.lay(new THREE.CylinderGeometry(.1, .15, .5, 8).scale(1, 1, .6), on(2.2), lean, { half: 0, split: 0, worn: .3 });
    const eye = bare(part(new THREE.CylinderGeometry(1, 1, .02, 20).rotateX(Math.PI / 2).scale(.055, .16, 1).translate(0, 0, .1).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...lean, 'YXZ'))), 0x3b3350)); add(p, eye, on(2.2));
    plate(p, 1.15, 1.15, [-.75, .56, .3], [-.17, .06, .03], { rows: 5, seed: 21, top: 'round' }); p.fallen([[-1.7, .5, .3], [.3, 1.1, .24], [2.0, 1.0, .26]]); return [p]; } },
  // 3. The end of a quay
  shore: { o: { leaves: IVY, mossy: .9 }, make() {
    const p = new Piece(0, 0, FACE + .16, 9, { size: 1.15, ivy: .35 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { if (i === 4 && j === 0) continue; p.lay(block(.88, .5, .8), [-2 + i * .9, .18 - (i === 4 ? .1 : 0), -.9 + j * .82], [i > 2 ? .06 : 0, p.dice.either(0, .03), i > 2 ? -.05 : 0], { half: i > 2 ? .6 : .12, split: .3, worn: .8 }); }
    for (const [x, n, l] of [[-1.7, 2, 0], [0, 2, .04], [1.3, 1, .1]]) { for (let i = 0; i < n; i++) p.lay(drum(.24 - i * .02, .42), [x + l * i, .6 + i * .4, -.95], [0, i, -l], { half: 0, split: 0, worn: .5 }); p.lay(drum(.3, .14), [x + l * n, .55 + n * .4, -.95], [0, 0, -l], { half: .2, split: 0, worn: .5 }); }
    plate(p, 1.15, 1.2, [-.55, .55, .55], [-.17, 0, -.03], { rows: 5, seed: 4, top: 'round' }); p.fallen([[1.5, .8, .44], [2.3, .2, .34], [-2.3, .9, .28]]); return [p]; } },
  // 4. A little school: benches before a lesson stone
  birches: { open: [[0, 1.1, 2.2], [0, -.5, 1.5], [2.7, 1.7, .6]], o: { leaves: IVY }, make() {
    const p = new Piece(0, -.9, FACE - .1, 5, { size: 1.15, mound: .12, ivy: .6, bare: q => q.z > -.6 && Math.abs(q.x) < 1 && q.y > .3 && q.z < .4 }); p.lay(block(2.5, .24, .9), [0, .06, -.3], [0, 0, 0], { half: 0, split: .9, worn: .5 });
    plate(p, 1.9, 1.35, [0, .86, -.28], [-.12, 0, .015], { rows: 6, seed: 6, t: .2, broke: .3 }); p.menhir(-1.45, -.5, .5, 1.5, .1, [0, .04]).menhir(1.45, -.5, .5, 1.05, -.1, [0, -.06]);
    for (const [z, l, n] of [[1.15, 0, 3], [2.05, .1, 2]]) for (let i = 0; i < n; i++) { const x = (i - 1) * 1.15 + l; p.lay(block(1.0, .17, .5), [x, .52, z], [0, p.dice.either(0, .06), i === 2 ? .1 : 0], { half: 0, split: .2, worn: .5 }); for (const s of [-1, 1]) p.lay(block(.16, .5, .34), [x + s * .32, .2, z], [0, 0, 0], { half: 0, split: 0 }); }
    p.fallen([[1.5, 2.2, .3], [2.1, 1.3, .22], [-2, .8, .24]]); return [p]; } },
  // 5. The foot of a lantern tower with the first steps of its stair
  giants: { open: [[1.4, 2.8, .8]], o: { leaves: IVY, mossy: 1.4, lift: -.03 }, make() {
    const p = new Piece(0, 0, FACE - .1, 7, { size: 1.12, ivy: 1.1, hang: [[36, .18, [[-1.5, 2.7, -.8], [-1.55, 2.1, -.6], [-1.5, 1.5, -.55]]]] }); p.tower(1.75, a => { const b = Math.abs(a); return b < .62 ? 0 : .5 + .95 * (b - .5) + (a < 0 ? .75 : -.1) + .3 * Math.sin(a * 5); }, .46);
    for (let i = 0; i < 6; i++) { const a = -1.25 - i * .42; p.lay(block(.72, .22 + i * .24, .46), [Math.sin(a) * 1.13, (.22 + i * .24) / 2 - .03, Math.cos(a) * 1.13], [0, a + 1.571, 0], { half: i === 5 ? .6 : 0, split: .1, worn: .5 }); }
    plate(p, 1.0, 1.15, [1.35, .55, 2.0], [-.18, -.12, .04], { rows: 5, seed: 8 }); p.fallen([[-.5, 2.3, .4], [2.4, 1.2, .36], [-1.7, 2.1, .28], [.2, .1, .34]]); return [p]; } },
  // 6. A mill: two walls, one millstone lying and one leaning
  brook: { open: [[1.6, 1.2, .7]], o: { leaves: IVY, mossy: 1.35 }, make() {
    const p = new Piece(0, 0, FACE - .14, 6, { size: 1.12, mound: .12, ivy: 1.2 }); p.wall([-2.3, -1.3], [1.7, -1.3], t => 2.0 - t * 1.5 + Math.sin(t * 9) * .22, .5).wall([-2.3, 1.1], [-2.3, -1.3], t => .5 + t * 1.4, .5);
    const ring = new THREE.LatheGeometry([[.2, -.15], [.85, -.15], [.85, .15], [.2, .15], [.2, -.15]].map(a => new THREE.Vector2(...a)), 14); p.lay(drum(.82, .32, 14), [.35, .82, -.72], [1.34, 0, 0], { half: 0, split: 0, worn: .35 }); p.lay(drum(.85, .32, 14), [-.75, .15, .55], [0, .3, 0], { half: 0, split: 0, worn: .35 }); add(p, disc(.17, 0x3c3846), [-.75, .325, .55]);
    plate(p, 1.05, 1.05, [1.55, .5, .15], [-.2, -.1, -.03], { rows: 5, seed: 9 }); p.fallen([[2.4, -.6, .42], [.6, 1.4, .3], [2.3, 1.0, .24], [-1.6, 1.7, .26]]); return [p]; } },
  // 7. A low hooded shrine with a bowl, where people came in secret
  flowers: { open: [[0, 1.2, 1.4], [2.4, 1.8, .7]], o: { leaves: IVY }, make() {
    const p = new Piece(0, 0, FACE - .15, 4, { size: 1.15, ivy: 1.1, bare: q => q.z > .1 && Math.abs(q.x) < .7 && q.y < 1.4 }); p.paving(-1.3, 1.3, .5, 1.7, .3); post(p, -.95, -.2, 4, .5, .4); post(p, .95, -.2, 4, .5, .4); p.wall([-.75, -.5], [.75, -.5], () => 1.5, .3);
    p.lay(block(2.7, .3, 1.0), [0, 1.74, -.2], [0, .02, .02], { half: .25, split: .5 }).lay(block(1.7, .26, .8), [-.12, 2.03, -.22], [0, -.03, .03], { half: .3, split: .3 }).lay(block(.8, .24, .6), [-.1, 2.28, -.24], [0, .05, 0], { half: .5, split: 0 });
    plate(p, 1.12, 1.15, [0, .72, -.02], [-.12, 0, 0], { rows: 5, seed: 12, size: .07 }); p.lay(drum(.42, .32, 10), [.1, .14, 1.2], [0, 0, 0], { half: 0, split: 0, worn: .5 }); wet(p, { at: [.1, .315, 1.2], round: .29, half: [.29, .29], rim: .05, tones: [0x35606d, 0x4f8592, 0xa9cdd0] }); p.fallen([[-1.6, 1.0, .32], [1.8, .7, .36], [2.2, -.4, .24]]); p.flower = true; return [p]; } },
  // 8. A bread oven for everyone
  caps: { o: { leaves: DUSK, ...purple }, make() {
    const p = new Piece(-.2, -.2, FACE - .12, 11, { size: 1.15, ivy: .75, bare: q => q.z > .9 && q.y < 1.3 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.lay(block(.82, .42, .82), [-1.23 + i * .82, .16, -.82 + j * .82], [0, p.dice.either(0, .02), 0], { half: .1, split: .25, worn: .6 });
    const R = 1.15; for (let row = 0; row < 5; row++) { const f0 = row * .3, r = R * Math.cos(f0 + .12), n = Math.max(3, Math.round(r * 6.28 / .56)); for (let i = 0; i < n; i++) { const a = (i + row % 2 / 2) / n * 6.283, front = Math.abs(a > Math.PI ? a - 6.283 : a); if (row < 3 && front < .5) continue; if (row > 2 && a > 2 && a < 4.2) continue; p.lay(block(6.283 * r / n - .02, .37, .3), [Math.sin(a) * r, .5 + R * Math.sin(f0 + .13), Math.cos(a) * r - .1], [-f0 * .95, a, 0], { half: row > 2 ? .35 : .08, split: .15, worn: .8 }); } }
    p.lay(block(.3, .8, .4), [-.62, .74, .98], [0, 0, 0], { half: 0, split: 0 }).lay(block(.3, .8, .4), [.62, .74, .98], [0, 0, 0], { half: 0, split: 0 }).lay(block(1.7, .26, .46), [0, 1.26, .98], [0, 0, .01], { half: 0, split: .4 }); add(p, bare(part(new THREE.BoxGeometry(1.0, .8, .02), 0x2e2540)), [0, .76, .9]);
    plate(p, .98, 1.15, [2.05, .55, .85], [-.17, -.1, .03], { rows: 4, loaf: true, seed: 14 }); p.fallen([[-1.9, 1.2, .34], [-2.2, 0, .28], [.9, 1.7, .2]]); return [p]; } },
  // 9. A chimney without its house
  shelves: { open: [[.4, 1.6, 1.4], [2.6, 1.7, .8]], o: { leaves: DUSK, ...purple }, make() {
    const p = new Piece(-.3, -.4, FACE - .12, 17, { size: 1.1, ivy: .9, bare: q => q.z > .2 && q.y < 1.4 }); for (const x of [-.85, .85]) for (let i = 0; i < 3; i++) p.lay(block(.62, .44, .7), [x, .2 + i * .44, 0], [0, p.dice.either(0, .04), 0], { half: 0, split: .1, worn: .7 }); p.lay(block(2.5, .34, .86), [0, 1.5, .02], [0, 0, .01], { half: .12, split: .3 }); add(p, bare(part(new THREE.BoxGeometry(1.1, 1.2, .02), 0x2e2540)), [0, .7, -.05]);
    for (let r = 0; r < 5; r++) { const w = 1.5 - r * .12, y = 1.8 + r * .38; for (const s of [-1, 1]) if (!(r === 4 && s > 0)) p.lay(block(w / 2 - .01, .37, .74), [s * w / 4 + (r % 2 ? .06 : -.04), y, -.05], [0, p.dice.either(0, .03), 0], { half: r > 3 ? .9 : .15, split: .2 }); }
    p.wall([-3.0, .1], [-1.2, 0], t => .25 + t * .75, .42).paving(-.5, .6, .7, 1.4, .1); for (const [x, z, a] of [[-.25, .15, .5], [.2, .2, -.4]]) p.lay(drum(.09, .7, 7), [x, .2, z + .15], [1.57, a, 0], { half: 0, split: 0, worn: .4 });
    plate(p, 1.0, 1.1, [1.75, .52, .7], [-.19, -.12, -.04], { rows: 5, seed: 16 }); p.fallen([[2.4, -.3, .42], [-1.6, 1.1, .34], [-2.5, .9, .24], [1.0, 1.7, .22]]); return [p]; } },
  // 10. Steps to sit on, around the low stone Alodine spoke from
  puffs: { open: [[1.6, 1.5, .9], [2.9, 1.9, .8]], o: { leaves: DUSK, ...purple }, make() {
    const p = new Piece(0, .1, FACE - .06, 21, { size: 1.1, mound: .12, ivy: .6, bare: q => Math.hypot(q.x, q.z) < 1 }); [[1.75, .34], [2.35, .66], [2.95, .98]].forEach(([r, h], row) => { const n = 7 + row * 2; for (let i = 0; i < n; i++) { const a = 1.72 + (i + .5) / n * 2.85; if ((row === 2 && i < 3) || (row === 1 && i === 0)) continue; p.lay(block(2.85 * r / n - .015, h, .6), [Math.sin(a) * r, h / 2 - .04, Math.cos(a) * r], [0, a, 0], { half: i < 2 || i > n - 2 ? .7 : .14, split: .25, worn: .7 }); } });
    p.lay(drum(.95, .2, 14), [0, .07, .1], [0, 0, 0], { half: 0, split: .4, worn: .4 }); plate(p, 1.05, 1.3, [0, .82, .02], [-.14, 0, .01], { rows: 5, loaf: true, seed: 18, top: 'round' }); p.fallen([[1.8, .7, .42], [2.4, 1.2, .28], [-1.8, 1.0, .3]]); return [p]; } },
  // 11. A pit with a lid, and stones on the lid to keep it shut
  glow: { open: [[0, 2.4, 1.1], [2.7, 1.5, .7]], o: { leaves: DEEP, moss: TEAL, tint: [1, .9, 1.16] }, make() {
    const p = new Piece(0, -.2, FACE - .12, 13, { size: 1.15, mound: .12, ivy: .55, bare: q => q.z > .8 }); p.tower(1.62, () => .34, .4); p.lay(drum(1.5, .3, 12), [0, .46, 0], [0, .3, .015], { half: 0, split: 0, worn: .3 });
    p.lay(block(1.15, .62, .82), [-.35, .92, -.35], [.03, .4, .02], { half: .1, split: 0 }).lay(block(.8, .5, .7), [.68, .86, -.15], [0, -.3, .03], { half: .1, split: 0 }).lay(block(.75, .46, .62), [-.05, 1.44, -.38], [.02, .1, -.04], { half: .2, split: 0 });
    for (const [a, h] of [[1.9, 1.1], [2.75, 1.7], [3.6, 1.95], [4.4, 1.35]]) p.menhir(Math.sin(a) * 2.35, Math.cos(a) * 2.15, .55, h, a + Math.PI, [p.dice.either(0, .06), p.dice.either(0, .1)]);
    plate(p, 1.35, .95, [0, .5, 1.98], [-.55, 0, .01], { rows: 4, seed: 20 }); p.fallen([[1.9, 1.5, .34], [-1.9, 1.5, .26]]); return [p]; } },
  // 12. The gate where people were counted
  foot: { o: { leaves: FIR, high: true, mossy: 1.1 }, make() {
    const p = new Piece(-.2, 0, FACE - .16, 3, { size: 1.05, ivy: .7 }); for (const s of [-1, 1]) { p.lay(block(.9, .32, .92), [s * 1.42, .1, 0], [0, 0, 0], { half: .1, split: .3 }); post(p, s * 1.42, 0, s < 0 ? 6 : 5, .7, .42); }
    p.arch([5, 6, 7, 8, 9, 10], 0, 2.42, 0); p.wall([-3.1, 0], [-1.85, 0], t => .3 + t * 1.3, .5); p.lay(wedge(1.08, .56, .72, Math.PI / 11), [.4, .24, 1.25], [1.5, .6, .1], { half: .3 }).lay(wedge(1.08, .56, .72, Math.PI / 11), [-.7, .22, .95], [-1.5, 1.9, .1], { half: .3 }).paving(-.8, .9, -.5, .3, .15);
    plate(p, 1.0, 1.3, [2.45, .62, .55], [-.16, -.15, .03], { rows: 6, seed: 22, top: 'round' }); p.fallen([[1.8, 1.5, .3], [-2.3, .9, .32]]); return [p]; } },
  // 13. A shepherd's hut without a roof
  larch: { o: { leaves: GOLD, high: true, mossy: 1.1 }, make() {
    const p = new Piece(-.2, -.4, FACE - .2, 19, { size: 1.08, ivy: .7 }); p.wall([-1.9, -1.2], [1.7, -1.2], t => 1.9 - Math.abs(t - .35) * 1.6, .46).wall([-1.9, 1.1], [-1.9, -1.2], t => .8 + t * .9, .46).wall([1.7, -1.2], [1.7, 1.1], t => 1.15 - t * .7, .46).wall([-1.9, 1.1], [-.55, 1.1], t => .85 - t * .2, .46);
    p.lay(block(.95, .16, .55), [.15, .05, 1.15], [0, .03, 0], { half: 0, split: .4 }).lay(block(1.0, .36, .5), [-1.0, .15, -.6], [0, 0, 0], { half: .1, split: .1 }); plate(p, .95, 1.05, [1.3, .5, 1.75], [-.24, -.05, .05], { rows: 5, seed: 24, size: .075 }); p.fallen([[2.5, .3, .36], [-1.3, 1.9, .3], [2.4, 1.3, .24], [.3, -.2, .28]]); return [p]; } },
  // 14. The builders' stone at a bridge, with some words hacked out
  bridges: { o: { leaves: FIR, high: true, mossy: 1.1 }, make() {
    const p = new Piece(0, 0, FACE - .12, 23, { size: 1.1, ivy: .5, bare: q => Math.abs(q.x) < .9 && q.z > -.3 }); p.lay(block(2.3, .26, 1.1), [0, .08, 0], [0, 0, 0], { half: 0, split: .7, worn: .6 }).lay(block(1.75, .24, .75), [0, .3, -.05], [0, 0, 0], { half: 0, split: .2, worn: .5 }); plate(p, 1.5, 1.6, [0, 1.17, -.05], [-.07, 0, -.02], { rows: 6, seed: 26, t: .3, gone: [3, 4], top: 'round', size: .095 });
    post(p, -1.75, -.1, 3, .56, .42); p.lay(drum(.3, .34), [-1.75, 1.37, -.1], [0, 0, 0], { half: .3, split: 0 }); p.fallen([[-1.4, 1.1, .3], [1.3, 1.2, .24]]); return [p]; } },
  // 15. A bath with room for sixty
  springs: { o: { leaves: FIR, high: true, mossy: 1.2 }, make() {
    const p = new Piece(-.2, 0, FACE - .16, 25, { size: 1.08, ivy: .7 }); const rim = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = Math.atan2(z0 - z1, x1 - x0); p.lay(block(Math.hypot(x1 - x0, z1 - z0) / n - .01, .46, .44), [x0 + (x1 - x0) * t, .16, z0 + (z1 - z0) * t], [0, a, 0], { half: .1, split: .25, worn: .7 }); } };
    rim(-1.7, -1.1, 1.5, -1.1, 4); rim(-1.7, 1.1, 1.5, 1.1, 4); rim(-1.9, -1.3, -1.9, 1.3, 3); rim(1.7, -1.3, 1.7, 1.3, 3); wet(p, { at: [-.1, .25, 0], half: [1.65, 1.05], rim: .16, tones: [0x2f8f9f, 0x58bcc6, 0xb4e6e2] });
    col(p, -1.9, -1.75, 4, .27, .52); col(p, -.1, -1.75, 3, .27, .52, .03); col(p, 1.7, -1.75, 1, .27, .52); p.lay(block(2.1, .28, .6), [-1.0, 2.33, -1.75], [0, 0, -.13], { half: .3, split: .4 }); p.lay(drum(.27, 1.1), [2.6, .22, -.7], [1.571, .5, 0], { half: .2, split: .3 });
    plate(p, 1.15, 1.05, [-.5, .55, 1.75], [-.2, -.08, .02], { rows: 5, seed: 28 }); p.fallen([[-1.9, 1.9, .3], [2.6, .6, .28]]); return [p]; } },
  // 16. One long table without a head
  firs: { o: white, make() {
    const p = new Piece(-.1, -.2, FACE - .3, 27, { size: 1.08, ivy: -9 }); for (let i = 0; i < 4; i++) { const last = i === 3; p.lay(block(1.12, .2, 1.05), [-1.75 + i * 1.14 + (last ? .1 : 0), last ? .52 : .86, 0], [0, 0, last ? -.42 : 0], { half: last ? .6 : 0, split: 0, worn: .45 }); } for (const x of [-1.9, -.6, .7]) p.lay(block(.42, .8, .7), [x, .36, 0], [0, 0, 0], { half: 0, split: .1, worn: .6 });
    for (const z of [-1.15, 1.15]) for (let i = 0; i < 4; i++) { if (z > 0 && i === 2) continue; p.lay(block(1.0, .14, .4), [-1.75 + i * 1.12, .4, z], [0, p.dice.either(0, .05), i === 3 && z > 0 ? .3 : 0], { half: .15, split: .25, worn: .5 }).lay(block(.4, .36, .3), [-1.75 + i * 1.12, .14, z], [0, 0, 0], { half: 0, split: 0 }); }
    plate(p, 1.5, .86, [-.75, 1.0, .02], [-1.571, 0, 0], { rows: 3, loaf: true, seed: 30, t: .1 }); p.fallen([[2.6, .9, .36], [2.4, -.8, .28], [.5, 1.9, .22]]); return [p]; } },
  // 17. Stones that measured the ice, each year a taller one
  lake: { o: white, make() {
    const p = new Piece(-.1, 0, FACE - .22, 29, { size: 1.08, ivy: -9 }); p.lay(block(5.0, .2, 1.0), [0, .02, 0], [0, 0, 0], { half: 0, split: .9, worn: .5 }); [.62, .95, 1.4, 2.0].forEach((h, i) => { const x = -1.95 + i * 1.02; plate(p, .74, h, [x, h / 2 + .06, 0], [-.05, 0, p.dice.either(0, .04)], { rows: 1 + i, seed: 31 + i, t: .26, broke: .12, top: i % 2 ? 'worn' : 'round', size: .09 }); });
    p.lay(block(.74, .28, 2.3), [2.3, .2, .75], [.04, .5, .03], { half: .2, split: .8, worn: .7 }); p.fallen([[-2.3, 1.0, .28], [1.2, 1.4, .3], [.1, 1.1, .2]]); return [p]; } },
  // 18. The workshop of somebody who built Spirit Tech
  crystal: { o: { leaves: [0x3f6f7c, 0x52888c, 0x6aa39a], moss: [0x4a6d86, 0x6f94a6, 0x9fbcc6], tint: [.62, .68, .95], high: true }, make() {
    const p = new Piece(-.1, -.4, FACE - .16, 31, { size: 1.08, ivy: .4 }); p.lay(block(.85, 2.1, .8), [-1.75, .98, -.6], [0, .03, .02], { half: .1, split: .1 }).lay(block(.85, 2.05, .8), [.35, .95, -.6], [0, -.02, -.01], { half: .1, split: .1 }).lay(block(3.1, .5, .95), [-.75, 2.24, -.6], [0, .02, -.02], { half: .3, split: .4 }).lay(block(1.2, 1.3, .7), [1.45, .6, -.55], [0, .04, -.03], { half: .8, split: .2 }).lay(block(.7, .6, .7), [2.35, .22, -.5], [0, .2, 0], { half: .6, split: .1 }); p.lay(block(1.22, 1.6, .3), [-.7, .76, -.8], [0, 0, .02], { half: 0, split: 1, worn: .7 });
    p.lay(block(1.6, .2, .72), [-1.5, .72, 1.0], [0, .12, 0], { half: .15, split: .2, worn: .5 }).lay(block(.36, .66, .52), [-1.95, .3, 1.0], [0, .12, 0], { half: 0, split: 0 }).lay(block(.36, .66, .52), [-1.0, .3, .92], [0, .12, 0], { half: 0, split: 0 }).lay(drum(.2, .22), [-1.75, .93, 1.0], [0, 0, 0], { half: 0, split: 0 }).lay(drum(.13, .3), [-1.2, .97, .95], [0, 0, 0], { half: 0, split: 0 });
    plate(p, 1.15, 1.25, [1.1, .6, .75], [-.17, -.08, .02], { rows: 5, seed: 36, broke: .28 }); p.fallen([[2.2, .9, .38], [.2, 1.5, .26]]); return [p]; } },
  // 19. A row of stones that hold on to each other
  peaks: { o: white, make() {
    const p = new Piece(-.1, -.3, FACE - .2, 33, { size: 1.08, ivy: -9 }); const hs = [1.25, 1.55, 1.0, 1.6, 1.4, .8, 1.35]; hs.forEach((h, i) => { const x = -2.7 + i * .9; if (i === 5) { p.lay(block(.42, .3, 1.15), [x + .1, .14, .3], [0, .2, .05], { half: 0, split: .7 }); return; } p.lay(block(.46, h, .4), [x, h / 2 - .06, 0], [p.dice.either(0, .05), p.dice.either(0, .12), p.dice.either(0, .05)], { half: 0, split: 0, worn: 1.1 }); p.lay(block(.36, .32, .34), [x, h + .06, 0], [0, p.dice.either(0, .3), p.dice.either(0, .1)], { half: 0, split: 0, worn: 1.5 }); });
    for (const i of [0, 1, 2, 3]) { const a = hs[i] * .62, b = hs[i + 1] * .62; p.lay(block(.52, .16, .2), [-2.25 + i * .9, (a + b) / 2, .02], [0, 0, Math.atan2(b - a, .9)], { half: 0, split: 0, worn: .6 }); }
    plate(p, 1.35, 1.0, [-.4, .47, 1.35], [-.3, 0, .02], { rows: 5, seed: 38 }); p.fallen([[1.6, 1.1, .28], [2.6, .8, .22], [-2.3, 1.1, .26]]); return [p]; } },
};
