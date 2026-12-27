// The Warm Terraces: hot springs that step down over pale stone, with an old bathhouse around the largest pool.
import { at, blend, clamp, G, leaf, lin, mat, MODE, mul, ns, pick, r01, rr, seed, ss, un, V, P3 } from './engine.js';
import { arch, column, fallen, land, ledge, lying, wall, TURN } from './kit.js';
import { terraces } from './terraces.js';
import { gem, laid, moon, peaks, person as folk, ring as circle, spiral, spirit, stele, sun, waves, zigzag, frame } from './carve.js';
import { block } from './oldstone.js';
import { blades, rosette } from './things.js';
import { area } from './area.js';
export function make() {
  seed(58);
  // u, v, half width, half depth, how high its water is
  const B = [[-8.6, -5.6, 4.3, 2.0, 2.35], [-11.8, -2.0, 2.9, 1.7, 1.45], [-5.2, -1.9, 3.3, 1.7, 1.6], [-9.4, 1.5, 2.9, 1.6, .75], [-3.2, 1.7, 2.3, 1.25, .8], [5.2, 2.2, 5.5, 3.1, .3], [-6.6, 4.9, 2.9, 1.4, .3], [-12.8, 4.6, 1.8, 1.0, .3]];
  const k = (n, a) => 1 + .1 * Math.sin(a * 2 + n * 2.1) * (n === 5 ? .3 : 1) + .055 * Math.sin(a * 5 + n * 4) + .025 * Math.sin(a * 9 + n);
  const pools = terraces(B, [[0, 2.25, 1.3], [0, .95, 1.1], [1, .95, 1.1], [2, 1.22, 1.0], [3, 1.2, .9]], k), raised = (u, v) => pools.height(u, v);
  const g = land({ rim: { r: 19.5, q: 13.5, seed: 37 }, W: 21, free: [[-17.6, 6.6, 1.7], [17.4, 5, 1.7]], snowy: -1.5, pool: (u, v) => { const y = raised(u, v); return y > -.1 ? -.1 : Math.max(-1, -.1 + (y + .1) * .28); }, levels: [{ E: ledge([[-20, -8.6], [-8, -9.4], [2, -8.2], [10, -6.8], [20, -5.6]], 40), h: 3.6, seed: 12, o: { cap: .3, warm: '#b9a9a0' } }], tufts: 46000, tones: ['#47885c', '#5a9e60', '#79b368', '#a0c573'], fields: [[-6, -14.4, 26, 3.4], [15, 7, 4.6, 3.0], [-15.6, 7.4, 4, 2.2], [9, -5.4, 6.4, 1.7], [-2.6, 12.6, 6.4, 2.0], [9.6, 12.6, 5, 2.2]],
    
    floor: `{ float e = clamp((a.z + .85 + (ns(q*2.2) - .5)*.3)*1.5, 0., 1.); if (a.z > -.99) { vec3 w = mix(${G('#c9b48c')}, ${G('#ecdcbd')}, edge(.5, ns(q*vec2(1.3, 2.6)))); c = mix(c, ${G('#9b9a62')}, edge(.45, e)); c = mix(c, w, edge(.62, e)); } }`,
    wet: `vec3 wet(vec2 q, vec2 p, float z) { float d = z + (ns(q*1.7) - .5)*.13; vec3 c = mix(${G('#f1e2c4')}, ${G('#f0b56c')}, smoothstep(.02, .1, d)); c = mix(c, ${G('#e9d58b')}, smoothstep(.11, .2, d)); c = mix(c, ${G('#a7dfc6')}, smoothstep(.22, .34, d)); c = mix(c, ${G('#74cfd0')}, smoothstep(.42, .6, d)); c = mix(c, ${G('#4fb6c9')}, smoothstep(.82, 1.08, d)); c = mix(c, ${G('#3f9fbd')}, smoothstep(1.5, 1.9, d)); float r = abs(ns(q*vec2(1.0, 2.2) + 9.) - .5); c = mix(c, ${G('#d9f6ee')}, (1. - edge(.016, r))*.6*step(.3, d)); return c; }` });
  // the bathhouse
  const pool5 = B[5], ring = (w, o = 0) => [pool5[0] + Math.cos(w) * (pool5[2] + 1.0 + o), pool5[1] + Math.sin(w) * (pool5[3] + .95 + o)];
  for (let i = 0; i < 40; i++) { const w = -3.0 + i / 39 * 3.35; if (ns(i * .9, 3) < .27) continue; for (const o of [0, .62]) { if (raised(...ring(w, o)) > .05) continue; if (o && r01() < .4) continue; const [u, v] = ring(w, o), p = g.on(u, v), [u2, v2] = ring(w + .05, o), q = P3(u2, 0, v2), p0 = P3(u, 0, v); block(p.x, p.y + .04 + rr(-.03, .03), p.z, [.3, .12, .3 * (o ? 1.1 : 1)], Math.atan2(q.x - p0.x, q.z - p0.z) + rr(-.06, .06), { moss: r01() < .4 ? .3 : 0, broken: r01() < .2, rx: rr(-.05, .05) }); } }
  for (const [w, n, head] of [[-2.3, 5, true], [-1.85, 5, true], [-1.35, 3, false], [-.85, 5, true], [-.4, 2, false], [.12, 3, false]]) { const [u, v] = ring(w, .55); column(g, u, v, .36, n, { head }); }
  { const [u1, v1] = ring(-2.3, .55), [u2, v2] = ring(-1.85, .55), y = g.on(u1, v1).y; const a = P3(u1, 0, v1), b = P3(u2, 0, v2), top = y + .18 + 5 * .585 + .45, d = Math.atan2(b.x - a.x, b.z - a.z), L = a.distanceTo(b); for (let i = 0; i < 3; i++) { const t = (i + .5) / 3; block(a.x + (b.x - a.x) * t, top + .14, a.z + (b.z - a.z) * t, [.38, .2, L / 6 + .08], d, { moss: .35, broken: i === 0 }); } }
  lying(g, 12.6, 4.4, .34, 2.4, 1.9); fallen(g, [[12.4, 1.8, .3], [12.8, .6, .2], [9.4, 6.4, .26], [10.2, 5.8, .18]], .6);
  // the back wall of the hall: large slabs with old pictures, one of them fallen
  const V0 = -4.6; stele(g, 2.5, V0, 2.1, 2.7, .5, (c, w, h) => { sun(c, 0, h * .74, .3, 14); waves(c, -.75, .75, .85, 4, .07); waves(c, -.75, .75, .62, 4, .07); folk(c, -.55, 1.02, .55); folk(c, .55, 1.02, .55); zigzag(c, -.78, .78, .2, 7, .16); }, { lean: .02 });
  stele(g, 4.75, V0 + .05, 2.1, 3.1, .5, (c, w, h) => { spirit(c, 0, h * .7, .66); for (const x of [-.6, -.2, .2, .6]) folk(c, x, .55, .46); zigzag(c, -.78, .78, .2, 7, .16); }, { lean: -.015 });
  stele(g, 7.0, V0 + .1, 2.1, 2.3, .5, (c, w, h) => { peaks(c, 0, h * .42, .72, .75); moon(c, .52, h * .82, .17); waves(c, -.75, .75, .5, 4, .06); zigzag(c, -.78, .78, .2, 7, .16); }, { lean: .03 });
  laid(g, 10.0, V0 + 1.6, 1.9, 1.7, (c, w, h) => { spiral(c, -.32, h * .5, .4); spiral(c, .42, h * .5, .3, -1); }, { turn: .35, lean: .06 });
  stele(g, -1.4, 8.0, 1.1, 1.9, .42, (c, w, h) => { circle(c, 0, h * .72, .24); waves(c, -.36, .36, .75, 2, .06); waves(c, -.36, .36, .55, 2, .06); waves(c, -.36, .36, .35, 2, .06); }, { turn: .15, lean: -.08 });
  // three broad steps into the water
  for (let i = 0; i < 3; i++) for (const s of [-1, 0, 1]) { const p = P3(4.8 + s * .92 + rr(-.03, .03), .12 + i * .15, 6.5 - i * .42); block(p.x, p.y, p.z, [.45, .13, .3], TURN + rr(-.04, .04), { broken: r01() < .3 }); }
  for (const [u, v, s] of [[-14.8, -4.6, 1.25], [-15.8, -.6, 1.0], [13.4, -3.4, 1.35], [15.8, -1.0, 1.15], [11.2, -4.6, .9], [15.2, 9.6, 1.35], [12.6, 11.6, 1.0], [-15.0, 10.4, 1.3], [-12.6, 11.2, 1.05], [-13, -11.6, 1.2], [-3, -12.4, 1.3], [6, -11, 1.2], [13.4, -9.4, 1.3]]) g.tree(u, v, s, { snow: v < -8 ? .7 : .4 });
  for (const [u, v, s] of [[-15.2, 3.2, .7], [8.8, 9.4, .5], [-4.4, 8.4, .55], [12.6, 1.6, .6]]) g.heap(u, v, s, .18);
  const fern = (u, v, s) => { if (!g.open(u, v)) return; g.solid.push([u, v, .2 * s]); g.plant(u, v, 1, () => rosette(g.on(u, v), 9, .8 * s, .26 * s, ['#2f6b4d', '#4a8f57', '#7bb562', '#aed07a'], { kind: 'long', up: .9, bend: .5, line: .4 })); g.taken.push([u, v, .4 * s]); };
  for (const [u, v] of [[-10.4, 6.6], [-9.4, 7.4], [-3.6, 6.4], [-14.6, 5.2], [-13.4, 6.0], [-1.2, 7.4], [9.6, 8.0], [10.6, 8.8], [13.2, 3.0], [14, 3.8], [-4.8, 10.4], [5.4, 9.4], [.2, -4.8], [-1.4, -4.2], [12, -1.4]]) fern(u, v, rr(.8, 1.25));
  for (const [u, v, s] of [[-7.8, 9.6, 1], [-7.0, 10.2, .75], [6.8, 10.6, .95], [14.4, 6.6, .85], [-13.8, 8.0, .7]]) g.bush(u, v, s);
  for (const [u, v, a, b, n] of [[-10.6, 10.2, 1.9, 1, 22], [2.4, 9.6, 2.2, .9, 24], [11.6, 7.4, 1.3, .8, 12], [13.6, .6, 1.2, .7, 11], [-3.6, 9.4, 1.4, .6, 11]]) g.poppy(u, v, a, b, n);
  for (const [u, v] of [[-5.4, 7.2], [8.2, 8.0], [-13, 9.4], [4.6, 11.4], [14, -.8]]) g.small(u, v, 1.4, .7, 9, ['#f6f3ff', '#e2ddfb', '#cfe0ff'], .15, [.2, .34], { heart: '#f2c14e' });
  // Mist that lies on the warm water and thins out as it rises: slow, warped noise, thickest right over each pool.
  g.cross([-24.2, 7.1, 0], [-17.6, 6.6, 0], { seed: 4 });
  g.scene.water = { pools: B, falls: pools.meets };
  return area(g, 'springs', { over: ({ g: c, px, spot, W, H }) => { const Q = 5, w = Math.ceil(W / Q), h = Math.ceil(H / Q), layer = Object.assign(document.createElement('canvas'), { width: w, height: h }), l = layer.getContext('2d'), I = l.createImageData(w, h), P = B.map(([u, v, r, q, t]) => { const [x, y] = spot(P3(u, t, v)); return [x / px, y / px, r, q * .64]; }), f = (x, y) => ns(x, y) * .5 + ns(x * 2.1 + 7, y * 2.1) * .27 + ns(x * 4.3, y * 4.3 + 5) * .15 + ns(x * 8.7 + 3, y * 8.7) * .08;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * Q / px, y = j * Q / px; let m = 0; for (const [a, b, r, q] of P) { const dx = (x - a - .12 * (b - y)) / (r * 1.02), up = b - y, dy = up > 0 ? up / (q + 1.9) : -up / (q * .95); m = Math.max(m, Math.exp(-(dx * dx * dx * dx) * 1.2 - dy * dy * 1.7)); } if (m < .02) continue; const wx = f(x * .5 + 3, y * .5) * 2.6, wy = f(x * .5, y * .5 + 9) * 2.6, n = f(x * .34 + wx, y * .8 + wy); I.data.set([250, 254, 255, 255 * .92 * Math.min(1, m * 1.15) * ss(.3, .7, n)], (j * w + i) * 4); }
    l.putImageData(I, 0, 0); c.imageSmoothingQuality = 'high'; c.drawImage(layer, 0, 0, w * Q, h * Q); } });
}
