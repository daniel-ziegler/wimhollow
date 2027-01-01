// The Frozen Lake in the divided land: wide ice under frozen falls, with the ends of an old bridge in it.
import { at, G, ns, rr, seed, ss, V } from './engine.js';
import { fallen } from './kit.js';
import { block } from './oldstone.js';
import { iceWall } from './crag.js';
import { blades } from './things.js';
import { blob, bushKind, firKind, flowersOf, massif, poppiesOf } from './massif.js';
import { TROD } from './biome-climb-firs.js';
export function make() {
  seed(147); const raw = blob(0, 0, 60, 38), FU = 6, FV = -21, pool = (u, v) => { const a = 1 - Math.hypot((u - 4) / 33, (v - 4) / 18.5), b = 1 - Math.hypot((u - 25) / 17, (v - 12) / 12), c = 1 - Math.hypot((u - FU) / 7, (v + 15) / 7); return Math.max(a * 9, b * 6, c * 3) + (ns(u * .22 + 3, v * .28) - .5) * 2.4 + (ns(u * .8, v * .95) - .5) * .5; };
  const g = massif('lake', { seed: 14, snowy: true, raw: (u, v) => Math.min(raw(u, v), v + 35, u < -48 ? 12.5 - v : 99), steps: [{ u: -55.8, v: 11.5, h: 3 }], pool, tufts: 60, raised: [{ raw: blob(4, -31, 46, 11), h: 4.6, seed: 8, flats: [[FU, FV, 5]], o: { out: 1.2, rim: [-.3, .7], cap: .34, calm: u => 1 - .85 * ss(5.4, 4, Math.abs(u - FU)) } }],
    ways: [[[-55.8, 8], [-50, 4], [-42, 10], [-34, 18], [-22, 25], [0, 29], [22, 28], [40, 22]]], keep: [[-42, -8, 7], [46, 8, 6]], snow: (u, v) => .2 + (ns(u * .1 + 2, v * .13) - .5) * 6 + ss(-16, -24, v) * 3, onSnow: TROD,
    wet: `
#define FLOE(q) edge(.70, ns(q*vec2(.32, .8) + 50.)*.75 + ns(q*vec2(1.2, 2.6))*.25)
vec3 wet(vec2 q, vec2 p, float z) { float d = z*.5 + (ns(q*1.1) - .5)*.34; vec3 c = mix(${G('#c3e8ec')}, ${G('#93d0dc')}, edge(.2, d)); c = mix(c, ${G('#6bb6cc')}, edge(.62, d)); c = mix(c, ${G('#4d9dbb')}, edge(1.18, d)); c = mix(c, ${G('#4390b1')}, edge(1.7, d));
      float w1 = ns(q*.42 + 11.) + (ns(q*1.6) - .5)*.22, w2 = ns(q*vec2(.5, .8) + 31.) + (ns(q*2.3 + 4.) - .5)*.16, k1 = abs(w1 - .5), k2 = abs(w2 - .47); float thin = min(1. - edge(.0, k1 - .009*(.4 + ns(q*.9))), 1.); c = mix(c, ${G('#e4f7f8')}, max(thin, 1. - edge(.0, k2 - .006*(.3 + ns(q*.7 + 5.))))*.85); c = mix(c, c*vec3(.86, .93, .97), (1. - edge(.05, k1))*edge(.0, w1 - .5)*.7);
      c = mix(c, ${G('#f1f8fd')}, FLOE(q)); c = mix(c, c*1.1 + .02, edge(.74, ns(q*vec2(.5, 3.4) + 8.))*.8); return mix(c, ${G('#f4fbfb')}, 1. - edge(.07, z)); }` });
  const { r } = g; g.place(FU, FV, () => { const L = (a, b, v, bow) => [...Array(9)].map((_, i) => [a + (b - a) * i / 8, v + bow * Math.sin(i / 8 * 3.14)]);
    iceWall(L(-4.2, 4.2, -.8, .3), -.05, 4.9, { seed: 4, color: '#5c9fc0', strands: 84, ends: .35, lean: .7, bulge: .3, cap: .2, wideTo: .36 }); iceWall(L(-3.7, 3.7, -.4, .35), 1.7, 4.88, { seed: 9, strands: 80, ends: .3, lean: .45, tips: 64, each: .018, bulge: .35, cap: .26, wideTo: .32 });
    iceWall(L(-4.4, .9, .5, .55), -.05, 1.8, { seed: 13, strands: 42, ends: .2, lean: .9, bulge: .4, cap: .3, wideTo: .4, dome: .7 }); iceWall(L(.2, 4.6, .35, .45), -.05, 1.3, { seed: 17, strands: 32, ends: .2, lean: .7, bulge: .35, cap: .3, wideTo: .34, dome: .5 }); });
  // stones of the old bridge that stand in the ice
  for (const [u, v, n] of [[-24, 9, 5], [-14, 7, 3], [-4, 6, 6], [6, 5, 4], [17, 5, 2], [28, 3, 6]]) { const [x, z] = at(u, v); for (let i = 0; i < n; i++) block(x, i * .4 + .1, z, [1.1 - i * .04, .21, .8 - i * .03], .733 - .15 + rr(-.06, .06), { broken: i > 2, moss: i === n - 1 ? .5 : .1 }); g.take(u, v, 1.6); g.place(u, v, h => fallen(h, [[1.9, .8, .34], [-1.8, .9, .22], [1.2, -1.1, .26]], .5)); }
  const reed = g.kind(5, 1, p => blades(p, 7, rr(.7, 1.15), ['#8fb3b6', '#b5cfcf', '#dbe9ec', '#f3f8fb'], { spread: .3, wide: .05, lean: .5, line: .4 })); g.strew(1.5, (u, v) => { const d = pool(u, v); return d > -.8 && d < .3 && ns(u * .2, v * .25) > .52 ? .8 : 0; }, (u, v) => { g.stand(reed[Math.floor(r() * 5)], u, v); g.solid.push([u, v, .12]); });
  const firs = firKind(g, 7, 1.3, { snow: .65 }), heath = bushKind(g, 3), red = poppiesOf(g, 10), blue = flowersOf(g, 7, ['#4a6fd0', '#5f86e0', '#7ea3ee']);
  g.strew(4.2, (u, v) => .5 * ss(.4, .6, ns(u * .09 + 3, v * .11 + 7)) + .12, (u, v) => g.tree(firs, u, v, 1.3)); g.strew(7, () => .5, (u, v) => g.heap(u, v, .3 + r() * .4, .45)); g.strew(6, () => .35, (u, v) => g.bush(heath, u, v)); g.strew(6, () => .5, (u, v) => g.patch(r() < .6 ? red : blue, u, v, 1.7, 1, 13));
  return g.finish({ water: { pools: [], falls: [] } });
}
