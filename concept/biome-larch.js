// The Golden Larches: a sunny wood of larches in autumn, with an old stairway and gate on the way up.
import { at, G, leaf, ns, P3, pick, r01, rr, seed, shade, ss, un, V, newId } from './engine.js';
import { along, arch, column, fallen, land, ledge, steps, wall } from './kit.js';
import { area } from './area.js';
export function make() {
  seed(72); const GOLD = ['#8f5a30', '#bd8234', '#e0ab42', '#f2cb62', '#fbe699'], AMBER = ['#7d3a25', '#a8552a', '#d07a34', '#e9a24a', '#f7cc7c'], ROSEHIP = ['#6d2a32', '#a33f3c', '#cf6048', '#e98a62', '#f7b98e'];
  const E = ledge([[-20, -1.8], [-10, -.4], [-4, -1.6], [3, -2.4], [10, -1.2], [20, -2.6]], 9), SU = 2.4, trees = [];
  const way = (u, v) => { const c = v > E(SU) ? SU + (v - E(SU) - 1.4) * -.35 + Math.sin(v * .5) * .6 : SU + (E(SU) - v) * .12; return Math.abs(u - c) < .75 + (ns(u * 1.7, v * 1.7) - .5) * .5 && (v > E(SU) + 1.2 || v < E(SU) - 1.6); };
  /** The highest level comes down in steps toward both ends, so that it doesn't end as a wall at the outline. 1 is its full height. */
  const crest = u => { const t = ss(0, 1, Math.min((u + 11.4) / 6.4, (15 - u) / 7)), n = 3.4, a = t * n; return (Math.floor(a) + ss(.35, .75, a % 1)) / n * .75 + t * .25; };
  const g = land({ rim: { r: 19.5, q: 13.5, seed: 33 }, W: 21, free: [[-9, 11.4, 1.8], [17.6, 5, 1.7]], snowy: -1.1, levels: [{ E, h: 2.7, seed: 23, stair: SU, o: { cap: .1 } }, { E: ledge([[-20, -11], [-6, -12.4], [6, -12], [20, -10.6]], 33), h: 3.2, seed: 15, crest, o: { cap: .3 } }], path: way, tufts: 44000,
    fields: [[-13.4, -7.4, 3.6, 1.9], [11.8, -8.0, 4, 2.0], [-6.6, 2.4, 4.4, 2.0], [9.6, 1.6, 3.6, 1.6], [0, -15.6, 26, 3.4]],
    more: `float gold(vec2 q) { return ns(q*.42 + 70.)*.6 + ns(q*1.5)*.28 + ns(q*5.)*.12; }`, floor: `{ float r = gold(q); c = mix(c, ${G('#c9b45e')}, edge(.60, r)*.85); c = mix(c, ${G('#dfae4e')}, edge(.68, r)*.9); c = mix(c, ${G('#f0c766')}, edge(.80, ns(q*vec2(6., 9.)))*edge(.56, r)*.8); }` });
  for (const u of [-11.6, -10.6, -9.6, 12.4, 13.4, 14.4, 15.4]) g.solid.push([u, -12.6, 1]); // nobody walks up its low ends
  steps(g.levels[0], { snow: 0 });
  const top = E(SU) - 2.6; arch(g.on(SU + .3, top), 1.05, 1.9, { deep: .36, w: .3, snow: .3, keep: f => f < .36 || f > .5, left: 1.9 });
  wall(g.on, [[SU - 5.6, top + .5], [SU - 1.45, top]], t => .4 + 1.3 * t * t, { thick: .3, snow: .3 }); wall(g.on, [[SU + 2.05, top], [SU + 5.4, top + .4]], t => 1.7 - 1.3 * ss(.1, .8, t), { thick: .3, snow: .3 });
  fallen(g, [[SU - .6, top + .9, .22], [SU + 3.4, E(SU) + 2.6, .3], [SU + 4.2, E(SU) + 3.1, .18], [SU - 2.6, E(SU) + 2.5, .26], [SU + 6.6, top + .8, .28], [SU - 6.4, top + 1, .2]], .3);
  for (const s of [-1, 1]) column(g, SU + s * 1.75, E(SU) + 2.2, .32, s > 0 ? 3 : 1, { head: s > 0 });
  for (const [u, v, s, t] of [[-14.2, 3.0, 1.45, 0], [-10.4, 5.2, 1.3, 1], [-15.4, 8.0, 1.5, 0], [-7.6, 2.6, .95, 0], [-11.8, 11.4, 1.45, 0], [-4.4, 11.6, 1.2, 1], [8.8, 3.6, 1.35, 0], [13.2, 2.4, 1.5, 0], [15.6, 6.4, 1.4, 1], [10.6, 8.4, 1.45, 0], [6.4, 11.8, 1.2, 0], [14.2, 12.0, 1.5, 0], [6.2, 5.8, .75, 1], [-15.6, -4.0, 1.4, 1], [-11.8, -5.2, 1.45, 0], [-7.6, -4.4, 1.2, 0], [-9.6, -9.0, 1.35, 0], [-4.4, -7.6, 1.3, 1], [-1.0, -9.4, 1.2, 0], [5.4, -8.4, 1.3, 0], [9.4, -5.4, 1.4, 0], [13.2, -5.2, 1.3, 1], [16.2, -6.6, 1.4, 0], [8.8, -10.0, 1.2, 0], [-13, -14, 1.2, 0], [-5, -15, 1.3, 1], [3, -15, 1.2, 0], [11, -14, 1.3, 0]]) { trees.push([u, v]); g.tree(u, v, s, { tones: t ? AMBER : GOLD, snow: 0, slim: rr(.82, .95), many: 64 }); }
  for (const [u, v, s] of [[-13.0, .4 + 6, .6], [11.8, .9, .55]]) g.tree(u, v, s, { snow: .15 });
  // needles that fell around the trees
  for (const [tu, tv] of trees) if (g.brink(tu, tv) > 1.2) for (let i = 0; i < 46; i++) { const a = rr(0, 6.28), r = rr(.3, 2.3), u = tu + Math.cos(a) * r, v = tv + Math.sin(a) * r; if (g.brink(u, v) < .3 || !g.open(u, v) && Math.hypot(u - tu, v - tv) > 1) continue; const p = g.on(u, v), d = V(Math.cos(a * 3), .05, Math.sin(a * 3)).normalize(); leaf('oval', p.add(V(0, .05, 0)), d, V(0, 1, 0), rr(.1, .17), .06, pick(['#f0be52', '#dd9a35', '#fbe08a', '#c97f30']), { line: 0 }); }
  for (const [u, v, s] of [[-8.6, 8.6, .75], [12.2, 5.2, .55], [-3.2, 1.6, .6], [7.6, .8, .7], [-12.4, 1.2, .5], [3.4, 9.2, .5], [-2.6, 11.0, .42], [-13.6, -2.4 - 4.6, .6]]) g.heap(u, v, s, .06);
  for (const [u, v, s] of [[-5.0, 5.4, 1.1], [-4.1, 6.1, .8], [4.4, 7.0, .9], [9.0, 6.0, .8], [-9.4, 9.8, .9], [1.8, 12.2, 1], [-1.8, -4.8, .9], [7.2, -4.2, .8]]) g.bush(u, v, s);
  for (const [u, v, s] of [[-6.8, 6.6, .8], [7.6, 9.2, .85], [-3.6, 9.0, .7], [5.6, 2.2, .7], [12.4, 9.8, .7]]) g.bush(u, v, s, ROSEHIP);
  for (const [u, v] of [[-3.4, 3.4], [-7.6, 10.6], [3.6, 4.6], [8.4, 10.6], [-.6, 8.6], [11.6, -3.2], [-5.4, -3.2], [4.6, -5.2], [-12.4, 8.8]]) g.small(u, v, 1.5, .8, 11, ['#4a6fd0', '#5f86e0', '#7ea3ee']);
  return area(g, 'larch', { middle: [0, -1.4], back: 7, sun: [1.18, 1.07, .90], shade: [.52, .57, .80] });
}
