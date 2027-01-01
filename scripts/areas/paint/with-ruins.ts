// @ts-nocheck
// The eight areas again, each with one or two old ruins that its own plants have grown over.
import { AREAS, little, shelf, DOME } from './areas';
import { THREE, V, bare, join, part, mat, seeded, Batch } from './kit';
import { Piece, place, bloom, grow, tabletStones, block, drum, wedge } from './ruins';
const IVY = [0x3a8152, 0x4f9450, 0x67a457], DUSK = [0x7a3f86, 0xa14a8e, 0x5a4694], TEAL = [0x2c5170, 0x3f7a90, 0x5fa3ab], TEALS = [0x2f6f80, 0x3f9490, 0x64b8a4];
const lean = (b, x, z, n, r, h, tilt = 0, way = 1) => { for (let i = 0; i < n; i++) b.lay(drum(r, h), [x + way * tilt * (i * h + h / 2), .16 + h / 2 + i * h, z], [0, b.dice.between(0, 6), -way * tilt], { half: i === n - 1 ? .9 : .15, split: .15, worn: .6 }); };

const hump = x => 1.12 * (1 - (x / 4.4) ** 2);
/** A little old bridge that still stands: a hump of slabs on one arch. Its sides are what is left of a low wall. */
function bridge(turn, seed) { return (A, make) => {
  const g = new Piece(0, 0, turn, seed, { ivy: .95, wet: true, hang: [[30, .2, [[-2.3, .75, 1.2], [-2.25, .4, 1.22], [-2.35, .1, 1.24]]], [22, .16, [[1.9, .8, 1.2], [2, .45, 1.22], [1.95, .15, 1.24]]]] });
  for (const z of [-.92, .92]) { g.arch([1, 2, 3, 4, 5, 6, 7, 8, 9], 0, -1.42, z, 1.98, .5, 11, .42); for (const s of [-1, 1]) g.wall(s < 0 ? [-4, z] : [1.72, z], s < 0 ? [-1.72, z] : [4, z], t => hump(s < 0 ? -4 + t * 2.28 : 1.72 + t * 2.28) - .12, .44); }
  for (let i = 0; i < 12; i++) { const x = -4.02 + i * .73; g.lay(block(.71, .2, g.dice.between(2.1, 2.34)), [x, hump(x) - .1, g.dice.either(0, .05)], [g.dice.either(0, .02), g.dice.either(0, .03), Math.atan(-2 * 1.12 * x / 19.36)], { half: 0, split: .35, worn: .8 }); }
  for (let i = 0; i < 23; i++) { const x = -3.9 + i * .355; g.lay(block(.5, .16, 1.9), [x, hump(x) - .27, 0], [0, 0, Math.atan(-2 * 1.12 * x / 19.36)], { half: 0, split: 0 }); }
  // What is left of its low walls: most of the far one, and only a few stones of the near one.
  for (const [x, z, h] of [[-3.3, -1, .5], [-2.62, -1, .5], [-1.95, -1, .42], [-1.3, -1, .3], [1.5, -1, .34], [2.2, -1, .5], [2.9, -1, .5], [3.55, -1, .42], [-3.5, 1, .42], [-2.9, 1, .26], [3.3, 1, .3]]) g.lay(block(.66, h, .36), [x, hump(x) + h / 2 - .06, z], [0, g.dice.either(0, .05), Math.atan(-2 * 1.12 * x / 19.36)], { half: .55, split: .3, worn: .8 });
  g.fallen([[-1.2, 1.75, .4], [2.5, 1.8, .34], [3.7, 1.5, .28]]);
  return place(A, [g], make, { leaves: IVY, mossy: 1.4, dress: () => null, more: (A, [g]) => { grow(A, g, bloom(0xfaf4e6), g.tops(9, .4, 2, .6, .9).filter(p => true), .11); } }); }; }
/** A higher bridge on one round arch, which a canoe fits under. The same numbers are in rules/brook.ts. */
const LONG = 6.6, HIGH = 2.3, rise = x => HIGH * (1 - (x / LONG) ** 2), tip = x => Math.atan(-2 * HIGH * x / LONG ** 2);
function arched(turn, seed) { return (A, make) => {
  const g = new Piece(0, 0, turn, seed, { ivy: .95, wet: true, hang: [[30, .2, [[-2.9, 1.5, 1.2], [-2.85, 1, 1.22], [-2.95, .5, 1.24]]], [22, .16, [[2.6, 1.6, 1.2], [2.7, 1.2, 1.22], [2.65, .8, 1.24]]]] }), q = g.dice;
  for (const z of [-.92, .92]) { g.arch([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 0, -.32, z, 2.06, .5, 13, .42); for (const s of [-1, 1]) g.wall(s < 0 ? [-6.1, z] : [1.9, z], s < 0 ? [-1.9, z] : [6.1, z], t => { const x = s < 0 ? -6.1 + t * 4.2 : 1.9 + t * 4.2, a = Math.abs(x); return rise(x) - .12 - (a < 2.3 ? .9 : 0); }, .44); }
  // The round roof over the water, from one side to the other.
  for (let i = 0; i < 13; i++) { const a = (i + .5) / 13 * Math.PI; g.lay(block(.52, .3, 1.5), [Math.cos(a) * 2.24, -.32 + Math.sin(a) * 2.24, 0], [0, 0, a - Math.PI / 2], { half: 0, split: 0 }); }
  const n = Math.round(LONG * 2 / .73); for (let i = 0; i < n; i++) { const x = -LONG + .4 + i * (LONG * 2 - .8) / (n - 1); g.lay(block(.76, .2, q.between(2.1, 2.34)), [x, rise(x) - .1, q.either(0, .05)], [q.either(0, .02), q.either(0, .03), tip(x)], { half: 0, split: .3, worn: .8 }); }
  for (let i = 0; i < 35; i++) { const x = -6.1 + i * .359; g.lay(block(.52, .16, 1.9), [x, rise(x) - .27, 0], [0, 0, tip(x)], { half: 0, split: 0 }); }
  // Its low walls: the far one is nearly whole, and the near one has gaps.
  for (const z of [-1, 1]) for (let i = 0; i < 17; i++) { const x = -5.6 + i * .7; if (z > 0 ? q.chance(.42) : q.chance(.14)) continue; const h = q.between(.3, z > 0 ? .4 : .5); g.lay(block(.66, h, .36), [x, rise(x) + h / 2 - .06, z], [0, q.either(0, .05), tip(x)], { half: .5, split: .3, worn: .8 }); }
  g.fallen([[-3.2, 1.75, .4], [3.9, 1.7, .34], [5.2, 1.5, .28]]);
  return place(A, [g], make, { leaves: IVY, mossy: 1.4, dress: () => null, more: (A, [g]) => { grow(A, g, bloom(0xfaf4e6), g.tops(12, .4, 2, .6, .9), .11); } }); }; }
/** The same bridge over the deep river, whose sides are cliffs. Its one wide arch rests on both of them, below the ground that people walk on, and its last slabs lie in the ground.
 *  left, right: how far from its middle the land begins, at its middle line and how much further for each tile toward the viewer. They are those of the land, see `Coast.land`. */
export const OVER = { gorge1: [.733, 6, [-6.47, .96], [5.63, .7]], gorge2: [1.518, 12, [-6.85, .12], [3.8, .25]], gorge3: [2.304, 21, [-5.6, -.12], [4.8, -.04]] };
const SPRING = -1.9, CROWN = 1.4, END = 7.5;
function over(turn, seed, left, right) { return (A, make) => {
  const g = new Piece(0, 0, turn, seed, { ivy: .95, wet: true, below: 2.4 }), q = g.dice, flat = x => Math.max(rise(x), .11), lean = x => Math.abs(x) > 6.25 ? -Math.sign(x) * .1 : tip(x);
  /** The underside of the arch, for a slice of the bridge. */
  const arch = z => { const a = left[0] + left[1] * z, b = right[0] + right[1] * z, m = (a + b) / 2, half = (b - a) / 2; return { a, b, under: x => { const t = (x - m) / half; return Math.abs(t) >= 1 ? -99 : Math.min(SPRING + (CROWN - SPRING) * Math.sqrt(1 - t * t), rise(x) - .86); } }; };
  /** Spots along it, evenly apart. */
  const along = ({ a, b, under }, wide) => { const points = Array.from({ length: 401 }, (_, i) => { const x = (a + b) / 2 - (b - a) / 2 * Math.cos(i / 400 * Math.PI) * .9999; return [x, under(x)]; }), run = [0]; for (let i = 1; i < points.length; i++) run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const all = run.at(-1), n = Math.round(all / wide), at = d => { const i = Math.max(1, run.findIndex(r => r >= d)), t = (d - run[i - 1]) / (run[i] - run[i - 1] || 1); return points[i].map((v, k) => points[i - 1][k] + (v - points[i - 1][k]) * t); };
    return Array.from({ length: n }, (_, i) => { const d = (i + .5) * all / n, [x, y] = at(d), [x0, y0] = at(Math.max(0, d - .15)), [x1, y1] = at(Math.min(all - 1e-6, d + .15)); return { x, y, way: Math.atan2(y1 - y0, x1 - x0), wide: all / n }; }); };
  for (const z of [-.92, .92]) { const face = arch(z);
    for (const { x, y, way, wide } of along(face, .5)) g.lay(block(wide * 1.04, .42, .5), [x - Math.sin(way) * .21, y + Math.cos(way) * .21, z], [0, 0, way], { half: .3, split: .15 });
    // Courses of stone between the arch and the floor.
    for (let row = 0; row < 14; row++) { const y = SPRING + row * .32; for (let x = -6.2 + (row % 2) * .3; x < 6.2;) { const long = .6 * q.between(.8, 1.2), m = x + long / 2, fits = [x + .08, m, x + long - .08].every(t => y + .14 < rise(t) - .1 && y - .1 > face.under(t) + .2); x += long; if (!fits || (y < -.5 && (m < face.a - .5 || m > face.b + .5))) continue; g.lay(block(long - .012, .31, .44), [m, y, z + q.between(-.04, .04)], [q.either(0, .03), q.either(0, .045), q.either(0, .025)], { half: .36, split: .26 }); } } }
  // Its underside, from one side to the other, in slices because the cliffs run at a slant to some.
  for (const z of [-.5, 0, .5]) for (const { x, y, way, wide } of along(arch(z), .55)) g.lay(block(wide * 1.06, .3, .52), [x - Math.sin(way) * .17, y + Math.cos(way) * .17, z], [0, 0, way], { half: 0, split: 0 });
  const n = Math.round(END * 2 / .67); for (let i = 0; i < n; i++) { const x = -END + .38 + i * (END * 2 - .76) / (n - 1); g.lay(block(.76, .2, q.between(2.1, 2.34)), [x, flat(x) - .1, q.either(0, .05)], [q.either(0, .02), q.either(0, .03), lean(x)], { half: 0, split: i < 3 || i > n - 4 ? 0 : .3, worn: .8 }); }
  for (let i = 0; i < 35; i++) { const x = -6.1 + i * .359; g.lay(block(.52, .16, 1.9), [x, rise(x) - .27, 0], [0, 0, tip(x)], { half: 0, split: 0 }); }
  for (const z of [-1, 1]) for (let i = 0; i < 18; i++) { const x = -5.95 + i * .7; if (i > 0 && i < 17 && (z > 0 ? q.chance(.42) : q.chance(.14))) continue; const h = q.between(.3, z > 0 ? .4 : .5); g.lay(block(.66, h, .36), [x, rise(x) + h / 2 - .06, z], [0, q.either(0, .05), tip(x)], { half: .5, split: .3, worn: .8 }); }
  return place(A, [g], make, { leaves: IVY, mossy: 1.4, dress: () => null, more: (A, [g]) => { grow(A, g, bloom(0xfaf4e6), g.tops(12, .4, 2, .6, .9), .11); } }); }; }
/** A flat stone to step on, sunk into the bed of the brook. */
function stepping(n) { return (A, make) => {
  const g = new Piece(0, 0, .733 + n * 2.1, 40 + n, { ivy: .001, wet: true }), q = g.dice, sides = 7 + n % 2, ring = Array.from({ length: sides }, (_, i) => { const a = (i + q.either(0, .28)) / sides * 6.283, r = q.between(.5, .62); return new THREE.Vector2(Math.cos(a) * r * 1.1, Math.sin(a) * r * .92); });
  g.lay(new THREE.ExtrudeGeometry(new THREE.Shape(ring), { depth: .5, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -.25, 0), [0, -.05, 0], [q.either(0, .03), 0, q.either(0, .03)], { half: 0, split: 0, worn: 1 });
  return place(A, [g], make, { leaves: IVY, mossy: n === 2 ? 1.5 : 1, dress: () => null, more: () => {} }); }; }
export const RUINS = {
  ...Object.fromEntries(Object.entries(OVER).map(([key, own]) => [key, over(...own)])),
  arch1: arched(.733, 6), arch2: arched(1.518, 12), arch3: arched(2.304, 21), arch4: arched(3.089, 9),
  bridges: bridge(.733, 6), bridges2: bridge(1.518, 12), step1: stepping(1), step2: stepping(2), step3: stepping(3), step4: stepping(4),
  // A gate that nobody goes through any more
  giants(A, make) {
    const g = new Piece(5.6, 5, .12, 3, { size: 1.3, ivy: 1.4, hang: [[46, .2, [[-1.2, 3.1, .42], [-1.1, 2.6, .42], [-1.2, 2, .42], [-1.05, 1.5, .42]]], [34, .16, [[.5, 3.5, .42], [.6, 3, .42], [.5, 2.55, .42]]]] });
    g.wall([-4.4, 0], [-1.8, 0], t => .4 + t * 1.6 + Math.sin((1 - t) * 9) * .2).wall([1.8, 0], [2.5, 0], t => 1.7 - t * 1.1);
    for (const s of [-1, 1]) { g.lay(block(.92, .36, .98), [s * 1.45, .13, 0], [0, 0, 0], { half: .1, split: .3 }, .5); for (let i = 0; i < 4; i++) g.lay(block(.74 - (i % 2) * .06, .42, .78), [s * 1.45, .52 + i * .43, 0], [0, g.dice.either(0, .06), 0], { half: .25, split: .3 }); g.lay(block(.98, .2, .98), [s * 1.45, 2.13, 0], [0, 0, 0], { half: .3, split: .2 }, .5); }
    g.arch([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0, 2.24, -.36 + .36).heap(-3.2, 1, .7, .35, 12).fallen([[2.6, 1.1, .5], [1.9, 1.5, .3], [-1.9, 1.3, .36]]).paving(-1, 1, .7, 2.4, .2);
    const f = new Piece(-4.2, 8, .7, 8, { size: 1.3, ivy: .9 }); f.lay(drum(.5, 1.5), [0, .36, 0], [1.571, .5, 0], { half: .3, split: .5 }).fallen([[1.3, .4, .5], [-1.1, .6, .4], [.7, -.8, .34]]);
    const o = shelf(0xa8593a, 0xd9874a, 0xf0b56a, 0xfbe6c0);
    return place(A, [g, f], make, { leaves: IVY, mossy: 1.35, lift: -.05, dress: (r, u, roll, d, n) => (roll < .42 ? [n > .5 ? 'fern' : 'broad', 0] : null), more: (A, [g]) => { grow(A, g, bloom(0xaec4f2, 0xf6e6a0), g.tops(12, .4, 2, .7), .13); grow(A, g, o, g.tops(5, .8, 7, .7, .8), .2, .2); } }); },
  // A small ring of standing stones
  birches(A, make) {
    const g = new Piece(2.4, -1.5, .2, 5, { size: 1.25, ivy: .8 }); g.menhir(-2.1, -.5, .95, 2.3, .5, [0, .07]).menhir(-.6, -1.7, 1.05, 2.9, .1).menhir(1.2, -1.5, .95, 2.2, -.3, [0, -.13]).menhir(-1.7, 1.2, .7, 1.1, .9, [.06, .1]);
    g.lay(block(.85, .5, 2.1), [1.9, .2, .8], [.05, .7, .06], { half: .3, split: .8 }).fallen([[.2, 1.5, .34], [2.6, -.4, .3], [-.5, .9, .26]]);
    const f = new Piece(-7.9, 2.5, .1, 9, { size: 1.3, ivy: .7 }); f.menhir(0, 0, .85, 1.7, .2, [0, .16]).fallen([[1, .4, .42], [-.8, .5, .3]]);
    return place(A, [g, f], make, { leaves: IVY, dress: (r, u, roll, d, n) => (roll < .6 && n > .36 ? ['lupin', 0] : roll < .4 ? [n > .25 ? 'daisy' : 'fern', 0] : null), more: (A, [g, f]) => { grow(A, g, bloom(0x8d7be6, 0xf6e6a0), g.tops(16, .3, 2, .55), .12); grow(A, f, bloom(0xfaf4e6), f.tops(7, .25, 3, .5), .11); } }); },
  // What is left of a round tower, with flowers inside
  flowers(A, make) {
    const g = new Piece(3.6, -1.1, .1, 7, { size: 1.25, ivy: 1.5, hang: [[40, .2, [[-1.5, 2.6, -1], [-1.5, 2, -.95], [-1.4, 1.5, -.95]]]] }); g.tower(2.1, a => { const b = Math.abs(a); return b < .5 ? 0 : .5 + 1.1 * (b - .5) + (a < 0 ? .75 : -.1) + .35 * Math.sin(a * 5); }).fallen([[.3, 2.7, .5], [-1.2, 2.8, .36], [2.7, 1.6, .46], [1.4, 2.6, .28]]).paving(-1, 1, -.6, 1.4, .3);
    const f = new Piece(-8, 3.4, .3, 4, { size: 1.4, ivy: 1.3 }); f.wall([-1.1, 0], [1.1, 0], t => 1.3 - t * .9).fallen([[1.5, .5, .4], [-.3, .8, .34]]);
    return place(A, [g, f], make, { leaves: IVY, gone: [[2.8, .4, .5]], dress: (r, u, roll, d, n) => (roll < .5 ? [n > .55 ? 'poppy' : n > .4 ? 'daisy' : n > .28 ? 'foxglove' : 'broad', 0] : null), more: (A, ps) => { for (const g of ps) { grow(A, g, bloom(0xf07fa8, 0xf6e6a0, 7, .7), g.tops(12, .4, 2, .3), .22, .9); grow(A, g, bloom(0xfaf4e6, 0xf2b63d, 11, .4), g.tops(8, .5, 9, .3), .24, .9); grow(A, g, bloom(0xec6a4e, 0x4e4a6a, 5, 1), g.tops(6, .6, 4, .3), .2, .9); } } }); },
  // An old bridge whose middle fell into the water
  brook(A, make) {
    const g = new Piece(-1.7, -2.75, .733, 6, { ivy: 1.1, wet: true, hang: [[34, .18, [[-1.75, 1.7, .95], [-1.7, 1.2, 1], [-1.8, .7, 1]]]] }), near = 1.95;
    g.arch([6, 7, 8], 0, -.35, .8, near, 1.6, 9, .5).arch([0, 1], 0, -.35, .8, near, 1.6, 9, .5);
    for (const s of [-1, 1]) for (const z of [-.62, .62]) g.wall([s < 0 ? -4 : 2.45, z], [s < 0 ? -2.45 : 3.8, z], t => (s < 0 ? 1.1 + t * .5 : 1.25 - t * .6), .5);
    for (let i = 0; i < 4; i++) g.lay(block(.7, .16, 1.75), [-3.7 + i * .66, 1.1 + i * .18, 0], [0, 0, .24], { half: .15, split: .5 });
    g.lay(wedge(near, .5, .8, Math.PI / 9), [.35, -.2, .9], [1.5, .6, .1], { half: .3 }).lay(wedge(near, .5, .8, Math.PI / 9), [-.1, -.2, -.6], [-1.5, 1.9, .1], { half: .3 }).fallen([[-.7, 1.7, .45]]);
    const f = new Piece(7.4, 6.8, .4, 9, { size: 1.4, ivy: .9 }); f.wall([-1, 0], [1, 0], t => .5 + t * .8).fallen([[-1.5, .5, .42], [.2, .9, .32]]);
    return place(A, [g, f], make, { leaves: IVY, mossy: 1.4, dress: (r, u, roll, d, n) => (roll < .4 ? [n > .55 ? 'reed' : n > .4 ? 'iris' : 'fern', 0] : null), more: (A, [g, f]) => { grow(A, g, bloom(0xfaf4e6), g.tops(12, .35, 2, .6, .7), .12); grow(A, f, bloom(0xfaf4e6), f.tops(6, .3, 2, .6), .12); } }); },
  // Columns of a hall, one of them fallen
  caps(A, make) {
    const g = new Piece(2.3, -1.6, .3, 11, { size: 1.55, ivy: .9 }); for (const [x, z, n, t, w] of [[-1.9, -.7, 4, 0, 1], [.1, -1, 2, .05, 1]]) { g.lay(block(1.25, .3, 1.25), [x, .1, z], [0, 0, 0], { half: .15, split: .3 }); lean(g, x, z, n, .44, .62, t, w); }
    g.lay(drum(.44, 1.25), [1.9, .34, .35], [1.571, 1.2, 0], { half: .1, split: .3 }).lay(drum(.44, .7), [3.15, .32, .75], [1.571, 1.35, .1], { half: .6, split: .1 }).lay(block(1.1, .34, 1.1), [.75, .2, .75], [.3, .7, .1], { half: .5, split: .3 }).fallen([[-.8, .8, .32], [2.6, -.6, .3]]).paving(-1.4, .6, -.1, 1.1, .35);
    const f = new Piece(-3, 7.2, .2, 14, { size: 1.4, ivy: .8 }); f.lay(block(1.15, .3, 1.15), [0, .1, 0]); lean(f, 0, 0, 2, .42, .55, .1, -1); f.fallen([[1.1, .4, .4], [-.9, .6, .3]]);
    return place(A, [g, f], make, { leaves: DUSK, moss: TEAL, tint: [1, .9, 1.16], dress: (r, u, roll, d, n) => (roll < .45 ? [n > .5 ? 'dusktuft' : n > .34 ? 'snowbell' : 'duskfern', 0] : null), more: (A, ps) => { for (const g of ps) { grow(A, g, little(0xd4587a, 0xf8dccb, 71, DOME(.7), { wavy: .03, flat: .14, big: .13, spots: 24 }), g.tops(6, .4, 2, .75), .3, .3); grow(A, g, little(0x54a5a6, 0xd9fbf0, 72, DOME(.7), { wavy: .03, spots: 0 }), g.tops(5, .4, 8, .75), .24, .3); } } }); },
  // A stone with a sign that still shines
  glow(A, make) {
    const g = new Piece(-.5, -1.5, .45, 13, { size: 1.45, ivy: .7, bare: p => Math.abs(p.x) < 1.3 && p.y > .6 && p.z > -.7 && p.z < 1.5 }), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.16, 0, 0)); g.extra = tabletStones(V(0, .4, 0), q);
    g.lay(block(2.7, .2, 1.95), [0, .06, .05], [.01, 0, -.015], { half: 0, split: 1, worn: .35 }).lay(block(1.98, .32, .98), [0, .28, -.12], [0, 0, .01], { half: 0, split: 0, worn: .4 }).menhir(-2.6, -.6, .8, 2, .5, [0, .1]).menhir(2.5, -.8, .8, 1.5, -.4, [0, -.12]).fallen([[1.9, .9, .4], [-1.7, 1.1, .32]]);
    const f = new Piece(3.6, 7.2, .2, 16, { size: 1.4, ivy: .8 }); f.wall([-1.1, 0], [1.1, 0], t => 1.3 - t).fallen([[1.4, .6, .4], [-.2, .9, .3]]);
    return place(A, [g, f], make, { leaves: [0x2f5f9a, 0x3f7fb0, 0x4a56a8], moss: TEAL, tint: [1, .9, 1.16], dress: (r, u, roll, d, n) => (roll < .42 ? [n > .45 ? 'spire' : 'duskfern', 0] : null), more: (A, [g, f]) => {
      // What was once cut into it: only worn pieces of lines are left, in the shade of the stone.
      const b0 = [], cutIn = (g, c = 0x596275) => b0.push(bare(part(g.translate(0, 0, .083), c))), arc = (r, y, a, l) => cutIn(new THREE.TorusGeometry(r, .011, 4, 20, l).rotateZ(a).translate(.02, y, 0)), line = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0); cutIn(new THREE.BoxGeometry(l, .02, .012).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0)); };
      arc(.36, 1.08, .3, 1.1); arc(.36, 1.08, 2.2, .5); arc(.36, 1.08, 3.7, .9); arc(.17, 1.1, 1.2, 1.5); arc(.17, 1.1, 4.4, .6);
      const w = seeded(12); for (const y of [.62, .47, .33]) for (let x = -.52; x < .5; x += .07 + .06 * w()) { if (w() < .42) continue; const h = .03 + .04 * w(); w() < .6 ? line(x, y - h / 2, x + .02 * (w() - .5), y + h / 2) : line(x, y, x + .05, y + .02 * (w() - .5)); }
      const b = new Batch(join(b0)); b.place([new THREE.Matrix4().compose(g.world(V(0, .58, 0)), g.q.clone().multiply(q), V(1.45, 1.45, 1.45))]); A.adds.push(b.group);
      const cap = [[1.02, -.62], [1, -.5], [.86, -.1], [.68, .28], [.42, .58], [.16, .74], [0, .77]]; for (const [p, n] of [[g, 7], [f, 5]]) { grow(A, p, little(0x7ff0d8, 0xffffff, 61, cap, { glow: true, spots: 0, stem: 0x8f90d8 }), p.tops(n, .35, 2, .75), .28, .3); grow(A, p, little(0xb6a0ff, 0xffffff, 62, DOME(.6), { glow: true, spots: 0, stem: 0x8f90d8 }), p.tops(n - 2, .35, 5, .75), .24, .3); } } }); },
  // Steps that lead nowhere
  shelves(A, make) {
    const g = new Piece(-.6, -1.2, .3, 17, { size: 1.35, ivy: 1.1 }); for (let i = 0; i < 6; i++) g.lay(block(.52, .3 * (i + 1), 1.3), [-1.7 + i * .5, .15 * (i + 1) - .05, 0], [0, g.dice.either(0, .03), 0], { half: i > 4 ? .5 : 0, split: .15, worn: .5 });
    g.wall([-.9, -1], [2.5, -1], t => 1.1 + 2 * Math.sin(Math.min(1, t * 1.35) * 1.57) - Math.max(0, t - .7) * 4.5, .5).fallen([[-2.3, .8, .4], [1.7, .5, .5], [2.4, .1, .36], [.8, 1.1, .3], [-.6, 1.2, .26]]);
    const f = new Piece(9, 8.4, .2, 19, { size: 1.4, ivy: .9 }); f.wall([-1.1, 0], [1, 0], t => .4 + t * .9).fallen([[-1.4, .6, .4], [.3, .9, .3]]);
    const amber = shelf(0xb0523f, 0xe08a4a, 0xf4b866, 0xffe9bd, true), rose = shelf(0x8f3a78, 0xcf6a9c, 0xeea0bc, 0xffe3e4, true);
    return place(A, [g, f], make, { leaves: DUSK, moss: TEAL, tint: [1, .9, 1.16], dress: (r, u, roll, d, n) => (roll < .42 ? [n > .55 ? 'dusktuft' : 'duskfern', 0] : null), more: (A, ps) => { ps.forEach((g, i) => { sides(A, g, amber, i ? 4 : 8, 3); sides(A, g, rose, i ? 2 : 5, 6); grow(A, g, little(0xf0a262, 0xfff1dc, 63, DOME(.7), { spots: 0 }), g.tops(i ? 3 : 7, .45, 2, .8), .3, .2); }); } }); },
  // The lowest stones of a house
  puffs(A, make) {
    const g = new Piece(1.5, -1, .25, 21, { size: 1.45, ivy: .7 }); g.wall([-2.3, -1.5], [1.9, -1.5], t => .5 + .75 * Math.max(0, .5 - t) + .25 * Math.sin(t * 14)).wall([-2.4, -1.2], [-2.4, 1.3], t => .95 - t * .7).fallen([[1.9, -.5, .46], [2.2, .5, .34], [-1.6, 1.8, .4], [.6, 1.5, .3], [2.8, -1.3, .3]]).paving(-1.6, 1.4, -.8, .9, .35);
    const f = new Piece(-3.2, 7, .5, 23, { size: 1.5, ivy: .8 }); f.lay(block(1.6, .42, .6), [0, .16, 0], [.05, .3, .08], { half: .6, split: .6 }).fallen([[1.1, .5, .42], [-1, .6, .34], [.3, -.8, .3]]);
    return place(A, [g, f], make, { leaves: DUSK, moss: TEAL, tint: [1, .9, 1.16], dress: (r, u, roll, d, n) => (roll < .4 ? [n > .55 ? 'dusktuft' : n > .4 ? 'spire' : 'snowbell', n > .4 ? 0 : 1] : null), more: (A, ps) => { ps.forEach((g, i) => { [[0xfbeacc, 1], [0xee7f7c, 2], [0xd45a9c, 3], [0x4fb0b8, 4]].forEach(([c, s]) => grow(A, g, AREAS.puffs.puff(c, 0xffe9d0, 10 + s, false), g.tops(i ? 1 : 3, .5, s * 3, .8, .1), .2, .3)); }); } }); },
};
/** Shelf fungus on the sides of the stones. */
function sides(A, g, shape, n, salt) { const all = []; for (const s of g.solids) for (const { points: [a, b, c] } of s) { const v = b.clone().sub(a).cross(c.clone().sub(a)), size = v.length() / 2; if (size > .02 && Math.abs(v.normalize().y) < .35 && v.z > .3) all.push([a.clone().add(b).add(c).divideScalar(3), v]); }
  const q = seeded(g.seed * 7 + salt), out = []; for (let k = 0; k < 500 && out.length < n; k++) { const [p, v] = all[Math.floor(q() * all.length)]; if (p.y > .3 && out.every(o => o[0].distanceTo(p) > .4)) out.push([p, v]); }
  const b = new Batch(join(shape.map(s => s.clone()))); b.place(out.map(([p]) => { const w = g.world(p), s = .2 + .16 * q(); return mat([w.x, w.y, w.z], [0, q() * 6, 0], s); })); A.adds.push(b.group); }
export const WITH = Object.fromEntries(Object.keys(RUINS).map(k => [k, A => RUINS[k](A, AREAS[k])]));
