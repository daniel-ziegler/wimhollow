// The Foot of the Mountain in the divided land: wide green ground with firs, old walls and drifts of poppies, where every way up begins.
import { G, ns, seed, ss, clamp } from './engine.js';
import { arch, column, fallen, lying, wall } from './kit.js';
import { sun, moon, peaks, stele, person as folk, waves } from './carve.js';
import { blob, bushKind, firKind, flowersOf, massif, poppiesOf } from './massif.js';
export const WAY = `if (a.z > -.96 && a.z <= 0.) { float w = a.z + 1. + (ns(q*vec2(2.2, 3.4)) - .5)*.2; c = mix(c, ${G('#a39a72')}, edge(.16, w)*.8); c = mix(c, mix(${G('#bda884')}, ${G('#cdbb98')}, edge(.5, ns(q*vec2(1.2, 2.6) + 3.))), edge(.26, w)); }`;
export function make() {
  seed(101); const raw = blob(0, 0, 80, 38), g = massif('foot', { seed: 11, raw: (u, v) => Math.min(raw(u, v), 66 - u), flats: [[.7, 36, 3], [65, 18, 0]], floor: WAY, tufts: 95,
    raised: [{ raw: blob(18, -17, 34, 12), h: 3, seed: 3, steps: [{ u: 8, v: -6 }] }],
    ways: [[[0, 40], [1, 28], [-8, 16], [-30, 6], [-50, 4], [-64.3, 5], [-64.3, 1]], [[-8, 16], [14, 13], [40, 17], [68, 19]], [[3, 14], [8, 4], [8, -3]], [[8, -10], [20, -16], [38, -18]]],
    snow: (u, v) => Math.max(-1.2, (-20 - v) * .05 + (ns(u * .09, v * .12) - .5) * 3.4 - .9), keep: [[-30, -12, 7], [36, 26, 5]] });
  const { r } = g; g.cross([4.1, 58.2, 0], [0, 33.6, 0], { seed: 1 }); g.cross([64.5, 19, 0], [81.5, 20.2, 0], { seed: 7 });
  g.place(-30, -13, h => { column(h, -4, 0, .4, 5, { head: true }); column(h, -1.4, -1, .4, 5, { head: true }); column(h, 1.4, -1, .4, 3); column(h, 4, 0, .4, 1); lying(h, 3, 3.2, .38, 2.6, 1.7); wall(h.on, [[-5.5, -3.4], [5.5, -3.6]], t => 1.9 - 1.3 * ss(.4, .9, t), { thick: .3 }); fallen(h, [[-2.4, 2.4, .3], [.6, 1.8, .2], [5.6, 1.4, .3]], .4);
    stele(h, 0, -2.2, 1.9, 3, .5, (c, w, q) => { sun(c, 0, q * .8, .24, 12); peaks(c, 0, q * .42, .62, .6); folk(c, -.4, .2, .55); folk(c, .4, .2, .55); }); });
  g.place(36, 26, h => { arch(h.on(0, 0), 1, 1.8, { deep: .34, w: .3, keep: f => f > .4 || f < .2 }); wall(h.on, [[1.5, 0], [5, .4]], t => 1.7 - 1.3 * t, { thick: .3 }); fallen(h, [[-.6, 1.2, .24], [2.4, 1.4, .3], [-2.6, .4, .3]], .3); });
  const firs = firKind(g, 7, 1.3, { snow: .35 }), small = firKind(g, 2, .75, { snow: .3 }), heath = bushKind(g, 4), red = poppiesOf(g, 14), blue = flowersOf(g, 8, ['#4a6fd0', '#5f86e0', '#7ea3ee']), wood = (u, v) => ss(.42, .66, ns(u * .055 + 3, v * .07 + 8) * .7 + ns(u * .16, v * .19 + 4) * .3);
  g.strew(3.4, (u, v) => wood(u, v) * .8 + .03, (u, v) => g.tree(r() < .1 ? small : firs, u, v, 1.3)); g.strew(9, () => .55, (u, v) => g.heap(u, v, .35 + r() * .45, .12)); g.strew(6, (u, v) => .5 * (1 - wood(u, v)), (u, v) => g.bush(heath, u, v));
  g.strew(7.5, () => .5, (u, v) => g.patch(red, u, v, 2.2, 1.2, 20)); g.strew(8, () => .5, (u, v) => g.patch(blue, u, v, 1.6, .9, 9));
  return g.finish();
}
