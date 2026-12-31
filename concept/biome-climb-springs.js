// The Hot Springs in the divided land: warm pools that step down over pale stone in three places, with an old bathhouse at the largest.
import { at, clamp, G, ns, P3, r01, rr, seed, ss, un } from './engine.js';
import { column, fallen, lying, TURN } from './kit.js';
import { terraces } from './terraces.js';
import { moon, peaks, person as folk, spirit, stele, sun, waves, zigzag } from './carve.js';
import { block } from './oldstone.js';
import { rosette } from './things.js';
import { earth, PALE, PATH } from './earth.js';
import { blob, bushKind, firKind, flowersOf, massif, outline, poppiesOf } from './massif.js';
export function make() {
  seed(158); // u, v, half width, half depth, how high its water is
  const B = [[-8.6, -5.6, 4.3, 2.0, 2.35], [-11.8, -2.0, 2.9, 1.7, 1.45], [-5.2, -1.9, 3.3, 1.7, 1.6], [-9.4, 1.5, 2.9, 1.6, .75], [-3.2, 1.7, 2.3, 1.25, .8], [5.2, 2.2, 5.5, 3.1, .3], [-6.6, 4.9, 2.9, 1.4, .3], [-12.8, 4.6, 1.8, 1.0, .3]], spills = [[0, 2.25, 1.3], [0, .95, 1.1], [1, .95, 1.1], [2, 1.22, 1.0], [3, 1.2, .9]];
  const k = (n, a) => 1 + .1 * Math.sin(a * 2 + n * 2.1) * (n === 5 ? .3 : 1) + .055 * Math.sin(a * 5 + n * 4) + .025 * Math.sin(a * 9 + n), AT = [[-6, 14], [36, 6], [-38, 2]], seen = [];
  const near = (u, v) => { let y = -9; AT.forEach(([a, b], i) => { if (Math.abs(u - a) < 19 && Math.abs(v - b) < 11 && seen[i]) y = Math.max(y, seen[i].height(u - a, v - b)); }); return y; }, made = [];
  // The last peak of the Old Bridges, which this ground lies on.
  const peak = outline(blob(33, 8.1, 12, 9.5, 2.4), 40, 44, 48, [], .35);
  const g = massif('springs', { beside: { inside: (u, v) => peak.inside(u + 121, v - 6.8) }, seed: 34, raw: blob(0, 0, 71, 41), tufts: 95, pool: (u, v) => { const y = near(u, v); return y > -.1 ? -.1 : Math.max(-1, -.1 + (y + .1) * .28); }, tones: ['#47885c', '#5a9e60', '#79b368', '#a0c573'], raised: [{ raw: blob(28, -22, 28, 11), h: 3.6, seed: 12, steps: [{ u: 22, v: -12 }], o: { cap: .3, warm: '#b9a9a0' } }],
    ways: [[[-70, 13], [-56, 14], [-40, 16], [-26, 26], [6, 30], [22, 22], [16, -2], [-4, -16], [-13.5, -30], [-13.5, -38]], [[16, -2], [22, -4], [22, -8]], [[22, -16], [34, -22]]], joins: [[[-79, 14.8], [-76, 14.1], [-73, 13.3], [-69, 13.1], [-65, 13.4]]], keep: [...AT.map(([a, b]) => [a - 1, b, 14]), [-40, -20, 7], [50, 24, 6]], snow: (u, v) => -1.4 + (ns(u * .1 + 9, v * .14) - .5) * 4 + ss(-26, -36, v) * 2,
    floor: PATH, more: earth(PALE), earthen: true,
    wet: `vec3 wet(vec2 q, vec2 p, float z) { float d = z + (ns(q*1.7) - .5)*.13; vec3 c = mix(${G('#f1e2c4')}, ${G('#f0b56c')}, smoothstep(.02, .1, d)); c = mix(c, ${G('#e9d58b')}, smoothstep(.11, .2, d)); c = mix(c, ${G('#a7dfc6')}, smoothstep(.22, .34, d)); c = mix(c, ${G('#74cfd0')}, smoothstep(.42, .6, d)); c = mix(c, ${G('#4fb6c9')}, smoothstep(.82, 1.08, d)); c = mix(c, ${G('#3f9fbd')}, smoothstep(1.5, 1.9, d)); float r = abs(ns(q*vec2(1.0, 2.2) + 9.) - .5); c = mix(c, ${G('#d9f6ee')}, (1. - edge(.016, r))*.6*step(.3, d)); return c; }` });
  const { r } = g; AT.forEach(([u, v], i) => g.place(u, v, h => { seen[i] = terraces(B, spills, k); made.push([u, v, seen[i].meets]);
    const raised = (a, b) => seen[i].height(a, b), pool5 = B[5], ring = (w, o = 0) => [pool5[0] + Math.cos(w) * (pool5[2] + 1.0 + o), pool5[1] + Math.sin(w) * (pool5[3] + .95 + o)];
    for (let n = 0; n < 40; n++) { const w = -3.0 + n / 39 * 3.35; if (ns(n * .9, 3 + i) < .27) continue; for (const o of [0, .62]) { if (raised(...ring(w, o)) > .05 || o && r01() < .4) continue; const [a, b] = ring(w, o), p = h.on(a, b), [a2, b2] = ring(w + .05, o), q = P3(a2, 0, b2), p0 = P3(a, 0, b); block(p.x, p.y + .04 + rr(-.03, .03), p.z, [.3, .12, .3 * (o ? 1.1 : 1)], Math.atan2(q.x - p0.x, q.z - p0.z) + rr(-.06, .06), { moss: r01() < .4 ? .3 : 0, broken: r01() < .2, rx: rr(-.05, .05) }); } }
    if (i) return; for (const [w, n, head] of [[-2.3, 5, true], [-1.85, 5, true], [-1.35, 3, false], [-.85, 5, true], [-.4, 2, false], [.12, 3, false]]) { const [a, b] = ring(w, .55); column(h, a, b, .36, n, { head }); }
    lying(h, 12.6, 4.4, .34, 2.4, 1.9); fallen(h, [[12.4, 1.8, .3], [12.8, .6, .2], [9.4, 6.4, .26], [10.2, 5.8, .18]], .6); const V0 = -4.6;
    stele(h, 2.5, V0, 2.1, 2.7, .5, (c, w, q) => { sun(c, 0, q * .74, .3, 14); waves(c, -.75, .75, .85, 4, .07); folk(c, -.55, 1.02, .55); folk(c, .55, 1.02, .55); zigzag(c, -.78, .78, .2, 7, .16); }, { lean: .02 }); stele(h, 4.75, V0 + .05, 2.1, 3.1, .5, (c, w, q) => { spirit(c, 0, q * .7, .66); for (const x of [-.6, -.2, .2, .6]) folk(c, x, .55, .46); zigzag(c, -.78, .78, .2, 7, .16); }, { lean: -.015 }); stele(h, 7.0, V0 + .1, 2.1, 2.3, .5, (c, w, q) => { peaks(c, 0, q * .42, .72, .75); moon(c, .52, q * .82, .17); waves(c, -.75, .75, .5, 4, .06); }, { lean: .03 }); }));
  const firs = firKind(g, 6, 1.25, { snow: .35 }), heath = bushKind(g, 3), red = poppiesOf(g, 12), pale = flowersOf(g, 8, ['#f6f3ff', '#e2ddfb', '#cfe0ff'], .15, [.2, .34], { heart: '#f2c14e' }), fern = g.kind(4, 1, p => rosette(p, 9, rr(.7, 1), .26, ['#2f6b4d', '#4a8f57', '#7bb562', '#aed07a'], { kind: 'long', up: .9, bend: .5, line: .4 }));
  g.strew(4, (u, v) => .7 * ss(.45, .66, ns(u * .07 + 43, v * .09 + 4)) + .04, (u, v) => g.tree(firs, u, v, 1.25)); g.strew(8, () => .5, (u, v) => g.heap(u, v, .35 + r() * .4, .18)); g.strew(5, () => .45, (u, v) => g.bush(r() < .6 ? fern : heath, u, v, .5)); g.strew(6, () => .55, (u, v) => g.patch(r() < .6 ? red : pale, u, v, 1.9, 1.1, 16));
  return g.finish({ water: { pools: AT.flatMap(([a, b]) => B.map(([u, v, ...q]) => [u + a, v + b, ...q])), falls: made.flatMap(([a, b, m]) => m.map(([u, v, ...q]) => [u + a, v + b, ...q])) } });
}
