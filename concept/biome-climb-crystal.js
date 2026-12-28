// The Crystal Ravine in the divided land: dark rock with violet and blue crystals over a wide ground, and the gate of an old mine.
import { at, G, ns, pick, rr, seed, shade, ss } from './engine.js';
import { cluster, fallen, TURN } from './kit.js';
import { block, cutFrom } from './oldstone.js';
import { gem, laid, moon, peaks, person as folk, spirit, stele, sun, waves, zigzag } from './carve.js';
import { door } from './crystal-door.js';
import { blob, bushKind, firKind, flowersOf, massif } from './massif.js';
export function make() {
  seed(166); const VIO = ['#3d2f74', '#6450ad', '#947fdc', '#c3b2f4', '#f0e8ff'], AQUA = ['#1f4f7e', '#3787b4', '#66bdd8', '#a5e4ec', '#ecfdfb'], ROSE = ['#63306f', '#a04f9f', '#d383c4', '#f0b6de', '#ffeaf6'], DARK = '#747d9c', DU = 14, DV = -14, rock = { color: DARK, warm: '#8f8aa8', out: 1.3, rim: [-.3, .7], cap: .22, ledge: 1.4 };
  const g = massif('crystal', { seed: 27, rock: '#747d9c', raw: blob(0, 0, 86, 47), flats: [[-4.1, 44, 3]], tufts: 34, raised: [{ raw: blob(12, -26, 52, 13), h: 4.8, seed: 9, flats: [[DU, DV, 6]], o: { ...rock, calm: u => 1 - .92 * ss(7, 5, Math.abs(u - DU)) } }, { raw: blob(-58, -8, 17, 9), h: 3, seed: 31, steps: [{ u: -52, v: 1 }], o: rock }],
    ways: [[[-4.1, 46], [-6, 32], [-2, 18], [8, 4], [DU, -8]], [[-6, 32], [-28, 20], [-46, 14], [-52, 5]], [[-2, 18], [22, 16], [46, 14], [62, 6]]], keep: [[DU, -8, 6], [46, 24, 7], [-30, 2, 7], [62, 4, 5]],
    snow: (u, v) => -1 + (ns(u * .09 + 7, v * .13) - .5) * 4 + ss(-24, -34, v) * 2, tones: ['#4b6f86', '#57808f', '#6a949a', '#84a9a6'],
    floor: `{ float r = ns(q*vec2(.25, .4) + 60.)*.7 + ns(q*2.4 + 3.)*.3; vec3 w = mix(${G('#7f87a4')}, ${G('#959bb4')}, edge(.5, ns(q*vec2(1.1, 2.) + 4.))); w = mix(w, ${G('#6d7594')}, edge(.7, ns(q*vec2(2.6, 4.4)))); c = mix(c, w, edge(.47, r)); if (a.z > -.96) c = mix(c, mix(${G('#8d8fb0')}, ${G('#a9a8c6')}, edge(.5, ns(q*vec2(1.2, 2.6)))), edge(.2, a.z + 1. + (ns(q*vec2(2.2, 3.4)) - .5)*.2)); }` });
  const { r } = g; cutFrom('#8790b0'); g.place(DU, DV + 1.5, h => door(h, h.on(0, 0)));
  for (const [u, v, w, q, art] of [[4, -4, 1.7, 3.2, 0], [24, -5, 1.5, 2.7, 1], [-34, 1, 1.7, 3, 0], [-27, 0, 1.4, 2.4, 1], [50, 22, 1.6, 2.9, 0]]) g.place(u, v, h => stele(h, 0, 0, w, q, .6, (c, W, H) => { if (art) { sun(c, 0, H * .78, .19, 12); for (const x of [-.34, 0, .34]) gem(c, x, .72, .8); waves(c, -.5, .5, .42, 3, .06); } else { moon(c, 0, H * .86, .2); peaks(c, 0, H * .52, .55, .62); for (const x of [-.34, .34]) folk(c, x, H * .24, .56); zigzag(c, -.6, .6, .2, 5, .16); } }, { turn: art ? -.12 : .1, lean: art ? -.06 : .05 }));
  g.place(0, 8, h => { laid(h, -6, 0, 1.7, 2.4, (c, w, q) => { spirit(c, 0, q * .64, .55); waves(c, -.55, .55, .45, 3, .06); }, { turn: .5, lean: .07, broken: true }); fallen(h, [[-3, -3, .5], [-8, 2, .3], [12, -2, .42]], .5); }); cutFrom(null);
  // clusters in fields, the larger ones where they are dense
  const rich = (u, v) => ns(u * .07 + 5, v * .09 + 9); g.strew(5, (u, v) => ss(.4, .7, rich(u, v)) * .75 + .06, (u, v) => { const s = .6 + 1.3 * r() * ss(.3, .7, rich(u, v)); if (!g.room(u, v, s * .8)) return; const p = g.on(u, v); cluster({ on: g.on, taken: g.taken }, u, v, s, [VIO, AQUA, ROSE][Math.floor(rich(v + 40, u) * 8) % 3], 4 + Math.floor(s * 3)); });
  g.strew(9, () => .5, (u, v) => g.heap(u, v, .35 + r() * .45, .26));
  const firs = firKind(g, 4, 1.1, { snow: .6 }), haze = bushKind(g, 4, ['#33416f', '#4c62a0', '#7088c6', '#9fb0e2', '#ccd6f4']), pale = flowersOf(g, 8, ['#dcd2ff', '#b9a6f2', '#cfeaf6'], .14); g.strew(6, (u, v) => .25 * ss(.5, .7, ns(u * .1 + 9, v * .12)) + .04, (u, v) => g.tree(firs, u, v, 1.1)); g.strew(6, () => .45, (u, v) => g.bush(haze, u, v)); g.strew(7, () => .6, (u, v) => g.patch(pale, u, v, 1.7, 1, 11));
  return g.finish({ sun: [1.0, .97, .98], shade: [.44, .48, .80], capShade: '#aebbe2', cap: '#eef3fc' });
}
