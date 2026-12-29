// The High Peaks in the divided land: three levels of bare rock and wind-blown snow, one above the other, with old gates between them.
import { ns, seed, ss, G } from './engine.js';
import { arch, column, fallen, wall } from './kit.js';
import { moon, person as folk, peaks, spirit, stele, sun, waves, zigzag } from './carve.js';
import { blob, firKind, massif } from './massif.js';
import { SNOWS, TROD } from './biome-climb-firs.js';
export function make() {
  seed(190); const raw = blob(0, 0, 99, 43), rock = { cap: .34, out: 1.4, rim: [-.4, .9], ledge: 1.4, warm: '#a9a3ac' };
  const g = massif('peaks', { seed: 21, snowy: true, raw: (u, v) => Math.min(raw(u, v), 43 - v), steps: [{ u: -42.4, v: 42, h: 3 }], tufts: 16, wayWide: 1.4,
    raised: [{ raw: blob(4, -14, 74, 23), h: 3, seed: 12, steps: [{ u: -34, v: 6 }], o: rock }, { raw: blob(14, -20, 46, 14), h: 3, on: 0, seed: 17, rough: .4, steps: [{ u: -8, v: -8 }], o: rock }, { raw: blob(22, -25, 25, 7.5), h: 3, on: 1, seed: 23, rough: .25, steps: [{ u: 18, v: -18.4 }], o: rock }],
    ways: [[[-42.4, 38], [-41, 28], [-34, 18], [-34, 10]], [[-41, 28], [-20, 25], [4, 27], [16, 27]], [[-34, 2], [-26, -2], [-14, 2], [-8, -4]], [[-8, -12], [2, -16], [14, -13], [18, -14]], [[18, -21.5], [22, -25]]], keep: [[30, 27, 12], [-62, 14, 8], [24, -25, 6], [52, -4, 5], [-46, -14, 6]],
    snow: (u, v) => 2 - 5 * ss(.52, .86, ns(u * .1 + 40, v * .16 + 15)), snowTones: SNOWS, onSnow: TROD, tones: ['#66708a', '#76809a', '#8790a8', '#98a1b6'], floor: `c = mix(c, ${G('#6d7594')}, edge(.7, ns(q*vec2(2.6, 4.4))));` });
  const { r } = g; for (const [u, v] of [[-34, 3], [-8, -11], [18, -21.2]]) g.place(u, v, h => { arch(h.on(0, 0), 1.95, 1.9, { deep: .4, w: .34, snow: .9, keep: f => u !== -8 || f < .3 || f > .55 }); for (const s of [-1, 1]) column(h, s * 3.6, .4, .32, s > 0 ? 4 : 2, { head: s > 0 }); fallen(h, [[4.6, 1.2, .3], [-4.8, 1, .22]], .9); });
  g.place(24, -27, h => { for (const [x, f] of [[-3, 0], [0, 1], [3, 2]]) stele(h, x, 0, 1.9, 3 + (f === 1 ? .7 : 0), .5, (c, w, q) => { [sun, spirit, moon][f](c, 0, q * .72, .34); waves(c, -.65, .65, .75, 3, .07); folk(c, 0, .95, .5); zigzag(c, -.7, .7, .2, 6, .16); }, { lean: (f - 1) * .03 }); });
  g.place(-62, 13, h => { wall(h.on, [[-4, 2], [-4, -2.6], [4, -2.6]], t => .6 + 1.9 * ss(.1, .5, t), { snow: .9, thick: .3 }); fallen(h, [[3, 1.6, .3], [2.2, 2.4, .2]], .9); });
  // single needles of rock
  g.strew(11, () => .5, (u, v) => { const s = .7 + r() * .9; g.stone(u, v, s, { cap: .4, sides: 11, rz: .1 }); }); g.strew(8, () => .6, (u, v) => g.heap(u, v, .4 + r() * .6, .5));
  const firs = firKind(g, 6, 1.05, { snow: .9, slim: .85 }); g.strew(4.6, (u, v) => .75 * ss(.52, .7, ns(u * .08 + 53, v * .1 + 7)) + .03, (u, v) => g.tree(firs, u, v, 1.05));
  return g.finish({ shade: [.44, .54, .86], sun: [1.08, 1.05, 1.0] });
}
