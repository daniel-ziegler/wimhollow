// @ts-nocheck
// Places to wake up in.
import { Cave, THREE, grow, ivy, noise, Y0, F, E, TAU, V3, hypot, sin, cos, max, min, abs, round, atan2, sqrt, PI, smooth, turn, xz, ROCK, OLDST, PALE, DEEP, BRONZE } from './cave-kit';
import { KNOT } from './knots';
const air = (n, w, d, h, q) => Array.from({ length: n }, () => [(q() * 2 - 1) * w, (q() * 2 - 1) * d - 1, .5 + q() * h, .07 + q() * .09]);

/** 1. A natural cave. The roots of a great tree have grown around the bed. */
function roots(A) { const C = new Cave(A, 11), { S } = C; C.near = .74;
  const POND = [-5.1, 2.1], pond = (r, u) => 1.0 - hypot((r - POND[0]) / 2.6, (u - POND[1]) / 1.9) + (noise(r * .8 + 20, u * .8 + 20, 4) - .5) * .35;
  const R = a => { const k = abs(turn(a - PI)) / PI; return (8.6 - 1.9 * cos(a) * cos(a) + 1.1 * (noise(cos(a) * 1.6 + 20, sin(a) * 1.6 + 20, 9) - .5) * 2) * (abs(turn(a)) < 1 ? 1.15 : 1); };
  C.ground((r, u) => .16 * (noise(r * .5 + 40, u * .5 + 40, 3) - .5) + .55 * smooth(hypot(r - .3, (u + 1) * 1.15), 3.3, 1.5) - .9 * smooth(pond(r, u), -.12, .5) + .1 * (round(noise(r * .28 + 9, u * .36 + 9, 15) * 5) / 5), -13, 13, -9.5, 10, ROCK, .2, (r, u) => u < -2.5 && hypot(r, u) > R(atan2(r, u)) + .9);
  const door = PI - .78; C.wall(R, a => abs(turn(a)) < 1.25 ? -.5 : 6.6 * smooth(abs(turn(a)), 1.25, 1.95) + .1, { gap: (a, y) => abs(turn(a - door)) * 7 < 0 && y < 1.9 });
  { const d = R(door) - .2; C.door(sin(door) * (d - 1.0), cos(door) * (d - 1.0), door + PI, { miss: [2] }); C.rubble(sin(door) * (d - 1.3) - 1.2, cos(door) * (d - 1.3) + .2, 7, 1, .5); }
  // the bed, and the roots that hold it
  const B = [.3, -1]; C.cradle(...B, 0, { l: 1.5, w: .95 }); C.person(B[0] + .05, B[1] + .05, .78, { turn: .25 }); C.lid(B[0] - .1, B[1] - .95, 0, 1.62, { l: 1.5, w: .95, rx: -1.0, hole: (a, y) => abs(turn(a - .5)) < .75 && y < .85 || y > .86 && abs(a) < 1 });
  const w = (...p) => p; 
  C.root(w([-3.2, 7.6, -6.5], [-3.3, 5.4, -5.3], [-2.9, 3.3, -4.2], [-2.5, 1.7, -2.9], [-1.95, .9, -1.6], [-1.5, .62, -.2], [-.5, .55, .62], [.9, .45, .8], [2.3, .2, 1.5], [3.3, -.1, 2.9]), .62, .13);
  C.root(w([2.6, 7.6, -6.6], [2.7, 5.5, -5.5], [2.5, 3.4, -4.6], [2.7, 1.8, -3.3], [2.3, .95, -1.9], [2.2, .7, -.6], [1.9, .5, .3], [2.9, .25, .9], [4.6, 0, 1.4]), .5, .12);
  C.root(w([-.6, 7.6, -6.9], [-.9, 5.2, -5.9], [-.4, 3.3, -5.1], [-.8, 1.7, -4.0], [-1.6, .8, -2.9], [-3.1, .3, -2.3], [-4.6, 0, -1.9]), .42, .1);
  C.root(w([.9, 7.6, -7], [1.1, 5, -6], [.5, 3, -5.0], [.9, 1.7, -3.9], [1.1, 1.1, -2.6], [.6, 1.05, -2.05], [-.7, 1.1, -1.95], [-1.6, .75, -1.2]), .34, .09);
  C.root(w([-7.4, 7, -4.4], [-7.1, 4.4, -3.9], [-6.6, 2.2, -3.4], [-5.8, .6, -2.5], [-4.8, 0, -1.2], [-3.4, .1, -.1], [-2.1, .3, .8], [-1.2, .2, 2], [-1.4, -.1, 3.4]), .36, .09);
  for (const [r, u, l] of [[-1.9, -5.6, 2.4], [1.9, -5.7, 2], [-4.6, -5.4, 2.9], [4, -5.4, 1.6], [-5.6, -4.8, 1.8], [.2, -6.1, 1.5]]) C.root([[r, 7, u], [r + .15, 7 - l * .55, u + .25], [r - .1, 7 - l, u + .3], [r + .1, 6.7 - l * 1.25, u + .45]], .13, .03);
  // the rings that kept the sleeper, half under the earth
  C.put(...B, 0, () => { C.hoop(2.35, .085, 0, .5, 0, .5, .3, .12, 4.5, 1.2); C.hoop(2.0, .07, 0, .55, 0, -1.05, .2, .2, 2.6, .25); });
  C.put(-3.5, 2.6, .3, () => C.cog(0, .1, 0, .85, 12, .2, { rx: .28, rz: -.2, miss: [3, 4, 9] })); C.sign(4.35, -3.1, -.25); C.put(4.7, 1.7, 0, () => C.cog(0, .3, 0, .7, 10, .18, { rx: .5, ry: -.4, miss: [1, 6] })); C.frost(B[0], B[1] + .2, 2.6, 4, .05); C.rime(...B, 0, 1.5, .95);
  C.shards(-.8, 1.6, 5, .9, .5); C.channel([[-4.0, 1.2], [-3.2, .5], [-2.6, -.1], [-1.9, -.5]], { breaks: [[.42, .55]] }); C.channel([[1.0, .4], [1.5, 1.6], [1.2, 3], [1.9, 4.6], [1.5, 7]], { breaks: [[.3, .42], [.62, 1]] });
  C.water(-9.5, -2.5, -.5, 5, -.3, (r, u) => pond(r, u) * 1.9 - .18); C.light(...POND, .6, 3, [.16, .5, .62]);
  C.shaft(B[0], B[1] + .3, .8, 1.9, 1.7, .5); C.light(.2, -1.2, 3.4, 6.5, [.55, .6, .5]);
  for (const [r, u, n, s, t] of [[-4.3, -3.5, 4, .75, 0], [-8, -.3, 4, .7, 1], [6.9, .6, 4, .7, 0], [3.3, 3.9, 3, .6, 1], [-6.9, 4.2, 3, .6, 0], [7.5, -1.6, 3, .55, 1], [-1.9, -4.8, 3, .5, 0]]) C.mushrooms(r, u, n, s, t);
  for (const [r, u, s] of [[-8.6, 1.3, .9], [-8.1, 3.6, .8], [-3.4, 3.8, .5], [-5.5, 4.4, .6], [7.8, .6, 1.1], [5, 4.2, .7], [-5.7, -4, .9], [8.2, 3.4, .8], [-1.5, 5.4, .55], [-9.6, 2.6, 1], [.3, 6.2, .5]]) C.rock(r, u, s);
  for (const [r, u, k] of [[-3.7, -2.9, .9], [7.0, -1.9, .8], [-7.6, 4.6, .9], [6.6, 3.1, 1], [-4.6, 3.6, .7], [2.8, 2.6, .7], [7.3, -.5, .8], [-2.7, -3.8, .8], [-8.9, 0, .9], [4.4, 1.9, .6], [-.9, 2.9, .6]]) C.fern(r, u, k);
  C.wim(2.6, -.1, 1.9, 2.9); C.mist([[.3, .2, .9, 4.6], [-1.6, 1.0, .4, 4, 1], [2.3, 1.1, .4, 4.2], [.4, 2.3, .2, 5, 1], [-3.6, 1.2, .2, 4], [0, -1, 1.4, 3, 0, 1.3]]);
  return C.done({ tall: 11, u: -2.9, air: air(34, 7, 5, 4, S.rnd.bind(S)) }); }

/** 2. A built vault, with a ring of sleepers. */
function vault(A) { const C = new Cave(A, 23), { S } = C, c0 = [0, -1.1], D = .95; C.near = .8;
  C.ground((r, u) => { const d = hypot(r - c0[0], u - c0[1]); return -.12 + .12 * (noise(r * .5 + 40, u * .5 + 40, 3) - .5); }, -13, 13, -10, 10, DEEP, .3, (r, u) => u < -2.5 && hypot(r, u + 1.1) > 7.9);
  const RAD = 7.2, lanes = [PI - .0, PI * .62, -PI * .62, 1.1, -1.1, 0];
  C.here(() => S.in(0, c0[1], 0, 0, () => {
    const onLane = (x, z) => lanes.some(a => { const s = x * sin(a) + z * cos(a), t = x * cos(a) - z * sin(a); return s > 0 && abs(t) < .36; });
    S.rings(2.9, 7.5, 0, OLDST, .95, .2, (x, z) => !onLane(x, z) && noise(x * .5 + 30, z * .5 + 30, 6) < .73 && hypot(x, z) + 2.4 * noise(x * .7 + 9, z * .7 + 9, 5) < 9.3);
    // two steps up to the middle
    for (const [rad, y] of [[3.1, .24], [2.45, .5]]) { const n = round(TAU * rad / .95); for (let i = 0; i < n; i++) { if ((i * 7 + round(rad * 3)) % 11 === 0) continue; const a = (i + .5) / n * TAU; S.box(sin(a) * (rad - .35), y - .14, cos(a) * (rad - .35), TAU * rad / n * .97, .3, .8, PALE, { ry: a + S.r(-.03, .03), rx: S.r(-.03, .03) }); } } S.shape(new THREE.CylinderGeometry(2.2, 2.2, .1, 50), PALE[0], 0, .44, 0, { line: 0 }); S.disc('floor', 2.1, KNOT.wheel(2.1, 0x6f9fb4, 0, { n: 7, hole: .9 }), 0, .5, 0, PALE[0], 0, .05, 1.06);
    // the wall: old blocks that end unevenly
    const top = a => 4.9 + 1.5 * (noise(cos(a) * 2.2 + 30, sin(a) * 2.2 + 30, 12) - .5) * 2 - 5.2 * smooth(abs(turn(a - PI)), 1.45, 1.95), niches = [-1.16, -.6, -.04, 1.0].map(v => PI + v), door = PI + .48, hole = (a, y) => { for (const g of niches) { const t = abs(turn(a - g)) * RAD; if (t < .78 && y < 2.3 || hypot(t, y - 2.3) < .78) return true; } const t = abs(turn(a - door)) * RAD; return t < 1.1 && y < 2.1 || hypot(t, y - 2.1) < 1.1; };
    for (let y = -.1, k = 0; y < 7.4; k++) { const t = S.r(.5, .68), n = 48; for (let i = 0; i < n; i++) { const a = turn((i + (k % 2) / 2 + S.r(-.12, .12)) / n * TAU), lim = top(a); if (y + t / 2 > lim || hole(a, y + t / 2)) continue; if (S.rnd() < .03) continue; const loose = y + t * 1.7 > lim ? 1 : .2; S.box(sin(a) * (RAD + .3), y + t / 2, cos(a) * (RAD + .3), TAU * RAD / n * 1.04, t * .99, .7 * S.r(.9, 1.15), S.rnd() < .2 ? DEEP : OLDST, { ry: a + PI + S.r(-.06, .06) * loose, rz: S.r(-.08, .08) * loose }); } y += t; }
    // a carved band, mostly worn away
    for (const [m, w] of [[PI - .84, 2.6], [PI - .28, 2.6], [PI + 1.0, 1.6]]) { S.carved('band' + w, w, .8, KNOT.loops(0x6f9fb4, 1.3), sin(m) * (RAD - .13), 3.95, cos(m) * (RAD - .13), PALE[1], { ry: m + PI, thick: .05, keep: 1.07 }); }
    // the other beds stand in the wall: some dark, one cracked and empty, one still shining
    niches.forEach((a, i) => S.in(sin(a) * (RAD + .15), cos(a) * (RAD + .15), a + PI, 0, () => { S.shape(new THREE.PlaneGeometry(1.9, 3.4), 0x14101f, 0, 1.6, -.35, { line: 0, glow: 1 }); for (let j = 0; j < 7; j++) { const e = (j + .5) / 7 * PI; if (i === 2 && j === 4) continue; S.box(cos(e) * .96, 2.3 + sin(e) * .96, .25, .46, .36, .5, PALE, { rz: e - E + S.r(-.05, .05) }); } for (const s of [-1, 1]) for (let y = 0; y < 2.2; y += .55) S.box(s * .95, y + .27, .25, .36, .54, .5, PALE, { ry: S.r(-.05, .05) });
      S.tip(0, 0, 0, 0, i === 2 ? .13 : 0, () => { const g = new THREE.SphereGeometry(1, 24, 16), sc = [.72, 1.3, .36]; S.shape(g, OLDST[0], 0, 1.42, 0, { s: sc }); C.metal(new THREE.TorusGeometry(1, .06, 8, 50), 0, 1.45, .2, { s: [.62, 1.14, 1] }); const lit = i === 1, c = lit ? [0x2f7fc0, 0x6cc8ec, 0xc4f5ff] : i === 2 ? [0x1b1729, 0x1b1729, 0x1b1729] : [0x2c4460, 0x38597a, 0x46708f]; [[1, 0], [.72, 1], [.4, 2]].forEach(([k, q]) => S.shape(new THREE.CircleGeometry(1, 36), c[q], 0, 1.45, .36 + q * .012, { s: [.56 * k, 1.05 * k, 1], line: 0, glow: 1 })); if (i === 2) for (const [x, y, z, rz] of [[-.28, .75, .42, .4], [.26, .6, .42, -.3], [.3, 2.05, .42, 2.8]]) S.shape(new THREE.ConeGeometry(.16, .62, 3), 0x7fb9d6, x, y, z, { rz, s: [1, 1, .3], glow: 1 }); if (i === 3) for (const p of [[[-.2, 2.2], [0, 1.8], [-.14, 1.5], [.1, 1.2], [.02, .8]], [[0, 1.8], [.25, 1.65]], [[.1, 1.2], [.34, 1.0]]]) for (let j = 1; j < p.length; j++) { const [a, b] = [p[j - 1], p[j]]; S.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .41, .03, hypot(a[0] - b[0], a[1] - b[1]), .02, 0x9cc4d8, { rz: atan2(b[0] - a[0], a[1] - b[1]), line: 0, j: 0, glow: 1 }); } }); }));
  }));
  C.light(sin(PI - .6) * 6.2, c0[1] + cos(PI - .6) * 6.2, 1.7, 3.6, [.4, .85, 1.3], 2.6);
  { const a = PI + .48, p = [sin(a) * 8.0, c0[1] + cos(a) * 8.0], k = C.near; C.near = 1; C.door(sin(a) * (RAD + .05), c0[1] + cos(a) * (RAD + .05), a + PI, { miss: [3] }); C.near = k; C.rubble(p[0] + 1.3, p[1] + 1.8, 9, 1.1, .7); }
  // bones of the dome
  C.here(() => S.in(0, c0[1], 0, 0, () => { for (const [a, n] of [[PI - .84, 4], [PI - .28, 6], [PI + .28, 3], [PI + .84, 5]]) for (let i = 0; i < n; i++) { const e = .05 + i * .11, d = RAD - .1 - 3.6 * sin(e) * e; S.box(sin(a) * d, 4.9 + i * .62, cos(a) * d, .62, .66, .75, PALE, { ry: a + PI, rx: .1 + e * .55 + S.r(-.03, .03), rz: S.r(-.03, .03) }); } }));
  for (const a of lanes) { const p = d => [sin(a) * d, c0[1] + cos(a) * d]; C.channel([p(3.1), p(4.7), p(6.2), p(a === 0 ? 7.6 : 6.9)], { w: .46, lift: .1, breaks: a === lanes[1] ? [[0, .2], [.75, 1]] : a === lanes[5] ? [[.45, 1]] : a === lanes[2] ? [[.3, .62]] : [[.55, .68]], lit: a !== lanes[4] }); }
  // the middle: the bed under three rings, with the heart of the machine over it
  C.cradle(0, c0[1], 0, { y: .5 + .12 }); C.person(.05, c0[1] + .05, .86, { turn: -.2 }); C.shards(-2.3, c0[1] + 3.1, 6, .9, .6); C.shards(1.8, c0[1] + 3.3, 4, .8, .45);
  C.put(0, c0[1], 0, () => { C.hoop(2.25, .1, 0, 2.25, 0, 1.15, .5, 0, 5.1, .6); C.hoop(1.95, .08, 0, 2.3, 0, 1.3, -.75, 0); C.hoop(1.6, .07, 0, 4.0, 0, .2, .2, .12, 4.2, 2); C.gem(0, 4.0, 0, .42, 1.5, {}); for (const [x, y, z, k] of [[-.8, 3.6, .2, .12], [.85, 4.4, 0, .14], [.6, 3.2, .3, .09], [-.6, 4.7, 0, .1]]) C.gem(x, y, z, k, k * 3.3, { tint: y > 4.2 ? 1 : 0 }); }, .1); C.light(0, c0[1], 4.0, 7.5, [.5, .95, 1.4], 4.4);
  C.put(-4.6, 2.9, .4, () => C.cog(0, .22, 0, 1.0, 14, .2, { rx: .1, rz: .12, miss: [2, 3, 8] })); C.sign(-3.6, -5.2, .25); C.frost(0, c0[1] + .3, 2.3, 4, .68); C.rime(0, c0[1], .62, 1.45, .88); C.lid(-.1, c0[1] - .85, 0, 2.2, { l: 1.45, w: .88, rx: -1.0, hole: (a, y) => abs(turn(a - .5)) < .75 && y < .85 });
  C.rubble(-6, .2, 9, 1.2, .7); C.rubble(3.0, 5.2, 7, 1.2, .7); C.rubble(-3.3, 5.4, 9, 1.4, .7); C.rubble(-6.6, -3, 5, .8, .6); C.rubble(1.4, 6.4, 6, 1.6, .6);
  C.root([[-5.6, 7.4, -6.4], [-5.9, 5.6, -6.4], [-5.5, 4.2, -6.3], [-5.9, 3.0, -6.1]], .18, .04); C.root([[5.1, 7.4, -7.5], [5.0, 5.4, -7], [5.5, 3.9, -6.7], [5.2, 3.0, -6.6]], .2, .05); C.root([[2.0, 7.4, -8.3], [2.3, 5.8, -8.3], [1.9, 4.7, -8.3], [2.2, 3.7, -8.2]], .13, .03);
  for (const [r, u, n, s, t] of [[-6.9, -1.5, 3, .6, 1], [6.9, .9, 3, .6, 0], [-5.9, 4, 3, .5, 0]]) C.mushrooms(r, u, n, s, t); for (const [r, u, k] of [[-5.7, -4.9, .8], [6.9, 2, .8], [-7.3, 1.1, .8], [3.3, 5.1, .7], [-4.4, 4.7, .6]]) C.fern(r, u, k);
  C.shaft(0, c0[1] + .2, 1.4, 1.8, 1.7, .42); C.wim(2.5, .8, 1.6, 2.9); C.mist([[0, .1, 1.1, 4.4], [-1.6, 1.4, .3, 4.2, 1], [1.8, 1.5, .3, 4.2], [0, 3, .2, 5, 1], [-4, -5.6, .9, 3.4]]);
  return C.done({ tall: 11.8, u: -3.3, air: air(26, 7, 5, 4, S.rnd.bind(S)) }); }

/** 3. A cave of cold crystal. The sleeper was kept inside the largest one. */
function crystal(A) { const C = new Cave(A, 31), { S } = C, _ = (C.near = .74), ICE = [0xb9cbe6, 0xaabfe0, 0xc9d8ee, 0x9fb3d8];
  const COLD = [0x7f84ad, 0x7378a4, 0x8a90b8, 0x6c70a0], R = a => 8.9 - 2.1 * cos(a) * cos(a) + 1.5 * (noise(cos(a) * 1.7 + 20, sin(a) * 1.7 + 20, 19) - .5) * 2;
  const frost = (r, u) => smooth(hypot(r - .2, (u + .8) * 1.15) + 2.6 * (noise(r * .7 + 20, u * .7 + 20, 4) - .5), 4.4, 4.2), h = (r, u) => .14 * (noise(r * .5 + 40, u * .5 + 40, 3) - .5) + .3 * smooth(hypot(r - .2, (u + .8) * 1.1), 3.6, 1.6) + .05 * frost(r, u);
  C.ground(h, -13, 13, -9.5, 10, COLD, .2, (r, u) => u < -2.5 && hypot(r, u) > R(atan2(r, u)) + .9); C.here(() => { for (const [k, c, y, sd] of [[1, 0xa9c0e4, .03, 4], [.66, 0xc6d8f0, .045, 7]]) { const edge = a => k * (4.3 + 3.4 * (noise(cos(a) * 1.5 + 20, sin(a) * 1.5 + 20, sd) - .5) + .9 * (noise(cos(a) * 5 + 20, sin(a) * 5 + 20, sd) - .5)), q = (a, t) => { const d = edge(a) * t, x = .2 + sin(a) * d * 1.1, z = -.8 + cos(a) * d * .9; return [x, h(x, z) + y, z]; }; const n = 150; for (let i = 0; i < n; i++) for (let j = 0; j < 14; j++) { const a = i / n * TAU, b = (i + 1) / n * TAU, p = [q(a, j / 14), q(a, (j + 1) / 14), q(b, (j + 1) / 14), q(b, j / 14)]; S.put([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], Array(6).fill([0, 1, 0]).flat(), null, c, Array(6).fill([0, 0, 4]).flat(), null, null); } } });
  const door = PI + .62; C.wall(R, a => abs(turn(a)) < 1.25 ? -.5 : 6.6 * smooth(abs(turn(a)), 1.25, 1.95) + .1, { color: COLD, seed: 8, gap: (a, y) => abs(turn(a - door)) * 7 < .6 && y < 1.9 });
  { const d = R(door) - .2; C.door(sin(door) * (d - 1.45), cos(door) * (d - 1.45), door + PI, { miss: [6] }); C.rubble(sin(door) * (d - 1.6) + 1.2, cos(door) * (d - 1.6) + .5, 6, .9, .5); }
  // the great crystal, split open
  const B = [.2, -1.5]; C.put(...B, 0, () => { const n = 7, rad = 1.55, side = (i, high, lean, back) => { const a = (i + .5) / n * TAU, w = TAU * rad / n * 1.04; S.in(sin(a) * rad * .92, cos(a) * rad * .92, a, 0, () => S.tip(0, 0, 0, 0, lean, () => { const s = new THREE.Shape([[-w / 2, -.2], [w / 2, -.2], [w / 2 * 1.02, high * S.r(.7, .85)], [w * S.r(-.15, .2), high], [-w / 2 * 1.02, high * S.r(.6, .85)]].map(p => new THREE.Vector2(...p))), face = abs(turn(a)) < E ? 0 : 1, c = back ? [0x6db8e8, 0x8fd0f2, 0x5aa4dc, 0xa9e2f8] : [0x4a8fd0, 0x67b2e6, 0x4480c4, 0x7cc6ee]; S.shape(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelSize: .03, bevelThickness: .05, bevelSegments: 1 }), c[i % 4], 0, 0, -.1, { glow: 1, line: 1.2 }); const q = new THREE.Shape([[-w * .36, .1], [w * .1, .1], [w * .22, high * .55], [-w * .2, high * .72], [-w * .36, high * .6]].map(p => new THREE.Vector2(...p))); S.shape(new THREE.ShapeGeometry(q), back ? 0xc4f0ff : 0x9adcf6, 0, 0, back ? -.17 : .17, { glow: 1, line: 0, ry: back ? PI : 0 }); })); };
      [[1, 1.0, .22], [2, 2.6, .07], [3, 3.9, -.04, 1], [4, 3.3, -.03, 1], [5, 2.1, .12], [0, .55, .3], [6, .5, .35]].forEach(([i, hh, l, b]) => side(i, hh, l, b));
      for (const [k, c, y] of [[1.35, 0x5fb2e4, .12], [1.05, 0x8fdcf4, .13], [.65, 0xd2f9ff, .14]]) S.shape(new THREE.CircleGeometry(k, 7).rotateX(-E), c, 0, y, 0, { glow: 1, line: 0 });
      // bronze arms that hold it
      for (const a of [.95, 2.2, 3.55, -.95, -2.2]) S.in(sin(a) * 2.3, cos(a) * 2.3, a, 0, () => { C.metal(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, -.2, .55), V3(0, .7, .45), V3(0, 1.5, .05), V3(0, 1.95, -.5)]), 18, .1, 8)); S.box(0, .08, .55, .6, .36, .6, OLDST); C.metal(new THREE.SphereGeometry(.15, 10, 8), 0, 1.95, -.5); });
      C.hoop(2.45, .1, 0, .2, 0, .03, 0, .02, 5.4, 1.1); });
  C.light(B[0], B[1], 2.3, 7.5, [.3, .6, .95], 4); C.light(B[0], B[1] + 2.6, 1.2, 4.5, [.2, .38, .66]); C.person(B[0] + .1, B[1] + .35, .3, { turn: .1 });
  // what broke off
  for (const [r, u, s, t] of [[-1.5, 1.6, .5, 0], [1.9, 1.5, .42, 0], [.4, 2.3, .35, 1], [-2.6, .6, .36, 0], [2.9, .2, .5, 1], [-.5, 3.1, .25, 0], [1.2, 3.4, .3, 0]]) C.put(r, u, S.r(0, 6), () => C.gem(0, .12 * s / .4, 0, s * .36, s * 1.9, { rx: 1.45, tint: t }));
  // crystals out of the walls and floor
  for (const [r, u, n, s, t, l] of [[-6.9, -2.6, 5, 1.8, 0, 1], [-8.0, -.2, 5, 1.5, 1, 1], [7.5, -.7, 6, 1.7, 1, 1], [-.6, -6.6, 4, 1.5, 1, 0], [2.7, -5.7, 5, 1.7, 0, 0], [-6.3, 3.3, 5, 1.1, 0, 1], [6.9, 3.0, 4, 1.0, 0, 1], [3.9, 5, 3, .7, 1, 1], [-2.8, 5.2, 3, .7, 1, 1]]) { C.cluster(r, u, n, s, { tint: t, lit: !!l }); if (l) C.light(r, u + .3, s, 2.2 + s * 1.3, t ? [.55, .42, 1.15] : [.34, .7, 1.15], s * 2.2); }
  C.here(() => { for (const [a, y, s, t, l] of [[PI + .25, 4.3, 1.5, 0, 0], [PI - .35, 4.9, 1.7, 1, 0], [PI - 1.1, 4.4, 1.5, 0, 0], [PI + 1.35, 4.9, 1.4, 1, 0], [PI - .05, 5.5, 1.1, 1, 0]]) S.in(sin(a) * (3.3 + (R(a) - 3.5) * C.near), cos(a) * (3.3 + (R(a) - 3.5) * C.near), a + PI, y, () => { for (let i = 0; i < 4; i++) C.gem(S.r(-.6, .6), S.r(-.4, .4), 0, s * S.r(.13, .22), s * S.r(.8, 1.3), { foot: true, rx: 1.15 + S.r(-.35, .5), rz: S.r(-.6, .6), tint: t, lit: !!l }); }); });
  // icicles
  C.here(() => { for (let i = 0; i < 20; i++) { const a = PI + (i / 19 - .5) * 2.7, l = S.r(.7, 2.0), d = 3.5 + (R(a) - 3.5) * C.near - .6 - S.r(0, .5); S.shape(new THREE.ConeGeometry(.1 + l * .07, l, 6).rotateX(PI), ICE[i % 4], sin(a) * d, 6.5 - l / 2, cos(a) * d, { glow: 3, line: .8 }); } });
  C.put(-4.4, 1.9, .3, () => C.cog(0, .15, 0, .95, 13, .2, { rx: .2, rz: -.15, miss: [3, 4] })); C.put(4.4, -3.9, 0, () => C.cog(0, 1.0, 0, 1.15, 14, .22, { rx: 1.3, ry: -.35, miss: [6] }));
  C.sign(-3.5, -3.8, .25); C.channel([[-2.3, -1.2], [-3.6, -.9], [-4.8, -1.6], [-6.2, -2.4]], { breaks: [[.5, .62]] }); C.channel([[2.6, -1.9], [3.5, -2.4], [4.1, -3.2]], {}); C.channel([[2.6, -.8], [4.2, -.2], [5.6, -.5], [6.9, -.5]], { breaks: [[.35, .5]] });
  for (const [r, u, s] of [[-7.6, 1.9, .9], [7.7, 1.6, 1], [-4.6, 4.4, .7], [5, 4.2, .6], [8.6, .6, 1], [.7, 5.8, .6], [-8.8, 3, .9]]) C.rock(r, u, s, { color: COLD });
  C.shaft(B[0], B[1] + .4, 1, 1.9, 1.8, .3); C.wim(2.3, 1.2, 1.3, 2.9); C.mist([[.2, 0, .5, 5], [-2.2, 1, .2, 4.6, 1], [2.6, 1, .2, 4.6], [0, 2.5, .1, 6], [-5, 1, .2, 4.4], [5, 1.2, .2, 4.4, 1], [-1, 4, .1, 5, 1]]);
  return C.done({ tall: 11, u: -2.9, air: air(40, 8, 5.5, 4.5, S.rnd.bind(S)) }); }

/** 4. A flooded hall. An old stone keeper holds the bed in its hands. */
function guardian(A) { const C = new Cave(A, 47), { S } = C, G = [0, -5.1], SKIN = [0xa59ca6, 0x9a919f, 0xafa6a9];
  const R = a => 9.6 - 1.6 * cos(a) * cos(a) + 1.1 * (noise(cos(a) * 1.7 + 20, sin(a) * 1.7 + 20, 29) - .5) * 2, shoreB = (r, u) => { const a = atan2(r / 8.6, (u - .3) / 4.7); return (1 + .32 * (noise(cos(a) * 2 + 20, sin(a) * 2 + 20, 6) - .5) * 2 - hypot(r / 8.6, (u - .3) / 4.7)) * 5; }, isle = (r, u) => hypot(r / 2.6, (u + 2.6) / 2.1);
  const wet = (r, u) => min(shoreB(r, u), (isle(r, u) - 1) * 2), h = (r, u) => .1 * (noise(r * .6 + 40, u * .6 + 40, 3) - .5) - 1.1 * smooth(wet(r, u), -.15, .45);
  C.ground(h, -13, 13, -10, 10, ROCK, .2, (r, u) => u < -2.5 && hypot(r, u) > R(atan2(r, u)) + .9); C.water(-11, 11, -6, 7, -.32, (r, u) => wet(r, u) - .12);
  const door = PI + .68; C.wall(R, a => abs(turn(a)) < 1.3 ? -.5 : 9 * smooth(abs(turn(a)), 1.3, 1.9) + .1, { seed: 5, lean: .03, gap: (a, y) => abs(turn(a - door)) * 9 < 0 && y < 1.9 });
  { const d = R(door) - .3; C.door(sin(door) * (d - 1.1), cos(door) * (d - 1.1), door + PI, { miss: [5] }); }
  // the keeper: a seated figure in a hood and wide sleeves, its face worn away
  C.put(...G, 0, () => { const worn = (g, k = .1, f = 1.4) => { const P = g.getAttribute('position'), m = new Map(); for (let i = 0; i < P.count; i++) { const v = V3().fromBufferAttribute(P, i), e = (noise(v.x * f + v.z * f * .7 + 30, v.y * f + 30, 14) - .5) * 2 * k; v.multiplyScalar(1 + e / max(.6, v.length())); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
      S.shape(worn(new THREE.LatheGeometry([[0, -.3], [2.75, -.3], [2.7, .5], [2.35, 1.4], [1.85, 2.6], [1.6, 3.7], [1.35, 4.5], [.9, 5.0], [0, 5.1]].map(p => new THREE.Vector2(...p)), 40, 0), .09), SKIN[0], 0, 0, -.5, { s: [1, 1, .82] });
      for (const s of [-1, 1]) { S.shape(worn(new THREE.SphereGeometry(1, 24, 16), .1), SKIN[1], s * 1.5, .75, 1.15, { s: [1.15, .95, 1.5], ry: s * .35 }); // knees
        const arm = new THREE.CatmullRomCurve3([V3(s * 1.15, 4.35, -.3), V3(s * 2.05, 3.5, .1), V3(s * 2.15, 2.5, .9), V3(s * 1.55, 1.95, 1.7)]), g = new THREE.TubeGeometry(arm, 24, 1, 16), P = g.getAttribute('position'); for (let i = 0; i <= 24; i++) { const c = arm.getPointAt(i / 24), w = .5 + .42 * (i / 24) ** 1.6; for (let j = 0; j <= 16; j++) { const e = i * 17 + j; P.setXYZ(e, c.x + (P.getX(e) - c.x) * w, c.y + (P.getY(e) - c.y) * w, c.z + (P.getZ(e) - c.z) * w); } } g.computeVertexNormals(); S.shape(g, SKIN[2], 0, 0, 0);
        { const c = arm.getPointAt(1), t = arm.getTangentAt(1); S.shape(new THREE.SphereGeometry(.84, 18, 12), 0x4a445e, c.x - t.x * .12, c.y - t.y * .12, c.z - t.z * .12, { s: [1, 1, 1], line: 0 }); S.shape(new THREE.TorusGeometry(.9, .1, 8, 28), PALE[0], c.x, c.y, c.z, { ry: atan2(t.x, t.z), rx: -Math.asin(t.y) }); } }
      // hands, as a bowl of fingers
      S.shape(worn(new THREE.SphereGeometry(1, 28, 14, 0, TAU, E * .95, E * 1.05), .05), SKIN[2], 0, 2.35, 2.25, { s: [1.75, .95, 1.1] }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { if (s > 0 && i === 3) continue; const a = s * (.28 + i * .33), p = (k, y) => V3(sin(a) * 1.72 * k, y, 2.25 + cos(a) * 1.12 * k), c = new THREE.CatmullRomCurve3([p(.45, 1.62), p(.85, 1.78), p(1.06, 2.2), p(1.08, 2.72 - (i % 2) * .1)]); S.shape(new THREE.TubeGeometry(c, 14, .22, 10), SKIN[(i + 1) % 3], 0, 0, 0, { line: .9 }); S.shape(new THREE.SphereGeometry(.22, 10, 8), SKIN[(i + 1) % 3], ...p(1.08, 2.72 - (i % 2) * .1).toArray(), { line: .9 }); }
      // hood
      { const g = new THREE.LatheGeometry([[0, -.2], [1.0, -.1], [1.42, .5], [1.45, 1.15], [1.15, 1.85], [.65, 2.5], [.2, 3.0], [0, 3.15]].map(p => new THREE.Vector2(...p)), 32); const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.8) P.setZ(i, P.getZ(i) - (y - 1.8) ** 1.4 * .45); } S.shape(worn(g, .06), SKIN[0], 0, 4.55, -.3); { const o = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = sin(a), y = cos(a); (i ? o.lineTo : o.moveTo).call(o, x * (.98 - .12 * max(0, y)), y > 0 ? y * 1.02 + .3 * y ** 6 : y * .92); } S.shape(new THREE.ExtrudeGeometry(o, { depth: .5, bevelEnabled: false }), 0x3d3752, 0, 5.3, .58, { rx: -.1, line: .8 }); const rim = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, i) => { const a = i / 36 * TAU, x = sin(a), y = cos(a); return V3(x * (1.0 - .12 * max(0, y)), y > 0 ? y * 1.04 + .3 * y ** 6 : y * .94, .5); }), true); S.shape(new THREE.TubeGeometry(rim, 72, .12, 8, true), SKIN[0], 0, 5.3, .58, { rx: -.1, line: .8 }); }
        S.shape(worn(new THREE.SphereGeometry(.78, 24, 16), .05, 2), SKIN[1], 0, 5.2, .72, { s: [.94, .98, .62], line: .5 }); for (const s of [-1, 1]) S.shape(new THREE.TorusGeometry(.17, .035, 6, 14, PI * .8).rotateZ(PI * 1.1), 0x4a435e, s * .32, 5.27, 1.17, { ry: s * .3, line: 0 }); S.shape(new THREE.SphereGeometry(.07, 8, 6), SKIN[0], 0, 5.1, 1.2, { line: .5 }); }
      // a broken collar of bronze and a dull stone at its breast
      C.hoop(1.35, .09, 0, 4.62, 0, .25, 0, 0, 4.4, 2.3); C.gem(0, 3.85, 1.25, .28, .85, { lit: true });
      S.shape(new THREE.TorusGeometry(.42, .06, 8, 30), BRONZE[0], 0, 3.85, 1.2, { glow: 3, rx: -.25 });
    });
  C.light(G[0], G[1] + 1.8, 4.1, 2.4, [.24, .48, .74], 1.5);
  // ribbon of ivy and roots over its shoulders
  C.root([[-2.6, 9, -6.5], [-2.1, 7, -5.9], [-1.5, 5.9, -5.0], [-1.75, 4.9, -4.6], [-2.4, 3.9, -4.3], [-2.9, 2.5, -3.9], [-3.1, .9, -3.6], [-3.9, 0, -3.4]], .24, .06); C.root([[3.2, 9, -6.8], [2.9, 6.5, -6.6], [2.6, 4.6, -6.0], [3.0, 2.6, -5.6], [3.2, .8, -5.1], [4.2, 0, -4.7]], .26, .07);
  const B = [0, G[1] + 2.25]; C.cradle(...B, 0, { l: 1.35, w: .82, y: 2.0 }); C.person(B[0] + .05, B[1] + .1, 2.3, { turn: .05 }); C.shards(.3, -1.1, 6, 1.1, .5);
  C.put(...B, 0, () => C.hoop(1.95, .08, 0, 2.9, 0, .22, 0, .1, 3.9, 3.0));
  // pillars, stepping stones, and the way over the water
  const shaft = (r, u, hgt, rad = .55) => C.put(r, u, S.r(0, 6), () => { S.box(0, .25, 0, rad * 3, .5, rad * 3, PALE); let y = .5; while (y < hgt) { const t = min(S.r(.75, 1.05), hgt - y + .05); const g = new THREE.CylinderGeometry(rad * .95, rad, t * .98, 14); if (y + t >= hgt) { const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setY(i, P.getY(i) + sin(atan2(P.getZ(i), P.getX(i)) + hgt) * .28); } S.shape(g, S.pick(OLDST), S.r(-.05, .05), y + t / 2, S.r(-.05, .05), { ry: S.r(0, 3) }); y += t; } });
  shaft(-7.6, -4.3, 5.2); shaft(5.0, -5.3, 3.4); shaft(8.6, 1.0, 1.7); shaft(-7.9, 3.6, 1.2);
  C.put(6.3, .8, .9, () => S.tip(0, .0, 0, 0, E - .1, () => { for (let i = 0; i < 3; i++) S.shape(new THREE.CylinderGeometry(.52, .55, .95, 14), OLDST[i], 0, i * 1.05 - 1, 0, { ry: i }); }), .6);
  for (const [r, u, s] of [[.1, -.1, .78], [.9, 1.0, .68], [2.1, 1.5, .74], [3.3, .7, .66], [4.2, -.6, .72], [5.0, -1.9, .7], [-.9, 2.2, .5]]) C.here(() => { S.shape(new THREE.CylinderGeometry(s, s * .94, .8, 9), S.pick(OLDST), r, -.44 + S.r(-.05, .05), u, { ry: S.r(0, 2), rx: S.r(-.05, .05), rz: S.r(-.05, .05) }); });
  C.sign(-4.5, -4.5, .2); C.rime(...B, 2.0, 1.35, .82); C.put(-4.8, .9, .2, () => C.cog(0, .75, 0, 1.15, 14, .24, { rx: .55, rz: .35, miss: [2, 9, 10] }));
  for (const [r, u, n, s, t] of [[-8.4, -2.6, 3, .6, 0], [7.3, -2.6, 4, .7, 1], [-9, 1.2, 3, .6, 1], [9.2, 2.6, 3, .6, 0], [2.9, -4.4, 3, .5, 0], [-4.2, 5.8, 3, .6, 0], [4.8, 5.9, 3, .55, 1]]) C.mushrooms(r, u, n, s, t);
  for (const [r, u, s] of [[-9.3, 2.6, 1], [9.4, -.8, .9], [-6.2, 5.6, .9], [6.5, 5.5, .9], [1.2, 6.1, .7], [-1.9, 6.3, .8], [-9.5, -.6, .9]]) C.rock(r, u, s); for (const [r, u, k] of [[6.3, -4.3, 1], [-2.8, -4.5, .8], [-8.6, 2.9, .9], [5.6, 6, .9], [-5.1, 5.6, .9], [8.8, -1.9, .9], [3.8, -4.9, .8]]) C.fern(r, u, k);
  C.rubble(3.9, -5.2, 6, .9, .6); C.rubble(-6.6, -3.1, 6, .8, .6);
  C.shaft(0, -3.2, 2.5, 2.0, 1.9, .45); C.light(0, -3.2, 6.6, 5.5, [.5, .6, .55]); C.light(-3.2, 1.6, 1.2, 5, [.14, .36, .5]); C.light(3.4, 1.4, 1.2, 5, [.14, .36, .5]);
  C.wim(2.5, -1.6, 2.5, 3); C.mist([[0, -2.4, 2.7, 4], [0, -1.2, 1.3, 3.6, 1], [-2.6, .8, 0, 5], [2.8, 1, 0, 5, 1], [0, 2.6, 0, 6]]);
  return C.done({ tall: 13, u: -4.7, air: air(34, 8, 5, 6, S.rnd.bind(S)) }); }
export const CAVES = { roots, vault, crystal, guardian };
