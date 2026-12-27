// The gate of the Singing Ravine, cut from the mountain by an old people and falling apart since: its wall, its lintel, its door and the two stones beside it have all broken.
import { add, jump, mat, MODE, r01, rr, shade, spot, T, un, V } from './engine.js';
import { TURN } from './kit.js';
import { strand } from './things.js';
import { block } from './oldstone.js';
import { broken, crackLine as cut, gem, line, moon, person as folk, ring as circle, spiral, spirit, sun, waves, zigzag } from './carve.js';
/** F: the middle of the door's foot. Everything here is measured from it: x to the right, y up, z toward the viewer. */
export function door(g, F) {
  const from = spot(); jump(700000, 500000); // numbers of its own, so that the rest of the ravine stays as it is
  const X = V(Math.cos(TURN), 0, -Math.sin(TURN)), Z = V(Math.sin(TURN), 0, Math.cos(TURN)), to = (x, y, z) => V(F.x + X.x * x + Z.x * z, y, F.z + X.z * x + Z.z * z), land = (x, z) => { const p = to(x, 0, z), [u, v] = un(p.x, p.z); return g.on(u, v).y; };
  const put = (x, y, z, size, o = {}) => { const p = to(x, y, z); block(p.x, p.y, p.z, size, TURN + (o.turn ?? 0), { hurt: 1.2, ...o }); };
  /** Where a piece stands: tip leans it back, lean to the left, turn turns it. */
  const face = (x, y, z, o = {}) => { const p = to(x, y, z); return mat(p.x, p.y, p.z, o.tip ?? 0, TURN + (o.turn ?? 0), o.lean ?? 0); };
  /** A piece that lies on its back, sunk into the ground on one side. */
  const down = (x, z, up, turn, o = {}) => { const p = to(x, land(x, z) + up, z); shade(p.x, p.z, o.r ?? 1, .5); return new T.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new T.Matrix4().makeRotationY(TURN + turn)).multiply(new T.Matrix4().makeRotationZ(o.lean ?? 0)).multiply(new T.Matrix4().makeRotationX(-Math.PI / 2 + (o.tip ?? .1))); };

  // the wall that it stands in: its right shoulder has come down, and a gap runs into it from above
  broken(face(0, -.1, -.25), 6.9, 5.3, 1.4, { cell: .034, moss: .55, wear: .5, chip: 1.5, cuts: [cut(3.6, 2.7, 1.3, 4.75, 1, 5), cut(1.6, 4.55, -3.6, 5.2, 1, 8), cut(-2.7, 5.5, -3.75, 3.9, 1, 2),
    (x, y) => Math.max(cut(.15, 5.6, .75, 3.7, -1, 12)(x, y), cut(1.25, 5.6, .72, 3.7, 1, 14)(x, y)), (x, y) => Math.max(-1.36 - x, cut(1.42, 0, 1.3, 3.2, -1, 71)(x, y), cut(-1.5, 3.05, 1.5, 3.2, 1, 73)(x, y))],
    art: (c, w, h) => { for (let i = 0; i < 9; i++) { const x = (i - 4) * .64; if (i % 2) gem(c, x, 4.0, .5); else folk(c, x, 3.98, .46); } line(c, -2.95, 3.88, 2.4, 3.88); line(c, -2.95, 4.68, .3, 4.68); },
    cracks: [[.72, 3.95, -1.9, 1.2, .1], [-1.9, 4.9, -1.3, 2.4, .08], [2.5, 3.5, -2.0, 2.2, .09], [-3.3, 2.6, -.3, 1.4, .06], [-2.6, 1.6, -1.8, 1.5, .06], [3.2, 1.6, 2.6, 1.0, .05]], spalls: [[-1.0, 4.45, .26, .1], [2.0, 3.9, .4, .14], [-3.0, 2.9, .5, .13], [2.9, 1.2, .55, .12]] });
  { const p = to(0, 1.5, -.5); add(new T.BoxGeometry(2.95, 3.4, .1), mat(p.x, p.y, p.z, 0, TURN), '#2c3158', { mode: MODE.solid, line: 0 }); }

  // two posts: the left one still carries, the right one has snapped
  const post = (s, o) => broken(face(s * 1.95, -.05, .36, o), .98, 3.12, .84, { moss: .3, wear: .5, art: (c, w, h) => { zigzag(c, -.24, .24, 2.75, 2, .1); gem(c, 0, 1.98, .55); spiral(c, 0, 1.55, .2, s); gem(c, 0, .62, .5); }, ...o });
  post(-1, { lean: .025, cracks: [[-.45, 2.5, -.7, 1.3, .07], [.4, 1.2, -2.6, 1.1, .07]], spalls: [[.42, .6, .34, .16], [-.4, 1.7, .26, .13]], cuts: [cut(.5, 2.4, .32, 3.2, 1, 4)] });
  post(1, { lean: -.05, cuts: [cut(.6, 1.25, -.6, 1.95, 1, 21)], cracks: [[.1, 1.6, -1.8, 1.4, .08], [-.45, .8, -.3, .7, .05]], spalls: [[.35, .5, .34, .15]] });
  put(-1.98, .14, .12, [.64, .2, .58], { turn: .03, rz: .04, broken: true }); put(2.02, .08, .16, [.62, .2, .56], { turn: -.09, rz: -.09, rx: .06 }); put(-1.96, 3.16, .02, [.62, .17, .5], { rz: -.03, turn: -.05, moss: 0 });

  // the lintel broke in two. One half hangs on the left post, the other has slid down over the stump of the right one
  const beam = (m, o) => broken(m, 5.5, .72, 1.0, { moss: .5, wear: .5, art: (c, w) => { zigzag(c, -2.35, 2.35, .2, 20, .28); line(c, -2.4, .1, 2.4, .1); }, ...o });
  beam(face(.02, 3.24, .5, { lean: -.055 }), { cuts: [cut(.05, -.1, .5, .9, 1, 31), cut(-2.45, .9, -2.9, .2, 1, 6)], cracks: [[-1.3, .72, -1.4, .8, .08], [-.4, 0, 1.3, .7, .06]], spalls: [[-1.9, .1, .22, .14], [-.1, .35, .26, .12]] });
  beam(face(1.05, 2.42, .98, { lean: -.82, tip: -.06, turn: -.1 }), { cuts: [cut(.05, -.1, .5, .9, -1, 31), cut(2.3, 0, 2.55, .9, 1, 9)], cracks: [[1.5, .72, -1.7, .75, .08]], spalls: [[1.1, .1, .2, .12]] });

  // the door: the left leaf still stands, cracked through. The right one has sunk and lost its corner
  const leaves = (c, w, h) => { c.lineWidth = .06; for (const s of [-1, 1]) line(c, s * .03, .02, s * .03, 3.02); c.lineWidth = .075; circle(c, 0, 1.93, .92); circle(c, 0, 1.93, .8); spirit(c, 0, 1.96, .62); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, k = i % 2 ? 1.1 : 1.2; line(c, Math.cos(a) * .98, 1.93 + Math.sin(a) * .98, Math.cos(a) * k, 1.93 + Math.sin(a) * k); } for (const s of [-1, 1]) { folk(c, s * .42, .2, .62); folk(c, s * .98, .2, .5); gem(c, s * 1.22, 2.54, .3); } waves(c, -1.28, 1.28, .1, 9, .035); }, leaf = (m, o) => broken(m, 2.9, 3.04, .3, { cell: .018, deep: .085, dark: .62, wear: .34, moss: .2, art: leaves, ...o }), corner = [.3, 3.2, 1.55, 1.35];
  leaf(face(0, 0, -.1, { lean: .012, tip: -.02 }), { x1: -.012, cuts: [cut(-.35, -.1, .1, .42, 1, 17)], cracks: [[-1.4, 1.35, .5, 1.6, .085], [-.5, 3.0, -1.7, 1.0, .06], [-.9, .1, 1.3, .9, .06]], spalls: [[-1.25, .55, .3, .1], [-.85, 2.75, .24, .09]] });
  leaf(face(.05, -.12, -.02, { lean: -.045, tip: .05, turn: -.05 }), { x0: .012, cuts: [cut(...corner, -1, 41)], cracks: [[.05, 1.1, .1, 1.5, .085], [.75, 2.3, -1.6, 1.3, .07]], spalls: [[1.2, .35, .28, .1]] });
  leaf(down(1.3, 2.75, .2, .62, { tip: .08, lean: .1, r: 1.0 }).multiply(mat(-.95, -2.4, 0)), { x0: .012, cuts: [cut(...corner, 1, 41)], cracks: [[.9, 3.0, -1.2, 1.0, .06]] });

  // steps that have sunk, slid and split
  for (const [x, y, z, w, d, turn, rx, rz, q] of [[-1.45, .06, .92, .68, .36, .05, .05, .07, 1], [-.02, .02, .86, .72, .38, -.03, .10, -.05, 0], [1.02, -.03, 1.0, .3, .34, .16, -.1, .16, 1], [-1.6, -.06, 1.62, .5, .34, .16, .12, -.08, 1], [-.55, -.05, 1.52, .42, .36, -.1, -.06, .08, 0], [.42, -.09, 1.66, .4, .33, .12, .14, -.13, 1]]) put(x, y, z, [w, .16, d], { turn, rx, rz, broken: !!q, moss: r01() < .3 ? .2 : 0, crack: 0 });

  // the two that keep watch: the left one has lost its head, the right one is split and about to fall
  const watch = (m, h, draw, o) => broken(m, 1.5, h, .75, { moss: .35, wear: .4, art: draw, ...o }), lit = (c, w, h) => { sun(c, 0, h * .84, .24, 12); folk(c, 0, h * .4, 1.2); zigzag(c, -.5, .5, .35, 5, .16); c.strokeRect(-.6, .18, 1.2, h - .36); }, dim = (c, w, h) => { moon(c, 0, h * .84, .2); folk(c, 0, h * .36, .98); waves(c, -.5, .5, .34, 3, .06); c.strokeRect(-.6, .16, 1.2, h - .32); };
  const snap = [-.9, 2.15, .9, 2.95]; g.taken.push([...un(to(-3.9, 0, 1).x, to(-3.9, 0, 1).z), 1.1], [...un(to(3.9, 0, 1).x, to(3.9, 0, 1).z), 1.1]);
  watch(face(-3.9, -.15, 1.35, { turn: .08, lean: .06, tip: -.03 }), 3.9, lit, { cuts: [cut(...snap, -1, 51)], cracks: [[.7, 1.9, -2.5, 1.7, .08], [-.7, .9, -.5, .9, .06]], spalls: [[.62, .5, .36, .16], [-.66, 1.6, .28, .13]] });
  watch(down(-3.55, 3.5, .34, .42, { tip: .05, lean: .13, r: 1.2 }).multiply(mat(0, -2.75, 0)), 3.9, lit, { cuts: [cut(...snap, 1, 51), cut(.45, 4.1, .95, 3.4, -1, 5)], cracks: [[-.6, 3.5, -.6, .9, .06]], moss: 0 });
  const rift = [.1, 3.1, .5, -.2]; watch(face(3.95, -.2, 1.35, { turn: -.12, lean: -.13, tip: .05 }), 2.95, dim, { cuts: [cut(...rift, -1, 61), cut(-.9, 2.35, -.2, 3.1, -1, 7)], cracks: [[-.7, 1.5, .1, 1.3, .08], [-.2, .9, -1.5, .7, .05]], spalls: [[-.6, .5, .3, .14]] });
  watch(face(4.22, -.5, 1.5, { turn: -.3, lean: -.3, tip: .1 }), 2.95, dim, { cuts: [cut(...rift, 1, 61), cut(.9, 2.1, 0, 2.6, 1, 3)], spalls: [[.6, 1.2, .3, .12]] });
  for (const [x, z, r] of [[-3.9, 1, 1], [3.9, 1, 1], [0, .6, 1.6], [2.4, .8, 1.2], [-2, .5, 1]]) { const p = to(x, 0, z); shade(p.x, p.z, r, .5); }

  // what came down with them
  for (const [x, z, k] of [[2.75, 1.5, .44], [3.0, 2.2, .3], [2.25, 1.9, .24], [1.75, 1.45, .3], [2.0, 2.45, .17], [2.62, 2.7, .13], [1.5, 2.05, .13], [2.95, .55, .5], [2.85, .5, .34], [-2.85, .75, .36], [-2.55, 1.35, .2], [-3.0, 1.75, .13], [-2.3, 1.95, .11], [-2.5, 2.7, .22], [-4.75, 2.5, .28], [-4.9, 3.1, .15], [-4.6, 4.0, .13], [4.9, 2.4, .3], [4.6, 2.9, .16], [3.9, 2.6, .2], [.2, 2.35, .12], [-.75, 2.4, .09], [1.75, 3.9, .14], [-.4, 3.0, .1], [1.0, .45, .3], [.72, .5, .17]]) { const y = land(x, z), p = to(x, y, z); block(p.x, y + k * .32, p.z, [k * rr(.8, 1.2), k * rr(.5, .85), k * rr(.75, 1.1)], rr(0, 6), { rx: rr(-.45, .45), rz: rr(-.45, .45), hurt: 1.3, broken: r01() < .6, moss: r01() < .35 ? .25 : 0 }); shade(p.x, p.z, k * 1.8, .5); }
  // and what has begun to grow over it
  const GREEN = ['#2e5560', '#3f7476', '#5f978d', '#8fbda6']; for (const [x, y, z, n, w, l] of [[-2.35, 3.95, .52, 7, .5, .9], [-.5, 3.74, .54, 4, .3, .5], [-3.0, 5.0, -.2, 9, .45, 1.3], [1.75, 4.45, -.2, 5, .35, .8]]) for (let i = 0; i < n; i++) strand(to(x + rr(-w, w), y + rr(-.05, .05), z + .04), l * rr(.45, 1.1), GREEN, { size: .24, wide: .42 });
  jump(...from);
}
