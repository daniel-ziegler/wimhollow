// The Needles: single peaks that stand in the mist, with rope bridges between them and a ruined watchtower.
import { add, at, ball, G, mat, ns, P3, pick, r01, rr, seed, shade, ss, T, tube, V } from './engine.js';
import { along, arch, fallen, land, STONE, wall } from './kit.js';
import { span } from './span.js';
import { gem, laid, moon, peaks, person as folk, ring, spiral, spirit, stele, sun, waves, zigzag } from './carve.js';
import { area } from './area.js';
export function make() {
  seed(85);
  // u, v, half width, half depth, how high: the way across, and then some that are only to look at
  const I = [[12.8, 28.8, 4.2, 3.2, 0], [21.2, 26.2, 3.9, 2.7, .3], [29.6, 30.2, 5.6, 4.0, 1.0], [43, 31, 4.4, 3.2, 0], [41.5, 22.4, 3.0, 2.2, .4], [43, 14, 3.0, 2.3, 0], [17.4, 33.6, 2.4, 1.7, 0], [24.4, 33.9, 1.9, 1.4, 0], [35.8, 25.0, 2.2, 1.7, 1.5], [15.4, 23.2, 2.2, 1.6, 1.4], [36.9, 34.8, 1.9, 1.4, 0]].map(([u, v, ...r]) => [u - 26, v - 28, ...r]);
  const g = land({ edge: () => -60, isles: I, snowy: -1.5, tufts: 60000, free: [[-16.4, .2, .9], [15.8, 2.5, .9]], fields: [[-14.6, -.4, 1.6, 1.0], [-4, -2.6, 1.6, .9], [6.0, .6, 1.9, 1.0], [18, 2.2, 1.7, 1.0], [15.0, -6.2, 1.4, .8], [17.6, -14.6, 1.4, .8], [9.8, -3.2, 1.6, 1.2], [-10.6, -5, 1.6, 1.2]] });
  // the watchtower: a round wall, broken down on the side of the viewer
  const TU = 4.0, TV = .6, R = 1.75, ringed = [...Array(16)].map((_, i) => { const a = Math.PI / 2 - i / 16 * 6.283; return [TU + Math.cos(a) * R, TV + Math.sin(a) * R * .98]; }), base = g.on(TU, TV).y;
  wall(g.on, ringed, t => .5 + 4.6 * ss(.14, .42, t) * ss(.98, .66, t), { closed: true, round: .5, thick: .27, row: .2, snow: .6, level: base, gap: (m, y) => (Math.abs(m - 4.2) < .3 || Math.abs(m - 7.2) < .3) && y > 2.2 && y < 3.2 || m < .75 || m > 10.3 });
  fallen(g, [[TU + 1.0, TV + 2.6, .32], [TU + 1.9, TV + 2.2, .22], [TU + .1, TV + 2.9, .18], [TU + 2.9, TV + 1.0, .28], [TU - 1.0, TV + 2.4, .2], [TU + 2.4, TV + 3.0, .16], [TU, TV - .1, .24]], .5);
  arch(g.on(17.8, 1.6), .8, 1.35, { deep: .3, w: .25, snow: .5, keep: f => f > .42, left: 1.35 }); fallen(g, [[18.9, 2.5, .24], [19.3, 2.0, .16]], .5);
  // stones with old pictures
  stele(g, -14.6, -.9, 1.5, 2.5, .5, (c, w, h) => { sun(c, 0, h * .78, .2, 12); peaks(c, 0, h * .4, .52, .5); folk(c, -.32, .16, .5); folk(c, .32, .16, .5); }, { turn: .12, lean: .05 });
  stele(g, 1.3, -.4, 1.2, 2.0, .45, (c, w, h) => { spirit(c, 0, h * .66, .42); waves(c, -.42, .42, .5, 3, .05); waves(c, -.42, .42, .3, 3, .05); }, { turn: -.1, lean: -.07 });
  stele(g, 15.2, 1.7, 1.2, 1.9, .45, (c, w, h) => { moon(c, 0, h * .76, .2); peaks(c, 0, h * .3, .45, .5); }, { turn: .1, lean: .06 });
  laid(g, 18.2, -13.2, 1.5, 1.0, (c, w, h) => { spiral(c, -.32, h * .5, .26); moon(c, .32, h * .5, .24); }, { turn: .25, lean: .05 });
  // old bridges of stone: each begins and ends well on the ground of a peak
  const inside = (n, u, v) => { const [a, b, r, q] = I[n]; return (1 - Math.hypot((u - a) / r, (v - b) / q)) * q; };
  const join = (m, n, o) => { const [u0, v0] = I[m], [u1, v1] = I[n], p = t => [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t]; let s = 0, e = 1; while (inside(m, ...p(s)) > .72) s += .005; while (inside(n, ...p(e)) > .72) e -= .005; g.cross([...p(s), I[m][4]], [...p(e), I[n][4]], o); for (let t = s - .1; t < e + .1; t += .02) g.taken.push([...p(t), 1.1]); };
  g.cross([-22.1, -1.1, 0], [-16.2, .2, 0], { seed: 1 }); join(0, 1, { seed: 4 }); join(1, 2, { seed: 7 }); join(2, 3, { seed: 2 }); join(3, 4, { seed: 5 }); join(4, 5, { seed: 8 }); g.cross([17, -15.2, 0], [17, -21.4, 0], { seed: 3 }); join(2, 8, { seed: 9, gap: [.42, .6] });
  const clear = (u, v) => !g.taken.some(([a, b, r]) => Math.hypot(u - a, v - b) < r);
  for (const [u, v, s, b] of [[-15.2, -2.2, .8, .2], [-10.8, 1.7, .7, .4], [-6.9, -3.2, .8, .4], [-2.6, -2.9, .7, .3], [7.8, 1.2, .95, .45], [.4, 3.0, .7, .3], [19.6, 3.6, .85, .4], [13.8, 4.2, .75, .3], [17.4, -6.6, .8, .4], [19.0, -14.8, .85, .4], [-8.9, 5.5, .8, .5], [-1.8, 5.8, .6, .4], [10.4, -3.6, .85, .5], [-11, -5, .9, .5], [11.2, 6.7, .6, .4]]) if (clear(u, v)) g.tree(u, v, s, { bend: b, snow: .5, slim: .9 });
  for (const [u, v, s] of [[-12.0, -1.6, .4], [-4.4, .1, .3], [5.0, 3.6, .4], [18.6, .6, .35], [14.6, -4.4, .3], [15.2, -13, .35]]) if (clear(u, v)) g.stone(u, v, s, { cap: .15 });
  for (const [u, v, s] of [[-12.2, 2.4, .85], [-5.6, .1, .6], [2.4, 3.6, .8], [20.0, 1.0, .7], [13.6, -6.6, .6], [15.4, -15.2, .55]]) if (clear(u, v)) g.bush(u, v, s);
  for (const [u, v, a, b, n] of [[-14.0, 2.0, 1.5, 1.0, 18], [-4.0, -.6, 1.4, .8, 13], [6.2, 3.0, 1.5, .7, 15], [17.2, 4.4, 1.5, .8, 14], [16.4, -4.6, 1, .6, 8], [16, -13.4, 1.1, .7, 9], [-8.4, 5.8, .8, .5, 6], [9.4, -2.6, .8, .5, 5]]) g.poppy(u, v, a, b, n);
  for (const [u, v] of [[-11.2, .8], [-6.4, -.6], [.6, 1.6], [19.0, 3.8], [15.0, -6.4], [18, -15.2]]) g.small(u, v, 1.1, .6, 7, ['#4a6fd0', '#5f86e0', '#7ea3ee']);
  return area(g, 'pillars', { mist: ['#e3ebf6', -1.0, -6.4], front: 6, back: 26, sky: ['#dfe8f4', '#e5edf7'] });
}
