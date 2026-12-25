// Six ruins, each in its own building style. x runs right, z toward the viewer, and the explorer is 1.26 tall.
import { MORE } from './ruins2.js';
import { put } from '../src/client/view/shapes';
import { Ruin, THREE, COLORS, V, block, boulder, cyl, ball, ring, lathe, slab, tube, mix } from './kit.js';

const { stones, woods, corals, teals, golds, violets, pinks } = COLORS, PI = Math.PI;
const GREY = [stones[2], stones[3], stones[3], mix(stones[2], stones[3], .5), stones[4]];
const BLOOM = [0xd9a3b4, 0xc98a9e, 0xe6c3c8];
const MEGALITH = [[-.5, 0], [.5, 0], [.53, .34], [.47, .7], [.5, .84], [.32, .9], [.24, .98], [-.1, 1], [-.36, .96], [-.46, .84], [-.44, .5], [-.52, .3]];
const round = (w, h, n = 12) => { const r = w / 2, pts = [[-r, 0], [r, 0]]; for (let i = 0; i <= n; i++) pts.push([Math.cos(PI * i / n) * r, h - r + Math.sin(PI * i / n) * r]); return pts; };

// ---------------------------------------------------------------- 1. overgrown stone
function stone(turn) {
  const R = new Ruin(turn, 11);
  // paving, broken away at the edges
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) {
    const far = Math.abs(i) / 3.4 + Math.max(0, j) / 3.6; if (far > 1.12 + R.between(-.2, .1)) continue;
    const c = R.pick([stones[2], stones[3], mix(stones[2], stones[3], .5)]);
    R.floor(block(.94 + R.between(-.05, .02), .1, .86, .03), c, [i * .98 + (j % 2 ? .22 : -.12), .02, j * .9], [R.between(-.02, .02), R.between(-.04, .04), R.between(-.02, .02)]);
    R.bare.push([i * .98 + .05, j * .9, .52]);
  }
  R.wall(-3.7, -2, -1.75, -2, t => 2.5 + t * .6 + (t < .3 ? .35 : 0) - (Math.abs(t - .42) < .1 ? .8 : 0), { colors: GREY, moss: .3, deep: .62 });
  R.wall(1.75, -2, 3.9, -2, t => 2.2 - t * 1.7 + Math.sin(t * 9) * .25, { colors: GREY, moss: .3, deep: .62 });
  R.wall(-3.7, 1.5, -3.7, -1.7, t => .5 + t * 1.7 - (Math.abs(t - .55) < .14 ? .6 : 0), { colors: GREY, moss: .35, deep: .56 });
  // the gate
  for (const s of [-1, 1]) {
    const n = R.solids.length; R.add(block(.92, .34, .98, .05), stones[2], [s * 1.45, .17, -2]); R.foot(s * 1.45, -2, .52);
    for (let i = 0; i < 4; i++) R.add(block(.74 - (i % 2) * .06, .42, .78, .05), R.pick(GREY), [s * 1.45 + R.between(-.02, .02), .55 + i * .43, -2]);
    R.add(block(.96, .2, .96, .05), stones[4], [s * 1.45, 2.16, -2]); if (s > 0) R.lean(n, null, [1.45, 0, -2], [.03, 0, -.09]);
  }
  R.arch(0, 2.26, -2, 1.08, .56, .72, 11, [stones[3], stones[4], stones[2], stones[3]], { from: .62 }); let fell = R.solids.length; R.arch(.2, 2.22, -2, 1.08, .56, .72, 11, [stones[3], stones[4], stones[2], stones[3]], { to: .17 });
  // its top stone and three others, where they fell
  fell = R.solids.length; R.add(slab([[-.2, 0], [.2, 0], [.27, .78], [-.27, .78]], .84), stones[4], [0, 3.28, -2.42]); R.add(cyl(.13, .13, .05, 6), teals[2], [0, 3.72, -1.57], [PI / 2, 0, 0]); R.lean(fell, null, [0, 3.67, -2], [-.95, -.5, .25], [2.15, -3.32, 2.35]); R.foot(2.15, .35, .5);
  for (const [k, x, z, a] of [[3, 1.75, -1.0, .6], [4, 2.85, -.75, 2], [5, -1.75, .95, 1.1]]) { fell = R.solids.length; R.arch(0, 0, 0, 1.08, .56, .72, 11, [stones[3], stones[4], stones[2]], { from: k / 11, to: (k + 1) / 11 }); const q = PI * (k + .5) / 11; R.lean(fell, null, [Math.cos(q) * 1.36, Math.sin(q) * 1.36, 0], [.3, a, .4 - q], [x - Math.cos(q) * 1.36, .24 - Math.sin(q) * 1.36, z]); R.foot(x, z, .4); }
  R.moss(-1.02, 3.5, -2, .34, .3, 0);
  // ivy up the left of the gate and over its shoulder
  R.ivy(60, (u, v) => ({ p: [-1.92 + u * .9, .3 + v * 2.1, -1.6], n: [0, 0, 1] }), { keep: (u, v) => u < .95 - v * .4 + Math.sin(v * 9) * .15 });
  R.ivy(110, (u, v) => { const a = PI * (.52 + u * .5), r = 1.2 + v * .5; return { p: [Math.cos(a) * r, 2.26 + Math.sin(a) * r, -1.62], n: [0, .2, 1] }; });
  R.ivy(34, (u, v) => ({ p: [-3.6 + u * 1.9, .15 + v * (1.9 + u), -1.68], n: [0, 0, 1] }), { keep: (u, v) => Math.sin(u * 8 + v * 3) > -.1 });
  R.ivy(60, (u, v) => ({ p: [-3.41, .1 + v * 1.2, -1.4 + u * 2.4], n: [1, 0, 0] }), { keep: (u, v) => v < .9 - u * .4 });
  R.vine([[-.52, 3.4, -1.62], [-.55, 2.95, -1.6], [-.48, 2.5, -1.6], [-.55, 2.1, -1.6]], [0, 0, 1], { count: 24, spread: .14 });
  R.ivy(46, (u, v) => ({ p: [2.2 + u * 1, .1 + v * 1.5, -1.68], n: [0, 0, 1] }), { keep: (u, v) => v < .5 - u * .45 });
  R.fallen.push(...R.solids.slice(0, 12)); R.drop(9, 1.8, -1.35, 4.2, 1.3); R.drop(4, -3.2, -1.2, -2, .3); R.gone((x, z) => Math.hypot(x - 2.1, z - 1.7) < .7 || Math.hypot(x + 2.2, z - 1.6) < .75 || Math.hypot(x + 1.2, z + .75) < .5); R.floors.forEach(g => put(g, [0, R.between(-.03, .02), 0], [R.between(-.012, .012), 0, R.between(-.012, .012)]));
  R.pile(3.1, -1, 1.0, .6, 26, GREY); R.pile(-2.7, -1.15, .65, .35, 12, GREY); R.pile(3.4, 1.5, .7, .35, 14, GREY); R.pile(-3.3, 2.3, .55, .3, 10, GREY);
  // a few steps that lead nowhere now
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) if (i < 3 || k) R.add(block(.62, .3 * (i + 1), .42, .05), R.pick(GREY), [-3.55 - k * .64, .15 * (i + 1), .75 - i * .43], [0, R.between(-.04, .04), 0]); R.footing(-4.1, .7, -4.1, -.5, .4); R.footing(-3.5, .7, -3.5, -.5, .4);
  R.ancient((x, y, z, s) => z < -1.6 && z > -2.35 && s.z < .95 && (Math.abs(x) < 2.05 || y > .3) ? 'x' : Math.abs(x + 3.7) < .16 && z > -1.8 && z < 1.5 ? 'z' : ''); R.brokenFloor();
  // the tablet, on two steps, with a corner gone
  const first = R.solids.length;
  R.floor(block(2.3, .16, 1.7, .04), stones[2], [0, .1, .05]); R.add(block(1.55, .24, .85, .05), stones[3], [0, .28, -.1]);
  const tilt = -.16;
  R.add(slab(MEGALITH.map(([x, y]) => [x * 1.5, y * 1.62]), .3), stones[2], [0, .38, -.32], [tilt, 0, 0]);
  R.add(slab(MEGALITH.map(([x, y]) => [x * 1.26, .1 + y * 1.4]), .05), stones[4], [0, .38, -.035], [tilt, 0, 0]);
  R.words(0, 1.02, -.085, .82, .24, teals[1], [tilt, 0, 0]);
  R.add(cyl(.12, .12, .05, 8), teals[2], [0, 1.52, -.17], [PI / 2 + tilt, 0, 0]); R.mark(ring(.2, .018, 24, 5), stones[1], [0, 1.52, -.155], [tilt, 0, 0]);
  R.broke([[.12, 9], [.2, 1.95], [.31, 1.83], [.38, 1.87], [.47, 1.62], [.6, 1.56], [.66, 1.33], [.8, 1.25]], { from: first, where: (x, y, z) => Math.abs(x) < 1 && y > .7 && z > -.8 && z < .4, small: .05 });
  R.crack([[0, 0], [-.07, -.13], [.03, -.25], [-.05, -.4]], .05, [.5, 1.38, -.13], [tilt, 0, 0], 0x6b6084); R.crack([[0, 0], [.09, .12], [.03, .24], [.12, .34]], .05, [-.56, .54, .005], [tilt, 0, 0], 0x6b6084); R.crack([[0, 0], [.08, -.1], [.02, -.2]], .05, [.3, .4, .345], [0, 0, 0], 0x5d5268);
  R.add(slab([[0, 0], [.42, .05], [.38, .3], [.16, .36], [-.03, .2]], .28), stones[2], [1.0, .22, .35], [-1.3, .5, 0]);
  R.moss(-.24, 1.92, -.44, .34, .15); R.vine([[-.74, 1.8, -.3], [-.76, 1.3, -.12], [-.8, .8, -.02], [-.72, .45, .1]], [-.2, 0, 1], { count: 30, spread: .1, size: .17 });
  R.foot(-.45, -.1, .42); R.foot(.45, -.1, .42); R.foot(0, -.1, .45); R.step((x, z) => Math.abs(x) < 1.15 && Math.abs(z - .05) < .85, .14);
  for (const [x, z, s] of [[3.3, .6, .5], [2.7, 1.6, .36], [4.1, -.9, .42], [-3.1, 2.7, .4]]) R.rubble(x, z, s, GREY);
  R.moss(3.3, .36, .6, .3, .24); R.moss(-3.1, .27, 2.7, .24, .2);
  R.tablet = { at: [0, 1.2, -.1], size: [1.3, 1.8, .6], stand: [0, 1.5] };
  return R.build({ grow: .55, fade: .15, flip: true });
}

// ---------------------------------------------------------------- 2. art deco
function deco(turn) {
  const R = new Ruin(turn, 23), cream = 0xf0e4c4, dark = teals[0], mid = teals[1], gold = golds[1], old = golds[0], C = [cream, stones[4], mix(cream, stones[3], .35)];
  // a floor of black, cream and gold rays
  R.floor(slab([[-3.7, -3.2], [2.3, -3.2], [2.9, -2.7], [3.35, -2.75], [3.7, -2.2], [3.7, 2.4], [-3.7, 2.4]], .1), dark, [0, -.04, 0], [-PI / 2, 0, 0]); R.floor(slab([[-3.45, -2.95], [2.15, -2.95], [2.75, -2.45], [3.2, -2.5], [3.45, -2.05], [3.45, 1.4], [-3.45, 1.4]], .06), mix(cream, stones[3], .45), [0, .01, 0], [-PI / 2, 0, 0]); R.cover(-3.7, -2.4, 3.7, 3.2);
  for (let i = 0; i < 9; i++) { const a = PI * i / 9, b = PI * (i + 1) / 9, r = 2.5; if (i === 7) continue; R.floor(slab([[0, 0], [Math.cos(a) * r, Math.sin(a) * r], [Math.cos(b) * r, Math.sin(b) * r]], .04), i % 2 ? cream : mid, [0, .115, .3], [PI / 2, 0, 0]); }
  R.floor(slab(Array.from({ length: 40 }, (_, i) => { const a = PI * (i < 20 ? i : 39 - i) / 19, r = i < 20 ? 2.75 : 2.58; return [Math.cos(a) * r, Math.sin(a) * r]; }), .05), gold, [0, .12, .3], [PI / 2, 0, 0]);
  const z = -1.9, front = z + .55;
  // the stepped tower, highest in the middle, with its right side fallen
  const tower = (x, w, h, d, color, broken) => {
    if (!broken) { R.add(block(w, h, d, .03), color, [x, h / 2, z]); R.add(block(w + .1, .13, d + .1, .03), gold, [x, h + .05, z]); R.add(block(w * .72, .18, d * .8, .03), color, [x, h + .2, z]); }
    else { R.add(slab([[-w / 2, 0], [w / 2, 0], [w / 2, h * .62], [w * .2, h * .7], [w * .08, h * .84], [-w * .2, h * .8], [-w / 2, h]], d), color, [x, 0, z - d / 2]); }
    R.footing(x - w / 2 + .2, z, x + w / 2 - .2, z, d * .55);
  };
  tower(-3.05, .8, 1.75, .8, C[0]); tower(-2.25, .82, 2.7, .95, C[1]); tower(-1.42, .86, 3.6, 1.1, C[0]);
  tower(1.42, .86, 3.6, 1.1, C[0]); tower(2.25, .82, 2.5, .95, C[1], true); tower(3.05, .8, 1.15, .8, C[0], true);
  for (const s of [-1, 1]) for (const [x, h, f] of [[3.05, 1.5, .4], [2.25, 2.4, .475], [1.42, 3.25, .55]]) {
    const cut = s > 0 && x > 2 ? (x > 3 ? .55 : .62) : 1;
    for (const k of [-.2, 0, .2]) R.add(block(.09, (h - .3) * cut, .08, .02), k ? mid : gold, [s * x + k, .25 + (h - .3) * cut / 2, z + f + .03]);
  }
  // the middle: a tall doorway in dark green, closed by a rising sun
  R.add(block(2, .34, 1.2, .03), cream, [0, 3.25, z]); R.add(block(1.96, 1.25, .95, .03), mid, [0, 4, z - .05]); R.add(block(2.06, .13, 1.05, .03), gold, [0, 4.66, z - .05]); R.add(block(1.4, .3, .8, .03), cream, [0, 4.86, z - .05]); R.add(block(.8, .34, .6, .03), mid, [0, 5.15, z - .05]); R.add(block(.9, .09, .68, .02), gold, [0, 5.34, z - .05]);
  R.add(block(1.96, 3.1, .3, .02), mix(dark, 0x1d1830, .35), [0, 1.55, z - .3]);
  R.footing(-.8, z - .2, .8, z - .2, .45);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) R.add(block(.1, 3.02 - i * .3, .12, .02), [gold, mid, gold][i], [s * (.93 - i * .16), (3.02 - i * .3) / 2, z + .4 - i * .1]);
  for (let i = 0; i < 9; i++) {
    const a = PI * i / 9 + .02, b = PI * (i + 1) / 9 - .02, m = (a + b) / 2, r = i % 2 ? 1.28 : 1.5; if (i === 1) continue;
    R.add(slab([[Math.cos(a) * .34, Math.sin(a) * .34], [Math.cos(a) * r, Math.sin(a) * r], [Math.cos(m) * (r + .16), Math.sin(m) * (r + .16)], [Math.cos(b) * r, Math.sin(b) * r], [Math.cos(b) * .34, Math.sin(b) * .34]], .3), i % 2 ? corals[2] : gold, [0, 3.45, front - .02]);
  }
  R.add(slab(Array.from({ length: 17 }, (_, i) => [Math.cos(PI * i / 16) * .4, Math.sin(PI * i / 16) * .4]), .42), cream, [0, 3.45, front - .02]);
  R.add(slab(Array.from({ length: 17 }, (_, i) => [Math.cos(PI * i / 16) * .24, Math.sin(PI * i / 16) * .24]), .05), corals[2], [0, 3.47, front + .4]);
  // two fluted columns, one of them snapped
  const column = (x, zz, h, whole) => { const first = R.solids.length;
    R.add(block(.92, .16, .92, .03), dark, [x, .1, zz]); R.add(block(.76, .14, .76, .03), gold, [x, .24, zz]); R.foot(x, zz, .48);
    R.add(cyl(.27, .27, h, 12), cream, [x, .3 + h / 2, zz]);
    for (let i = 0; i < 12; i += 1) { const a = i / 12 * 2 * PI + PI / 12; R.add(block(.055, h - .04, .055, .01), mid, [x + Math.cos(a) * .275, .3 + h / 2, zz + Math.sin(a) * .275], [0, -a, 0]); }
    if (whole) [[.62, .14, gold], [.78, .16, mid], [.94, .1, gold], [.8, .2, cream]].reduce((y, [w, t, c]) => { R.add(block(w, t, w, .03), c, [x, y + t / 2, zz]); return y + t; }, .3 + h);
    else R.add(cyl(.05, .27, .22, 7), stones[3], [x - .03, .4 + h, zz], [.2, 0, .3]); R.lean(first + 2, null, [x, .3, zz], whole ? [.05, 0, .13] : [0, 0, -.1]);
  };
  column(-2.75, 1.55, 2.3, true); column(2.75, 1.55, 1.05, false);
  R.add(cyl(.27, .27, 1.15, 12), cream, [3.75, .25, .55], [PI / 2, .8, 0]); for (const k of [-.45, .45]) R.add(cyl(.31, .31, .1, 12), gold, [3.75 + Math.sin(.8) * k, .25, .55 + Math.cos(.8) * k], [PI / 2, .8, 0]);
  R.foot(3.5, .3, .32); R.foot(4, .85, .32);
  for (const [x, zz, s] of [[3.9, -1.2, .46], [3.2, -.7, .34], [4.3, -.3, .26]]) R.rubble(x, zz, s, C);
  R.ivy(120, (u, v) => ({ p: [-3.42 + u * .75, .1 + v * 1.7, z + .43], n: [0, 0, 1] }), { keep: (u, v) => u < .9 - v * .5 });
  R.ivy(70, (u, v) => ({ p: [-3.4 + u * .8, 1.86 + v * .1, z - .4 + v * .8], n: [0, 1, .3] })); R.ivy(70, (u, v) => ({ p: [2.05 + u * 1.3, 1.2 + v * .8 - u * .9, z + .5], n: [0, .3, 1] }), { keep: (u, v) => u + v < 1.3 });
  R.vine([[-2.0, 2.3, -1.4], [-1.95, 1.9, -1.4], [-2.02, 1.4, -1.4]], [0, 0, 1], { count: 30 }); R.vine([[1.05, 2.8, -1.3], [1.12, 2.3, -1.3], [1.05, 1.8, -1.3]], [0, 0, 1], { count: 30 });
  // its crown and right side came down
  const cut = [[-.75, 9], [-.55, 4.9], [-.15, 4.55], [.1, 4.75], [.42, 3.95], [.75, 3.7], [.95, 3.05], [1.3, 2.75], [1.62, 2.1], [2.0, 1.7], [2.3, 1.05], [2.75, .85], [3.2, .4], [3.6, .3]]; R.broke(cut, { where: (x, y, zz) => zz < -.9, small: .5 }); R.broke([[-3.6, 1.15], [-3.2, 1.45], [-2.95, 1.2], [-2.6, 1.9], [-2.45, 2.5], [-2.2, 2.35], [-1.85, 9]], { where: (x, y, zz) => zz < -.9 && x < -1.9, small: .5 });
  let n = R.solids.length; for (const [i, a] of [[0, .1], [1, .6], [2, 1.05]]) R.add(slab([[-.13, .3], [.13, .3], [.26, 1.2], [0, 1.4], [-.26, 1.2]], .28), i % 2 ? corals[2] : gold, [2.35 + i * .55, .2 + i * .05, -.55 + i * .35], [-PI / 2 + .3 - i * .1, a * 1.6, .1]); R.foot(2.7, -.9, .5); R.foot(3.5, -.6, .45);
  n = R.solids.length; R.add(block(.95, .5, .7, .03), cream, [0, 0, 0]); R.add(block(1.05, .13, .8, .03), gold, [0, .3, 0]); R.lean(n, null, [0, 0, 0], [.35, .7, .55], [1.75, .32, -.7]); R.foot(1.75, -.7, .55);
  for (const [x, zz, s] of [[2.5, .1, .42], [4.05, .1, .5], [1.35, -.95, .28], [2.2, .45, .24], [4.4, -1.6, .4], [3.4, -1.5, .5], [-1.7, -.95, .3], [-3.5, -.6, .34], [2.95, .55, .22], [.9, -1.0, .2]]) R.rubble(x, zz, s, C); R.worn(.55, { where: (x, y, zz, s) => s.x < 1.2 });
  R.crack([[0, 0], [.12, .5], [-.04, .85], [.14, 1.3], [.04, 1.7]], .09, [-1.72, .1, z + .555]); R.crack([[0, 0], [-.14, -.4], [.02, -.75], [-.1, -1.2]], .08, [-1.2, 3.3, z + .555]); R.crack([[0, 0], [.2, -.6], [.02, -1], [.25, -1.7]], .06, [.2, 2.9, z - .14], [0, 0, 0], mid); R.crack([[0, 0], [.7, .25], [1.1, .1], [1.9, .55], [2.6, .4]], .12, [-3.3, .125, 1.2], [-PI / 2, 0, 0]); R.crack([[0, 0], [-.5, .4], [-.7, .9], [-1.3, 1.2]], .1, [2.9, .165, 1.6], [-PI / 2, 0, 0]);
  R.broke([[-3.8, 1.2], [-3.3, 1.75], [-2.9, 2.0], [-2.3, 1.95], [-1.9, 2.5], [1.2, 2.6], [1.7, 1.9], [2.2, 1.75], [2.6, 1.0], [3.1, .85], [3.4, .1], [3.8, -.3]], { up: 2, floors: true });
  R.pile(2.3, -.75, 1.0, .9, 30, C); R.pile(-1.75, -.95, .5, .4, 12, C); R.pile(3.9, 1.3, .7, .45, 14, C); R.pile(-3.9, -.9, .6, .4, 12, C);
  // half of a fluted column across the floor
  { const k = R.solids.length; for (let i = 0; i < 2; i++) { const len = [1.2, .7][i], u = [0, 1.2][i]; R.add(cyl(.27, .27, len, 12), cream, [u, .4, 0], [0, 0, PI / 2]); for (let j = 0; j < 12; j++) { const a = j / 12 * 2 * PI; R.add(block(len - .04, .055, .055, .01), mid, [u, .4 + Math.cos(a) * .275, Math.sin(a) * .275], [a, 0, 0]); } } R.lean(k, null, [0, 0, 0], [0, .5, 0], [-2.5, 0, .3]); R.footing(-2.9, .5, -1.5, -.25, .32); }
  // the tablet: a stepped panel of black glass and gold
  R.add(block(1.75, .2, .95, .03), cream, [0, .16, .1]); R.add(block(1.4, .2, .7, .03), gold, [0, .34, .1]); R.foot(-.5, .1, .42); R.foot(.5, .1, .42); R.foot(0, .1, .45);
  const step = (w, h, k) => [[-w / 2, 0], [w / 2, 0], [w / 2, h - 2 * k], [w / 2 - k, h - 2 * k], [w / 2 - k, h - k], [w / 2 - 2 * k, h - k], [w / 2 - 2 * k, h], [-w / 2 + 2 * k, h], [-w / 2 + 2 * k, h - k], [-w / 2 + k, h - k], [-w / 2 + k, h - 2 * k], [-w / 2, h - 2 * k]], T = -.16;
  R.add(slab(step(1.24, 1.66, .15), .2), gold, [0, .42, 0], [T, 0, 0]); R.add(slab(step(1.06, 1.48, .14), .05), 0x24304f, [0, .5, .19], [T, 0, 0]);
  R.words(0, 1.05, .15, .72, .23, golds[2], [T, 0, 0]);
  for (let i = 0; i < 5; i++) { const a = PI * (i + .5) / 5; R.gleam(new THREE.BoxGeometry(.17, .03, .02), golds[1], [Math.cos(a) * .17, 1.5 + Math.sin(a) * .17, .085], [T, 0, a]); }
  R.tablet = { at: [0, 1.25, .1], size: [1.4, 1.8, .6], stand: [0, 1.75] };
  return R.build({ grow: .85, fade: .5 });
}

// ---------------------------------------------------------------- 3. the moon observatory
function moon(turn) {
  const R = new Ruin(turn, 37), night = [violets[0], violets[1], mix(violets[0], violets[1], .5)], inner = 0x3c3f8e, pale = [0xd9d3e6, 0xc6bfda, 0xe6dfee], silver = 0xc6bfda;
  // round floor with the moon's path
  for (const [r, c, y] of [[3.5, pale[1], .02], [2.9, 0x565399, .045], [2.72, pale[0], .06], [1.5, 0x565399, .075], [1.38, pale[2], .09]]) R.floor(cyl(r, r, .1, 48), c, [0, y, 0]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; R.floor(slab([[1.6, -.07], [2.6, 0], [1.6, .07]], .03), i % 2 ? golds[1] : violets[1], [0, .12, 0], [PI / 2, a, 0]); }
  for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 3.4 * Math.sqrt(i / 90); R.bare.push([Math.cos(a) * r, Math.sin(a) * r, .5]); }
  // the wall: a drum that still stands behind, and falls away to the front
  const RAD = 3.2, at = a => [Math.sin(a) * RAD, -Math.cos(a) * RAD], reach = 1.95;
  const high = a => a > .42 && a < .8 ? .5 : a > 1.2 ? .75 - (a - 1.2) * .7 : a < -1.45 ? 1.0 + (a + 1.45) * 1.5 : 1.65, n = 24;
  for (let i = 0; i < n; i++) for (let row = 0; row < 4; row++) {
    const a = -reach + (i + .5 + (row % 2) * .5) / n * 2 * reach, y = .1 + (row + .5) * .4; if (y > high(a) + .15 || a > reach) continue;
    const [x, z] = at(a); R.add(block(RAD * 2 * reach / n - .01, .39, .46, .035), R.pick(pale), [x, y, z], [0, -a, 0]);
  }
  for (let i = 0; i <= 26; i++) { const [x, z] = at(-reach + i / 26 * 2 * reach); R.foot(x, z, .32); }
  // what is left of the dome: panels between ribs, blue outside and night sky inside
  const S = 3.3, base = 1.72, shell = (r, lon, up) => [Math.sin(lon) * Math.cos(up) * r, base + Math.sin(up) * r * .98, -Math.cos(lon) * Math.cos(up) * r];
  const patch = (l0, l1, u0, tops, r0, r1) => {
    const N = 5, M = 8, pos = [], P = (i, j, r) => { const lon = l0 + (l1 - l0) * i / N, top = tops[0] + (tops[1] - tops[0]) * i / N; return shell(r, lon, u0 + (top - u0) * j / M); };
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { quad(P(i, j, r1), P(i, j + 1, r1), P(i + 1, j + 1, r1), P(i + 1, j, r1)); quad(P(i, j, r0), P(i + 1, j, r0), P(i + 1, j + 1, r0), P(i, j + 1, r0)); }
    for (let i = 0; i < N; i++) { quad(P(i, M, r1), P(i, M, r0), P(i + 1, M, r0), P(i + 1, M, r1)); quad(P(i, 0, r1), P(i + 1, 0, r1), P(i + 1, 0, r0), P(i, 0, r0)); }
    for (let j = 0; j < M; j++) { quad(P(0, j, r1), P(0, j, r0), P(0, j + 1, r0), P(0, j + 1, r1)); quad(P(N, j, r1), P(N, j + 1, r1), P(N, j + 1, r0), P(N, j, r0)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
  };
  const G = 6, L = 1.45, tops = [.3, .78, 1.2, .74, .2, .5, .12];
  for (let i = 0; i < G; i++) {
    if (i === 3 || i === 5) continue; const a = -L + 2 * L * i / G, b = -L + 2 * L * (i + 1) / G;
    R.add(patch(a + .012, b - .012, 0, [tops[i], tops[i + 1]], S - .1, S), R.pick(night)); R.add(patch(a + .004, b - .004, .015, [tops[i] - .03, tops[i + 1] - .03], S - .2, S - .11), inner);
  }
  for (let i = 0; i <= G; i++) { const a = -L + 2 * L * i / G, up = [.36, .84, 1.27, 1.12, .3, .8, .34][i]; if (i === 4) continue; R.add(tube([0, .25, .5, .75, 1].map(t => shell(S - .24, a, up * t)), .055, 14, 6), golds[1]); }
  for (const [a, b] of [[-L - .05, .38], [.86, 1.24]]) R.add(tube(Array.from({ length: 13 }, (_, i) => shell(S - .02, a + (b - a) * i / 12, 0)), .11, 40, 7), golds[1]);
  // stars inside
  for (let i = 0; i < 46; i++) { const lon = R.between(-L + .1, L - .1), t = (lon + L) / (2 * L) * G, k = Math.floor(t), top = k === 3 || k === 5 ? 0 : tops[k] + (tops[k + 1] - tops[k]) * (t - k), up = R.between(.1, top - .12), big = R.r() < .22 ? .1 : .045, p = shell(S - .23, lon, up); if (Math.abs(t - Math.round(t)) < .1 || top < .3) continue;
    const star = []; for (let j = 0; j < 8; j++) { const q = j / 8 * 2 * PI, r = j % 2 ? big * .42 : big; star.push([Math.cos(q) * r, Math.sin(q) * r]); }
    R.gleam(slab(star, .02), R.pick([golds[2], golds[3], golds[2]]), p, [-(-up), PI * 2 - lon, 0]); }
  // the great instrument
  const C = [0, 2.15, -.9];
  R.add(cyl(.5, .62, .3, 8), pale[1], [0, .28, -.9]); const tool = R.solids.length; R.add(cyl(.12, .2, .75, 8), golds[0], [0, .75, -.9]); R.foot(0, -.9, .6);
  R.add(ring(1.12, .05, 40, 8, PI * 1.35), golds[1], C, [0, .3, .9]); R.add(ring(1.02, .045), golds[0], C, [PI / 2 - .35, .4, 0]); R.add(ring(.92, .045, 40, 8, PI * 1.6), golds[1], C, [.25, 1.3, 0]);
  R.lean(tool, null, [0, .4, -.9], [.1, 0, -.16]); R.add(ring(1.24, .04, 50, 7, PI * 1.5), silver, [2.35, .3, .55], [PI / 2 - .13, -.12, 1]); R.foot(2.35, .55, .3);
  R.glow(ball(.36, 20, 14), 0xfff3c0, C); for (const [x, y, r] of [[-.1, .12, .09], [.14, -.05, .07], [-.02, -.16, .05]]) R.gleam(cyl(r, r, .02, 12), golds[2], [C[0] + x, C[1] + y + .04, C[2] + Math.sqrt(.36 ** 2 - x * x - y * y) + .002], [PI / 2 - y * 2, x * 2, 0]);
  R.add(ball(.13), teals[2], [C[0] + 1.02 * Math.cos(.6), C[1] + .05, C[2] + .7]); R.add(ball(.13), corals[2], [1.5, .22, 1.35]);
  // pieces of the dome on the floor and outside, and a floor that broke
  const night2 = (at, rot, k) => { const n = R.solids.length; R.add(patch(-.28 * k, .3 * k, .25, [.62 * k + .1, .78 * k], S - .1, S), R.pick(night)); R.add(patch(-.27 * k, .29 * k, .27, [.6 * k + .1, .76 * k], S - .2, S - .11), inner); R.lean(n, null, shell(S, 0, .5), rot, at.map((v, i) => v - shell(S, 0, .5)[i])); R.foot(at[0], at[2], .6 * k); };
  night2([1.75, .42, -1.45], [.75, 2.4, .2], 1); night2([-2.05, .3, .35], [-1.15, .5, .15], .85); night2([4.15, .3, -.6], [1.3, 1, 0], .8);
  R.fallen.push(...R.solids.slice(0, 20)); R.drop(6, 3.5, -2.7, 4.5, -1.7); R.drop(5, 2.4, 1.2, 3.8, 2.4); R.drop(3, -3.9, 1.0, -3.1, 2.1); R.worn(.6, { where: (x, y, z, s) => s.x < 1 });
  R.crack([[0, 0], [.4, .5], [.35, 1], [.9, 1.5], [1.0, 2.1]], .13, [-1.9, .15, 2.4], [-PI / 2, 0, 0]); R.crack([[0, 0], [-.5, .2], [-.8, .7], [-1.5, .8]], .11, [2.6, .15, 1.8], [-PI / 2, 0, 0]);
  R.broke([[-3.6, .8], [-3.0, 1.2], [-2.6, 1.95], [-2.0, 2.05], [-1.6, 2.7], [-1.0, 2.75], [-.6, 3.6], [1.0, 3.6], [1.5, 2.8], [2.0, 2.75], [2.5, 1.7], [3.1, 1.5], [3.6, .7]], { up: 2, floors: true });
  R.pile(.95, -2.15, .7, .7, 18, pale); R.pile(3.9, .5, .8, .55, 20, pale); R.pile(-3.7, 1.1, .7, .5, 16, pale); R.pile(2.5, 1.9, .55, .35, 12, pale);
  // the tablet: a disc with the phases of the moon around it
  R.add(block(1.3, .34, .8, .05), pale[1], [0, .24, 1.2]); R.foot(-.35, 1.2, .42); R.foot(.35, 1.2, .42);
  const T = -.3, D = [0, 1.06, 1.12], put = (x, y, z) => { const p = V(x, y, z).applyEuler(new THREE.Euler(T, 0, 0)); return [D[0] + p.x, D[1] + p.y, D[2] + p.z]; };
  R.add(cyl(.86, .86, .2, 40), golds[1], D, [T + PI / 2, 0, 0]); R.add(cyl(.79, .79, .06, 40), 0x3c3f8e, put(0, 0, .1), [T + PI / 2, 0, 0]);
  R.words(...put(0, -.02, .14), .78, .2, golds[3], [T, 0, 0]);
  for (let i = 0; i < 7; i++) { const a = PI * (.14 + .72 * i / 6), k = (i - 3) / 3, p = put(Math.cos(a) * .64, Math.sin(a) * .64, .14); R.gleam(cyl(.075, .075, .02, 16), golds[3], p, [T + PI / 2, 0, 0]); if (k) R.gleam(cyl(.075, .075, .02, 16), 0x3c3f8e, put(Math.cos(a) * .64 + Math.sign(k) * (.15 - Math.abs(k) * .1), Math.sin(a) * .64, .15), [T + PI / 2, 0, 0], [.95, 1, .95]); }
  // growth, and fallen pieces of the dome
  R.ivy(150, (u, v) => { const a = -1.9 + u * .95, r = RAD - .26; return { p: [Math.sin(a) * r, .1 + v * 1.7, -Math.cos(a) * r], n: [-Math.sin(a), 0, Math.cos(a)] }; }, { keep: (u, v) => v < high(-1.9 + u * .95) / 1.7 && Math.sin(u * 9 + v * 2) > -.45 });
  R.ivy(90, (u, v) => { const a = .85 + u * .75, r = RAD - .26; return { p: [Math.sin(a) * r, .1 + v * 1.6, -Math.cos(a) * r], n: [-Math.sin(a), 0, Math.cos(a)] }; }, { keep: (u, v) => v < .95 - u * .35 });
  R.ivy(80, (u, v) => { const lon = -1.42 + u * .55, p = shell(S - .24, lon, v * .5); return { p, n: [-p[0], 0, -p[2]] }; }, { keep: (u, v) => v < .4 + u * .5 });
  for (const [x, z, s] of [[2.95, 1.75, .42], [3.75, .9, .34], [-3.5, 1.7, .38]]) R.rubble(x, z, s, pale);
  R.tablet = { at: [0, 1.1, 1.2], size: [1.8, 1.8, .7], stand: [0, 2.6] };
  return R.build({ grow: .9, fade: .5, flip: true });
}

// ---------------------------------------------------------------- 4. the tiled bathhouse
function bath(turn) {
  const R = new Ruin(turn, 41), cream = 0xf3e6c8, blush = 0xf0b48c, C = [cream, stones[4], 0xeedcb8], blue = [0x3f74b8, 0x59b3a4, 0x2f7f83];
  const PW = 2.2, PZ = [-.05, 3.1]; // the pool: half its width, and from where to where
  R.pool = { x: PW, z0: PZ[0], z1: PZ[1] };
  // tiled rim
  const tile = (x, z, i) => R.floor(block(.47, .16, .47, .025), i % 2 ? cream : R.pick(blue), [x, .04, z]);
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 8; j++) {
    const x = i * .48, z = 1.5 + j * .48; if (Math.abs(x) < PW + .05 && z > PZ[0] - .1 && z < PZ[1] + .1) continue;
    if ((i > 4 && j > 5) || (i === 6 && j > 3) || (i === -6 && j > 6)) continue;
    if (Math.abs(x) < PW + .3 && z > PZ[0] - .3 && z < PZ[1] + .35) tile(x, z, i + j + 20); else R.floor(block(.47, .13, .47, .025), R.pick(C), [x, .02, z]);
    R.bare.push([x, z, .4]);
  }
  for (let i = 0; i <= 16; i++) for (const s of [-1, 1]) { R.bare.push([(i / 8 - 1) * PW, s < 0 ? PZ[0] : PZ[1], .42]); R.bare.push([s * PW, PZ[0] + (PZ[1] - PZ[0]) * i / 16, .42]); }
  // three horseshoe arches on slim columns, striped cream and coral
  const z = -1.55, W = 1.75, r = .68, y = 1.95, col = (x, h, whole = true) => {
    R.add(block(.5, .16, .5, .03), blue[0], [x, .16, z]); R.add(cyl(.2, .22, .1, 14), golds[1], [x, .29, z]); R.add(cyl(.135, .16, h, 14), R.pick([cream, blush]), [x, .34 + h / 2, z]); R.foot(x, z, .3);
    if (whole) { R.add(cyl(.27, .15, .24, 8), teals[2], [x, .44 + h, z]); R.add(block(.56, .12, .56, .03), golds[1], [x, .62 + h, z]); } else R.add(cyl(.04, .135, .14, 7), stones[3], [x, .4 + h, z], [.2, 0, .3]);
  };
  for (const [i, h] of [[-1.5, 1.05], [-.5, 1.05], [.5, 1.05], [1.5, .8]]) col(i * W, h, i < 1);
  const horseshoe = (x, from, to) => R.arch(x, y, z, r, .3, .46, 15, [corals[2], cream], { begin: -.42, end: PI + .42, from, to });
  horseshoe(-W, 0, 1); horseshoe(0, .5, 1); horseshoe(0, 0, .17); horseshoe(W, .86, 1);
  // the wall above, cut around the arches
  const over = (x0, x1, top, colour, deep) => {
    const xs = []; for (let k = 0; k <= 60; k++) xs.push(x0 + (x1 - x0) * k / 60);
    const low = x => { let l = 1.72; for (const c of [-W, 0, W]) { const d = Math.abs(x - c); if (d < r + .3) l = Math.max(l, y + Math.sqrt((r + .3) ** 2 - d * d)); } return l; };
    R.add(slab([...xs.map(x => [x, low(x)]), ...top.map(p => p)], deep), colour, [0, 0, z - deep / 2]);
  };
  over(-W * 1.5 - .2, 1.3, [[1.3, 2.86], [1.05, 2.95], [.95, 3.2], [.6, 3.28], [-W * 1.5 - .2, 3.28]], cream, .4);
  for (let i = 0; i < 9; i++) { const x = -W * 1.5 + i * .4; R.add(slab([[0, -.17], [.17, 0], [0, .17], [-.17, 0]], .05), i % 2 ? blue[0] : blue[1], [x, 3.08, z + .2]); }
  R.add(block(3.5, .13, .52, .03), golds[1], [-1.07, 3.34, z]);
  for (let i = 0; i < 6; i++) { const x = -2.62 + i * .56; R.add(slab([[-.21, 0], [.21, 0], [.21, .16], [.1, .16], [.1, .3], [-.1, .3], [-.1, .16], [-.21, .16]], .3), i % 2 ? cream : blush, [x, 3.4, z - .15]); }
  // a side wall with a tiled bench
  R.wall(-3.05, 1.6, -3.05, -1.4, t => .75 + t * 1.15, { colors: C, deep: .4, tall: .38, long: .6 });
  R.add(cyl(.18, .2, 1.1, 14), blush, [3.7, .2, .1], [PI / 2, .5, 0]); R.foot(3.55, -.2, .28); R.foot(3.85, .35, .28);
  R.arch(3.35, .1, -1.1, r, .3, .46, 15, [corals[2], cream], { begin: -.42, end: PI + .42, from: 0, to: .3, turn: -.5 }); R.foot(3.95, -1.4, .3);
  for (const [x, zz, s] of [[3.5, 1.5, .34], [2.75, -.75, .3]]) R.rubble(x, zz, s, C);
  // the middle arch has come down, and the wall over it
  R.broke([[-3.4, 3.45], [-2.6, 3.55], [-2.1, 3.9], [-1.4, 3.75], [-1.05, 3.35], [-.8, 3.4], [-.45, 3.0], [-.05, 2.9], [.08, 2.4], [.3, 2.55], [.7, 2.5], [1.15, 2.6], [1.3, 2.3]], { where: (x, y, zz) => zz < -1.2 && x > -2.95, small: .6 }); let n = R.solids.length;
  for (const [x, zz, a, k] of [[1.75, -.85, .5, 3], [2.55, -1.75, 1.9, 6], [3.1, -.15, 2.6, 8], [-1.5, -.75, .3, 5], [3.35, .85, 1.2, 2]]) { n = R.solids.length; R.arch(0, 0, 0, r, .3, .46, 15, [corals[2], cream], { begin: -.42, end: PI + .42, from: k / 15, to: (k + 2) / 15 }); const q = -.42 + (PI + .84) * (k + 1) / 15, c = [Math.cos(q) * .83, Math.sin(q) * .83, 0]; R.lean(n, null, c, [.4, a, .3 - q + PI / 2], [x - c[0], .24 - c[1], zz]); R.foot(x, zz, .3); }
  n = R.solids.length; R.add(slab([[0, 0], [1.1, .05], [1.25, .4], [.9, .75], [.4, .66], [.1, .5]], .4), cream, [0, 0, 0]); R.add(slab([[0, -.17], [.17, 0], [0, .17], [-.17, 0]], .05), blue[1], [.6, .36, .4]); R.lean(n, null, [0, 0, 0], [-1.2, -.3, 0], [2.75, .1, -.95]); R.foot(3.3, -1.2, .5);
  for (const [x, zz, s] of [[2.2, -2.2, .4], [-2.4, 2.0, .3], [1.5, -1.1, .22], [4.2, .6, .3], [-2.6, .6, .26]]) R.rubble(x, zz, s, C); R.worn(.6, { where: (x, y, zz, s) => s.x < .9 });
  R.gone((x, zz) => (x > 2.5 && zz > 1.8 && Math.sin(x * 5 + zz * 3) > -.3) || (x < -2.45 && zz > 2.6) || (zz > 4.1 && Math.sin(x * 4) > -.2) || Math.hypot(x - 2.9, zz + .4) < .3 || Math.hypot(x + 1.4, zz - 3.9) < .35 || (zz < -1.4 && x > 2.1) || Math.hypot(x - .6, zz - 4.4) < .5);
  R.crack([[0, 0], [.4, .3], [.5, .8], [1.0, 1.1]], .09, [-2.9, .11, .9], [-PI / 2, 0, 0]); R.crack([[0, 0], [-.1, -.3], [.06, -.5], [-.04, -.8]], .07, [-1.0, 3.2, z + .21]);
  R.pile(2.75, -1.25, .95, .8, 28, C); R.pile(-2.55, -.95, .5, .4, 10, C); R.pile(3.7, 2.2, .75, .45, 16, C); R.pile(-3.5, 2.6, .55, .35, 10, C);
  // the tablet: a tall tile picture with a pointed top, under the middle arch
  const pointed = (w, h) => { const p = [[-w / 2, 0], [w / 2, 0], [w / 2, h * .6]]; for (let i = 1; i <= 8; i++) { const t = i / 8; p.push([w / 2 * (1 - t ** 1.7), h * (.6 + .4 * Math.sin(t * PI / 2))]); } for (let i = 7; i >= 0; i--) { const t = i / 8; p.push([-w / 2 * (1 - t ** 1.7), h * (.6 + .4 * Math.sin(t * PI / 2))]); } return p; }, T = -.12, Z = -.95;
  R.add(block(1.25, .22, .6, .03), blue[0], [0, .2, Z]); R.foot(-.35, Z, .34); R.foot(.35, Z, .34);
  R.add(slab(pointed(1.12, 1.72), .18), golds[1], [0, .3, Z - .12], [T, 0, 0]); R.add(slab(pointed(.98, 1.56), .05), blue[0], [0, .36, Z + .055], [T, 0, 0]); R.add(slab(pointed(.82, 1.34), .04), cream, [0, .44, Z + .09], [T, 0, 0]);
  R.words(0, .98, Z + .07, .58, .22, 0x2f5c9e, [T, 0, 0]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; R.mark(ball(1, 8, 6), corals[2], [Math.cos(a) * .075, 1.5 + Math.sin(a) * .075, Z + .005], [T, 0, a], [.06, .035, .02]); } R.mark(ball(.035, 8, 6), golds[2], [0, 1.5, Z + .015]);
  // bougainvillea: green leaves with a cloud of pink
  const green = [0x3a8152, 0x67a457, 0x22624c];
  const over1 = (n, colors, size) => { R.ivy(n, (u, v) => ({ p: [-2.95 + u * 1.7, 2.55 + v * 1.05, z + .3], n: [0, .3, 1] }), { colors, size, keep: (u, v) => v > u * .75 - .05 && v > .3 * Math.abs(Math.sin(u * 7)) }); R.ivy(n * .8, (u, v) => ({ p: [-2.9 + u * 2.1, 3.62, z - .28 + v * .56], n: [0, 1, .5] }), { colors, size }); R.ivy(n * .7, (u, v) => ({ p: [-3.28 + v * .45, .2 + u * 1.6, z + .28 + v * .1], n: [-.2, 0, 1] }), { colors, size }); R.ivy(n * .55, (u, v) => ({ p: [-2.83, .5 + v * 1.2, -1.2 + u * 1.7], n: [1, .2, 0] }), { colors, size, keep: (u, v) => v < 1 - u * .5 }); };
  over1(190, green, .2); over1(34, BLOOM, .15);
  R.vine([[-1.2, 3.3, z + .3], [-1.05, 2.9, z + .32], [-.9, 2.75, z + .32]], [0, 0, 1], { count: 26, size: .18 });
  R.tablet = { at: [0, 1.15, Z], size: [1.3, 1.8, .6], stand: [0, .55] }; R.pool.stand = [-.0, -.32];
  R.tablet.stand = [1.1, -.55]; R.tablet.via = [2.65, -.5];
  return R.build({ grow: .9, fade: .5, flip: true });
}

// ---------------------------------------------------------------- 5. the sleeping guardian
function guardian(turn) {
  const R = new Ruin(turn, 53), body = 0xd2c4a8, light = 0xe6d9ba, dark = 0xb9a994, hand = 0xdccfb2, line = 0x4a4060;
  const egg = (x, y, z, sx, sy, sz, c, rot) => R.add(ball(1, 26, 18), c, [x, y, z], rot, [sx, sy, sz]);
  // body, shoulders, legs stretched out, arms around the tablet
  egg(0, 1.35, -1.3, 1.75, 1.75, 1.4, body); egg(0, .98, -.62, 1.22, 1.02, .88, light);
  for (const s of [-1, 1]) {
    egg(s * 1.12, .42, .35, .55, .5, 1.15, body, [0, s * .24, 0]); egg(s * 1.42, .62, 1.42, .5, .62, .3, hand, [-.2, s * .2, 0]);
    for (const [k, h] of [[-.26, .95], [0, 1.06], [.26, .95]]) R.mark(ball(1, 10, 8), dark, [s * 1.42 + k * .85, h, 1.66 - (h > 1 ? .04 : 0)], [-.2, s * .2, 0], [.1, .12, .05]);
    egg(s * 1.7, 1.72, -1.05, .56, .66, .6, dark); egg(s * 1.58, 1.08, -.36, .42, .56, .62, body, [.5, -s * .3, 0]); egg(s * .92, .98, .3, .32, .36, .36, hand);
    for (let i = 0; i < 3; i++) R.add(new THREE.CapsuleGeometry(.09, .2, 4, 8), hand, [s * (.78), 1.18 - i * .19, .5], [0, 0, PI / 2 - s * .2]);
    R.footing(s * 1.05, 0, s * 1.4, 1.4, .5); R.foot(s * 1.5, -1, .75); R.foot(s * .9, .3, .35);
  }
  R.foot(0, -1.4, 1.4); R.foot(0, -.3, .8);
  // the head, nodding forward a little
  const H = [0, 3.12, -.95], tip = .16, on = (x, y, k = 1) => { const q = Math.sqrt(Math.max(0, 1 - x * x - y * y)) * k, p = V(x * 1.42, y * 1.12, q * 1.18).applyEuler(new THREE.Euler(tip, 0, 0)); return [H[0] + p.x, H[1] + p.y, H[2] + p.z]; };
  egg(...H, 1.42, 1.12, 1.18, light, [tip, 0, 0]);
  for (const s of [-1, 1]) { // round ears
    egg(s * 1.44, 3.32, -1.05, .2, .42, .34, dark, [0, 0, -s * .5]);
    R.mark(ball(1, 12, 8), 0xe8a58c, on(s * .62, -.22, 1.005), [tip, s * .72, 0], [.2, .13, .05]);
    R.add(ball(1, 12, 8), stones[1], on(s * .4, .36, 1.02), [tip - .3, s * .4, -s * .5], [.27, .085, .07]);
  }
  R.mark(ball(1, 12, 8), corals[0], on(0, -.3, 1.0), [tip, 0, 0], [.1, .05, .04]);
  const eye = s => on(s * .4, .04, 1);
  R.asleep = R.extra(() => { for (const s of [-1, 1]) R.mark(ring(.19, .035, 14, 6, PI), line, eye(s).map((v, i) => i === 1 ? v + .06 : v + (i === 2 ? .01 : 0)), [tip, s * .4, PI]); });
  R.awake = R.extra(() => { for (const s of [-1, 1]) { const [x, y, z] = eye(s); R.mark(ball(1, 18, 14), 0x1d1830, [x, y, z - .02], [tip, s * .4, 0], [.2, .27, .08]); R.gleam(ball(1, 14, 10), teals[3], [x, y - .06, z + .035], [tip, s * .4, 0], [.13, .15, .035]); R.gleam(ball(1, 10, 8), 0xfffbe8, [x - .06, y + .1, z + .05], [0, 0, 0], [.055, .06, .03]); } });
  R.awake.visible = false;
  // an ear, a shoulder and a foot have broken off, and long cracks run over it
  R.solids = R.solids.filter(g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)); return !(c.x > 1.3 && c.y > 3) && !(c.x > 1.1 && c.z > 1.3); });
  R.broke([[.6, 9], [1.0, 2.9], [1.42, 2.28], [1.75, 1.95], [2.05, 1.35], [2.4, 1.1]], { where: (x, y) => x > 1.5 && y > 1.5 }); R.add(cyl(.17, .24, .16, 7), dark, [1.36, 3.24, -1.05], [0, 0, -1.2]);
  { const foot = R.solids.length; egg(1.42, .62, 1.42, .5, .62, .3, hand); for (const [k, h] of [[-.26, .95], [0, 1.06], [.26, .95]]) R.mark(ball(1, 10, 8), dark, [1.42 + k * .85, h, 1.66 - (h > 1 ? .04 : 0)], [0, 0, 0], [.1, .12, .05]); R.lean(foot, null, [1.42, .62, 1.42], [-1.15, .5, .3], [1.15, -.3, .55]); R.foot(2.55, 1.95, .5); R.add(cyl(.3, .4, .16, 9), dark, [1.36, .42, 1.42], [PI / 2 - .1, .24, 0]);
    const ear = R.solids.length; egg(0, 0, 0, .2, .42, .34, dark); R.lean(ear, null, [0, 0, 0], [.2, .5, 1.3], [2.9, .2, .1]); R.foot(2.9, .1, .4); }
  const web = (pts, at, wide) => { for (let i = 1; i < pts.length; i++) R.mark(tube([at(...pts[i - 1]), at((pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2), at(...pts[i])], wide * (1 - (i - 1) / pts.length), 4, 5), 0x5a4a66); }, belly = (x, y) => { const q = Math.sqrt(Math.max(0, 1 - (x / 1.75) ** 2 - ((y - 1.35) / 1.75) ** 2)); return [x, y, -1.3 + q * 1.4]; };
  web([[.86, .4], [.72, .22], [.78, .05], [.66, -.12], [.7, -.3]], (x, y) => on(x, y, 1.0), .032); web([[.72, .22], [.6, .2], [.52, .12]], (x, y) => on(x, y, 1.0), .022); web([[-.88, .1], [-.76, -.06], [-.8, -.22], [-.68, -.4]], (x, y) => on(x, y, 1.0), .028); web([[-1.5, 1.95], [-1.28, 1.6], [-1.36, 1.3], [-1.15, .95]], belly, .032); web([[1.3, 2.2], [1.1, 1.85], [1.2, 1.55], [1.02, 1.2]], belly, .03);
  for (const [x, z, s] of [[2.3, -.35, .42], [2.75, -.8, .34], [2.1, .25, .26], [3.4, -.2, .3], [2.05, 1.15, .22], [-2.2, .9, .24]]) R.rubble(x, z, s, [body, dark, light]);
  // carved bands, broken corners of its old seat
  R.add(new THREE.TorusGeometry(1.06, .09, 8, 40), golds[1], [0, 2.17, -1.12], [PI / 2 + .1, 0, 0], [1, .86, 1]); R.glow(new THREE.OctahedronGeometry(.17), teals[2], [0, 1.98, -.13], [.1, 0, 0], [1, 1.25, .6]);
  R.wall(-2.9, -2.5, 2.9, -2.5, t => 1.0 + Math.sin(t * 7 + 1) * .55 + (t < .2 ? 1 : 0), { colors: GREY, moss: .8, deep: .55 });
  for (const [x, z, h] of [[-3.1, .9, 1.5], [3.2, .5, .7]]) { R.add(block(.8, .2, .8, .04), stones[2], [x, .1, z]); for (let i = 0; i * .4 < h; i++) R.add(cyl(.27, .29, .4, 10), R.pick(GREY), [x + R.between(-.03, .03), .4 + i * .4, z + R.between(-.03, .03)], [0, i, 0]); R.foot(x, z, .45); R.moss(x, .6 + Math.floor(h / .4) * .4 + (h % .4 > .01 ? .0 : -.4), z, .27, .26); }
  for (const [x, z, s] of [[3.3, 1.7, .4], [-2.7, 2.1, .34]]) R.rubble(x, z, s, GREY);
  for (let i = 0; i < 3; i++) R.add(cyl(.27, .29, .5, 10), R.pick(GREY), [-3.55 + i * .62, .27, 2.0 - i * .22 + (i > 1 ? .12 : 0)], [PI / 2, 1.2 + i * .12, 0]); R.footing(-3.5, 2, -2.4, 1.6, .32); R.worn(.6, { where: (x, y, z) => Math.abs(x) > 2.3 || z < -2.2 });
  // moss over head, shoulders and knees
  const cap = (cx, cy, cz, sx, sy, sz, low, c) => { const g = new THREE.SphereGeometry(1, 26, 10, 0, PI * 2, 0, low), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - (y - Math.cos(low)) / (1 - Math.cos(low)), drop = k * k * (Math.sin(a * 5 + cx * 7) * .1 + Math.sin(a * 9 + 1) * .06); p.setXYZ(i, p.getX(i) * (1 + drop * .3), y - drop, p.getZ(i) * (1 + drop * .3)); } R.add(g, c, [cx, cy, cz], [cx === 0 ? tip * .4 : 0, 0, 0], [sx, sy, sz]); };
  cap(0, 3.13, -1.0, 1.5, 1.2, 1.24, .82, 0x82bc5c); for (const s of [-1, 1]) { if (s < 0) cap(s * 1.7, 1.74, -1.05, .61, .7, .65, 1.05, 0x67a457); cap(s * 1.12, .43, .35, .59, .54, 1.18, .7, 0xa3c763); }
  // flowers and leaves lying on the moss
  R.ivy(70, (u, v) => { const a = u * 2 * PI, q = v * .66, p = [Math.sin(q) * Math.cos(a) * 1.5, 3.13 + Math.cos(q) * 1.22, -1 + Math.sin(q) * Math.sin(a) * 1.25]; return { p, n: [p[0], p[1] - 3, p[2] + 1] }; }, { droop: false });
  R.ivy(26, (u, v) => { const a = u * 2 * PI, q = v * .7, p = [Math.sin(q) * Math.cos(a) * 1.52, 3.16 + Math.cos(q) * 1.23, -1 + Math.sin(q) * Math.sin(a) * 1.27]; return { p, n: [p[0], p[1] - 3, p[2] + 1] }; }, { droop: false, colors: [0xfdf6ea, 0xeda0bd, 0xfdf6ea], size: .19 });
  R.ivy(110, (u, v) => { const a = -PI * .95 + u * 1.1, y = .2 + v * 1.9, k = Math.sqrt(Math.max(.1, 1 - ((y - 1.35) / 1.75) ** 2)); return { p: [Math.cos(a) * 1.78 * k * 1, y, -1.3 - Math.sin(a) * 1.42 * k * .4], n: [Math.cos(a), 0, .6] }; }, { keep: (u, v) => Math.sin(u * 7 + v * 4) > -.3 });
  R.vine([[1.2, 2.0, -.3], [1.4, 1.75, -.28], [1.62, 1.5, -.05], [1.68, 1.1, .1]], [.5, 0, 1], { count: 40, spread: .16 });
  R.pile(2.6, -.35, .95, .7, 26, [body, dark, light]); R.pile(-2.7, -.3, .75, .55, 18, GREY); R.pile(3.3, 1.2, .55, .35, 12, GREY); R.pile(2.6, -2.2, .6, .5, 12, GREY); R.pile(-3.6, -1.6, .7, .6, 14, GREY);
  // the tablet in its lap
  const T = -.24;
  R.add(slab([[-.56, 0], [.56, 0], [.62, .1], [.6, 1.1], [.48, 1.28], [-.4, 1.3], [-.6, 1.14], [-.62, .1]], .2), stones[1], [0, .34, .34], [T, 0, 0]); R.add(slab([[-.48, .1], [.48, .1], [.5, 1.06], [.4, 1.18], [-.36, 1.2], [-.5, 1.06]], .04), stones[4], [0, .34, .55], [T, 0, 0]);
  R.words(0, .98, .43, .68, .23, teals[1], [T, 0, 0]);
  R.tablet = { at: [0, 1, .45], size: [1.4, 1.4, .6], stand: [0, 1.75] };
  return R.build({ grow: .8, fade: .15 });
}

// ---------------------------------------------------------------- 6. the glasshouse
function glass(turn) {
  const R = new Ruin(turn, 67), iron = 0x3a8f86, deep = teals[0], brick = [corals[1], 0xb8604e, 0xcf7358], W = 2.1, back = -3, front = .7, low = .62;
  for (let i = -4; i <= 4; i++) for (let j = -6; j <= 3; j++) { if (Math.abs(i) > 3 && j > 1) continue; R.floor(block(.53, .1, .53, .02), (i + j) & 1 ? 0xf0e4c4 : 0x9db8a8, [i * .54, .02, j * .54]); R.bare.push([i * .54, j * .54, .42]); }
  R.wall(-W, front, -W, back, () => low, { colors: brick, tall: .2, long: .42, deep: .28 }); R.wall(-W, back, W, back, t => t > .6 ? .35 : low, { colors: brick, tall: .2, long: .42, deep: .28 }); R.wall(W, back, W, front, t => t > .8 ? .2 : t > .45 && t < .66 ? .1 : low, { colors: brick, tall: .2, long: .42, deep: .28 });
  R.add(block(.34, .09, front - back + .3, .02), 0xf0e4c4, [-W, low + .04, (front + back) / 2]); R.add(block(W * 1.2, .09, .34, .02), 0xf0e4c4, [-W * .4, low + .04, back]); R.add(block(.34, .09, 1.5, .02), 0xf0e4c4, [W, low + .04, back + .75]); R.add(block(.34, .09, .9, .02), 0xf0e4c4, [W + .55, .3, -.35], [0, .4, .8]);
  // the ribs swell outward and meet in a point, like a flower bud
  const rib = t => { const q = t * PI / 2; return [W * (Math.cos(q) + .1 * Math.sin(q * 2)) * (1 - t * .0), low + 1.05 * Math.min(1, t * 2.2) + 2.05 * Math.sin(q) ** 1.35 * (t > 0 ? 1 : 0)]; };
  const pt = (s, t, z) => { const [x, y] = rib(t); return [s * x, y, z]; }, N = 5, zs = Array.from({ length: N }, (_, i) => front + (back - front) * i / (N - 1)), ts = [0, .2, .42, .64, .84, 1];
  const left = (s, i) => (s > 0 ? [.3, .5, .28, .7, 1] : [1, .62, .9, 1, 1])[i]; // most ribs on the right have snapped
  zs.forEach((z, i) => { for (const s of [-1, 1]) { const end = left(s, i); R.add(tube(Array.from({ length: 9 }, (_, k) => pt(s, end * k / 8, z)), i === 0 ? .075 : .05, 26, 6), iron); } });
  for (const s of [-1, 1]) for (const t of ts.slice(1, 5)) for (let i = 0; i < N - 1; i++) { if (t > left(s, i) || t > left(s, i + 1)) continue; const a = pt(s, t, zs[i]), b = pt(s, t, zs[i + 1]); R.add(tube([a, [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], b], .028, 2, 5), iron); }
  // the ridge broke in the middle, and its front end hangs
  R.add(tube([pt(1, 1, -1.5), pt(1, 1, -2.2), pt(1, 1, back)], .07, 4, 6), golds[1]); R.add(tube([pt(1, 1, front), [.02, rib(1)[1] - .12, .1], [.12, rib(1)[1] - .5, -.45]], .07, 8, 6), golds[1]);
  for (const [x, z, a, l] of [[2.75, -.9, .5, 1.5], [2.9, -.1, 1.3, 1.1], [.55, -.35, .4, .9]]) R.add(tube([[x, .12, z], [x + Math.cos(a) * l * .5, .3, z + Math.sin(a) * l * .5], [x + Math.cos(a) * l, .1, z + Math.sin(a) * l]], .05, 12, 6), iron);
  const peak = rib(1)[1]; for (const z of [front, back]) { R.add(cyl(.02, .09, .5, 8), golds[1], [0, peak + .3, z]); R.add(ball(.11), golds[1], [0, peak + .14, z]); }
  // whiplash curls in the front gable, and lilies of iron
  const curl = (s, big, x, y, z, turns = 1.35, r0 = .42) => tube(Array.from({ length: 22 }, (_, k) => { const t = k / 21, a = t * turns * 2 * PI, r = r0 * big * (1 - t * .85); return [x + s * (r0 * big - Math.cos(a) * r), y + Math.sin(a) * r, z]; }), .035 * big + .012, 44, 6);
  R.add(curl(-1, 1, -.06, 2.9, front), iron); R.add(curl(-1, .62, -.95, 2.3, front), iron);
  R.add(tube([[-1.95, 1.9, front], [-1.2, 2.05, front], [-.6, 2.5, front], [0, 2.62, front], [.3, 2.45, front + .03]], .045, 30, 6), iron);
  // the door frame, with its right side snapped, and shards of glass on the floor
  for (let i = 0; i < 26; i++) { const x = R.between(-1.0, 3.6), z = R.between(-2, 1.4), k = R.between(.1, .26), a = R.between(0, 6), m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [k, k * .3], [k * .6, k * 1.2]].map(p => new THREE.Vector2(...p)))), new THREE.MeshBasicMaterial({ color: R.pick([0xd6fff2, 0x8fd8c4, 0xf2b63d, 0xe27fa6, 0xffffff]), transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, .13, z); m.rotation.set(-PI / 2, 0, a); m.renderOrder = 1; R.group.add(m); }
  R.add(tube([[.95, .05, front], [.94, .5, front], [.98, .95, front + .04]], .05, 12, 6), deep);
  for (const s of [-1]) R.add(tube([[s * .95, .05, front], [s * .93, 1.2, front], [s * .75, 1.9, front], [s * .3, 2.35, front], [0, 2.6, front]], .05, 26, 6), deep);
  // glass that is left, pale and see-through
  const pane = new THREE.MeshBasicMaterial({ color: 0xd6fff2, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }), bright = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }), colored = [0x59b3a4, 0xf2b63d, 0xe27fa6].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }));
  const sheet = (corners, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => corners[i]), 3)); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; R.group.add(mesh); };
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (const s of [-1, 1]) for (let i = 0; i < N - 1; i++) for (let k = 0; k < 5; k++) {
    if (ts[k + 1] > left(s, i) || ts[k + 1] > left(s, i + 1) || R.r() < (s > 0 ? .7 : .58)) continue;
    const a = pt(s, ts[k], zs[i]), b = pt(s, ts[k], zs[i + 1]), c = pt(s, ts[k + 1], zs[i + 1]), d = pt(s, ts[k + 1], zs[i]); sheet([a, b, c, d], k === 3 ? R.pick(colored) : pane);
    if (k !== 3) sheet([lerp(a, b, .18), lerp(a, b, .34), lerp(d, c, .5), lerp(d, c, .34)], bright);
  }
  // inside: big leaves in two long planters, a tall one at the back
  const leaf = (x, y, z, long, wide, way, lean, c) => { const g = ball(1, 10, 8).rotateX(PI / 2), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const t = (p.getZ(i) + 1) / 2, k = Math.sqrt(Math.max(0, Math.sin(PI * t ** .8))), q = p.getX(i); p.setXYZ(i, q * wide * k, p.getY(i) * .025 + q * q * wide * .3 + Math.sin(t * 2.4) * long * lean, t * long); } R.add(g, c, [x, y, z], [0, way, 0]); };
  const plant = (x, y, z, size, n, colors) => { for (let i = 0; i < n; i++) leaf(x, y, z, size * R.between(.8, 1.15), size * .2, i / n * 2 * PI + R.between(-.2, .2), R.between(.45, .8), R.pick(colors)); };
  for (const s of [-1, 1]) { R.add(block(.62, .42, 2.5, .03), woods[1], [s * 1.55, .24, -1.65]); R.mark(block(.5, .04, 2.36, .01), 0x4b3038, [s * 1.55, .45, -1.65]); for (const z of [-2.5, -1.7, -.9]) plant(s * 1.5, .46, z, .72, 8, [0x3a8152, 0x67a457, 0x22624c]); R.footing(s * 1.55, -2.7, s * 1.55, -.6, .38); }
  R.add(cyl(.42, .3, .5, 12), corals[1], [0, .3, -2.35]); R.add(cyl(.47, .47, .12, 12), corals[2], [0, .54, -2.35]); R.foot(0, -2.35, .5); R.add(cyl(.07, .1, 1.1, 7), woods[1], [0, 1.1, -2.35]); plant(0, 1.6, -2.35, 1, 10, [0x67a457, 0x3a8152, 0xa3c763]);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; R.add(ball(1, 10, 8), 0xf0634a, [Math.sin(a) * .16, 1.74, -2.35 + Math.cos(a) * .16], [.8, a, 0], [.09, .26, .05]); }
  // vines on the outside
  R.ivy(150, (u, v) => { const t = v * .75, [x, y] = rib(t); return { p: [-x - .05, y, back + .3 + u * 1.9], n: [-1, .5, 0] }; }, { keep: (u, v) => v < 1 - u * .7 });
  R.ivy(80, (u, v) => { const [x, y] = rib(.15 + v * .85); return { p: [-x + R.between(-.1, .1), y + .06, front + .07], n: [0, .2, 1] }; }); R.ivy(34, (u, v) => { const [x, y] = rib(.2 + v * .8); return { p: [-x + R.between(-.12, .12), y + .08, front + .1], n: [0, .2, 1] }; }, { colors: [0xc9c0da, 0xaaa0c4, 0xefeaf2], size: .18 });
  R.vine([[-.2, 3.72, front + .08], [-.35, 3.3, front + .1], [-.28, 2.95, front + .1]], [0, 0, 1], { count: 26, colors: [0xc9c0da, 0xaaa0c4] });
  R.ivy(50, (u, v) => ({ p: [W + .16, .05 + v * .62, back + .3 + u * 2], n: [1, 0, 0] })); R.ivy(50, (u, v) => ({ p: [-W - .05 + u * .9, .05 + v * .7, front + .16], n: [0, 0, 1] }), { keep: (u, v) => v < .9 - u });
  R.gone((x, zz) => Math.hypot(x - 1.6, zz - .6) < .5 || Math.hypot(x + .9, zz - .9) < .4 || (x > 1.3 && zz > 1) || (x < -1.5 && zz > .9) || Math.hypot(x - .5, zz + 1.3) < .3); for (const [x, zz, s] of [[2.7, -1.0, .22], [2.45, -.55, .26], [3.0, -.5, .2], [2.4, -1.4, .2], [3.3, .2, .22], [2.6, -2.6, .24], [1.0, .3, .16], [-2.6, 1.2, .2]]) R.rubble(x, zz, s, brick); R.worn(.35, { where: (x, y, zz, s) => s.y < .4 });
  R.pile(2.6, -.9, .85, .6, 30, brick); R.pile(-2.65, .4, .55, .35, 16, brick); R.pile(2.5, -2.7, .6, .45, 16, brick); R.pile(.9, -.5, .4, .25, 10, brick);
  // the tablet: enamel in an iron frame that grows like a plant
  const z = 1.75, T = -.16, frame = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w * .42, 0); s.quadraticCurveTo(0, -h * .05, w * .42, 0); s.bezierCurveTo(w * .62, h * .3, w * .4, h * .55, w * .52, h * .78); s.bezierCurveTo(w * .5, h, w * .2, h * .96, 0, h * 1.07); s.bezierCurveTo(-w * .2, h * .96, -w * .5, h, -w * .52, h * .78); s.bezierCurveTo(-w * .4, h * .55, -w * .62, h * .3, -w * .42, 0); return s; };
  R.floor(cyl(1.05, 1.1, .12, 24), 0xf0e4c4, [0, .04, z]); R.add(cyl(.5, .62, .16, 16), brick[0], [0, .18, z]); R.foot(0, z, .55); for (let i = 0; i < 6; i++) R.bare.push([Math.cos(i) * .7, z + Math.sin(i) * .7, .4]);
  R.add(slab(frame(1.2, 1.42), .14), iron, [0, .5, z - .1], [T, 0, 0]); R.add(slab(frame(1.02, 1.24), .05), golds[1], [0, .58, z + .025], [T, 0, 0]); R.add(slab(frame(.95, 1.16), .045), 0xfbf3dc, [0, .62, z + .045], [T, 0, 0]);
  for (const s of [-1, 1]) { R.add(tube([[0, .22, z + .05], [s * .35, .3, z + .1], [s * .62, .55, z + .06], [s * .66, .9, z - .02], [s * .8, 1.1, z - .06], [s * .92, .98, z - .04], [s * .84, .88, z - .03]], .045, 34, 6), iron); R.add(ball(1, 10, 8), pinks[2], [s * .84, .9, z], [0, 0, s * .4], [.09, .13, .08]); }
  R.add(ball(1, 10, 8), pinks[1], [-.07, 2.06, z - .28], [0, 0, .5], [.08, .16, .07]); R.add(ball(1, 10, 8), pinks[1], [.07, 2.06, z - .28], [0, 0, -.5], [.08, .16, .07]); R.add(ball(1, 10, 8), pinks[3], [0, 2.1, z - .25], [0, 0, 0], [.07, .18, .07]);
  R.words(0, 1.14, z + .02, .62, .22, 0x2f6e68, [T, 0, 0]);
  R.add(tube([[2.5, .08, 1.1], [2.9, .16, 1.4], [3.2, .3, 1.35], [3.35, .22, 1.05]], .06, 16, 6), iron); for (const [x, zz, s] of [[2.55, .35, .26], [2.95, .75, .2], [2.4, 1.6, .2]]) R.rubble(x, zz, s, brick);
  R.tablet = { at: [0, 1.25, z], size: [1.5, 1.8, .6], stand: [0, 3.1] };
  return R.build({ grow: 1, fade: .5, flip: true });
}

// The chosen one comes first.
export const RUINS = [
  { id: 'stone', name: 'Overgrown Stone', make: stone },
  ...MORE,
  { id: 'deco', name: 'Art Deco', make: deco }, { id: 'moon', name: 'Moon Observatory', make: moon },
  { id: 'bath', name: 'Tiled Bathhouse', make: bath }, { id: 'guardian', name: 'Sleeping Guardian', make: guardian }, { id: 'glass', name: 'Art Nouveau Glasshouse', make: glass },
];
