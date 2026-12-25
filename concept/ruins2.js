// Six more ruins, in the same measures as ruins.js: x runs right, z toward the viewer, and the explorer is 1.26 tall.
import { Ruin, THREE, COLORS, V, block, cyl, ball, ring, lathe as turned, slab, tube, mix } from './kit.js';

/** Shapes written from the top down are turned over, so that their outside faces out. */
const lathe = (pts, n) => turned(pts[0][1] > pts.at(-1)[1] ? pts.slice().reverse() : pts, n);

const { stones, woods, corals, teals, golds, violets, pinks, plums } = COLORS, PI = Math.PI;
const GREEN = [0x3a8152, 0x67a457, 0x82bc5c];
const see = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
/** A see-through sheet, flat in the x-y plane. */
const glass = (R, pts, color, at, turn = 0, opacity = .62, lie = 0) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), see(color, opacity)); m.position.set(...at); m.rotation.set(lie, turn, 0, 'YXZ'); m.renderOrder = 1; R.group.add(m); return m; };
const circle = (r, n = 24, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * PI) * r, y + Math.sin(i / n * 2 * PI) * r]);
/** A pointed arch: two arcs that meet at the top. `w` wide, straight up to `s`. */
const pointed = (w, s, k = 1, n = 8) => { const p = [[w / 2, 0]]; for (let i = 0; i <= n; i++) { const a = i / n * PI / 3; p.push([-w / 2 + Math.cos(a) * w, s + Math.sin(a) * w * k]); } for (let i = n - 1; i >= 0; i--) { const a = i / n * PI / 3; p.push([w / 2 - Math.cos(a) * w, s + Math.sin(a) * w * k]); } p.push([-w / 2, 0]); return p; };
const tilted = (T, D) => (x, y, z) => { const p = V(x, y, z).applyEuler(new THREE.Euler(T, 0, 0)); return [D[0] + p.x, D[1] + p.y, D[2] + p.z]; };

// ---------------------------------------------------------------- 7. the forest fairy court
function fairy(turn) {
  const R = new Ruin(turn, 71), bark = 0xe4d8cc, bark2 = 0xcbb9b4, petal = [0xf6d3de, 0xeda0bd, 0xfbe9dc];
  // a flower laid in the ground
  for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; if (i === 2) continue; const p = [[0, .5]]; for (let k = 0; k <= 10; k++) { const t = k / 10; p.push([Math.sin(t * PI) ** .8 * .62, .55 + t * 1.75]); } for (let k = 9; k > 0; k--) { const t = k / 10; p.push([-(Math.sin(t * PI) ** .8) * .62, .55 + t * 1.75]); } R.floor(slab(p, .09), petal[i % 3], [0, .07, .35], [PI / 2, a, 0]); }
  R.floor(cyl(.82, .82, .12, 28), golds[2], [0, .03, .35]); R.floor(cyl(.62, .62, .14, 28), 0xfbf3dc, [0, .035, .35]);
  for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 2.35 * Math.sqrt(i / 60); R.bare.push([Math.cos(a) * r, .35 + Math.sin(a) * r, .42]); }
  // arches of two young trees that were grown together, with butterfly wings of colored glass between them
  const arch = (x, z, w, h, turned, broken) => {
    const c = Math.cos(turned), s = Math.sin(turned), P = (u, y, d = 0) => [x + u * c + d * s, y, z - u * s + d * c];
    for (const side of [-1, 1]) for (const k of [0, 1]) {
      const pts = []; const end = broken && side > 0 ? broken : 1; for (let i = 0; i <= 14; i++) { const t = i / 14 * end, wig = Math.sin(t * PI * 4 + k * PI) * .075; pts.push(P(side * (w / 2 * Math.cos(t * PI / 2) ** .75 + wig), h * Math.sin(t * PI / 2) ** 1.05, Math.cos(t * PI * 4 + k * PI) * .075)); }
      if (end === 1) { const [a, b] = [P(-side * .22, h + .3), P(-side * .42, h + .22)]; pts.push(a, b, P(-side * .4, h + .06), P(-side * .27, h + .08)); }
      R.add(tube(pts, k ? .06 : .085, 60, 7), k ? bark2 : bark);
    }
    for (const side of [-1, 1]) { R.foot(...(([a, , b]) => [a, b])(P(side * w / 2, 0)), .2); for (let i = 0; i < 3; i++) { const q = P(side * w / 2, .06), a = i * 2.1 + side; R.add(tube([q, [q[0] + Math.sin(a) * .2, .07, q[2] + Math.cos(a) * .2], [q[0] + Math.sin(a) * .42, -.03, q[2] + Math.cos(a) * .42]], .06, 8, 6), bark2); } }
    return P;
  };
  const Pm = arch(0, -1.75, 2.5, 4, 0, .46), Pl = arch(-2.3, -1.15, 1.7, 2.9, .5, .72), Pr = arch(2.3, -1.15, 1.7, 2.9, -.5, .3);
  R.solids = R.solids.map(g => g); R.broke([[1.4, 9], [1.55, .9], [1.9, 1.0], [2.3, .8]], { where: (x, y, z) => x > 1.3 && x < 2.1 && z < 0 && y > .4 });
  // the wings: each is an upper and a lower lobe, with ribs
  const wing = (P, size, y, s, turned, cols, z = 0, only = 2) => {
    const up = [[0, 0], [.18, .75], [.6, 1.25], [1.02, 1.32], [1.12, .95], [.95, .45], [.5, .08]], low = [[0, -.05], [.5, -.02], [.85, -.25], [.82, -.7], [.5, -1], [.2, -.7]];
    for (const [q, i] of [[up, 0], [low, 1]]) { if (only !== 2 && only !== i) continue; const curve = new THREE.CatmullRomCurve3(q.map(p => V(p[0] * s * size, p[1] * size, 0)), true), pts = curve.getPoints(40).map(p => [p.x, p.y]), at = P(0, y, z); glass(R, pts, cols[i], at, turned, .66);
      const T = p => { const c = Math.cos(turned), n = Math.sin(turned); return [at[0] + p[0] * c, at[1] + p[1], at[2] - p[0] * n]; }; R.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.filter((_, k) => k % 2 === 0).map(p => V(...T(p))), true), 50, .028, 5, true), golds[1]);
      for (const k of i ? [2, 4] : [2, 3, 5]) R.add(tube([T([0, 0]), T([q[k][0] * s * size * .5, q[k][1] * size * .56]), T([q[k][0] * s * size * .97, q[k][1] * size * .97])], .016, 10, 5), golds[1]); if (!i) { const e = [.82 * s * size, 1.02 * size], m = glass(R, circle(.12 * size, 16, ...e), 0xfff3c0, P(0, y, z + .012), turned, .9); m.renderOrder = 2; } }
  };
  wing(Pm, .92, 2.05, -1, 0, [0x8b78d8, 0x59b3a4]); wing(Pm, .92, 2.05, 1, 0, [0x8b78d8, 0x59b3a4], 0, 1); wing(Pl, .55, 1.4, -1, .5, [0xe27fa6, 0xf2b63d]); wing(Pl, .55, 1.4, 1, .5, [0xe27fa6, 0xf2b63d], 0, 1);
  // a torn wing on the grass
  { const w = [[0, 0], [.2, .7], [.5, .8], [.62, 1.15], [1.0, 1.2], [1.1, .8], [.8, .62], [.9, .4], [.5, .08]]; glass(R, w, 0x8b78d8, [2.75, .2, .75], 0, .8, -PI / 2 + .1); const T = ([x, y]) => [2.75 + x, .2 + y * .1, .75 - y]; R.add(tube([...w, w[0]].map(T), .03, 60, 5), golds[1]); for (const k of [3, 5]) R.add(tube([T([0, 0]), T([w[k][0] * .5, w[k][1] * .5]), T(w[k])], .018, 8, 5), golds[1]); R.foot(3.3, .1, .4); }
  // branches of the arches where they came down
  const log = (x, z, a, l, r = .085) => { for (const k of [0, 1]) R.add(tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8, w = Math.sin(t * PI * 3 + k * PI) * .07; return [x + Math.cos(a) * l * t - Math.sin(a) * w, .13 + Math.cos(t * PI * 3 + k * PI) * .06, z + Math.sin(a) * l * t + Math.cos(a) * w]; }), r * (k ? .75 : 1), 30, 7), k ? bark2 : bark); R.footing(x, z, x + Math.cos(a) * l, z + Math.sin(a) * l, .24); }; log(1.15, -.95, .25, 1.9); log(3.1, 1.75, 2.5, .9, .07); log(-2.0, -.35, 2.7, 1.1, .07);
  // bellflower lamps
  const lamp = (x, y, z, c, k = 1) => { R.add(tube([[x, y + .75 * k, z], [x + .05, y + .5 * k, z], [x, y + .25 * k, z]], .018, 8, 5), 0x3a8152); R.add(lathe([[.01, .26], [.09, .24], [.13, .12], [.14, 0], [.21, -.09], [.18, -.08], [.12, 0]].map(p => p.map(v => v * k)), 12), c, [x, y, z]); R.glow(ball(.075 * k, 10, 8), 0xfff3c0, [x, y - .04 * k, z]); };
  lamp(-.62, 2.95, -1.55, violets[2]); lamp(-2.3, 2.1, -.95, pinks[2], .9); lamp(-1.1, 1.75, -1.5, violets[1], .85);
  // toadstools in a ring
  const toadstool = (x, z, h, r, c, lean = 0) => { R.add(lathe([[r * .34, 0], [r * .24, h * .5], [r * .22, h]], 12), 0xfbf3dc, [x, 0, z], [0, 0, lean]); const X = x - Math.sin(lean) * h, Y = Math.cos(lean) * h; R.add(lathe([[0, r * .72], [r * .5, r * .6], [r * .9, r * .22], [r, 0], [r * .94, -r * .07], [r * .3, -r * .02]], 18), c, [X, Y, z], [0, 0, lean]); for (let i = 0; i < 6; i++) { const a = i * 1.05 + x, q = i ? .62 : .05, p = [Math.cos(a) * q * r, r * .73 * Math.sqrt(1 - q * q) * (i ? .97 : 1), Math.sin(a) * q * r]; R.mark(ball(1, 10, 6), 0xfff6e4, [X + p[0], Y + p[1], z + p[2]], [p[2] / r, 0, -p[0] / r], [r * .15, r * .05, r * .15]); } R.foot(x, z, Math.min(r * .5, .3)); };
  [[-2.7, 1.1, .62, .42, corals[2], .1], [-2.35, 2.1, .4, .3, pinks[1], 0], [-1.5, 2.95, .32, .24, corals[2], -.08], [1.6, 2.85, .3, .23, pinks[1], .1], [2.45, 2.15, .5, .36, corals[2], -.06], [2.85, 1.15, .82, .52, pinks[0], -.08], [3.15, .55, .36, .26, corals[2], -.15], [-3.05, .4, .34, .24, pinks[2], .1]].forEach(a => toadstool(...a));
  // two small fairy houses with acorn roofs, one fallen over
  const house = (x, z, k) => { R.add(lathe([[.42, 0], [.36, .5], [.38, .95], [.33, 1.1]].map(p => p.map(v => v * k)), 12), woods[2], [x, 0, z]); R.add(lathe([[.03, .62], [.12, .5], [.42, .34], [.58, .05], [.55, -.04], [.3, -.02]].map(p => p.map(v => v * k)), 16), woods[1], [x, 1.1 * k, z]); for (const [y, r] of [[.13, .55], [.27, .47]]) R.add(ring(r * k, .03 * k, 24, 6), woods[3], [x, (1.1 + y) * k, z], [PI / 2, 0, 0]); R.add(cyl(.03, .05, .2, 6), woods[0], [x, 1.8 * k, z], [0, 0, .2]);
    R.add(slab(pointed(.26 * k, .22 * k), .05), teals[1], [x + .02, .02, z + .37 * k]); R.gleam(cyl(.08 * k, .08 * k, .03, 12), golds[2], [x + .02, .74 * k, z + .37 * k], [PI / 2, 0, 0]); R.add(ring(.09 * k, .02, 16, 5), woods[3], [x + .02, .74 * k, z + .385 * k]); R.foot(x, z, .45 * k); };
  house(-3.35, -.65, 1.15);
  // the other house lost its roof, which lies beside it
  { const n = R.solids.length; house(3.45, -.9, .95); R.broke([[3.0, .75], [3.2, .95], [3.4, .6], [3.6, .8], [3.9, .5]], { where: (x, y, z) => x > 2.95 && z < -.3 && z > -1.5, from: n, small: .2 }); const m = R.solids.length; R.add(lathe([[.03, .62], [.12, .5], [.42, .34], [.58, .05], [.55, -.04], [.3, -.02]], 16), woods[1]); for (const [y, r] of [[.13, .55], [.27, .47]]) R.add(ring(r, .03, 24, 6), woods[3], [0, y, 0], [PI / 2, 0, 0]); R.lean(m, null, [0, 0, 0], [.7, .4, -1.75], [4.35, .5, -.2]); R.foot(4.5, -.2, .5); }
  R.broke([[-3.8, 2.2], [-3.5, 1.75], [-3.3, 1.95], [-3.05, 1.5], [-2.7, 1.35]], { where: (x, y, z) => x < -2.8 && z < -.1 && z > -1.4 && y > .8, small: .3, inner: 0x4b3038 });
  R.crack([[0, 0], [-.25, .45], [.05, .8], [-.2, 1.3]], .1, [-.9, .185, 2.3], [-PI / 2, 0, 0], 0x9a5a7c); R.crack([[0, 0], [-.4, .2], [-.5, .6], [-1.0, .75]], .09, [2.1, .185, .8], [-PI / 2, 0, 0], 0x9a5a7c);
  R.broke([[-2.5, .9], [-2.0, 1.2], [-1.5, 1.15], [-1.2, 1.9], [-.7, 2.8], [.8, 2.8], [1.1, 1.9], [1.6, 1.75], [1.8, 1.1], [2.5, .8]], { up: 2, floors: true });
  R.ivy(80, (u, v) => { const t = v * .8, p = Pm(-(2.5 / 2 * Math.cos(t * PI / 2) ** .75), 4 * Math.sin(t * PI / 2) ** 1.05); return { p: [p[0] + R.between(-.13, .13), p[1], p[2] + .1], n: [0, .2, 1] }; }, { colors: GREEN, size: .17 });
  R.ivy(26, (u, v) => { const t = v * .9, p = Pm(-(2.5 / 2 * Math.cos(t * PI / 2) ** .75), 4 * Math.sin(t * PI / 2) ** 1.05); return { p: [p[0] + R.between(-.14, .14), p[1], p[2] + .14], n: [0, .2, 1] }; }, { colors: [0xfdf6ea, 0xeda0bd, 0xc3b0ee], size: .16 }); R.vine([[-.1, 4.0, -1.62], [-.05, 3.6, -1.6], [-.12, 3.2, -1.6]], [0, 0, 1], { count: 26 });
  R.ivy(24, (u, v) => { const t = v * .26, p = Pr(1.7 / 2 * Math.cos(t * PI / 2) ** .75, 2.9 * Math.sin(t * PI / 2) ** 1.05); return { p: [p[0] + R.between(-.12, .12), p[1], p[2] + .1], n: [0, .2, 1] }; }, { colors: GREEN, size: .17 });
  // the tablet: a pale leaf of stone standing in a flower
  const T = -.18, D = [0, .32, -.05], put = tilted(T, D), leaf = (w, h) => { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([w / 2 * Math.sin(PI * t ** .72) ** .85 * 1.04, h * t]); } for (let i = 13; i > 0; i--) { const t = i / 14; p.push([-w / 2 * Math.sin(PI * t ** .72) ** .85 * 1.04, h * t]); } return p; };
  R.add(slab(leaf(1.42, 1.95), .16), 0x67a457, put(0, 0, -.12), [T, 0, 0]); R.add(slab(leaf(1.22, 1.72), .06), 0xf2f7dc, put(0, .09, .02), [T, 0, 0]);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * PI * 1.1; R.add(ball(1, 12, 8), i % 2 ? pinks[2] : pinks[3], [Math.sin(a) * .5, .3, Math.cos(a) * .32 + .0], [.55, a, 0], [.2, .34, .07]); } R.add(cyl(.42, .5, .2, 14), GREEN[0], [0, .12, 0]); R.foot(0, 0, .55);
  R.words(...put(0, .82, .09), .74, .23, 0x2f7f83, [T, 0, 0]); R.gleam(cyl(.05, .05, .02, 12), golds[1], put(0, 1.42, .09), [T + PI / 2, 0, 0]); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; R.mark(ball(1, 8, 6), pinks[2], put(Math.cos(a) * .09, 1.42 + Math.sin(a) * .09, .085), [T, 0, a], [.06, .035, .015]); }
  // lights that drift about
  R.float = R.extra(() => { for (let i = 0; i < 16; i++) R.gleam(ball(R.between(.03, .055), 8, 6), R.pick([golds[3], golds[2], 0xd6fff2]), [R.between(-3.3, 3.3), R.between(.6, 3.6), R.between(-1.4, 2.2)]); });
  R.tablet = { at: [0, 1.2, -.05], size: [1.5, 2, .6], stand: [0, 1.6] };
  return R.build();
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
  return R.build();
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
  // the tablet: a small pointed stone on a desk
  const T = -.18, D = [0, .56, .1], put = tilted(T, D); R.add(block(1.5, .2, .8, .04), S[1], [0, .16, .12]); R.add(block(1.2, .26, .56, .04), trim, [0, .38, .1]); R.foot(-.4, .1, .4); R.foot(.4, .1, .4);
  R.add(slab(pointed(1.2, .78), .2), dark, put(0, 0, -.12), [T, 0, 0]); R.add(slab(pointed(1.02, .74), .05), trim, put(0, .06, .08), [T, 0, 0]); R.words(...put(0, .52, .145), .7, .22, 0x4a448c, [T, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * 2.094; R.gleam(cyl(.075, .075, .02, 14), GL[[3, 0, 1][i]], put(Math.cos(a) * .085, 1.12 + Math.sin(a) * .085, .14), [T + PI / 2, 0, 0]); }
  R.tablet = { at: [0, 1.25, .1], size: [1.4, 1.9, .6], stand: [0, 1.7] };
  return R.build();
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
  // the tablet: a standing stone with a rope around it
  const T = -.14, D = [0, .16, -.25], put = tilted(T, D), rock = [[-.6, 0], [.62, 0], [.68, .5], [.56, 1.1], [.4, 1.5], [.08, 1.68], [-.3, 1.56], [-.56, 1.2], [-.66, .6]];
  R.add(block(1.7, .16, .95, .05), G[0], [0, .1, -.3]); R.foot(-.4, -.3, .42); R.foot(.4, -.3, .42); R.add(slab(rock, .34), stones[2], put(0, 0, -.28), [T, 0, 0]); R.add(slab(rock.map(([x, y]) => [x * .84, .16 + y * .82]), .05), stones[4], put(0, 0, .05), [T, 0, 0]);
  R.words(...put(0, .66, .11), .72, .22, red2, [T, 0, 0]); R.add(tube([[-.6, 1.17, -.05], [-.35, 1.1, .13], [0, 1.07, .14], [.35, 1.1, .13], [.57, 1.17, -.05]].map(p => put(...p)), .065, 30, 7), rope); for (const x of [-.36, .36]) for (let i = 0; i < 1; i++) R.add(slab([[-.05, -.08], [.05, -.05], [.05, .07], [-.05, .04]], .012), 0xfffaf0, put(x + (i ? .035 : 0), 1.0 - i * .1, .18), [T, 0, 0]); R.gleam(cyl(.075, .075, .02, 16), red, put(0, 1.32, .11), [T + PI / 2, 0, 0]);
  R.moss(-.2, 1.8, -.6, .3, .17); 
  R.tablet = { at: [0, .95, -.25], size: [1.4, 1.75, .6], stand: [0, .85] };
  return R.build();
}

// ---------------------------------------------------------------- 11. the jungle pyramid
function pyramid(turn) {
  const R = new Ruin(turn, 113), O = [0xe0bd84, 0xd4ab74, 0xe8cb96, 0xc79c6c], pale = 0xf0dcae, clay = 0xc4664a, jade = teals[2], dark = 0x8a6248;
  for (let i = -4; i <= 4; i++) for (let j = 0; j < 4; j++) { if (R.r() < .12 + (Math.abs(i) > 3 ? .3 : 0)) continue; R.floor(block(.8, .1, .72, .035), R.pick(O), [i * .84 + (j % 2 ? .2 : -.1), .02, .55 + j * .76]); R.bare.push([i * .84, .55 + j * .76, .5]); }
  // tiers of big blocks; the right front corner has slid down
  const Z = -1.75, tiers = [[7, 3.9, .85], [5.5, 3.1, .85], [4.1, 2.4, .8]]; let y = 0;
  tiers.forEach(([w, d, h], k) => { R.add(block(w - .3, h, d - .3, .02), O[3], [-(k ? 0 : 0), y + h / 2, Z]);
    for (const [front, len] of [[true, w], [false, d]]) { const n = Math.round(len / .78); for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const u = -len / 2 + (i + .5) * len / n; if (front ? (u > w / 2 - 1.1 + k * .3 && row === 1) || (Math.abs(u) < .72) : (u > d / 2 - .9 && row === 1)) continue; const c = R.pick(O), b = block(len / n - .015, h / 2 - .015, .36, .05); if (front) R.add(b, c, [u, y + h * (row + .5) / 2, Z + d / 2 - .1]); else for (const s of [-1, 1]) R.add(b.clone(), c, [s * (w / 2 - .1), y + h * (row + .5) / 2, Z + u], [0, PI / 2, 0]); } }
    R.add(slab([[-w / 2 - .06, -d / 2 - .06], [w / 2 + .06, -d / 2 - .06], [w / 2 + .06, d / 2 - .75], [w / 2 - .5, d / 2 - .6], [w / 2 - .8, d / 2 + .06], [-w / 2 - .06, d / 2 + .06]].map(([a, b]) => [a, -b]), .1), pale, [0, y + h - .02, Z], [-PI / 2, 0, 0]);
    if (k < 2) for (const u of [-1, 1]) for (let i = 0; i < 2 - k * 0; i++) { const x = u * (1.45 + i * .95 - k * .25); if (x > w / 2 - .9) continue; R.add(block(.5, .42, .08, .03), k ? clay : jade, [x, y + h * .5, Z + d / 2 + .1]); R.mark(ring(.11, .03, 14, 5), pale, [x, y + h * .5, Z + d / 2 + .15]); R.mark(block(.3, .035, .02, .004), pale, [x, y + h * .5 - .15, Z + d / 2 + .15]); }
    y += h; });
  R.footing(-3.1, Z + 1.4, 3.1, Z + 1.4, .7); R.footing(-3.1, Z - .3, 3.1, Z - .3, .7); 
  // the long stair, with a few steps gone
  const N = 10, zs = i => Z + 2.75 - i * .2; for (let i = 0; i < N; i++) { const h = (i + 1) * y / N; if (i === 3) { R.add(block(.5, h, .24, .02), O[1], [.38, h / 2, zs(i)]); continue; } if (i === 6) { R.add(block(.7, h, .24, .02), O[1], [-.28, h / 2, zs(i)]); continue; } R.add(block(1.3, h, .24, .02), i % 2 ? O[2] : pale, [0, h / 2, zs(i)]); }
  for (const s of [-1, 1]) { R.add(slab([[0, 0], [2.3, 0], [2.3, .1], [.1, y + .16], [0, y + .16]].map(([a, b]) => [-a, b]), .22), clay, [s * .77 - .11, 0, Z + .62], [0, -PI / 2, 0].map((v, i) => i === 1 ? PI / 2 : v)); }
  // stair sides start in round-eyed stone heads
  for (const s of [-1, 1]) { const x = s * .92, z = 1.32; R.add(block(.5, .5, .55, .08), jade, [x, .28, z]); R.add(block(.56, .16, .62, .05), teals[1], [x, .1, z + .04]); for (const e of [-1, 1]) { R.add(ball(.11, 12, 8), pale, [x + e * .14, .52, z + .14]); R.mark(ball(.055, 10, 8), 0x1d1830, [x + e * .14, .55, z + .235]); } R.mark(block(.32, .03, .02, .004), 0x1d1830, [x, .29, z + .29]); R.foot(x, z, .36); }
  // the small house on top
  R.add(block(2.6, .16, 1.6, .03), pale, [0, y + .1, Z - .2]); for (const s of [-1, 1]) R.add(block(.72, 1, 1.1, .04), O[0], [s * .78, y + .66, Z - .25]); R.add(block(.9, 1, .3, .02), 0x4a3344, [0, y + .66, Z - .55]); R.add(slab([[-1.3, 0], [1.0, 0], [1.1, .14], [.86, .3], [-1.3, .3]], 1.3), clay, [0, y + 1.16, Z - .9]); R.add(slab([[-1.05, 0], [.6, 0], [.5, .22], [.2, .3], [.16, .55], [-.2, .6], [-.22, .8], [-.9, .8]], .4), O[2], [0, y + 1.46, Z - .5]);
  for (const x of [-.78, .78]) { R.add(ring(.16, .05, 18, 6), jade, [x, y + .74, Z + .32]); } for (let i = 0; i < 4; i++) R.add(block(.2, .2, .06, .02), i % 2 ? jade : golds[1], [-.72 + i * .34, y + 1.86, Z - .08]);
  R.gleam(ball(.13, 12, 8), golds[2], [0, y + .5, Z - .36]);
  // the right side slid down, and most of the small house with it
  R.broke([[-3.7, .5], [-3.4, .7], [-3.15, 1.0], [-2.9, 9], [-.35, 9], [-.2, y + 1.55], [0, y + 1.2], [.2, y + 1.3], [.38, y + .7], [.62, y + .5], [.85, y - .1], [1.25, 2.1], [1.55, 1.95], [1.8, 1.45], [2.15, 1.35], [2.4, .8], [2.8, .72], [3.05, .38], [3.7, .3]], { where: (x, yy, z) => !(z > .6), small: .95 });
  R.broke([[-2.9, 1.2], [-2.5, 1.35], [-2.3, 1.75], [-1.9, 9]], { where: (x, yy, z) => x < -1.5 && z < .6 && yy > .8, small: .95 });
  R.drop(20, 1.9, .55, 4.3, 1.7); R.drop(16, 3.3, -2.6, 4.7, .6); R.drop(5, -4.2, .5, -2.9, 1.6);
  for (let i = 0; i < 24; i++) { const x = R.between(.95, 3.0), z = R.between(Z - .9, Z + 1.6), h = x < 1.4 ? 2.1 : x < 2 ? 1.45 : x < 2.5 ? .85 : .5; const k = R.between(.24, .48); R.add(block(k * 1.3, k * .8, k, .05), R.pick(O), [x, h + k * .2, z], [R.between(-.5, .5), R.between(0, 3), R.between(-.5, .5)]); }
  R.crack([[0, 0], [.15, -.35], [-.03, -.6], [.12, -1]], .1, [-.8, y + 1.1, Z + .31]); R.worn(.7, { stain: .32, where: (x, yy, z, s) => s.x < 1.4 }); R.gone((x, z) => Math.hypot(x + 2, z - 2.2) < .7 || Math.hypot(x - 2.4, z - 2.3) < .8 || (z > 2.5 && Math.abs(x) > 1.6)); R.floors.forEach(g => g.translate(0, R.between(-.05, .02), 0));
  R.moss(-2.9, .9, Z + 1.6, .5, .3); R.moss(-1.6, 2.56, Z + .9, .42, .26); R.moss(-.9, y + 1.5, Z + .1, .4, .3);
  R.ivy(150, (u, v) => ({ p: [-3.4 + u * 1.9, .08 + v * .8, Z + 2.06], n: [0, 0, 1] }), { keep: (u, v) => v > u * .9 - .1 && !(Math.abs(-3.4 + u * 1.9 + 2.4) < .3 && Math.abs(v - .42) < .32) }); R.ivy(110, (u, v) => ({ p: [-2.7 + u * 1.2, .95 + v * .8, Z + 1.66], n: [0, 0, 1] }), { keep: (u, v) => v > u * .8 }); R.vine([[-1.35, 2.5, Z + 1.3], [-1.4, 2.1, Z + 1.32], [-1.3, 1.75, Z + 1.34]], [0, 0, 1], { count: 34, spread: .2 }); R.vine([[-.95, y + 1.1, Z + .42], [-1.0, y + .7, Z + .4], [-.95, y + .3, Z + .4]], [0, 0, 1], { count: 30 }); R.vine([[1.15, 1.5, Z + 2.12], [1.2, 1.0, Z + 2.14], [1.12, .5, Z + 2.14]], [0, 0, 1], { count: 34, spread: .2 });
  // the tablet: a squared stone with a sun's face
  const T = -.18, D = [0, .3, 1.95], put = tilted(T, D), sq = (w, h, k) => [[-w / 2 + k, 0], [w / 2 - k, 0], [w / 2, k], [w / 2, h - k], [w / 2 - k, h], [-w / 2 + k, h], [-w / 2, h - k], [-w / 2, k]];
  R.add(block(1.75, .22, .85, .05), O[1], [0, .14, 1.95]); R.foot(-.45, 1.95, .42); R.foot(.45, 1.95, .42); R.add(slab(sq(1.42, 1.5, .16), .24), clay, put(0, 0, -.14), [T, 0, 0]); R.add(slab(sq(1.22, 1.3, .13), .05), pale, put(0, .1, .1), [T, 0, 0]); R.words(...put(0, .52, .165), .84, .22, clay, [T, 0, 0]);
  R.gleam(cyl(.13, .13, .03, 20), golds[1], put(0, 1.12, .155), [T + PI / 2, 0, 0]); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; R.gleam(block(.07, .035, .02, .004), golds[1], put(Math.cos(a) * .2, 1.12 + Math.sin(a) * .2, .16), [T, 0, a]); } for (const s of [-1, 1]) R.mark(ball(.018, 6, 5), 0x1d1830, put(s * .045, 1.14, .18)); R.mark(block(.07, .015, .01, .002), 0x1d1830, put(0, 1.07, .178), [T, 0, 0]);
  R.tablet = { at: [0, 1.05, 1.95], size: [1.6, 1.7, .6], stand: [0, 3.3] };
  return R.build();
}

// ---------------------------------------------------------------- 12. the witch's tower
function witch(turn) {
  const R = new Ruin(turn, 127), P = [0x9a86a8, 0x8b789c, 0xaa98b4, 0x7c6a90], hat = [0x5a4a9c, 0x6d5cb4, 0x4c3f88], wood = woods;
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .55 * Math.sqrt(i) + .3; const x = Math.cos(a) * r * 1.05 + .2, z = .7 + Math.sin(a) * r * .85; if (z < -1.2) continue; R.floor(cyl(.36 + (i % 3) * .05, .4, .1, 7), R.pick(P), [x, .02, z], [0, i, 0]); R.bare.push([x, z, .48]); }
  // the round tower leans to one side; its front right has fallen in
  const X = -.55, Z = -1.35, lean = y => .032 * y * y, rad = y => 1.32 - y * .06 + (y > 2.5 ? (y - 2.5) * .26 : 0), rows = 11, th = .36;
  for (let k = 0; k < rows; k++) { const y = (k + .5) * th, n = 15, r = rad(y); for (let i = 0; i < n; i++) { const a = (i + (k % 2) * .5) / n * 2 * PI, ca = Math.cos(a), sa = Math.sin(a); const right = Math.cos(a - .55); if (right > .15 && y > 2.35 + (1 - right) * 1.6) continue; if (sa > .8 && y < 1.5 && Math.abs(ca) < .46) continue; if (sa > .85 && y > 2.05 && y < 2.75 && Math.abs(ca + .1) < .32) continue;
    R.add(block(2 * PI * r / n - .01, th - .012, .36, .05), R.pick(P), [X - lean(y) + ca * r, y, Z + sa * r], [0, PI / 2 - a, .06]); } }
  R.add(cyl(1.0, 1.15, 3.6, 14), 0x4b3a60, [X - .12, 1.8, Z], [0, 0, .05]); for (let i = 0; i < 12; i++) R.foot(X + Math.cos(i * .524) * 1.05, Z + Math.sin(i * .524) * 1.05, .4);
  // door and window
  R.add(slab(pointed(.95, .8), .1), wood[1], [X - .02, .02, Z + 1.16]); for (const x of [-.2, 0, .2]) R.mark(block(.02, 1.2, .02, .004), wood[0], [X + x - .02, .66, Z + 1.265]); R.add(tube(pointed(1.1, .8).map(([a, b]) => [X + a - .02, b, Z + 1.26]), .085, 40, 7), P[2]); R.add(ring(.07, .02, 14, 5), golds[1], [X + .26, .72, Z + 1.29]); for (const y of [.4, 1.0]) R.add(block(.5, .06, .03, .01), COLORS.iron, [X - .22, y, Z + 1.27]);
  R.gleam(slab(pointed(.42, .3), .06), golds[2], [X - .28, 2.05, Z + 1.14]); R.add(tube(pointed(.5, .3).map(([a, b]) => [X + a - .28, 2.04 + b, Z + 1.22]), .05, 30, 6), wood[2]); R.add(block(.03, .62, .03, .004), wood[1], [X - .28, 2.36, Z + 1.22]); R.add(block(.4, .03, .03, .004), wood[1], [X - .28, 2.3, Z + 1.22]); R.add(block(.66, .09, .2, .02), wood[2], [X - .28, 2.0, Z + 1.26]);
  // a hat for a roof, bent at the tip
  const cone = [[1.95, 1.5, 0, 3.85, 0], [1.42, 1.06, -.02, 4.35, .05], [1.0, .7, .0, 4.85, .0], [.66, .42, .12, 5.32, -.22], [.4, .2, .34, 5.72, -.5], [.19, .02, .7, 5.98, -.95]]; for (const [i, [a, b, dx, y, tip]] of cone.entries()) { const h = i > 3 ? .5 : .58; R.add(lathe([[a, -h / 2], [a * 1.0, -h / 2 + .05], [b, h / 2], [0, h / 2]], 18), hat[i % 3], [X - .52 + dx, y - .12, Z], [0, i * .3, tip + .07]); }
  R.add(new THREE.TorusGeometry(1.44, .1, 8, 40), golds[1], [X - .54, 4.02, Z], [PI / 2, .07, 0]); R.add(lathe([[1.4, 0], [2.15, -.16], [2.2, -.1], [1.4, .08]], 26), hat[2], [X - .5, 3.62, Z], [0, 0, .07]); R.add(new THREE.OctahedronGeometry(.13), golds[1], [X + .42, 5.72, Z]);
  R.add(block(.34, .8, .34, .04), corals[1], [X - 1.55, 4.45, Z + .1], [0, 0, .16]); R.add(block(.44, .12, .44, .03), P[2], [X - 1.62, 4.88, Z + .1], [0, 0, .16]);
  // the right side has fallen in and taken a piece of the hat along; its tip lies in the grass
  R.broke([[-9, 4.75], [X - .9, 4.8], [X - .7, 5.05], [X - .45, 4.8], [X - .25, 4.95], [X - .05, 4.4], [X + .12, 4.45], [X + .25, 3.75], [X + .45, 3.7], [X + .58, 2.8], [X + .8, 2.65], [X + .92, 1.85], [X + 1.15, 1.7], [X + 1.35, 1.0], [X + 2.5, .8]], { small: .8, inner: 0x3d2c52 });
  R.broke([[-9, 3.3], [-2.75, 3.35], [-2.5, 3.62], [-2.32, 3.4], [-2.1, 9]], { where: (x, y) => y > 3.3 && y < 4 && x < 0, inner: 0x3d2c52 }); 
  for (const [a, l] of [[-.35, 1.0], [.1, 1.25], [.55, .95]]) R.add(tube([[X - .1, 4.3, Z + a], [X - .1 + l * .55, 3.95, Z + a * 1.4], [X - .1 + l, 3.5, Z + a * 1.8]], .055, 6, 6), wood[2]);
  { const n = R.solids.length; for (const [i, [a, b, dx, y, tip]] of [[.42, .2, 0, 0, 0], [.21, .02, .24, .42, -.45]].entries()) R.add(lathe([[a, -.25], [a, -.2], [b, .25], [0, .25]], 16), hat[i], [dx, y, 0], [0, 0, tip]); R.lean(n, null, [0, 0, 0], [.2, -.5, -1.4], [2.6, .36, -1.5]); R.foot(2.9, -1.5, .5); }
  { const n = R.solids.length; R.add(slab([[0, 0], [1.3, .1], [1.15, .7], [.6, .85], [.5, .55], [.05, .6]], .07), hat[2]); R.lean(n, null, [0, 0, 0], [-1.3, .5, 0], [1.2, .12, -.55]); R.foot(1.9, -1.0, .5); }
  R.drop(14, .9, -2.3, 2.6, -.75); R.drop(8, 2.4, -.9, 3.6, .8); R.drop(3, -2.8, -.6, -2.1, .1); R.worn(.65, { where: (x, y, z, s) => s.x < 1 && y < 3.8 }); R.crack([[0, 0], [.12, -.4], [-.02, -.75], [.14, -1.2]], .09, [X - .8, 3.0, Z + 1.35]);
  R.gone((x, z) => Math.hypot(x + 1.2, z - 1.9) < .5 || Math.hypot(x - 1.4, z - 2.3) < .4);
  // cauldron, broom, fence, pumpkins
  const cx = 2.15, cz = .15; R.add(lathe([[.05, .1], [.4, .18], [.58, .45], [.55, .74], [.46, .84], [.54, .92], [.48, .92], [.4, .82]], 20), 0x3b3566, [cx, 0, cz]); R.gleam(cyl(.45, .45, .04, 20), 0x7fdc8c, [cx, .84, cz]); for (const [x, z, r] of [[.1, .12, .11], [-.18, .02, .08], [.05, -.2, .09]]) R.glow(ball(r, 10, 8), 0xa8f0a0, [cx + x, .88, cz + z]); for (let i = 0; i < 3; i++) R.add(cyl(.05, .07, .2, 6), COLORS.iron, [cx + Math.cos(i * 2.1) * .36, .1, cz + Math.sin(i * 2.1) * .36]); for (let i = 0; i < 5; i++) R.add(cyl(.06, .06, .7, 7), wood[i % 2 + 1], [cx, .07, cz], [PI / 2, i * .63, 0]); R.foot(cx, cz, .6);
  R.add(tube([[1.05, .08, -.32], [.95, 1.1, -.55], [.85, 1.9, -.75]], .035, 12, 6), wood[2]); R.add(cyl(.06, .2, .5, 9), golds[0], [1.06, .24, -.3], [.15, 0, .06]); 
  const pumpkin = (x, z, k, c = 0xf08a3c) => { for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; R.add(ball(1, 10, 8), i % 2 ? c : mix(c, corals[1], .3), [x + Math.cos(a) * .15 * k, .2 * k, z + Math.sin(a) * .15 * k], [0, -a, 0], [.17 * k, .2 * k, .12 * k]); } R.add(tube([[x, .36 * k, z], [x + .02, .48 * k, z], [x + .1 * k, .54 * k, z]], .035 * k, 6, 5), 0x3a8152); R.foot(x, z, .3 * k); }; pumpkin(-2.35, .5, 1.25); pumpkin(-2.75, 1.05, .8); pumpkin(-1.95, 1.1, .65, 0xf2b63d);
  for (let i = 0; i < 7; i++) { const x = -3.4 + (i > 3 ? (i - 4) * .42 + 5.4 : i * .02), z = i > 3 ? 1.9 + (i - 4) * .05 : -.9 + i * .5, h = R.between(.7, 1), tip = i === 5 ? .35 : R.between(-.08, .08); R.add(cyl(.03, .035, h, 6), COLORS.iron, [x, h / 2, z], [0, 0, tip]); R.add(cyl(0, .075, .2, 4), COLORS.iron, [x - Math.sin(tip) * h * .5, h + .06, z], [0, 0, tip]); R.foot(x, z, .12); } R.add(block(.04, .05, 1.6, .01), COLORS.iron, [-3.37, .55, -.15]); R.add(block(.95, .05, .04, .01), COLORS.iron, [2.42, .5, 1.95]);
  for (const [x, z, s] of [[1.15, -1.2, .46], [1.65, -1.75, .36], [2.6, -1, .4], [2.95, .95, .28]]) R.rubble(x, z, s, P);
  R.ivy(170, (u, v) => { const a = 1.9 + u * 1.5, y = .1 + v * 3.2, r = rad(y) + .2; return { p: [X - lean(y) + Math.cos(a) * r, y, Z + Math.sin(a) * r], n: [Math.cos(a), 0, Math.sin(a)] }; }, { keep: (u, v) => v < .3 + u * .65 && Math.sin(u * 8 + v * 5) > -.45 }); 
  // the tablet: a spell book of stone, open on a crooked stand
  const T = -.5, D = [.55, .72, 1.05], put = tilted(T, D); R.add(cyl(.2, .34, .62, 8), P[0], [.55, .36, .95], [0, .3, .05]); R.add(cyl(.42, .5, .14, 8), P[3], [.55, .09, .95]); R.foot(.55, .95, .5);
  R.add(block(1.62, 1.12, .12, .05), plums[0], put(0, .52, -.1), [T, 0, 0]); R.add(block(.14, 1.16, .2, .03), golds[1], put(0, .52, -.1), [T, 0, 0]);
  for (const s of [-1, 1]) { R.add(slab([[0, 0], [.72, .03], [.74, 1.0], [0, .97]].map(([a, b]) => [s * a, b]), .11), 0xf6ecd6, put(0, .04, -.03), [T, 0, 0]); for (const y of [.0, 1.03]) R.add(block(.14, .14, .16, .02), golds[1], put(s * .75, y, -.08), [T, 0, 0]); [.8, .62, .44].forEach((y, i) => { const w = [.44, .36, .48][i]; for (let k = 0; k < 2; k++) R.gleam(new THREE.BoxGeometry(w / 2 - .035, .045, .02), plums[1], put(s * .37 + (k - .5) * w / 2, y, .09), [T, 0, 0]); }); }
  R.gleam(new THREE.OctahedronGeometry(.07), 0x7fdc8c, put(-.37, .22, .1), [T, 0, 0], [1, 1.2, .3]); R.gleam(cyl(.06, .06, .02, 14), golds[1], put(.37, .22, .09), [T + PI / 2, 0, 0]);
  R.add(cyl(.07, .08, .24, 10), 0xfbf3dc, [1.5, .17, 1.15]); R.glow(ball(1, 8, 8), golds[2], [1.5, .37, 1.15], [0, 0, 0], [.045, .09, .045]); R.add(cyl(.06, .07, .16, 10), 0xfbf3dc, [1.68, .13, 1.35]); R.glow(ball(1, 8, 8), golds[2], [1.68, .28, 1.35], [0, 0, 0], [.04, .08, .04]);
  R.tablet = { at: [.55, 1.15, .85], size: [1.8, 1.1, .9], stand: [.55, 2.35] };
  return R.build();
}

export const MORE = [
  { id: 'fairy', name: 'Forest Fairy', make: fairy }, { id: 'roman', name: 'Roman Temple', make: roman }, { id: 'gothic', name: 'Gothic Chapel', make: gothic },
  { id: 'shrine', name: 'Forest Shrine', make: shrine }, { id: 'pyramid', name: 'Jungle Pyramid', make: pyramid }, { id: 'witch', name: 'Witch’s Tower', make: witch },
];
