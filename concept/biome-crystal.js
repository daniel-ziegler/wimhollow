// The Singing Ravine: dark rock with violet and blue crystals, and the gate of an old mine.
import { add, at, blend, clamp, crown, G, glow, latheG, tube, mat, MODE, mul, ns, P3, pick, r01, ramp, rr, seed, shade, ss, T, un, V } from './engine.js';
import { along, arch, cluster, column, fallen, land, ledge, TURN, wall, lineOf } from './kit.js';
import { cliff } from './crag.js';
import { block, cutFrom } from './oldstone.js';
import { gem, laid, line, moon, peaks, person as folk, relief, ring as circle, spiral, spirit, stele, sun, waves, zigzag } from './carve.js';
const sunny = (c, x, y) => sun(c, x, y, .1, 8);
import { area } from './area.js';
export function make() {
  seed(66); const VIO = ['#3d2f74', '#6450ad', '#947fdc', '#c3b2f4', '#f0e8ff'], AQUA = ['#1f4f7e', '#3787b4', '#66bdd8', '#a5e4ec', '#ecfdfb'], ROSE = ['#63306f', '#a04f9f', '#d383c4', '#f0b6de', '#ffeaf6'], DARK = '#747d9c', MU = 1.6;
  const E = ledge([[-20, -1.6], [-13, -2.6], [-8, -5.4], [-2, -7.0], [5, -6.8], [9.6, -4.4], [14, -1.8], [20, -.6]], 5), E2 = ledge([[-20, -7], [-10, -9.6], [0, -11.4], [10, -9.6], [20, -6]], 50), nook = u => ss(4.8, 3.4, Math.abs(u - MU));
  const path = (u, v) => Math.abs(u - (MU + Math.sin((v + 5) * .33) * 1.5 * ss(-5, 1, v))) < 1.6 + (ns(u * 2, v * 2) - .5) * .5 && v > -6.2 || Math.abs(u - MU) < 2.4 && v < E(MU) + 3 && v > E(MU);
  const g = land({ rim: { r: 19.5, q: 13.5, seed: 39, color: '#747d9c' }, W: 21, free: [[-17.6, 4.6, 1.7], [17.4, 3, 1.7]], snowy: -.85, levels: [{ E, h: 4.8, seed: 9, push: u => -.35 - .5 * nook(u), o: { color: DARK, warm: '#8f8aa8', out: 1.3, rim: [-.3, .7], cap: .22, ledge: 1.4, calm: u => 1 - .92 * nook(u) } }, { E: E2, h: 3, seed: 17, o: { color: DARK, warm: '#8f8aa8', out: 1.2, rim: [-.3, .9], cap: .3 } }], path, tufts: 15000,
    fields: [[-12, 9.6, 5, 2.6], [12.6, 5.4, 4.4, 2.4], [6, 12.6, 5, 1.8], [-3, -13, 26, 4.4]], tones: ['#4b6f86', '#57808f', '#6a949a', '#84a9a6'],
    floor: `{ float r = ns(q*vec2(.45, .7) + 60.)*.7 + ns(q*2.4 + 3.)*.3; vec3 w = mix(${G('#7f87a4')}, ${G('#959bb4')}, edge(.5, ns(q*vec2(1.1, 2.) + 4.))); w = mix(w, ${G('#6d7594')}, edge(.7, ns(q*vec2(2.6, 4.4)))); c = mix(c, w, edge(.47, r)); float w2 = 1.52*2.; }` });
  // ---- a gate cut from the mountain itself ----
  cutFrom('#8790b0'); const mv = E(MU) - .1, F = g.on(MU, mv + 1.0), X = V(Math.cos(TURN), 0, -Math.sin(TURN)), Z = V(Math.sin(TURN), 0, Math.cos(TURN)), put = (x, y, z, size, o = {}) => block(F.x + X.x * x + Z.x * z, y, F.z + X.z * x + Z.z * z, size, TURN + (o.turn ?? 0), { hurt: .7, ...o }), face = (x, y, z) => mat(F.x + X.x * x + Z.x * z, y, F.z + X.z * x + Z.z * z, 0, TURN);
  put(0, 2.4, -.95, [3.35, 2.75, .7], { hurt: .4, moss: .5 }); relief(face(0, 4.16, -.2), 6.2, .86, (c, w, h) => { for (let i = 0; i < 9; i++) { const x = (i - 4) * .64; if (i % 2) gem(c, x, .2, .5); else folk(c, x, .17, .46); } line(c, -2.95, .08, 2.95, .08); }, { wear: .5 }); // the wall that it stands in
  for (const s of [-1, 1]) { put(s * 1.95, 1.55, -.05, [.48, 1.6, .42]); put(s * 1.95, .16, .12, [.62, .2, .56]); put(s * 1.95, 3.18, .02, [.62, .2, .5], { moss: 0 }); relief(face(s * 1.95, .5, .4), .74, 2.5, (c, w, h) => { zigzag(c, -.24, .24, h * .93, 2, .1); gem(c, 0, h * .62, .55); spiral(c, 0, h * .44, .2, s); gem(c, 0, h * .06, .5); }, { wear: .5 }); }
  put(0, 3.62, .0, [2.75, .33, .5], { moss: .45, crack: 0 }); relief(face(0, 3.38, .53), 4.9, .5, (c, w) => { zigzag(c, -2.25, 2.25, .1, 20, .26); }, { wear: .55 });
  // the door: two leaves of stone, shut
  relief(face(0, .02, -.12), 2.86, 3.02, (c, w, h) => { c.lineWidth = .06; line(c, 0, .02, 0, h); c.lineWidth = .075; circle(c, 0, h * .64, .92); circle(c, 0, h * .64, .8); spirit(c, 0, h * .65, .62); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; line(c, Math.cos(a) * .98, h * .64 + Math.sin(a) * .98, Math.cos(a) * (i % 2 ? 1.1 : 1.2), h * .64 + Math.sin(a) * (i % 2 ? 1.1 : 1.2)); } for (const s of [-1, 1]) { folk(c, s * .42, .2, .62); folk(c, s * .98, .2, .5); gem(c, s * 1.22, h * .84, .3); } waves(c, -1.28, 1.28, .1, 9, .035); }, { wear: .42, deep: .08, dark: .62, cell: .015 });
  // broad steps up to it
  for (let i = 0; i < 2; i++) for (const s of [-1, 0, 1]) put(s * 1.42 + rr(-.03, .03), .02 - i * .12 + .06, .85 + i * .62, [.7, .16, .36], { turn: rr(-.03, .03), moss: s ? .15 : 0 });
  // two tall carved stones that keep watch beside it, the right one shorter and tilted
  const watch = (x, z, h, o, draw) => { const [u, v] = un(F.x + X.x * x + Z.x * z, F.z + X.z * x + Z.z * z); stele(g, u, v, 1.5, h, .75, draw, o); g.taken.push([u, v, 1.1]); };
  watch(-3.9, 1.0, 3.9, { turn: .06, lean: .02 }, (c, w, h) => { sun(c, 0, h * .84, .2, 12); folk(c, 0, h * .44, 1.15); zigzag(c, -.5, .5, .3, 5, .16); });
  watch(3.9, 1.0, 2.9, { turn: -.08, lean: -.07 }, (c, w, h) => { moon(c, 0, h * .82, .19); folk(c, 0, h * .42, .95); waves(c, -.5, .5, .3, 3, .06); });
  // the way to it: large plates of the same stone, and a round one with their picture of the sky
  const mid = v => MU + Math.sin((v + 5) * .33) * 1.5 * ss(-5, 1, v); for (let v = mv + 3.4; v < 13; v += 1.32) { if (v > .6 && v < 5.0) continue; for (const s of [-1, 1]) { if (ns(v * 1.7 + s * 9, 4) < .3) continue; const p = g.on(mid(v) + s * .78 + rr(-.08, .08), v + rr(-.12, .12)); block(p.x, p.y - .07, p.z, [.72 * rr(.88, 1.04), .15, .56 * rr(.9, 1.05)], TURN + rr(-.1, .1), { rx: rr(-.03, .03), rz: rr(-.03, .03), broken: r01() < .3, moss: r01() < .2 ? .2 : 0 }); shade(p.x, p.z, .8, .3); } }
  laid(g, mid(2.8) - .1, 2.8, 4.0, 4.0, (c, w, h) => { c.lineWidth = .085; for (const r of [.55, 1.05, 1.62, 1.8]) circle(c, 0, h / 2, r); spirit(c, 0, h / 2, .4); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .13, x = Math.cos(a), y = Math.sin(a); if (i % 3 === 0) sunny(c, x * 1.34, h / 2 + y * 1.34); else if (i % 3 === 1) moon(c, x * 1.34, h / 2 + y * 1.34, .14); else circle(c, x * 1.34, h / 2 + y * 1.34, .07); line(c, x * .62, h / 2 + y * .62, x * .96, h / 2 + y * .96); } }, { round: true, wear: .5, tip: 0, cell: .02 });
  // standing stones with pictures, one broken and lying
  stele(g, -5.6, 2.2, 1.7, 3.2, .62, (c, w, h) => { moon(c, 0, h * .86, .2); peaks(c, 0, h * .52, .55, .62); for (const x of [-.34, .34]) folk(c, x, h * .24, .56); zigzag(c, -.6, .6, .2, 5, .16); }, { turn: .1, lean: .05 });
  stele(g, 7.6, 1.4, 1.5, 2.7, .6, (c, w, h) => { sun(c, 0, h * .78, .19, 12); for (const [x, s] of [[-.34, .7], [0, .95], [.34, .6]]) gem(c, x, .72, s); waves(c, -.5, .5, .42, 3, .06); }, { turn: -.12, lean: -.06 });
  laid(g, -5.4, 7.0, 1.7, 2.4, (c, w, h) => { spirit(c, 0, h * .64, .55); waves(c, -.55, .55, .45, 3, .06); }, { turn: .5, lean: .07, broken: true }); laid(g, 7.2, 7.0, 1.6, 1.4, (c, w, h) => { spiral(c, 0, h * .5, .45); }, { turn: -.4, lean: -.08, broken: true });
  for (const [u, v, a, h] of [[-8.6, -.2, .55, 2.0], [10.6, 3.4, .5, 1.2]]) { const p = g.on(u, v); block(p.x, h / 2 - .1, p.z, [a, h / 2, a * .85], TURN + rr(-.2, .2), { moss: .4, broken: true, rz: rr(-.08, .08) }); shade(p.x, p.z, a * 2, .5); g.taken.push([u, v, a]); }
  fallen(g, [[6.4, -2.4, .5], [7.3, -1.6, .28], [-3.4, -1.2, .42], [5.0, .3, .3], [-2.6, 5.6, .34]], .5); cutFrom(null);
  const lights = []; for (const [u, v, s, t, n] of [[-9.2, -1.8, 1.9, 0, 9], [-6.4, -2.2, 1.1, 1, 6], [-12.8, 1.4, 1.3, 0, 7], [-8.2, 4.4, 1.05, 1, 6], [9.8, -1.2, 1.7, 1, 8], [12.6, 1.2, 1.25, 0, 7], [8.2, -2.6, .95, 2, 6], [8.6, 4.8, .9, 0, 6], [14.4, 8.4, 1.5, 1, 8], [-11.4, 6.6, .75, 2, 5], [-14.6, 10.8, 1.5, 0, 8], [-3.4, 10.2, 1.1, 0, 7], [6.2, 10.4, .7, 2, 5], [5.4, 5.4, .45, 1, 4], [10.8, 11.6, .9, 0, 5], [-8.4, 11.6, .6, 1, 4]]) { cluster(g, u, v, s, [VIO, AQUA, ROSE][t], n); lights.push([g.on(u, v), s, ['#8f78e8', '#58c0de', '#d98ad0'][t]]); }
  // some that grow on the ledge above
  for (const [u, s, t] of [[-11.6, .9, 1], [-5.6, .8, 0], [6.6, .8, 0], [12.4, 1, 2], [-.6, .6, 1]]) cluster(g, u, E(u) - 1.2, s, [VIO, AQUA, ROSE][t], 5);
  for (const [u, v, s] of [[-8.6, 8.0, .7], [10.4, 7.2, .6], [-13.6, 4.6, .8], [14.8, 3.6, .75], [-2.8, 6.0, .4], [3.6, 11.4, .55]]) g.heap(u, v, s, .26);
  for (const [u, v, s] of [[-15.4, -5.8, 1.1], [-9, -8.4, .9], [15, -4.6, 1.1], [8.4, -8.0, .85], [-14, -11.6, 1.2], [-5, -13.6, 1.2], [4, -14, 1.2], [13, -11.4, 1.2]]) g.tree(u, v, s, { snow: .6 });
  const HAZE = ['#33416f', '#4c62a0', '#7088c6', '#9fb0e2', '#ccd6f4']; for (const [u, v, s] of [[-6.0, 6.8, .7], [-9.8, 3.8, .75], [11.8, 4.0, .7], [-1.6, 11.4, .8], [8.8, 1.6, .65], [-12.2, 12, .8]]) g.bush(u, v, s, HAZE);
  for (const [u, v] of [[-10, 9.4], [-6.4, 1.6], [7.4, 6.8], [12.8, 9.6], [-2.6, 8.2], [9.6, -.0 + 2.6]]) g.small(u, v, 1.4, .8, 8, ['#dcd2ff', '#b9a6f2', '#cfeaf6'], .14);
  g.cross([-23.4, 4.9, 0], [-17.8, 4.6, 0], { seed: 7 });
  return area(g, 'crystal', { middle: [0, -1.1], back: 7, sun: [1.0, .97, .98], shade: [.44, .48, .80], capShade: '#aebbe2', cap: '#eef3fc', over: x => { for (const [p, s, c] of lights) glow(x, p.clone().add(V(0, s * .7, 0)), s * 2.1, c, .3); } });
}
