// The Glass Lake: a wide frozen lake under frozen falls, with what is left of a stone bridge across it.
import { at, G, clamp, leaf, ns, pick, rr, RIGHT, seed, ss, TOCAM, un, V } from './engine.js';
import { fallen, ICE, land, ledge, STONE, wall } from './kit.js';
import { block } from './oldstone.js';
import { iceWall } from './crag.js';
import { blades } from './things.js';
import { area } from './area.js';
export function make() {
  seed(47);
  const E = ledge([[-20, -7.6], [-10, -8.8], [-3, -9.6], [4, -9.2], [11, -8.4], [20, -6.4]], 12), FU = -2.4;
  const pool = (u, v) => { const a = 1 - Math.hypot((u + 1.2) / 11.4, (v - .6) / 8.0), b = 1 - Math.hypot((u - 8.5) / 6.4, (v - 5.4) / 4.6), c = 1 - Math.hypot((u - FU) / 3.6, (v + 7.4) / 3.2); return Math.max(a * 2.4, b * 1.5, c) + (ns(u * .5 + 3, v * .6) - .5) * .62 + (ns(u * 1.6, v * 1.9) - .5) * .18; };
  const g = land({ rim: { r: 19.5, q: 13.5, seed: 35 }, W: 21, free: [[-17.4, -1.6, 1.8], [-3.6, 11.4, 1.8]], isles: [[-6, 22.5, 3.4, 2.7, 0]], snowy: -.35, pool, levels: [{ E, h: 4.6, seed: 8, push: u => -.35 - .8 * ss(2.9, 1.9, Math.abs(u - FU)), o: { out: 1.2, rim: [-.3, .7], cap: .34, calm: u => 1 - .85 * ss(3.1, 1.9, Math.abs(u - FU)) } }], fields: [[-15, 3, 4.6, 4.6], [14.5, -3.4, 4.6, 3.4], [-6, 11.4, 6.6, 2.4], [15, 11.8, 5, 3], [0, -14, 26, 5]], tufts: 26000,
    wet: `
#define FLOE(q) edge(.70, ns(q*vec2(.32, .8) + 50.)*.75 + ns(q*vec2(1.2, 2.6))*.25)
vec3 wet(vec2 q, vec2 p, float z) { float d = z + (ns(q*1.1) - .5)*.34; vec3 c = mix(${G('#c3e8ec')}, ${G('#93d0dc')}, edge(.2, d)); c = mix(c, ${G('#6bb6cc')}, edge(.62, d)); c = mix(c, ${G('#4d9dbb')}, edge(1.18, d)); c = mix(c, ${G('#4390b1')}, edge(1.7, d));
      float w1 = ns(q*.42 + 11.) + (ns(q*1.6) - .5)*.22, w2 = ns(q*vec2(.5, .8) + 31.) + (ns(q*2.3 + 4.) - .5)*.16, k1 = abs(w1 - .5), k2 = abs(w2 - .47); float thin = min(1. - edge(.0, k1 - .009*(.4 + ns(q*.9))), 1.); c = mix(c, ${G('#e4f7f8')}, max(thin, 1. - edge(.0, k2 - .006*(.3 + ns(q*.7 + 5.))))*.85); c = mix(c, c*vec3(.86, .93, .97), (1. - edge(.05, k1))*edge(.0, w1 - .5)*.7);
      c = mix(c, ${G('#f1f8fd')}, FLOE(q)); c = mix(c, c*1.1 + .02, edge(.74, ns(q*vec2(.5, 3.4) + 8.))*.8); return mix(c, ${G('#f4fbfb')}, 1. - edge(.07, z)); }` });
  { const f = E(FU), L = (a, b, v, bow) => [...Array(7)].map((_, i) => [FU + a + (b - a) * i / 6, v + bow * Math.sin(i / 6 * 3.14)]);
    iceWall(L(-2.2, 2.2, f - .8, .25), -.05, 4.9, { seed: 4, color: '#5c9fc0', strands: 44, ends: .35, lean: .7, bulge: .3, cap: .2, wideTo: .36 });
    iceWall(L(-1.9, 1.9, f - .4, .3), 1.7, 4.88, { seed: 9, strands: 42, ends: .3, lean: .45, tips: 34, each: .016, bulge: .35, cap: .26, wideTo: .32 });
    iceWall(L(-2.5, .7, f + .5, .45), -.05, 1.8, { seed: 13, strands: 26, ends: .2, lean: .9, bulge: .4, cap: .3, wideTo: .4, dome: .7 });
    iceWall(L(.2, 2.6, f + .35, .35), -.05, 1.2, { seed: 17, strands: 18, ends: .2, lean: .7, bulge: .35, cap: .3, wideTo: .34, dome: .5 }); }
  const ground = (u, v) => { const [x, z] = at(u, v); return V(x, 0, z); };
  // what still stands of the bridge across the lake: a broken end on each shore and a pier between them. People walk over the ice where it has fallen in.
  g.cross([-14.6, 3.4, .1], [-3.4, 1.7, .1], { seed: 12, gap: [.5, 1.2], crown: 1.1, foot: 1.2 }); g.cross([13.4, -2.4, .1], [2.4, .8, .1], { seed: 5, gap: [.66, 1.2], crown: 1.1, foot: 1.2 });
  for (let i = 0; i < 6; i++) { const [x, z] = at(-.3, 1.2); block(x, i * .36 + .1, z, [.62 - i * .03, .19, .5 - i * .02], .733 - .15 + rr(-.06, .06), { broken: i > 3, moss: i === 5 ? .5 : .1 }); }
  fallen(g, [[-6.2, 3.0, .32], [-5.2, 2.4, .2], [-7.4, .9, .24], [1.6, 1.9, .3], [.9, 2.5, .18], [5.2, 1.7, .26], [6.0, -1.6, .34], [4.3, -.9, .2]], .5);
  for (const [u, v, s] of [[-6.8, 6.2, .75], [-5.7, 6.6, .32], [4.8, 4.6, .55], [8.6, 7.4, .8], [9.8, 7.9, .35], [-8.2, -2.8, .7], [5.6, -4.8, .6], [2.2, 6.2, .28]]) g.stone(u, v, s, { cap: .45, sunk: .3 });
  // reeds stiff with frost along the shore
  for (const [cu, cv, n] of [[-11.6, 7.0, 8], [-3.6, 9.2, 9], [3.6, 8.6, 7], [12.6, 1.6, 8], [-12.2, -2.4, 7], [8.8, -5.2, 6]]) for (let i = 0; i < n; i++) { const u = cu + rr(-1.4, 1.4), v = cv + rr(-.7, .7), d = pool(u, v); if (d > .3 || d < -.75) { continue; } g.solid.push([u, v, .12]); g.plant(u, v, 1, () => blades(g.on(u, v), 6, rr(.7, 1.15), ['#8fb3b6', '#b5cfcf', '#dbe9ec', '#f3f8fb'], { spread: .3, wide: .05, lean: .5, line: .4 })); }
  for (const [u, v, s, k] of [[-14.8, -3.8, 1.35, .7], [-12.2, -6.0, 1.05, .7], [-16.4, 1.0, 1.2, .6], [-15.4, 8.4, 1.3, .5], [-13.0, 11.0, .95, .5], [15.8, 2.2, 1.3, .5], [13.2, -5.2, 1.15, .65], [16.4, -3.6, 1.35, .65], [15.2, 9.8, 1.35, .5], [10.6, 12.8, 1.0, .5], [-2.8, 13.4, .8, .5], [-9, -12.2, 1.2, .8], [4.4, -12.6, 1.1, .8], [10, -11.8, 1.3, .8], [-15, -10.4, 1.3, .8], [16, -9.4, 1.2, .8]]) g.tree(u, v, s, { snow: k });
  for (const [u, v, s] of [[-10.6, 9.6, .9], [-9.9, 10.2, .65], [15.4, 6.8, .8], [2.4, 11.4, .9]]) g.bush(u, v, s);
  for (const [u, v, a, b, n] of [[-12.4, 9.0, 1.5, .8, 13], [5.6, 10.9, 1.8, .9, 18], [13.6, 7.2, 1.0, .7, 9], [-.6, 11.4, 1.3, .7, 10]]) g.poppy(u, v, a, b, n); g.small(-7, 10, 1.4, .7, 8, BLUE); g.small(9.6, 11, 1.4, .7, 8, BLUE); g.small(14, .4, 1, .6, 6, BLUE);
  g.cross([-29.5, -5.2, 0], [-17.6, -1.6, 0], { seed: 6 }); g.cross([-13.6, 30.5, 0], [-7.6, 23.3, 0], { seed: 8 }); g.cross([-5.8, 21.1, 0], [-3.7, 11.6, 0], { seed: 2 });
  g.poppy(-4.6, 23.2, 1.4, .8, 14); g.stone(-8, 21.6, .3); g.bush(-3.9, 21.7, .6); g.scene.water = { pools: [], falls: [] }; return area(g, 'lake');
}
const BLUE = ['#4a6fd0', '#5f86e0', '#7ea3ee'];
