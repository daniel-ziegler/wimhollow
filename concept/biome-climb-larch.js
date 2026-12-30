// The Golden Larches in the divided land: a sunny wood in autumn on higher ground, with an old gate on the stairs through its middle.
import { G, leaf, ns, pick, r01, rr, seed, ss, V } from './engine.js';
import { arch, column, fallen, wall } from './kit.js';
import { blob, bushKind, firKind, flowersOf, massif } from './massif.js';
import { earth, PATH } from './earth.js';
export function make() {
  seed(172); const GOLD = ['#8f5a30', '#bd8234', '#e0ab42', '#f2cb62', '#fbe699'], AMBER = ['#7d3a25', '#a8552a', '#d07a34', '#e9a24a', '#f7cc7c'], ROSEHIP = ['#6d2a32', '#a33f3c', '#cf6048', '#e98a62', '#f7b98e'];
  const g = massif('larch', { seed: 5, raw: blob(0, 0, 78, 43), steps: [{ u: 53.5, v: 41, h: 3 }], tufts: 90, raised: [{ raw: blob(-42, -15, 29, 14), h: 3, seed: 9, steps: [{ u: -34, v: -2 }], o: { cap: .1 } }],
    ways: [[[53.5, 38], [52, 28], [40, 20], [22, 13], [8, 2], [6, -14], [0, -30], [-12.5, -42]], [[8, 2], [-8, 8], [-26, 8], [-34, 6], [-34, 2]], [[-34, -6], [-38, -13], [-50, -16]]], keep: [[34, -14, 8], [-46, 20, 6]],
    snow: (u, v) => Math.max(-1.3, (-28 - v) * .12 + (ns(u * .1, v * .12) - .5) * 2 - .5), earthen: true, more: `${earth()} float gold(vec2 q) { return ns(q*.42 + 70.)*.6 + ns(q*1.5)*.28 + ns(q*5.)*.12; }`,
    floor: `{ float r = gold(q); c = mix(c, ${G('#c9b45e')}, edge(.50, r)*.85); c = mix(c, ${G('#dfae4e')}, edge(.60, r)*.9); c = mix(c, ${G('#f0c766')}, edge(.80, ns(q*vec2(6., 9.)))*edge(.5, r)*.8); } ${PATH}` });
  const { r } = g; g.place(-34, -5.4, h => { arch(h.on(0, 0), 1.95, 1.9, { deep: .4, w: .34, snow: .3, keep: f => f < .36 || f > .5 }); wall(h.on, [[-7, .5], [-2.6, 0]], t => .4 + 1.3 * t * t, { thick: .3, snow: .3 }); wall(h.on, [[2.6, 0], [7, .4]], t => 1.7 - 1.3 * ss(.1, .8, t), { thick: .3, snow: .3 }); });
  g.place(-34, 2.6, h => { for (const s of [-1, 1]) column(h, s * 3, 0, .34, s > 0 ? 3 : 1, { head: s > 0 }); fallen(h, [[3.8, 1.2, .3], [4.6, 1.6, .18], [-4, .8, .26]], .3); });
  g.place(34, -15, h => { wall(h.on, [[-5, 2.6], [-5, -2.6], [5, -2.8], [5, 1]], t => .5 + 1.6 * ss(.1, .4, t) * ss(.95, .6, t), { thick: .3, snow: .3, gap: (m, y) => m > 9.4 && m < 10.8 && y < 1.5 }); fallen(h, [[4.4, 2.4, .3], [-3, 3, .24], [1, .2, .2]], .3); });
  const larch = [...firKind(g, 6, 1.35, { tones: GOLD, snow: 0, slim: .9, many: 64 }), ...firKind(g, 3, 1.3, { tones: AMBER, snow: 0, slim: .86, many: 64 })], firs = firKind(g, 2, .7, { snow: .15 }), heath = bushKind(g, 3), hips = bushKind(g, 3, ROSEHIP), blue = flowersOf(g, 9, ['#4a6fd0', '#5f86e0', '#7ea3ee']), wood = (u, v) => ss(.36, .6, ns(u * .06 + 13, v * .075 + 2) * .7 + ns(u * .17, v * .2 + 14) * .3), trees = [];
  g.strew(3.6, (u, v) => wood(u, v) * .85 + .05, (u, v) => { if (g.tree(r() < .06 ? firs : larch, u, v, 1.35)) trees.push([u, v]); });
  // needles that fell around the trees
  for (const [tu, tv] of trees) for (let i = 0; i < 16; i++) { const a = rr(0, 6.28), q = rr(.3, 2.3), u = tu + Math.cos(a) * q, v = tv + Math.sin(a) * q; if (g.brink(u, v) < .4) continue; const p = g.on(u, v), d = V(Math.cos(a * 3), .05, Math.sin(a * 3)).normalize(); leaf('oval', p.add(V(0, .05, 0)), d, V(0, 1, 0), rr(.1, .17), .06, pick(['#f0be52', '#dd9a35', '#fbe08a', '#c97f30']), { line: 0 }); }
  g.strew(9, () => .5, (u, v) => g.heap(u, v, .35 + r() * .45, .06)); g.strew(6.5, () => .4, (u, v) => g.bush(r() < .5 ? hips : heath, u, v)); g.strew(8, () => .5, (u, v) => g.patch(blue, u, v, 1.8, 1, 12));
  return g.finish({ sun: [1.18, 1.07, .90], shade: [.52, .57, .80] });
}
