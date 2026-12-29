// @ts-nocheck
import * as K from './kit';
const { THREE, S, M, P, Bx, Ball, Ring, Turn, Rope, Leaf, Pad, stones, tiles, move, range, rnd, T, times, toward, tint, put, PI, O, S2, jar, book, mug, fireShapes, hipped, bare, board, warp } = K;
const RED = [0xa8384a, 0xe85c48, 0xf98a64];
const patches = (cols, size, x0 = 0, z0 = 0) => c => { const i = Math.floor((c.p.x + 9 + x0) / size), k = Math.floor((c.p.z + 9 + z0) / size), t = cols[(i * 2 + k * 3 + (i * k) % 2) % cols.length]; const fx = ((c.p.x + 9 + x0) / size) % 1, fz = ((c.p.z + 9 + z0) / size) % 1; tint(c, t, 1); if (Math.min(fx, fz, 1 - fx, 1 - fz) < 0.05) times(c, 0.84); };
export default {
  bed: { name: 'Tile-Roof Bed', note: 'A little cottage roof keeps the pillow dry.', wide: 2.9, y: 0.75, make: () => {
    const out = [], w = 1.2, l = 1.9;
    for (const s of S2) { out.push(P(1.62, 0.12, 0.12, [s * w / 2, 0.81, -l / 2 + 0.06], T.bark, [0, 0, PI / 2]), P(0.62, 0.13, 0.13, [s * w / 2, 0.31, l / 2 - 0.06], T.bark, [0, 0, PI / 2]), P(1.0, 0.1, 0.1, [s * w / 2, 1.1, -l / 2 + 0.52], T.bark, [0, 0, PI / 2]), Ball(0.075, T.wood, [s * w / 2, 0.66, l / 2 - 0.06]), P(l - 0.1, 0.2, 0.08, [s * w / 2, 0.32, 0], T.wood, [0, PI / 2, 0]), P(0.52, 0.08, 0.08, [s * w / 2, 1.55, -l / 2 + 0.28], T.bark, [0, PI / 2, 0]), P(0.35, 0.09, 0.09, [s * w / 2, 0.45, -l / 2 + 0.52], T.bark, [0, 0, PI / 2])); }
    range(5).forEach(i => out.push(P(0.95, 0.21, 0.05, [-0.43 + i * 0.215, 0.82, -l / 2 + 0.06], T.wood, [0, 0, PI / 2], i * 0.23)));
    out.push(P(w, 0.12, 0.09, [0, 0.52, l / 2 - 0.06], T.wood), P(w, 0.16, 0.07, [0, 0.3, l / 2 - 0.06], T.wood), P(w, 0.09, 0.09, [0, 1.3, -l / 2 + 0.06], T.bark));
    out.push(Pad(w - 0.12, 0.24, l - 0.2, T.cream, [0, 0.42, 0.0], O, { r: 0.09 }), Pad(0.8, 0.17, 0.4, T.white, [0, 0.61, -l / 2 + 0.38], [0.18, 0, 0], { puff: 0.5 }));
    out.push(Pad(w + 0.02, 0.34, 1.12, T.cream, [0, 0.47, 0.27], O, { r: 0.12, puff: 0.12, n: 90, f: v => { v.y += 0.012 * Math.sin(v.x * 14 + v.z * 5); } }, patches([T.teal, T.cream, RED, T.butter, T.cream, T.blue], 0.224, 0.0, 0.0)), Pad(w + 0.04, 0.1, 0.2, T.cream, [0, 0.62, -0.26], O, { r: 0.05 }));
    // The roof: two slopes that meet over the pillow.
    const slope = tiles(0.78, 0.5, RED, [0, 0, 0], 0.62), half = s => move(slope.map(g => g.clone()), [0, 1.95, 0], [0, s * PI / 2, 0]).map(g => put(g, [0, 0, -l / 2 + 0.29]));
    const under = s => put(P(0.62, 0.05, 0.74, O, T.bark), [s * 0.3, 1.76, -l / 2 + 0.29], [0, 0, -s * 0.62]);
    out.push(...[1, -1].flatMap(s => [...tilesSide(s, l), under(s)]), ...range(6).map(i => S(new THREE.CylinderGeometry(0.065, 0.075, 0.15, 18), RED, [0, 1.98, -l / 2 - 0.05 + i * 0.137], [PI / 2, 0, 0])));
    out.push(...[1].map(() => S(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.5, 0], [0.5, 0], [0, 0.36]].map(p => new THREE.Vector2(...p))), { depth: 0.04, bevelEnabled: false }), T.wood, [0, 1.56, -l / 2 + 0.55])), Ring(0.07, 0.02, T.bark, [0, 1.7, -l / 2 + 0.6]));
    return { out };
  } },
  seat: { name: 'Window Chair', note: 'Its back is a cottage window, with a red cushion.', wide: 1.35, y: 0.5, make: () => {
    const out = [], q = 0.25;
    for (const x of S2) for (const z of S2) out.push(P(z < 0 ? 1.06 : 0.4, 0.075, 0.075, [x * q, z < 0 ? 0.53 : 0.2, z * q], T.bark, [0, 0, PI / 2]));
    out.push(P(0.62, 0.07, 0.6, [0, 0.42, 0.01], T.wood), P(0.5, 0.05, 0.05, [0, 0.2, q], T.bark), P(0.5, 0.05, 0.05, [-q, 0.16, 0], T.bark, [0, PI / 2, 0]), P(0.5, 0.05, 0.05, [q, 0.16, 0], T.bark, [0, PI / 2, 0]));
    out.push(P(0.66, 0.11, 0.1, [0, 1.06, -q], T.wood), P(0.5, 0.06, 0.06, [0, 0.62, -q], T.wood), Bx(0.045, 0.42, 0.045, [0, 0.82, -q], T.teal), Bx(0.46, 0.045, 0.045, [0, 0.82, -q], T.teal));
    out.push(Pad(0.54, 0.13, 0.52, RED, [0, 0.51, 0.02], O, { puff: 0.35 }, c => { if (Math.abs(c.p.y) < 0.012) tint(c, T.butter, 0.8); }));
    return { out };
  } },
  table: { name: 'Stone-Foot Table', note: 'Oak planks on two stacks of the same stones as the walls.', wide: 1.95, y: 0.4, make: () => {
    const out = [];
    for (const s of S2) out.push(...stones(0.26, 0.5, 0.56, [s * 0.44, 0, 0], { rows: 3, each: 0.3, seed: s + 4 }));
    range(4).forEach(i => out.push(P(1.44 + 0.05 * rnd(i), 0.09, 0.2, [0.01 * i, 0.55, -0.315 + i * 0.21], T.wood, O, i * 0.27)));
    for (const s of S2) out.push(P(0.84, 0.05, 0.12, [s * 0.44, 0.51, 0], T.bark, [0, PI / 2, 0]));
    return { out };
  } },
  store: { name: 'Little-Door Dresser', note: 'The cottage’s teal door, twice, with shelves for jugs on top.', wide: 2.1, y: 0.8, make: () => {
    const out = [], w = 1.16;
    out.push(...stones(w + 0.06, 0.16, 0.5, [0, 0, 0], { rows: 1, each: 0.32, seed: 9 }), Bx(w, 0.62, 0.42, [0, 0.47, 0], T.bark), P(w + 0.12, 0.07, 0.54, [0, 0.815, 0.01], T.wood), Bx(w, 0.8, 0.04, [0, 1.22, -0.2], T.bark));
    for (const s of S2) { const x = s * 0.275; out.push(Bx(0.5, 0.56, 0.03, [x, 0.47, 0.215], T.bark), ...range(3).map(i => P(0.5, 0.135, 0.035, [x - 0.14 + i * 0.14, 0.47, 0.235], T.teal, [0, 0, PI / 2], i * 0.31)), Bx(0.42, 0.055, 0.02, [x, 0.3, 0.262], [0x1a4656, 0x2f7f83, 0x59b3a4]), Bx(0.42, 0.055, 0.02, [x, 0.64, 0.262], [0x1a4656, 0x2f7f83, 0x59b3a4]), Ball(0.028, T.gold, [s * 0.09, 0.47, 0.28])); out.push(P(0.86, 0.07, 0.26, [s * (w / 2 - 0.03), 1.25, -0.09], T.wood, [0, 0, PI / 2])); }
    out.push(P(w, 0.05, 0.25, [0, 1.2, -0.09], T.wood), P(w + 0.16, 0.08, 0.34, [0, 1.69, -0.07], T.wood), ...tiles(w + 0.16, 0.3, RED, [0, 1.79, -0.2], 0.42, 5));
    out.push(...jar([-0.38, 0.85, 0.02], 0.09, T.blue), ...jar([-0.16, 0.85, -0.05], 0.075, T.cream), Turn([[0, 0], [0.07, 0], [0.1, 0.08], [0.06, 0.18], [0.075, 0.24], [0.055, 0.24], [0, 0.18]], RED, [0.12, 0.85, 0]), S(new THREE.TorusGeometry(0.055, 0.014, 8, 18), RED, [0.22, 0.98, 0]), ...book([0.34, 0.85, -0.04], 0.24, T.teal), ...book([0.41, 0.85, -0.04], 0.2, RED), ...book([0.47, 0.85, -0.04], 0.25, T.butter, O, 0.045));
    range(3).forEach(i => out.push(S(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 32), [T.cream, T.blue, T.cream][i], [-0.34 + i * 0.33, 1.36, -0.13], [PI / 2 - 0.14, 0, 0]), bare(Ring(0.085, 0.009, [RED, T.cream, T.teal][i], [-0.34 + i * 0.33, 1.361, -0.116], [-0.14, 0, 0]))));
    return { out };
  } },
  light: { name: 'Chimney Lamp', note: 'A small stone chimney with a candle in its window.', wide: 1.6, y: 0.65, make: () => {
    const out = [...stones(0.44, 0.2, 0.44, O, { rows: 1, each: 0.22, seed: 3 }), ...stones(0.34, 0.5, 0.34, [0, 0.2, 0], { rows: 3, each: 0.2, seed: 6 })];
    for (const x of S2) for (const z of S2) out.push(P(0.36, 0.06, 0.06, [x * 0.14, 0.88, z * 0.14], T.bark, [0, 0, PI / 2]));
    out.push(Bx(0.42, 0.06, 0.42, [0, 1.08, 0], T.stone), Bx(0.4, 0.05, 0.4, [0, 0.71, 0], T.stone)); out.push(...hipped(0.58, 0.3, RED, [0, 1.11, 0]), Bx(0.12, 0.14, 0.12, [0.0, 1.42, 0], T.stone), Bx(0.16, 0.04, 0.16, [0, 1.5, 0], T.stone));
    const glow = [bare(Bx(0.27, 0.32, 0.27, [0, 0.89, 0], [0xf0a040, 0xffcf6c, 0xffe9a4])), ...[0, PI / 2].flatMap(a => move([bare(Turn([[0, 0], [0.04, 0.03], [0.045, 0.08], [0.02, 0.15], [0, 0.19]], [0xfff0b0, 0xfffbe0, 0xffffff], [0, 0.8, 0.145], O, [1, 1, 0.12]))], O, [0, a, 0]))];
    return { out, glow, lights: [{ p: [0, 0.9, 0.35], c: 0xffb04a, r: 2.3, k: 0.9 }, { p: [0, 0.9, 0], c: 0xffa040, r: 0.1, k: 0, halo: 0.75, glow: 0.35 }] };
  } },
  rug: { name: 'Braided Rug', note: 'Plaits in cream, red and teal, wound into an oval.', wide: 2.5, y: 0, make: () => ({ out: range(9).map(i => { const R = 0.09 + i * 0.09, t = [RED, T.cream, T.teal, T.cream, RED, T.butter, T.teal, T.cream, RED][i]; return M(new THREE.TorusGeometry(R, 0.05, 6, 120), t, [0, 0.018, 0], [PI / 2, 0, 0], [1.28, 1, 0.55], c => { const a = Math.atan2(c.p.y, c.p.x); times(c, 0.86 + 0.18 * (Math.sin(a * Math.round(R * 90) + Math.hypot(c.p.x, c.p.y) * 60) > 0 ? 1 : 0)); }); }).concat([M(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 20), T.cream, [0, 0.02, 0], O, [1.3, 1, 1])]) }) },
  deco: { name: 'Cottage Clock', note: 'A wall clock shaped like the house. The bird comes out on the hour.', wide: 1.2, y: 0.05, wall: true, at: [2.68, 1.4, -2.48], alone: true, make: () => {
    const out = [Bx(0.44, 0.42, 0.18, [0, 0, 0], T.wood), ...stones(0.46, 0.12, 0.2, [0, -0.27, 0], { rows: 1, each: 0.12, seed: 2 }), S(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.22, 0], [0.22, 0], [0, 0.2]].map(p => new THREE.Vector2(...p))), { depth: 0.18, bevelEnabled: false }), T.wood, [0, 0.2, -0.09])];
    for (const s of S2) out.push(...move(tiles(0.32, 0.36, RED, O, 0.74, s + 3), [0, 0.44, 0.0], [0, s * PI / 2, 0]));
    out.push(S(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 36), T.cream, [0, 0.0, 0.1], [PI / 2, 0, 0]), Ring(0.15, 0.018, T.gold, [0, 0, 0.115]), bare(Rope([[0, 0, 0.12], [0.0, 0.1, 0.12]], 0.008, T.iron, 3, 6)), bare(Rope([[0, 0, 0.12], [0.06, 0.035, 0.12]], 0.01, T.iron, 3, 6)), Bx(0.1, 0.1, 0.02, [0, 0.26, 0.1], T.teal), Ball(0.035, T.blue, [0, 0.255, 0.14]), S(new THREE.ConeGeometry(0.012, 0.035, 10), T.gold, [0, 0.255, 0.187], [PI / 2, 0, 0]));
    range(12).forEach(i => out.push(bare(Ball(0.0075, T.iron, [Math.sin(i * PI / 6) * 0.122, Math.cos(i * PI / 6) * 0.122, 0.116]))));
    for (const s of S2) out.push(Rope([[s * 0.09, -0.3, 0], [s * 0.09, -0.52 - s * 0.07, 0]], 0.006, T.gold, 3, 5), Turn([[0, 0], [0.028, 0.02], [0.035, 0.08], [0.016, 0.14], [0, 0.15]], T.bronze, [s * 0.09, -0.65 - s * 0.07, 0]));
    return { out };
  } },
  special: { name: 'Family Hearth', note: 'The heart of the house. A pot hangs ready for soup.', wide: 2.3, y: 0.85, make: () => {
    const out = [];
    for (const s of S2) out.push(...stones(0.26, 0.76, 0.5, [s * 0.5, 0, 0], { rows: 4, each: 0.26, seed: s * 3 + 5 }));
    out.push(...stones(1.26, 0.2, 0.5, [0, 0.76, 0], { rows: 1, each: 0.3, seed: 12 }), Bx(0.76, 0.76, 0.06, [0, 0.38, -0.2], [0x2c2440, 0x463a55, 0x5a4a62]), Bx(1.5, 0.07, 0.86, [0, 0.03, 0.16], T.stone), P(1.44, 0.1, 0.6, [0, 1.01, 0.02], T.bark), ...stones(0.8, 0.42, 0.36, [0, 1.06, -0.05], { rows: 2, each: 0.3, seed: 7 }), ...stones(0.6, 0.42, 0.3, [0, 1.48, -0.05], { rows: 2, each: 0.3, seed: 8 }), Bx(0.72, 0.07, 0.42, [0, 1.93, -0.05], T.stone));
    out.push(...[[-0.13, 0], [0.13, 0.03], [0, 0.08]].map(([x, z], i) => put(S(new THREE.CapsuleGeometry(0.05, 0.36, 6, 14), T.dark), [x, 0.12 + i * 0.03, z + 0.05], [0, 0.5 - i * 0.5, PI / 2])));
    // The pot, a bar for it, and what stands on the mantel.
    out.push(Rope([[-0.36, 0.7, 0.12], [0, 0.72, 0.12], [0.36, 0.7, 0.12]], 0.016, T.iron), Rope([[0, 0.72, 0.12], [0, 0.6, 0.12]], 0.01, T.iron, 3, 6), Turn([[0, 0], [0.1, 0.01], [0.14, 0.07], [0.115, 0.15], [0.13, 0.17], [0, 0.165]], T.iron, [0, 0.42, 0.12]), S(new THREE.TorusGeometry(0.1, 0.009, 6, 20, PI), T.iron, [0, 0.57, 0.12]));
    out.push(...jar([-0.55, 1.06, 0.1], 0.065, T.teal), Turn([[0, 0], [0.07, 0], [0.07, 0.02], [0.03, 0.03], [0.03, 0.15], [0, 0.15]], T.cream, [0.55, 1.06, 0.12]), ...book([0.5, 1.06, -0.1], 0.2, RED), Turn([[0, 0], [0.06, 0], [0.075, 0.06], [0.045, 0.12], [0.055, 0.14], [0, 0.13]], RED, [-0.5, 1.06, -0.1]), ...range(3).map(i => Leaf(0.2, 0.07, [-0.5, 1.18, -0.1], [0.3, i * 2.1 + 0.4, 0.1])));
    return { out, glow: [...fireShapes([0, 0.14, 0.1], 0.72), bare(Turn([[0, 0], [0.012, 0.02], [0, 0.06]], T.flame, [0.55, 1.21, 0.12]))], lights: [{ p: [0, 0.35, 0.5], c: 0xff9a40, r: 2.6, k: 1.25 }, { p: [0, 0.32, 0.1], c: 0xff7a28, r: 0.1, k: 0, halo: 0.75, glow: 0.4 }] };
  } },
};
function tilesSide(s, l) { return move(tiles(0.74, 0.56, RED, [0, 1.95, 0.0], 0.62, s + 2), O, [0, s * PI / 2, 0]).map(g => put(g, [0, 0, -l / 2 + 0.29])); }
