// The Old Bridges in the divided land: single peaks in the mist with stone bridges between them, and a ruined watchtower.
import { at, ns, seed, ss } from './engine.js';
import { arch, fallen, wall } from './kit.js';
import { blob, bushKind, firKind, flowersOf, massif, outline, poppiesOf } from './massif.js';
import { peaks, spirit, stele, sun, waves } from './carve.js';
import { earth, PATH } from './earth.js';
export function make() {
  seed(185); const I = [[-29.2, 29.7, 15, 10], [-2.1, 1.3, 17.6, 12], [33, 8.1, 12, 9.5], [16.8, 36.5, 13.5, 9.5], [-13, -39.3, 13.5, 9.5]].map(([u, v, r, q]) => blob(u, v, r, q, 2.4));
  // The Hot Springs, whose ground lies on the end of the third.
  const springs = outline(blob(0, 0, 71, 41), 73, 42, 34);
  const g = massif('bridges', { beside: { inside: (u, v) => springs.inside(u - 121, v + 6.8), under: true }, other: { tones: ['#47885c', '#5a9e60', '#79b368', '#a0c573'], by: at(-121, 6.8), from: '36.', to: '45.' }, seed: 44, raw: I[0], isles: I.slice(1), rough: .35, tufts: 95, ways: [[[-40, 28], [-28, 27], [-21, 24]], [[-8, 8], [-2, 5], [10, 4]], [[25, 6.5], [33, 8], [42, 8]]], joins: [[[42, 8], [45, 7.3], [48, 6.5], [53, 6.3]]], keep: [[-4, -3, 5]], more: earth(), floor: PATH, earthen: true, snow: (u, v) => -1.3 + (ns(u * .14, v * .2) - .5) * 4 });
  g.cross([-21.5, 24.6, 0], [-10, 9.4, 0], { seed: 2 }); g.cross([12, 4, 0], [24.5, 6.5, 0], { seed: 5 }); /* The Hot Springs' ground reaches up to here, so a third bridge lay on grass. */ g.cross([41.5, 8, 0], [54.6, 6.6, 0], { seed: 9, gone: true });
  const { r } = g, R = 2.1; g.place(-4, -3.4, h => { wall(h.on, Array.from({ length: 16 }, (_, i) => { const a = Math.PI / 2 - i / 16 * 6.283; return [Math.cos(a) * R, Math.sin(a) * R * .98]; }), t => .5 + 5 * ss(.14, .42, t) * ss(.98, .66, t), { closed: true, round: .5, thick: .27, row: .2, snow: .5, level: h.on(0, 0).y, gap: (m, y) => (Math.abs(m - 4.8) < .3 || Math.abs(m - 8.4) < .3) && y > 2.2 && y < 3.2 || m < .75 || m > 12.4 }); fallen(h, [[1.2, 3, .32], [2.3, 2.6, .22], [3.2, 1, .28], [-1.2, 2.8, .2]], .5); });
  g.place(-33, 25.4, h => { stele(h, 0, 0, 1.5, 2.5, .5, (c, w, q) => { sun(c, 0, q * .78, .2, 12); peaks(c, 0, q * .4, .52, .5); }, { turn: .12, lean: .05 }); }); g.place(36, 3.6, h => { stele(h, 0, 0, 1.3, 2.1, .45, (c, w, q) => { spirit(c, 0, q * .66, .42); waves(c, -.42, .42, .5, 3, .05); }, { turn: -.1, lean: -.07 }); });
  const firs = firKind(g, 6, 1, { snow: .4 }), heath = bushKind(g, 3), red = poppiesOf(g, 10), blue = flowersOf(g, 7, ['#4a6fd0', '#5f86e0', '#7ea3ee']); g.strew(3.6, () => .4, (u, v) => g.tree(firs, u, v, 1)); g.strew(5, () => .3, (u, v) => g.heap(u, v, .3 + r() * .3, .2)); g.strew(4, () => .4, (u, v) => g.bush(heath, u, v)); g.strew(4.4, () => .7, (u, v) => g.patch(r() < .6 ? red : blue, u, v, 1.6, 1, 14));
  return g.finish();
}
