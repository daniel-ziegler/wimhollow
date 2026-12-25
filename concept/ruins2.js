// Four more ruins, in the same measures as ruins.js: x runs right, z toward the viewer, and the explorer is 1.26 tall.
import { Ruin, THREE, COLORS, V, block, cyl, ball, ring, lathe as turned, slab, tube, mix } from './kit.js';

/** Shapes written from the top down are turned over, so that their outside faces out. */
const lathe = (pts, n) => turned(pts[0][1] > pts.at(-1)[1] ? pts.slice().reverse() : pts, n);

const { stones, woods, corals, teals, golds, violets, pinks, plums } = COLORS, PI = Math.PI;
const see = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
/** A see-through sheet, flat in the x-y plane. */
const glass = (R, pts, color, at, turn = 0, opacity = .62, lie = 0) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), see(color, opacity)); m.position.set(...at); m.rotation.set(lie, turn, 0, 'YXZ'); m.renderOrder = 1; R.group.add(m); return m; };
const circle = (r, n = 24, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * PI) * r, y + Math.sin(i / n * 2 * PI) * r]);
/** A pointed arch: two arcs that meet at the top. `w` wide, straight up to `s`. */
const pointed = (w, s, k = 1, n = 8) => { const p = [[w / 2, 0]]; for (let i = 0; i <= n; i++) { const a = i / n * PI / 3; p.push([-w / 2 + Math.cos(a) * w, s + Math.sin(a) * w * k]); } for (let i = n - 1; i >= 0; i--) { const a = i / n * PI / 3; p.push([w / 2 - Math.cos(a) * w, s + Math.sin(a) * w * k]); } p.push([-w / 2, 0]); return p; };
const tilted = (T, D) => (x, y, z) => { const p = V(x, y, z).applyEuler(new THREE.Euler(T, 0, 0)); return [D[0] + p.x, D[1] + p.y, D[2] + p.z]; };

// ---------------------------------------------------------------- 1. the woodland fairy house
function woodland(turn) {
  const R = new Ruin(turn, 149), bark = [0x9a7350, 0x86613f, 0xb08a62, 0x755338], plank = [0xc9a878, 0xb8956a, 0xd6bb8e], rock = [0x8f8a90, 0xa39c9c, 0x7c7785], MOSS = [0x7f9a44, 0x92aa4c, 0x6c883c, 0xa3b85a], frame = 0xd2b487, X = -.75, Z = -1.5, D = .8; // D: how high the platform is
  const on = (a, r, y) => [X + Math.cos(a) * r, y, Z + Math.sin(a) * r], face = a => PI / 2 - a, deg = d => d * PI / 180;
  // it stood on two old stumps and a ring of field stones
  for (const [x, z, r] of [[-1.7, -.6, .42], [0, -.5, .36], [-.75, -2.1, .5]]) { R.add(lathe([[r * 1.5, 0], [r * 1.1, .2], [r * .85, .55], [r, D]], 9), bark[3], [x, 0, z]); for (let i = 0; i < 4; i++) { const a = i * 1.6 + x; R.add(tube([[x + Math.cos(a) * r * .8, .3, z + Math.sin(a) * r * .8], [x + Math.cos(a) * r * 1.6, .1, z + Math.sin(a) * r * 1.6], [x + Math.cos(a) * r * 2.3, -.04, z + Math.sin(a) * r * 2.3]], .1, 8, 6), bark[3]); } }
  for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI, r = R.between(1.35, 1.6), s = R.between(.4, .6); if (a > .2 && a < 1.0) continue; for (let k = 0; k < 2; k++) if (!k || R.r() < .65) R.add(block(s, .4, .42, .09), R.pick(rock), on(a + k * .12, r, .19 + k * .38), [R.between(-.08, .08), face(a), R.between(-.08, .08)]); }
  for (let i = 0; i < 12; i++) R.foot(...(([x, , z]) => [x, z])(on(i * .524, 1.35, 0)), .5); R.foot(X, Z, 1.2);
  // the platform: its right front has broken off and hangs down
  for (let i = -7; i <= 7; i++) { const x = i * .29, half = Math.sqrt(Math.max(0, 2.15 ** 2 - x * x)), gone = i > 2 ? R.between(.7, 1.3) + (i - 2) * .22 : i === -4 ? .5 : R.between(-.08, .12), z0 = -half, z1 = half - gone; if (z1 - z0 < .3) continue; R.add(block(.265, .1, z1 - z0, .02), R.pick(plank), [X + x, D + R.between(-.015, .015), Z + (z0 + z1) / 2], [0, R.between(-.02, .02), 0]); }
  for (const [x, z, l, rx, ry] of [[.65, -.05, 1.1, .75, .25], [1.02, -.3, 1.0, .95, .1], [.35, .15, .8, .6, -.15]]) R.add(block(.26, .09, l, .02), R.pick(plank), [x, .48, z], [rx, ry, 0]);
  // walls of upright bark, high on the left and fallen in on the right
  const RAD = 1.5, windows = [[deg(117), .38, .95, .95], [deg(35), .36, .9, .9]], top = a => { const d = ((a * 180 / PI) % 360 + 360) % 360; return d > 300 || d < 20 ? .3 + .22 * Math.sin(d * .3) : d < 21 ? .8 : d < 58 ? 1.68 : d > 262 ? 1.1 : 2.12; };
  const N = 36; for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 * PI, h = top(a) + R.between(-.09, .09), door = Math.abs(a - deg(76)) < .27, w = windows.find(q => Math.abs(a - q[0]) < q[1] / RAD + .02), put = (y0, y1) => y1 - y0 > .06 && R.add(slab([[-.14, y0], [.14, y0], [.13, y1 - .02], [.05, y1 + .05], [-.05, y1 - .04], [-.14, y1 + .02]], .13), R.pick(bark), on(a, RAD - .06, D + .05), [R.between(-.03, .03), face(a), 0]);
    if (door) { put(1.36, h); continue; } if (w) { put(0, w[2] - .3); put(w[2] + w[1] + .22, h); continue; } put(0, h); }
  R.add(cyl(1.32, 1.32, .06, 24), 0x4a3a38, [X, D + .07, Z]); // the dark floor inside
  // what is left of a window: a bent frame, snapped bars and teeth of glass
  const shard = (at, turned, pts, c = 0xdcebe0) => glass(R, pts, c, at, turned, .85);
  const window = (a, w, y, r, whole) => { const P = (u, v, d) => { const [x, , z] = on(a, r + d, 0), t = face(a); return [x + Math.cos(t) * u, D + y + v, z - Math.sin(t) * u]; }, t = face(a);
    R.add(slab([...Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI) * w, .1 + Math.sin(i / 12 * PI) * w]), [-w, -.3], [w, -.3]], .04), 0x3b3040, P(0, 0, -.06), [0, t, 0]);
    R.add(tube([P(-w, -.3, .1), P(-w, .1, .1), P(-w * .7, .1 + w * .72, .1), P(0, .1 + w, .1), P(w * .7, .1 + w * .72, .1), P(w, .1, .1), P(w * (whole ? 1 : 1.12), -.3, .12)], .062, 40, 6), frame); R.add(block(w * 2.5, .09, .2, .02), frame, P(0, -.34, .1), [0, t, whole ? .03 : -.12]);
    R.add(tube([P(0, -.3, .07), P(0, -.05, .07), P(.03, .08, .09)], .024, 5, 5), 0x7d9270); R.add(tube([P(-w, .08, .07), P(-w * .4, .07, .07), P(-w * .25, .03, .1)], .024, 5, 5), 0x7d9270); if (whole) R.add(tube([P(0, .1 + w, .07), P(.02, .2, .07)], .024, 5, 5), 0x7d9270);
    const g = P(0, 0, .035); shard(g, t, [[-w, -.3], [-w * .15, -.3], [-w * .5, -.12], [-w * .62, .06], [-w * .85, -.04], [-w, .1]]); shard(g, t, [[w, -.3], [w * .3, -.3], [w * .55, -.2], [w * .7, -.02], [w, .02]]); shard(g, t, [[-w * .72, .1 + w * .68], [-w * .3, .1 + w * .95], [-w * .28, .1 + w * .3]]); if (whole) shard(g, t, [[w * .2, .1 + w * .95], [w * .8, .1 + w * .55], [w * .45, .1 + w * .2]]); };
  window(windows[0][0], windows[0][1], windows[0][2], RAD, true); window(windows[1][0], windows[1][1], windows[1][2], RAD, false);
  // the door hangs from one hinge
  { const a = deg(76), t = face(a), [x, , z] = on(a, RAD + .06, 0); R.add(slab([...pointed(.78, .72)], .05), 0x3b3040, [on(a, RAD - .08, 0)[0], D + .05, on(a, RAD - .08, 0)[2]], [0, t, 0]); const round = k => Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * PI) * k, .9 + Math.sin(i / 12 * PI) * k]);
    R.add(tube([[-.42, .05], ...round(.42).reverse(), [.42, .05]].map(([u, v]) => [x + u, D + v, z + .05]), .07, 50, 6), frame);
    const n = R.solids.length; R.add(slab([[-.34, 0], [.34, 0], [.34, .62], [.2, .74], [.24, .95], [.02, 1.04], [-.05, 1.2], [-.24, 1.14], [-.34, .9]], .07, [[[-.22, .5], [-.03, .5], [-.03, .85], [-.22, .85]], [[.05, .5], [.2, .5], [.18, .66], [.05, .72]]]), 0x6f8a62); R.mark(ball(.045, 8, 6), 0xc9a45c, [.24, .4, .09]); for (const u of [-.12, .11]) R.mark(block(.02, .42, .012, .003), 0x4f6a4a, [u, .24, .075]); R.lean(n, null, [-.34, 0, 0], [.1, .55, -.13], [x, D + .05, z + .14]); }
  // the roof: tiers of moss over rafters, with a great hole on the right where it fell through
  const EAVE = D + 1.95, prof = t => [1.86 * (1 - t) ** 1.2 + .1 + .06 * Math.sin(t * PI), EAVE + 2.45 * t ** .95 + (t < .12 ? (.12 - t) * -1.2 : 0)], bend = (t, a) => { const [r, y] = prof(t), k = t * t; return [X + Math.cos(a) * r - k * .32, y - Math.max(0, Math.cos(a - .3)) * .12 * (1 - t) + .5 * Math.max(0, Math.cos(a - deg(92))) ** 3 * (1 - t) ** 2, Z + Math.sin(a) * r + k * .05]; };
  const panel = (a0, a1, t0, t1, c, thick = .15) => { const U = 3, W = 3, pos = [], P = (i, j, d) => { const a = a0 + (a1 - a0) * i / U, t = t0 + (t1 - t0) * j / W, p = bend(t, a), low = j === 0 ? .07 * Math.abs(Math.sin(a * 9 + t0 * 20)) : 0; return [p[0] + Math.cos(a) * d, p[1] + d * .75 - low, p[2] + Math.sin(a) * d]; }, q = (a, b, c2, d) => pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
    const hi = j => thick * (1.0 - j / W * .75); for (let i = 0; i < U; i++) { for (let j = 0; j < W; j++) { q(P(i, j, hi(j)), P(i, j + 1, hi(j + 1)), P(i + 1, j + 1, hi(j + 1)), P(i + 1, j, hi(j))); q(P(i, j, 0), P(i + 1, j, 0), P(i + 1, j + 1, 0), P(i, j + 1, 0)); } q(P(i, 0, 0), P(i, 0, hi(0)), P(i + 1, 0, hi(0)), P(i + 1, 0, 0)); q(P(i, W, hi(W)), P(i, W, 0), P(i + 1, W, 0), P(i + 1, W, hi(W))); }
    for (let j = 0; j < W; j++) { q(P(0, j, 0), P(0, j + 1, 0), P(0, j + 1, hi(j + 1)), P(0, j, hi(j))); q(P(U, j, hi(j)), P(U, j + 1, hi(j + 1)), P(U, j + 1, 0), P(U, j, 0)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
  const tiers = [0, .2, .4, .6, .8, 1], S = 15, holed = (i, k) => { const d = ((i + .5) / S * 360 + 720) % 360, off = Math.abs(((d + 4 + 540) % 360) - 180); return off < [66, 62, 56, 44, 0][k] || (k === 1 && (i === 4 || i === 5)) || (k === 2 && (i === 3 || i === 4)) || (k === 0 && i === 5); };
  for (let k = 0; k < 5; k++) for (let i = 0; i < S; i++) { if (holed(i, k)) continue; const j = (k % 2) * .5; R.add(panel((i + j) / S * 2 * PI - .01, (i + 1 + j) / S * 2 * PI + .01, Math.max(0, tiers[k] - .02), tiers[k + 1], MOSS[(i * 7 + k * 3) % 4]), MOSS[(i * 7 + k * 3) % 4]); if (!k) for (const u of [.2, .7]) { const a = (i + u) / S * 2 * PI, p = bend(0, a); R.add(block(.34, .07, .3, .02), R.pick(bark), [p[0], p[1] - .06, p[2]], [.35, face(a), R.between(-.06, .06)]); } }
  for (const [d, t] of [[-60, .95], [-34, .55], [-8, .3], [18, .62], [42, .95], [66, .95], [88, .9], [112, .5], [134, .9]]) { const a = deg(d); R.add(tube(Array.from({ length: 7 }, (_, i) => { const q = bend(t * i / 6, a); return [q[0] - Math.cos(a) * .12, q[1] - .1, q[2] - Math.sin(a) * .12]; }), .062, 14, 6), bark[2]); }
  R.ivy(420, (u, v) => { const a = u * 2 * PI, t = v * .92, p = bend(t, a); return { p: [p[0] + Math.cos(a) * .13, p[1] + .1, p[2] + Math.sin(a) * .13], n: [Math.cos(a), .7, Math.sin(a)] }; }, { colors: MOSS, size: .125, keep: (u, v) => !holed(Math.floor(u * S), Math.min(4, Math.floor(v * .92 * 5))) });
  // the mushroom on its tip, knocked sideways
  { const p = bend(1, 0), n = R.solids.length; R.add(tube([[0, -.15, 0], [-.04, .15, 0], [0, .42, 0]], .085, 8, 7), bark[2]); R.add(lathe([[.0, .16], [.22, .12], [.4, .02], [.38, -.05], [.1, -.03]], 18), 0xb59a7c, [0, .46, 0]); R.lean(n, null, [0, 0, 0], [.08, 0, .2], [p[0] - .1, p[1], p[2]]); }
  // small towers with pointed shingle caps: one still up, one in the grass
  const turret = (at, rot, k = 1) => { const n = R.solids.length; R.add(cyl(.17, .2, .6, 9), bark[1], [0, .3, 0]); for (let i = 0; i < 3; i++) R.add(cyl(.1 - i * .035 + .02, .32 - i * .085, .24, 10), [0x96705a, 0x84614e][i % 2], [0, .68 + i * .19, 0]); R.add(ball(.05, 8, 6), frame, [0, 1.24, 0]); R.lean(n, null, [0, 0, 0], rot, at); }; { const p = on(deg(196), 1.85, D + .04); turret(p, [0, 0, .1]); } turret([2.95, .2, -1.05], [.3, .4, -1.45]); R.foot(3.4, -1.1, .4);
  // a stair of planks that winds down on the left, with steps missing
  const way = new THREE.CatmullRomCurve3([V(-2.85, D - .02, -1.3), V(-3.5, .68, -.5), V(-3.5, .48, .55), V(-2.85, .28, 1.45), V(-1.95, .1, 2.05)]); for (let i = 0; i < 15; i++) { const t = i / 14, p = way.getPointAt(t), d = way.getTangentAt(t), a = Math.atan2(-d.z, d.x); if (i === 5 || i === 6 || i === 10) continue; const tip = i === 4 ? .3 : i === 7 ? -.25 : R.between(-.05, .05); R.add(block(.25, .075, .85, .018), R.pick(plank), [p.x, p.y, p.z], [tip, a, R.between(-.06, .06)]); if (i % 3 === 0 && p.y > .2) R.add(cyl(.055, .065, p.y, 6), bark[1], [p.x, p.y / 2 - .03, p.z]); R.foot(p.x, p.z, .36); }
  // the bellflower lamp by the stair has bent over
  R.add(tube([[-3.75, 0, 1.75], [-3.8, .9, 1.7], [-3.7, 1.5, 1.72], [-3.4, 1.72, 1.8], [-3.2, 1.55, 1.85]], .035, 26, 6), 0x5d6a62); R.add(lathe([[.03, .2], [.1, .16], [.15, .04], [.27, -.08], [.24, -.08], [.1, .02]], 12), 0x7f93a8, [-3.17, 1.42, 1.86], [0, 0, .25]); R.foot(-3.75, 1.75, .14);
  // what came down: roof, wall, a window frame and heaps of stone and wood
  const all = [...rock, ...rock, bark[0], bark[2]]; R.pile(1.55, -1.25, 1.0, .85, 36, all); R.pile(2.75, .1, .9, .6, 28, all); R.pile(-2.35, .35, .5, .35, 12, rock); R.pile(3.4, 1.75, .6, .35, 14, all); R.pile(-1.2, 1.15, .45, .3, 12, all); R.pile(2.4, -2.5, .7, .5, 16, rock);
  const slump = (k, i, at, rot) => { const n = R.solids.length, a = (i + .5) / S * 2 * PI; for (const e of [0, 1]) R.add(panel((i + e) / S * 2 * PI, (i + 1 + e) / S * 2 * PI, tiers[k], tiers[k + 1], 0), MOSS[(i + e) % 4]); const c = bend((tiers[k] + tiers[k + 1]) / 2, a); R.lean(n, null, c, rot, at.map((v, q) => v - c[q])); R.foot(at[0], at[2], .55); }; slump(0, 2, [2.6, .6, -.7], [.35, .2, -.35]); slump(1, 3, [3.75, .3, .6], [-.35, 1.2, .2]); slump(0, 3, [2.55, .28, 1.25], [-.15, .6, .1]);
  { const n = R.solids.length, w = .34; R.add(tube([[-w, -.3], [-w, .1], [-w * .7, .1 + w * .72], [0, .1 + w], [w * .7, .1 + w * .72], [w, .1], [w, -.3], [-w, -.3]].map(([u, v]) => [u, v, 0]), .06, 50, 6), frame); R.add(tube([[0, -.3, 0], [0, .44, 0]], .026, 3, 5), 0x7d9270); R.add(tube([[-w, .08, 0], [-.05, .08, 0]], .026, 3, 5), 0x7d9270); R.lean(n, null, [0, 0, 0], [-1.05, -.45, 0], [-.95, .34, 1.75]); R.foot(-.95, 1.65, .4); }
  for (let i = 0; i < 10; i++) { const x = R.between(.9, 3.9), z = R.between(-.4, 2.1), l = R.between(.5, 1.0); R.add(block(.16, .06, l, .015), R.pick([...plank, ...bark]), [x, .1 + (x < 2.6 && z < .4 ? .35 : 0), z], [R.between(-.3, .3), R.between(0, 3), R.between(-.2, .2)]); R.bare.push([x, z, .3]); }
  for (let i = 0; i < 44; i++) { const x = R.between(-2, 3.6), z = R.between(.3, 2.2), k = R.between(.1, .24); if (Math.abs(x) < .7 && z < 1.6) continue; const m = glass(R, [[0, 0], [k, k * .3], [k * .5, k * 1.2]], R.pick([0xdcebe0, 0xc3dcd2, 0xf4faf2]), [x, .05, z], 0, .9, -PI / 2); m.rotation.z = R.between(0, 6); R.bare.push([x, z, .2]); }
  for (const [x, z, h, r] of [[-3.0, -1.9, .4, .3], [-3.35, -1.6, .26, .2], [3.9, -.4, .34, .26], [-1.15, 1.35, .2, .15]]) { R.add(lathe([[r * .34, 0], [r * .22, h]], 10), 0xe9dfc8, [x, 0, z]); R.add(lathe([[0, r * .7], [r * .55, r * .56], [r * .95, r * .16], [r, 0], [r * .3, -r * .02]], 16), 0xb07a5c, [x, h, z]); R.foot(x, z, .16); }
  R.worn(.6, { stain: .3, where: (x, y, z, s) => y < 1.1 && s.x < 1 });
  // the tablet: a slice of an old tree, set upright between two stones
  const T = -.16, B = [.85, .9, 1.2], put = tilted(T, B), disc = (rx, ry, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, k = 1 + .035 * Math.sin(a * 3 + 1) + .025 * Math.sin(a * 5); return [Math.cos(a) * rx * k, Math.sin(a) * ry * k]; });
  R.add(slab(disc(.8, .78), .24), bark[3], put(0, 0, -.16), [T, 0, 0]); R.add(slab(disc(.69, .67), .05), 0xe3cda2, put(0, 0, .06), [T, 0, 0]); R.words(...put(0, -.05, .125), .78, .21, 0x5d4632, [T, 0, 0]); for (const [u, v, k] of [[0, .39, .075]]) { R.mark(ring(k, .014, 18, 5), 0xb08a62, put(u, v, .115), [T, 0, 0]); R.mark(ring(k * 1.9, .012, 22, 5), 0xc9a878, put(u, v, .113), [T, 0, 0]); }
  for (const s of [-1, 1]) { R.add(block(.5, .5, .6, .1), rock[s > 0 ? 0 : 1], [.85 + s * .6, .2, 1.2], [.05, s * .3, s * .1]); R.foot(.85 + s * .5, 1.2, .4); } R.foot(.85, 1.2, .4);
  R.tablet = { at: [.85, .92, 1.2], size: [1.65, 1.65, .6], stand: [.85, 2.45] };
  return R.build({ grow: .75 });
}

// ---------------------------------------------------------------- 8. the roman temple
function roman(turn) {
  const R = new Ruin(turn, 83), M = [0xf6ecd6, 0xefe2c6, 0xe6d9ba], shade = 0xd8c9ac, clay = corals[1], top = .34;
  R.floor(block(8, .2, 6.2, .03), shade, [0, .02, .1]); R.floor(block(7.3, .2, 5.4, .03), M[1], [0, .2, -.05]); R.cover(-4, -3, 4, 3.2, .42);
  R.step((x, z) => Math.abs(x) < 3.65 && z < 2.65 && z > -2.75, .3); R.step((x, z) => Math.abs(x) < 4 && Math.abs(z - .1) < 3.1, .12);
  // a mosaic: waves around a star, with stones missing
  const mosaic = (pts, c, y = .3) => R.floor(slab(pts, .035), c, [0, y, 1.15], [PI / 2, 0, 0]);
  mosaic(circle(1.42, 36), clay, .325); mosaic(circle(1.28, 36), M[0], .335); mosaic(circle(.92, 32), teals[1], .345); mosaic(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * PI, r = i % 2 ? .4 : .84; return [Math.cos(a) * r, Math.sin(a) * r]; }), golds[1], .355); mosaic(circle(.24, 16), clay, .365);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI; if (i === 4 || i === 5) continue; R.floor(slab([[-.09, -.05], [.09, -.05], [0, .1]], .03), i % 2 ? teals[1] : clay, [Math.cos(a) * 1.1, .345, 1.15 + Math.sin(a) * 1.1], [PI / 2, -a - PI / 2, 0]); }
  // columns
  const z = -1.75, column = (x, zz, h, whole = true) => {
    R.add(block(.8, .16, .8, .03), M[2], [x, top + .06, zz]); R.add(ring(.31, .075, 24, 7), M[0], [x, top + .2, zz], [PI / 2, 0, 0]); R.foot(x, zz, .42);
    const n = 14, g = cyl(.245, .3, h, n * 2), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.round(a / PI * n) % 2 ? .88 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } R.add(g, M[0], [x, top + .24 + h / 2, zz]);
    if (whole) { const y = top + .24 + h; R.add(cyl(.38, .25, .26, 14), M[1], [x, y + .1, zz]); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI + .2; R.add(ball(1, 8, 6), M[2], [x + Math.cos(a) * .32, y + .1, zz + Math.sin(a) * .32], [0, -a, -.35], [.06, .15, .1]); } R.add(block(.86, .13, .86, .02), M[0], [x, y + .29, zz]); }
    else R.add(cyl(.06, .25, .2, 8), stones[3], [x + .04, top + .32 + h, zz], [.2, 0, -.3]);
  };
  const H = 2.35, xs = [-2.85, -1.45, 0, 1.45, 2.85]; column(xs[0], z, H); column(xs[1], z, H); const lost = R.solids.length; column(xs[2], z, H * .62, false); column(xs[3], z, H * .82, false); R.lean(lost + 10, null, [xs[3], top, z], [.03, 0, -.12]); column(xs[4], z, H * .36, false); column(-3, .95, H * .5, false);
  // what the columns still carry: a beam, and half of the gable
  const y = top + .24 + H + .36; R.add(slab([[-3.35, 0], [.38, 0], [.5, .12], [.36, .2], [.44, .3], [-3.35, .3]], .72), M[1], [0, y, z - .36]); for (let i = 0; i < 9; i++) R.add(block(.2, .2, .06, .02), i % 2 ? teals[1] : clay, [-3.12 + i * .4, y + .15, z + .37]); R.add(slab([[-3.5, 0], [.3, 0], [.18, .13], [-3.5, .13]], .92), M[0], [0, y + .3, z - .46]);
  const by = y + .43; R.add(slab([[-3.1, 0], [.2, 0], [.08, .5], [.3, .72], [.1, 1.0]], .5), M[2], [0, by, z - .25]); R.add(slab([[-3.55, 0], [-3.2, 0], [.14, 1.06], [.2, 1.3]], .8), M[0], [0, by, z - .4]);
  for (let i = 0; i < 6; i++) { if (i === 4) continue; const t = (i + .5) / 6, a = Math.atan2(1.12, 3.4); for (const d of [-.22, .22]) R.add(cyl(.13, .13, .62, 10), i % 2 ? corals[1] : corals[2], [-3.4 + t * 3.45, by + .11 + t * 1.2, z + d], [0, 0, a - PI / 2], [1, 1, .9]); }
  for (let i = 0; i < 9; i++) { const a = PI * .2 + i / 8 * PI * 1.6 - PI / 2 + PI * .0; R.add(ball(1, 8, 6), golds[1], [-.95 + Math.cos(a) * .25, by + .36 + Math.sin(a) * .25, z + .28], [0, 0, a + .5], [.045, .11, .03]); }
  R.broke([[-3.7, 4.0], [-3.4, 4.3], [-2.9, 3.95], [-2.5, 4.4], [-2.0, 4.6], [-1.75, 4.1], [-1.4, 4.0], [-1.2, 3.55], [-.95, 3.5], [-.85, 2.9], [-.6, 2.2], [9, 2.2]], { where: (x, yy, zz) => zz < -1 && yy > 2.9, small: .4 });
  // a corner of the gable and part of the beam, where they landed
  let n = R.solids.length; R.add(slab([[0, 0], [1.5, 0], [1.3, .3], [.9, .42], [.75, .8], [.2, .6]], .5), M[2], [0, 0, 0]); R.add(slab([[-.1, .55], [.75, .86], [.7, 1.0], [-.1, .72]], .75), M[0], [0, 0, -.12]); R.lean(n, null, [0, 0, 0], [-.45, -.6, .22], [1.75, top - .05, -.35]); R.foot(2.2, -.05, .5); R.foot(2.7, .3, .4);
  n = R.solids.length; R.add(slab([[0, 0], [1.4, .02], [1.55, .16], [1.35, .3], [.1, .3]], .6), M[1]); for (let i = 0; i < 3; i++) R.add(block(.2, .2, .06, .02), i % 2 ? teals[1] : clay, [.3 + i * .4, .15, .62]); R.lean(n, null, [0, 0, 0], [-.35, .35, -.12], [-2.6, top + .16, .25]); R.footing(-2.4, .3, -1.4, 0, .35);
  for (let i = 0; i < 5; i++) R.add(cyl(.13, .13, .5, 10), i % 2 ? corals[1] : corals[2], [-2.2 + i * .35 + R.between(-.1, .1), top + .1, -.85 + R.between(-.2, .2)], [PI / 2, i * 1.3, 0]);
  for (const [x, zz, s] of [[.95, -1.1, .3], [2.4, -.9, .4], [.4, -1.3, .24], [2.15, -1.7, .3], [-3.3, 2.0, .3]]) { R.add(block(s * 1.3, s * .8, s, .05), R.pick(M), [x, top + s * .3, zz], [R.between(-.3, .3), R.between(0, 3), .2]); R.foot(x, zz, s * .6); } R.worn(.6, { where: (x, yy, zz, s) => s.x < 1.1 });
  R.crack([[0, 0], [.5, .5], [.35, 1.0], [1.0, 1.7], [.9, 2.3]], .14, [-3.0, .305, 2.5], [-PI / 2, 0, 0]); R.crack([[0, 0], [-.6, .3], [-.7, .9], [-1.4, 1.2]], .12, [2.4, .37, 2.4], [-PI / 2, 0, 0]); R.crack([[0, 0], [.1, .5], [-.06, .8], [.08, 1.3]], .07, [-1.4, 1.0, z + .3]);
  R.gone((x, zz) => (Math.abs(x) < .1 && 0)); R.broke([[-4.1, 1.2], [-3.7, 1.6], [-3.3, 1.7], [-3.0, 2.3], [-2.4, 2.4], [-2.1, 3.3], [1.3, 3.3], [1.7, 2.6], [2.3, 2.5], [2.6, 1.95], [3.3, 2.0], [3.6, 1.0], [4.1, .7]], { up: 2, floors: true });
  R.pile(2.35, -1.75, .8, .75, 24, M, .3); R.pile(-3.75, 2.2, .7, .4, 14, M); R.pile(.35, -1.75, .5, .5, 12, M, .3); R.pile(3.9, -1.3, .7, .5, 14, M);
  // one column fell in a row, as it stood
  { const k = R.solids.length; for (let i = 0; i < 4; i++) R.add(cyl(.28 - i * .01, .29 - i * .01, .62, 14), M[0], [-1.05 + i * .7, .3, R.between(-.05, .05)], [PI / 2, PI / 2 + R.between(-.1, .1), 0]); R.add(cyl(.38, .24, .26, 14), M[1], [1.85, .3, .1], [PI / 2, PI / 2 + .3, .2]); R.lean(k, null, [0, 0, 0], [0, -.35, 0], [-4.4, 0, .1]); R.footing(-5.3, -.3, -2.9, .75, .32); }
  // low wall behind, fallen drums, and a big jar
  R.wall(3.3, -2.5, .7, -2.5, t => .6 + Math.sin(t * 6) * .4, { colors: M, deep: .4, tall: .36 });
  const drum = (x, zz, a, len = .62) => { R.add(cyl(.29, .29, len, 16), M[0], [x, .27, zz], [PI / 2, a, 0]); R.foot(x, zz, .36); }; drum(3.55, .55, .9, .9); drum(4.35, 1.35, .3); drum(4.6, .15, 1.4);
  R.add(lathe([[.14, 0], [.36, .35], [.38, .6], [.2, .88], [.14, 1], [.22, 1.1], [.18, 1.1], [.1, 1]], 18), corals[1], [2.95, top - .04, 1.65]); R.foot(2.95, 1.65, .4); for (const s of [-1, 1]) R.add(tube([[2.95 + s * .14, 1.32, 1.65], [2.95 + s * .38, 1.3, 1.65], [2.95 + s * .36, 1, 1.65]], .035, 12, 6), corals[0]); R.add(ring(.385, .025, 24, 5), golds[2], [2.95, .86, 1.65], [PI / 2, 0, 0]); R.broke([[2.4, 1.35], [2.75, 1.5], [2.9, 1.1], [3.1, .85], [3.4, .7]], { where: (x, yy, zz) => x > 2.4 && x < 3.5 && zz > 1.2 && zz < 2.1, small: .1, inner: 0x7a3a38 });
  R.add(cyl(.38, .22, .26, 14), M[1], [-4.35, .14, 1.7], [.5, 0, .5]); R.foot(-4.35, 1.7, .35);
  R.ivy(110, (u, v) => { const a = -.4 + u * 2.6; return { p: [xs[0] + Math.sin(a - .9) * .31, top + .25 + v * 2.3, z + Math.cos(a - .9) * .31], n: [Math.sin(a - .9), 0, Math.cos(a - .9)] }; }, { keep: (u, v) => Math.sin(v * 7 + u * 3) > -.4 });
  R.ivy(60, (u, v) => ({ p: [-3.4 + u * 1.5, y - .05 + v * .5, z + .42], n: [0, .2, 1] }), { keep: (u, v) => v > u * .8 }); R.vine([[-1.9, y + .1, z + .43], [-1.95, y - .5, z + .4], [-1.88, y - 1, z + .4]], [0, 0, 1], { count: 34 });
  R.ivy(40, (u, v) => ({ p: [2.55 + u * .6, top + .3 + v * .9, z + .33], n: [0, 0, 1] }), { keep: (u, v) => v < .9 - u * .5 });
  // the tablet: a marble plate with two handles, as Romans wrote on
  const T = -.16, D = [0, .62, -.38], put = tilted(T, D), plate = (w, h, k) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * .36], [w / 2 + k, h * .22], [w / 2 + k, h * .78], [w / 2, h * .64], [w / 2, h], [-w / 2, h], [-w / 2, h * .64], [-w / 2 - k, h * .78], [-w / 2 - k, h * .22], [-w / 2, h * .36]];
  R.add(block(1.75, .2, .85, .03), M[2], [0, top + .08, -.35]); R.add(block(1.45, .16, .62, .03), clay, [0, top + .24, -.38]); R.foot(-.5, -.35, .4); R.foot(.5, -.35, .4); R.foot(0, -.35, .42);
  R.add(slab(plate(1.3, 1.36, .26), .2), clay, put(0, 0, -.12), [T, 0, 0]); R.add(slab(plate(1.14, 1.2, .24), .05), M[0], put(0, .08, .08), [T, 0, 0]); R.words(...put(0, .52, .15), .8, .23, corals[0], [T, 0, 0]);
  for (const s of [-1, 1]) { R.mark(ball(.045, 8, 6), golds[1], put(s * .72, .68, .14)); for (let i = 0; i < 5; i++) { const a = PI / 2 + s * (.5 + i * .5); R.mark(ball(1, 8, 6), 0x4f9450, put(Math.cos(a) * .15, 1.03 + Math.sin(a) * .13, .14), [T, 0, a + s * .9], [.025, .062, .015]); } } R.gleam(ball(.03, 8, 6), golds[1], put(0, 1.03, .14));
  R.tablet = { at: [0, 1.3, -.35], size: [1.9, 1.5, .6], stand: [0, 1.15] };
  return R.build({ grow: .9, fade: .5, flip: true });
}

// ---------------------------------------------------------------- 9. the gothic chapel
function gothic(turn) {
  const R = new Ruin(turn, 97), S = [0xb9bccb, 0xa8abc0, 0xc8cad6, 0x9da0b8], trim = 0xdcdde4, dark = 0x7f82a0, GL = [0x6d63c6, 0xe27fa6, 0x59b3a4, 0xf2b63d, 0x3f74b8, 0xf0634a];
  for (let i = -4; i <= 4; i++) for (let j = -2; j <= 4; j++) { if (Math.abs(i) === 4 && j > 1 || Math.abs(i) > 2 && j === 4) continue; R.floor(block(.79, .1, .79, .025), (i + j) & 1 ? S[2] : dark, [i * .8, .02, j * .8 - .45]); R.bare.push([i * .8, j * .8 - .45, .5]); }
  const z = -2.35, pierce = (x, w, s) => pointed(w, s).map(([a, b]) => [x + a, b]);
  // the great window wall, broken along its right shoulder
  const outline = [[-2.35, 0], [2.35, 0], [2.35, 1.5], [2.1, 1.62], [2.15, 2.05], [1.8, 2.2], [1.86, 2.75], [1.5, 2.95], [1.55, 3.5], [1.2, 3.9], [.9, 4.5], [0, 5.35], [-2.35, 3.05]];
  R.add(slab(outline, .5, [pierce(0, 1.0, .0).map(([a, b]) => [a, .75 + b * 1.05]), pierce(-1.45, .62, 0).map(([a, b]) => [a, .8 + b * 1.6]), pierce(1.4, .5, 0).map(([a, b]) => [a, .8 + b * 1.4]), circle(.72, 28, 0, 3.15)].slice(1)), S[0], [0, 0, z - .25]);
  R.footing(-2.1, z, 2.1, z, .36);
  // stone courses drawn as thin grooves
  for (let k = 1; k < 12; k++) { const y = k * .4; for (let x = -2.2; x < 2.1; x += .55) { if (R.r() < .5 || Math.hypot(x + .2, y - 3.15) < 1.15 || (Math.abs(x + 1.25) < .75 && y > .5 && y < 2.3) || (Math.abs(x - 1.6) < .7 && y > .5 && y < 2) || y > 4.9 - Math.abs(x + .2) * 1.05 - (x > 0 ? .75 : 0) || Math.abs(x + .2) < 1 && y < 2.2) continue; R.mark(block(.42, .018, .02, .002), dark, [x + .2, y, z + .255]); } }
  // the rose, with petals of glass
  const ry = 3.15; R.add(ring(.76, .085, 40, 8), trim, [0, ry, z + .25]); R.add(ring(.24, .045, 24, 6), trim, [0, ry, z + .16]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI + PI / 8; R.add(tube([[Math.cos(a) * .24, ry + Math.sin(a) * .24, z + .16], [Math.cos(a) * .72, ry + Math.sin(a) * .72, z + .16]], .035, 3, 5), trim); if (i === 6) continue; const b = a + PI / 4, m = (a + b) / 2; glass(R, [[Math.cos(a) * .22, Math.sin(a) * .22], [Math.cos(a) * .72, Math.sin(a) * .72], [Math.cos(m) * .75, Math.sin(m) * .75], [Math.cos(b) * .72, Math.sin(b) * .72], [Math.cos(b) * .22, Math.sin(b) * .22]], GL[i % 6], [0, ry, z + .12], 0, .85); } glass(R, circle(.22, 20), 0xffdf86, [0, ry, z + .12], 0, .95);
  for (const [x, w, k, c, broken] of [[-1.45, .62, 1.6, [0x59b3a4, 0x3f74b8, 0xf2b63d]], [1.4, .5, 1.4, [0xe27fa6, 0x6d63c6, 0xf0634a], true]]) { const h = .87 * w * k; R.add(tube(pointed(w + .08, 0).map(([a, b]) => [x + a, .8 + b * k, z + .26]), .055, 40, 6), trim); R.add(tube([[x, .8, z + .16], [x, .8 + h, z + .16]], .025, 3, 5), trim); for (let i = 0; i < 3; i++) { if (broken && i === 1) continue; const y0 = i / 3.4 * h, y1 = (i + 1) / 3.4 * h, ww = y => w / 2 * Math.cos(Math.asin(Math.min(1, y / h)) * .95); glass(R, [[-ww(y0), y0], [ww(y0), y0], [ww(y1), y1], [-ww(y1), y1]], c[i], [x, .8, z + .12], 0, .85); } }
  // the door below the rose, closed off long ago
  R.add(slab(pointed(1.15, 1.05), .1), 0x3c3558, [0, 0, z + .22]); for (const [w, d, c] of [[1.32, .34, trim], [1.6, .28, S[1]]]) R.add(tube(pointed(w, 1.05).map(([a, b]) => [a, b, z + d]), .075, 44, 7), c);
  // stepped edge and little spires
  const spire = (x, y, zz, k = 1) => { R.add(block(.34 * k, .5 * k, .34 * k, .02), S[1], [x, y + .25 * k, zz]); R.add(cyl(.0, .25 * k, .85 * k, 4), S[2], [x, y + .92 * k, zz], [0, PI / 4, 0]); R.add(ball(.07 * k, 8, 6), golds[1], [x, y + 1.38 * k, zz]); }; spire(-2.4, 3, z); R.add(tube([[-2.4, 3.08, z + .2], [0, 5.42, z + .2], [.7, 4.74, z + .2]], .085, 30, 5), trim); R.add(block(.1, .55, .1, .01), golds[1], [0, 5.72, z]); R.add(ball(.09, 10, 8), golds[1], [0, 6.0, z]);
  // the gable has come down, straight through the rose
  R.broke([[-2.7, 2.75], [-2.3, 3.0], [-2.05, 3.4], [-1.7, 3.3], [-1.35, 3.95], [-1.05, 3.85], [-.7, 4.25], [-.42, 3.95], [-.2, 4.0], [.02, 3.3], [.3, 3.35], [.52, 2.75], [.85, 2.6], [.98, 2.1], [1.3, 1.95], [1.45, 1.3], [1.8, 1.2], [2.0, .7], [2.4, .55]], { small: .3 });
  let n = R.solids.length; R.add(ring(.76, .1, 24, 8, PI * .8), trim, [1.9, .3, -1.15], [PI / 2 - .5, .3, .5]); R.add(tube([[1.9, .3, -1.15], [2.2, .32, -.8], [2.5, .2, -.6]], .05, 4, 5), trim); R.footing(1.5, -.7, 2.5, -.7, .3);
  n = R.solids.length; R.add(slab([[0, 0], [1.1, 0], [1.0, .5], [.6, .95], [.25, .7]], .5), S[0]); R.add(tube([[.25, .72, .48], [.6, .98, .48], [1.02, .5, .48]], .085, 12, 5), trim); R.lean(n, null, [0, 0, 0], [-.7, -.4, .15], [2.5, .06, -1.75]); R.foot(3.0, -1.8, .5);
  n = R.solids.length; R.add(block(.1, .75, .1, .01), golds[1], [0, 0, 0]); R.add(block(.42, .1, .1, .01), golds[1], [0, .12, 0]); R.lean(n, null, [0, 0, 0], [-1.35, .7, .3], [1.55, .2, .35]);
  for (let i = 0; i < 16; i++) { const k = R.between(.1, .24); glass(R, [[0, 0], [k, k * .3], [k * .5, k * 1.2]], R.pick(GL), [R.between(.4, 3), .125, R.between(-1.8, .4)], 0, .9, -PI / 2); }
  for (const [x, zz, s] of [[1.2, -1.85, .36], [1.75, -1.9, .44], [2.3, -.2, .3], [3.3, -.6, .36], [1.0, -1.45, .22], [2.9, .3, .26], [1.75, -.05, .2], [3.7, .1, .3], [-1.4, 1.9, .24]]) R.rubble(x, zz, s, S);
  R.gone((x, zz) => Math.hypot(x - 1.7, zz - 1.8) < .5 || Math.hypot(x + 1.7, zz - 1.2) < .5 || Math.hypot(x + 2.4, zz + .5) < .45 || (zz > 2.2 && Math.abs(x) > 1.4) || (x > 2.6 && zz > .6) || (x < -2.8 && zz < 0)); R.floors.forEach(g => g.translate(0, R.between(-.045, .02), 0));
  R.crack([[0, 0], [.1, .45], [-.05, .8], [.15, 1.2], [.05, 1.6]], .1, [-.95, .5, z + .256]); R.crack([[0, 0], [-.25, -.3], [-.2, -.65], [-.5, -1]], .1, [-1.2, 3.8, z + .256]); R.crack([[0, 0], [.3, .5], [.25, 1.0], [.8, 1.5]], .1, [-1.7, .125, 1.0], [-PI / 2, 0, 0]);
  // a buttress that leans on the left side, two rows of pillars
  R.add(block(.55, 2.2, .7, .04), S[1], [-3.55, 1.1, -1.9]); R.foot(-3.55, -1.9, .45); spire(-3.55, 2.2, -1.9, .8); R.add(tube([[-3.4, 1.9, -1.95], [-3.05, 2.5, -2.1], [-2.35, 2.75, -2.25]], .13, 16, 6), S[2]);
  const pillar = (x, zz, h, rib) => { R.add(cyl(.42, .46, .2, 8), dark, [x, .16, zz]); R.add(cyl(.2, .2, h, 10), S[0], [x, .26 + h / 2, zz]); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; R.add(cyl(.085, .085, h, 8), S[2], [x + Math.cos(a) * .2, .26 + h / 2, zz + Math.sin(a) * .2]); } R.foot(x, zz, .42); if (rib) { R.add(cyl(.36, .22, .22, 8), trim, [x, .36 + h, zz]); R.add(tube([[x, .46 + h, zz], [x + rib * .12, h + 1.0, zz - .06], [x + rib * .5, h + 1.45, zz - .2]], .1, 14, 7), S[1]); R.add(tube([[x, .46 + h, zz], [x, h + .95, zz - .2], [x, h + 1.25, zz - .55]], .08, 14, 7), S[2]); } else R.add(cyl(.05, .24, .18, 7), S[3], [x, .33 + h, zz], [.2, 0, .3]); };
  pillar(-2.6, .55, 1.7, 1); pillar(2.6, .75, .8); pillar(-2.5, 2.35, .45); R.worn(.55, { where: (x, y, zz, s) => s.x < 1.1 && s.y < 1.2 });
  // light that falls through the rose
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; glass(R, circle(.27, 14, 1.35 + Math.cos(a) * .42, -.7 - Math.sin(a) * .5), GL[i], [0, .115, 0], 0, .5, -PI / 2); }
  R.wall(3.5, -1.2, 3.5, -2.6, t => .4 + t * 1.3, { colors: S, deep: .4, tall: .36, moss: .6 });
  for (const [x, zz, s] of [[2.6, -1.4, .4], [3.4, .95, .34], [2.9, 2.3, .3]]) R.rubble(x, zz, s, S);
  R.ivy(170, (u, v) => ({ p: [-2.3 + u * 1.7, .1 + v * 3.6, z + .28], n: [0, 0, 1] }), { keep: (u, v) => v < 1 - u * .55 && !(Math.abs(-2.3 + u * 1.7 + 1.45) < .4 && v * 3.6 > .6 && v * 3.6 < 1.8) && Math.sin(u * 9 + v * 4) > -.35 });
  R.vine([[.9, 2.5, z + .36], [.95, 2, z + .36], [.88, 1.5, z + .36]], [0, 0, 1], { count: 34 }); R.vine([[-.75, 4.2, z + .3], [-.95, 3.7, z + .3], [-.9, 3.3, z + .3]], [0, 0, 1], { count: 30 }); R.ivy(50, (u, v) => ({ p: [-2.6 + R.between(-.24, .24), .3 + v * 1.8, .83], n: [0, 0, 1] }), { keep: (u, v) => Math.sin(v * 9) > -.4 });
  R.pile(1.75, -1.55, 1.05, .95, 34, S); R.pile(-2.2, -1.5, .6, .45, 14, S); R.pile(3.5, 1.7, .7, .45, 14, S); R.pile(-3.6, 1.7, .55, .35, 10, S);
  // one window of the side wall still stands by itself
  { const k = R.solids.length; R.add(slab([[-.75, 0], [.75, 0], [.75, 1.6], [.55, 2.0], [.3, 2.3], [.05, 2.62], [-.4, 2.35], [-.75, 1.8]], .34, [pierce(0, .8, .75).map(([a, b]) => [a, .5 + b])]), S[1], [0, 0, -.17]); R.add(tube(pointed(.86, .75).map(([a, b]) => [a, .5 + b, .18]), .055, 40, 6), trim); R.add(tube([[0, .5, .1], [0, 1.0, .1], [.04, 1.3, .1]], .03, 5, 5), trim); R.lean(k, null, [0, 0, 0], [.03, -.75, .05], [3.7, 0, -.35]); R.footing(3.2, -.85, 4.2, .15, .32); }
  // the tablet: a small pointed stone on a desk
  const T = -.18, D = [0, .56, .1], put = tilted(T, D); R.add(block(1.5, .2, .8, .04), S[1], [0, .16, .12]); R.add(block(1.2, .26, .56, .04), trim, [0, .38, .1]); R.foot(-.4, .1, .4); R.foot(.4, .1, .4);
  R.add(slab(pointed(1.2, .78), .2), dark, put(0, 0, -.12), [T, 0, 0]); R.add(slab(pointed(1.02, .74), .05), trim, put(0, .06, .08), [T, 0, 0]); R.words(...put(0, .52, .145), .7, .22, 0x4a448c, [T, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * 2.094; R.gleam(cyl(.075, .075, .02, 14), GL[[3, 0, 1][i]], put(Math.cos(a) * .085, 1.12 + Math.sin(a) * .085, .14), [T + PI / 2, 0, 0]); }
  R.tablet = { at: [0, 1.25, .1], size: [1.4, 1.9, .6], stand: [0, 1.7] };
  return R.build({ grow: .95, fade: .45 });
}

// ---------------------------------------------------------------- 10. the forest shrine
function shrine(turn) {
  const R = new Ruin(turn, 103), red = 0xe0553f, red2 = 0xb8413c, G = [stones[2], stones[3], mix(stones[2], stones[3], .5)], rope = 0xf0dca4, wood = [woods[2], woods[1], woods[3]];
  // a paved way with moss between the stones
  for (let j = 0; j < 7; j++) for (const s of [-1, 0, 1]) { const w = R.between(.62, .76); if (j === 5 && s === 1) continue; R.floor(block(w, .1, .62, .04), R.pick(G), [s * .74 + R.between(-.05, .05), .02, 3.05 - j * .7], [0, R.between(-.08, .08), 0]); R.bare.push([s * .74, 3.05 - j * .7, .5]); }
  // the big gate
  const gate = (z, w, h, k) => {
    for (const s of [-1, 1]) { R.add(cyl(.17 * k, .21 * k, h, 14), red, [s * w / 2, h / 2, z], [0, 0, s * .035]); R.add(cyl(.27 * k, .3 * k, .34, 14), 0x3c3558, [s * (w / 2 + .03), .17, z]); R.foot(s * w / 2, z, .32); }
    R.add(block(w + .9, .2 * k, .2 * k, .02), red2, [0, h * .74, z]); R.add(block(.26, h * .17, .12, .02), golds[1], [0, h * .85, z]);
    const bow = (len, y, th, d, c, lift) => { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 7 - 1; p.push([t * len / 2, y + lift * t * t * t * t]); } R.add(slab([...p, ...p.slice().reverse().map(([a, b]) => [a * 1.03, b + th])], d), c, [0, 0, z - d / 2]); }; bow(w + 1.35, h - .02, .2 * k, .3 * k, red, .16); bow(w + 1.65, h + .19 * k, .15 * k, .42 * k, 0x3c3558, .2);
  };
  gate(1.35, 3.3, 3.05, 1); R.moss(-1.25, 3.52, 1.35, .42, .2); 
  // rope and paper on the gate
  R.add(tube([[-1.45, 2.05, 1.52], [-1.1, 1.75, 1.57], [-.85, 1.2, 1.6], [-.82, .6, 1.62], [-.95, .12, 1.7], [-.6, .1, 1.9]], .06, 40, 7), rope); for (const x of [-1.15]) for (let i = 0; i < 3; i++) R.add(slab([[-.07, -.13], [.07, -.09], [.07, .1], [-.07, .06]], .015), 0xfffaf0, [x + (i % 2 ? .05 : -.02), 1.62 - i * .15, 1.6]);
  // the gate broke in the middle: its right half lies in the grass
  R.broke([[-3, 9], [-.75, 9], [-.55, 3.05], [-.3, 3.2], [-.1, 2.35], [.12, 2.2], [.3, 1.25], [1.45, 1.25], [1.6, 1.0], [1.8, 1.4], [2, 1.2]], { where: (x, y, z) => z > .9, small: .3, inner: 0xc99a6a });
  { const n = R.solids.length, bow = (y, th, d, c, a, b) => { const p = []; for (let i = 0; i <= 8; i++) { const t = a + (b - a) * i / 8; p.push([t * 2.4, y + .2 * t ** 4]); } R.add(slab([...p, ...p.slice().reverse().map(([u, v]) => [u * 1.02 + (u < .5 ? .12 : 0), v + th])], d), c, [0, 0, -d / 2]); }; bow(0, .2, .3, red, .06, .95); bow(.2, .15, .42, 0x3c3558, .1, 1); R.lean(n, null, [0, 0, 0], [-1.25, -.35, .06], [1.75, .2, 1.65]); R.footing(2.0, 1.7, 3.8, 2.3, .3); R.add(cyl(.17, .18, 1.5, 14), red, [2.7, .19, 1.15], [PI / 2, 1.2, 0]); R.add(cyl(.1, .17, .16, 7), 0xc99a6a, [1.95, .19, .86], [PI / 2, 1.2 + PI, 0]); R.footing(2.1, .9, 3.3, 1.4, .26); }
  { const n = R.solids.length; }
  // the shrine house: its left half stands, the right side of the roof has slid down
  const Z = -2; for (let i = 0; i < 6; i++) R.add(block(.62, .5, 2, .03), R.pick(G), [-1.55 + i * .62, .25, Z]); R.footing(-1.5, Z + .3, 1.5, Z + .3, .62); R.footing(-1.5, Z - .5, 1.5, Z - .5, .5);
  for (const [w, y, d] of [[1.2, .1, 1.2], [1.2, .27, 1.05]]) R.add(block(w, .2, .3, .03), stones[4], [0, y, Z + d]);
  R.add(block(2.7, 1.15, 1.2, .02), wood[1], [0, 1.08, Z - .15]); for (const x of [-1.3, -.5, .5, 1.3]) R.add(block(.15, 1.3, .15, .02), red2, [x, 1.12, Z + .52]); R.add(block(2.9, .13, .14, .02), wood[2], [0, 1.68, Z + .54]);
  R.add(block(.92, .98, .06, .01), 0x3c3558, [0, 1.02, Z + .46]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) R.add(block(.035, .9, .04, .005), wood[2], [s * (.12 + i * .13), 1.02, Z + .51]); R.gleam(ball(.11, 12, 8), golds[2], [0, 1.0, Z + .55]);
  const house = R.solids.length, roof = (s, at, rot, c1, c2) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 8; i++) { if (s > 0 && ((r > 2 && i > 5) || (r === 1 && i === 3))) continue; const t = r / 5, z0 = .08 + t * 1.25, y0 = .82 - t * .72 + t * t * .18; const x = (i - 3.5) * .45, p = V(x, y0, s * z0).applyEuler(new THREE.Euler(...rot, 'YXZ')); R.add(block(.44, .07, .36, .02), (i + r) % 3 ? c1 : c2, [at[0] + p.x, at[1] + p.y, at[2] + p.z], [rot[0] + s * (.62 - t * .32), rot[1], rot[2]]); } };
  roof(1, [0, 1.72, Z - .12], [0, 0, 0], teals[1], teals[0]); roof(-1, [0, 1.72, Z - .12], [0, 0, 0], teals[1], teals[0]); R.add(tube([[-1.95, 2.72, Z - .12], [-1.2, 2.58, Z - .12], [0, 2.55, Z - .12], [1.2, 2.58, Z - .12], [1.95, 2.72, Z - .12]], .1, 30, 7), golds[1]);
  // the right of the house fell in, and its rafters show
  R.broke([[-9, 9], [-.25, 9], [-.1, 2.75], [.12, 2.2], [.35, 2.3], [.55, 1.6], [.85, 1.7], [1.05, 1.05], [1.3, 1.2], [1.6, .55], [2.2, .5]], { where: (x, y, z) => z < -.6 && y > .55, small: .5, inner: 0xc99a6a });
  for (let i = 0; i < 4; i++) R.add(tube([[.15 + i * .36, 2.42 - i * .34, Z - .1], [.18 + i * .36, 2.1 - i * .34, Z + .5], [.2 + i * .36, 1.75 - i * .36, Z + 1.0]], .05, 6, 6), wood[2]);
  R.fallen = R.fallen.filter(g => { g.computeBoundingBox(); const s = g.boundingBox.getSize(V(0, 0, 0)); return Math.max(s.x, s.z) < .6; }); for (let i = 0; i < 18; i++) { const x = R.between(.9, 3.1), z = R.between(Z - .6, Z + 1.5); R.add(block(.42, .07, .34, .02), i % 3 ? teals[1] : teals[0], [x, x < 1.75 && z < Z + .9 ? .56 : .1, z], [R.between(-.4, .4), R.between(0, 3), R.between(-.4, .4)]); R.bare.push([x, z, .3]); } R.add(tube([[1.1, .62, Z + .3], [1.8, .4, Z + .9], [2.5, .1, Z + 1.4]], .09, 6, 7), golds[1]); R.foot(2.1, Z + 1.1, .4); R.foot(2.5, Z, .5);
  R.gone((x, z) => Math.hypot(x - .74, z - 2.35) < .3 || Math.hypot(x + .74, z - .95) < .3); R.moss(-1.1, 2.4, Z + .35, .5, .3);
  // stone lanterns
  const lantern = (x, z, lit) => { R.add(cyl(.34, .38, .16, 6), G[0], [x, .08, z]); R.add(cyl(.13, .17, .66, 8), G[1], [x, .48, z]); R.add(cyl(.3, .2, .14, 6), G[2], [x, .87, z]); R.add(block(.34, .28, .34, .03), G[1], [x, 1.07, z], [0, .4, 0]); for (const a of [.4, .4 + PI / 2]) (lit ? R.gleam : R.mark).call(R, block(.17, .16, .352, .005), lit ? golds[2] : 0x3c3558, [x, 1.07, z], [0, a, 0]); R.add(cyl(.09, .48, .24, 6), G[0], [x, 1.33, z]); R.add(ball(.1, 10, 8), G[1], [x, 1.5, z]); R.moss(x - .08, 1.4, z, .26, .2); R.foot(x, z, .36); }; lantern(-2.55, .2, true); { const n = R.solids.length, b = R.brights.length; lantern(2.75, -.1, false); R.lean(n, null, [2.75, 0, -.1], [.12, 0, -.2]); } R.worn(.5, { where: (x, y, z, s) => y < 1.6 && s.x < 1.1 && !(z > .9 && y > .3) });
  R.add(cyl(.34, .38, .16, 6), G[0], [3.1, .08, 2.2]); R.foot(3.1, 2.2, .36); R.add(cyl(.13, .17, .66, 8), G[1], [3.55, .16, 2.75], [PI / 2, .7, 0]); R.foot(3.55, 2.75, .3);
  // blossom petals on the ground, vine over the gate
  R.ivy(46, (u, v) => ({ p: [-1.62 + R.between(-.2, .2), .4 + v * 2.6, 1.55], n: [0, 0, 1] }), { keep: (u, v) => Math.sin(v * 8) > -.5 }); 
  R.ivy(40, (u, v) => ({ p: [-1.86, .1 + v * .5, Z - .9 + u * 1.8], n: [-1, 0, .5] })); R.ivy(50, (u, v) => ({ p: [-1.8 + u * 1.1, .05 + v * .5, Z + 1.04], n: [0, 0, 1] }), { keep: (u, v) => v < 1 - u });
  R.pile(1.75, -.85, .8, .6, 20, [...G, wood[1]]); R.pile(-2.4, -1.3, .65, .5, 16, G); R.pile(3.7, .6, .6, .4, 12, G); R.pile(-3.2, 1.5, .55, .35, 10, G);
  // the tablet: a standing stone with a rope around it
  const T = -.14, D = [0, .16, -.25], put = tilted(T, D), rock = [[-.6, 0], [.62, 0], [.68, .5], [.56, 1.1], [.4, 1.5], [.08, 1.68], [-.3, 1.56], [-.56, 1.2], [-.66, .6]];
  R.add(block(1.7, .16, .95, .05), G[0], [0, .1, -.3]); R.foot(-.4, -.3, .42); R.foot(.4, -.3, .42); R.add(slab(rock, .34), stones[2], put(0, 0, -.28), [T, 0, 0]); R.add(slab(rock.map(([x, y]) => [x * .84, .16 + y * .82]), .05), stones[4], put(0, 0, .05), [T, 0, 0]);
  R.words(...put(0, .66, .11), .72, .22, red2, [T, 0, 0]); R.add(tube([[-.6, 1.17, -.05], [-.35, 1.1, .13], [0, 1.07, .14], [.35, 1.1, .13], [.57, 1.17, -.05]].map(p => put(...p)), .065, 30, 7), rope); for (const x of [-.36, .36]) for (let i = 0; i < 1; i++) R.add(slab([[-.05, -.08], [.05, -.05], [.05, .07], [-.05, .04]], .012), 0xfffaf0, put(x + (i ? .035 : 0), 1.0 - i * .1, .18), [T, 0, 0]); R.gleam(cyl(.075, .075, .02, 16), red, put(0, 1.32, .11), [T + PI / 2, 0, 0]);
  R.moss(-.2, 1.8, -.6, .3, .17); 
  R.tablet = { at: [0, .95, -.25], size: [1.4, 1.75, .6], stand: [0, .85] };
  return R.build({ grow: 1, fade: .4 });
}

export const MORE = [
  { id: 'woodland', name: 'Woodland Fairy', make: woodland }, { id: 'roman', name: 'Roman Temple', make: roman }, { id: 'gothic', name: 'Gothic Chapel', make: gothic }, { id: 'shrine', name: 'Forest Shrine', make: shrine },
];
