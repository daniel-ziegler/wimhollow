// Deep Snow Firwood: tall firs close together, a trodden trail, and the walls of an old shelter beside it.
import { ball, blend, clamp, crown, G, ns, pick, r01, rr, seed, shade, ss, V, at, leaf, TOCAM, RIGHT } from './engine.js';
import { along, arch, fallen, land, ledge, wall } from './kit.js';
import { tube } from './engine.js';
import { area } from './area.js';
export function make() {
  seed(31);
  const trail = u => along([[-18, 7.6], [-9, 6.2], [-3, 3.6], [3, 3.8], [8, 1.2], [18, -2.4]], u) + (ns(u * .5, 3) - .5) * .9;
  const g = land({ rim: { r: 19.5, q: 13.5, seed: 31, snow: true }, W: 21, free: [[-17.6, 7.6, 1.7], [17.5, -2.2, 1.7]],  snowy: 2.2, levels: [{ E: ledge([[-20, -9.6], [-8, -11], [4, -10], [20, -8.6]]), h: 2.4, seed: 6 }], tufts: 12000,
    bare: (u, v) => Math.max(0, ...[[-12.2, .4, 3.0, 1.7], [10.6, 5.6, 3.2, 1.9], [-4, 10.2, 3.4, 1.6], [13.6, -5.4, 2.6, 1.4]].map(([a, b, p, q]) => 5 * ss(1, .45, Math.hypot((u - a) / p, (v - b) / q) + (ns(u * .9 + 3, v * 1.1) - .5) * 1.1))),
    more: `float trailAt(float u) { return 0.; }`, snowTones: ['#c4d3ee', '#dbe6f6', '#f3f8fe'],
    onSnow: `c = mix(c, ${G('#c9d7ee')}, .75*smoothstep(.0, .06, a.z + 1. + (ns(q*vec2(2.2, 3.4)) - .5)*.22));` });
  const aux = g.scene.aux; g.scene.aux = (x, z) => { const a = aux(x, z), v = x * Math.sin(.733) + z * Math.cos(.733), u = x * Math.cos(.733) - z * Math.sin(.733); a[2] = -1 + clamp((.62 - Math.abs(v - trail(u))) * .4, -.5, .5); return a; };
  // the shelter
  const A = [-1.2, -1.4], B = [4.6, -1.0], C = [4.9, -5.4], D = [-1.0, -5.8];
  wall(g.on, [D, C], t => 2.5 - 1.5 * ss(.45, .95, t) - .5 * ss(.2, 0, t), { snow: .9 }); wall(g.on, [A, D], t => .75 + 1.7 * t, { snow: .9, gap: (m, y) => m > 1.7 && m < 2.5 && y > .9 && y < 1.7 });
  wall(g.on, [C, B], t => 1.2 - .75 * t, { snow: .9 }); wall(g.on, [A, B], t => .75 - .3 * ss(.6, 1, t), { snow: .9, gap: m => m > 2.0 && m < 3.5 });
  arch(g.on(1.4, -5.2), .42, .55, { deep: .3, w: .2, snow: .4 }); wall(g.on, [[.5, -5.4], [2.3, -5.35]], t => 2.0 + 1.6 * ss(.1, .3, t) * ss(.95, .7, t), { thick: .3, snow: 1 });
  fallen(g, [[5.9, -2.4, .3], [6.5, -1.6, .2], [5.6, .2, .22], [3.0, -3.2, .26], [3.7, -2.6, .17], [-2.2, -.6, .2], [-2.6, -2.4, .27]], .9);
  for (const [u, v, s] of [[-14.6, -5.2, 1.75], [-10.8, -7.0, 1.55], [-7.2, -4.4, 1.85], [-4.0, -8.0, 1.5], [-15.6, 2.4, 1.6], [-9.2, .6, 1.5], [-12.2, 3.4, .8], [8.2, -6.8, 1.75], [12.0, -8.2, 1.5], [15.8, -5.6, 1.7], [10.6, -3.0, 1.35], [6.6, -8.8, 1.2], [15.4, 1.0, 1.55], [12.6, 4.2, 1.7], [8.4, 5.6, .95], [16.4, 6.8, 1.5], [-14.4, 11.4, 1.7], [-9.6, 12.8, 1.5], [-5.4, 8.6, 1.15], [9.2, 11.6, 1.6], [13.8, 12.6, 1.5], [4.4, 13.0, 1.2], [-1.0, 13.8, 1.35], [1.2, -8.4, 1.3], [-5.2, 5.9, .55], [7.8, 7.8, .6], [5.4, 9.2, .8], [-17, -9.6, 1.6], [-12.6, -12.8, 1.5], [-6.6, -13.4, 1.6], [0, -13.6, 1.5], [5.6, -13, 1.6], [11, -12.6, 1.5], [16, -11, 1.5]]) g.tree(u, v, s, { snow: .82 });
  // rowan bushes with red berries, the only warm color here
  for (const [u, v, s] of [[-6.2, 1.6, .95], [6.9, 2.4, .8], [-11.4, 8.4, .9], [.4, 8.8, .85], [11.8, .4, .7]]) { const p = g.on(u, v); g.taken.push([u, v, .6 * s]); g.solid.push([u, v, .3 * s]); g.plant(u, v, 1, () => { for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2, tip = V(p.x, p.y + s * rr(1.1, 1.75) * (1 - .4 * a * a), p.z).addScaledVector(RIGHT, a * .62 * s).addScaledVector(TOCAM, rr(-.1, .15)); tube([p, V().lerpVectors(p, tip, .5).add(V(0, .12 * s, 0)), tip], t => .025 - .012 * t, '#6d5560', { n: 6, m: 5, line: .4 }); for (let k = 0; k < 3; k++) { const q = V().lerpVectors(p, tip, .55 + .22 * k).add(V(rr(-.06, .06), rr(0, .1), rr(-.06, .06))); for (let j = 0; j < 4; j++) ball(q.clone().addScaledVector(RIGHT, rr(-.1, .1)).add(V(0, rr(-.09, .05), 0)).addScaledVector(TOCAM, .05), .055 * rr(.85, 1.2), pick(['#d8453f', '#c2353b', '#e8614c']), { d: 8, line: .3 }); if (k === 2) ball(q.clone().add(V(0, .09, 0)), .1, '#f4f8fd', { d: 9, sy: .55, line: .2 }); } } }); shade(p.x, p.z, .8 * s, .4); }
  for (const [u, v, s] of [[-7.8, 7.4, .5], [7.2, .4, .36], [-13.4, 6.8, .42], [2.6, 10.8, .5]]) g.heap(u, v, s, .5);
  g.cross([-25.4, 10, 0], [-17.8, 7.6, 0], { seed: 3 });
  return area(g, 'firs', { shade: [.46, .56, .86], sun: [1.09, 1.05, .98] });
}
