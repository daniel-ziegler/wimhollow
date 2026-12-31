// @ts-nocheck
// The grumpy old spirit on its hollow stump, in Becca's chosen design, cut into the parts that move by themselves.
// Every part is a list of shapes and the point that it turns around. Everything is as seen from the middle of the stump, looking to +z.
import { F, S2, V, PI, THREE, T, G, all, ell, cap, skin, tint, step, calm, st, rope, lids, jar, tr, brows, bags, locks, rune, books, shelf, onShelf, hollowStump, onEgg, ball, petal, turned, put, blend2, tube, bare } from './kit';
import { petal as blade } from '../../src/client/view/soft';

const h = 0.5, Y = h + 0.05, H = { at: [0, Y + 0.68, 0.06], size: [0.4, 0.37, 0.34] }, S = T.silver, ARM = [0x7b6f74, 0xb9ada4, 0xddd3c4];
const groove = p => { const a = Math.atan2(p.x, p.z); return Math.sin(a * 17 + Math.sin(p.y * 9) * 0.9); };
/** The body is a little smaller than it was drawn, and sits a little in front of the middle. */
const SIZE = 0.95, FORWARD = 0.32, sits = parts => parts.map(p => put(p, [0, Y * (1 - SIZE), FORWARD], F, SIZE)), point = ([x, y, z]) => [x * SIZE, y * SIZE + Y * (1 - SIZE), z * SIZE + FORWARD];

function still() {
  const out = [...hollowStump(h)], y1 = h + 0.5, y2 = h + 0.98, K = [T.navy, T.fall3, T.teal, T.fall2, T.plum2, T.moss, T.fall1, T.old];
  out.push(...shelf(-1.42, 1.36, y1, 0.32), ...shelf(-1.05, -0.12, y2, 0.28), ...shelf(0.2, 0.98, y2 - 0.04, 0.28));
  const low = [...books(-1.32, y1, [[K[1], 0.075, 0.33], [K[0], 0.09, 0.37], [K[3], 0.06, 0.3], [K[2], 0.085, 0.34], [K[4], 0.07, 0.31, -0.2]]), ...onShelf(-0.86, y1, rune(0), 1.15), ...onShelf(-0.68, y1, rune(3, 0.17, 0.24), 1.1), ...onShelf(-0.47, y1, jar(F, 0.085, T.glassG), 1.1), ...onShelf(-0.27, y1, tr.candle(0.16), 0.9), ...onShelf(-0.05, y1, rune(4, 0.22, 0.3), 1.1), ...books(0.1, y1, [[K[6], 0.08, 0.34], [K[2], 0.07, 0.3], [K[7], 0.06, 0.33]]), ...onShelf(0.46, y1, tr.bottle(T.glassB), 1.15), ...onShelf(0.64, y1, rune(2, 0.19, 0.27), 1.15), ...books(0.76, y1, [[K[4], 0.09, 0.36], [K[0], 0.07, 0.32], [K[3], 0.08, 0.35], [K[1], 0.07, 0.3, 0.2]]), ...onShelf(1.24, y1, tr.pot(T.teal), 0.75)];
  const high = [...onShelf(-0.96, y2, tr.spool(T.rust), 1.1), ...books(-0.88, y2, [[K[5], 0.075, 0.31], [K[6], 0.08, 0.34], [K[0], 0.065, 0.29]]), ...onShelf(-0.53, y2, rune(1), 1.1), ...onShelf(-0.33, y2, tr.cup(T.china, T.navy), 1.0), ...onShelf(-0.18, y2, tr.marble(T.fall2, 0.06), 1), ...onShelf(0.29, y2 - 0.04, rune(5, 0.2, 0.28), 1.1), ...onShelf(0.47, y2 - 0.04, tr.thimble(), 1.2), ...books(0.54, y2 - 0.04, [[K[2], 0.08, 0.33], [K[3], 0.07, 0.3], [K[1], 0.075, 0.34]]), ...onShelf(0.88, y2 - 0.04, jar(F, 0.075, T.fall2), 1.05)];
  return { stump: out, shelves: [...low, ...high] };
}
/** Branches that still grow out of the back of the stump, with yellow leaves. They reach up and to both sides, so that the shelves stay free. */
const YELLOW = [[0xc98a26, 0xffd23f, 0xfff08a], [0xb8741f, 0xf6b833, 0xffe07a], [0xc99a2c, 0xffe25c, 0xfff6ad]];
const BOUGHS = [
  [[[-0.95, 0.5, -1.2], [-1.35, 1.35, -1.6], [-1.9, 2.0, -1.65], [-2.45, 2.35, -1.45]], 0.13], [[[-1.35, 1.35, -1.6], [-1.3, 1.95, -1.8], [-1.05, 2.55, -1.85]], 0.08], [[[-1.8, 1.9, -1.65], [-2.2, 1.85, -1.3], [-2.55, 1.65, -0.95]], 0.06],
  [[[0.85, 0.5, -1.25], [1.2, 1.4, -1.65], [1.65, 2.15, -1.75], [1.95, 2.85, -1.7]], 0.14], [[[1.25, 1.5, -1.65], [1.85, 1.75, -1.5], [2.45, 1.85, -1.2]], 0.085], [[[1.5, 1.95, -1.75], [1.05, 2.45, -1.9], [0.55, 2.7, -1.95]], 0.07],
  [[[-0.1, 0.6, -1.5], [-0.15, 1.7, -1.9], [-0.35, 2.35, -2.0], [-0.3, 2.95, -2.0]], 0.09],
];
/** How many leaves each branch has: broad ones, which Becca picked out of six kinds. */
const LEAVES = [7, 4, 4, 7, 5, 5, 6], RIB = [0xb8741f, 0xeeae30, 0xffdc74], STEM = [0x9a6420, 0xd99a34, 0xf2c263];
const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** One half is a little darker, and a rib runs up to near the tip. */
const broad = (tones, long) => st(blade({ long, wide: long * 0.62, thick: 0.03, bend: -0.55, cup: 0.16, belly: 0.4, tip: 1.7, rows: 12, sides: 8 }), tones, F, F, [1, 1, 1], c => {
  if (c.p.x > 0) { c.main.multiplyScalar(0.955); c.pale.multiplyScalar(0.97); }
  if (Math.abs(c.p.x) < 0.018 + long * 0.0075 && c.p.y < long * 0.86) tint(c, RIB, 0.8);
});
/** The turn of a leaf whose tip points along `to` and whose face looks to `face`. */
function facing(to, face) {
  const y = to.clone(), n = new V(...face), z = n.addScaledVector(y, -n.dot(y)).normalize(), e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V().crossVectors(y, z), y, z));
  return [e.x, e.y, e.z];
}
function boughs() {
  const out = [];
  BOUGHS.forEach(([points, thick], k) => {
    out.push(st(tube(points, t => thick * (1 - 0.72 * t), 16, 9), T.bark));
    const line = new THREE.CatmullRomCurve3(points.map(p => new V(...p))), n = LEAVES[k];
    for (let i = 0; i < n; i++) {
      // They grow to both sides and look up at the camera, because leaves that lie flat show only their edges from there.
      const t = 0.4 + 0.6 * i / (n - 1), p = line.getPoint(t), along = line.getTangent(t), q = k * 31 + i, last = i === n - 1, side = last ? 0 : (i + k) % 2 ? 0.9 : -0.9;
      const to = new V(-along.y, along.x, 0).normalize().multiplyScalar(side).addScaledVector(along, last ? 1 : 0.55).add(new V((rnd(q) - 0.5) * 0.5, -0.25 + (rnd(q + 7) - 0.5) * 0.5, 0.35 + 0.3 * rnd(q + 3))).normalize();
      if (Math.abs(p.x) < 1.45) { to.y = Math.max(to.y, 0.35); to.z = Math.min(to.z, 0.1); to.normalize(); } // so that none pokes through the wall
      const long = 0.82 * (0.9 + 0.2 * rnd(q + 11)) * (0.86 + 0.14 * (1 - t)), b = p.clone().addScaledVector(to, 0.08);
      out.push(st(tube([p.toArray(), [(p.x + b.x) / 2, (p.y + b.y) / 2 + 0.03, (p.z + b.z) / 2], b.toArray()], () => 0.018, 4, 5), STEM));
      out.push(put(broad(YELLOW[(i + k * 2) % 3], long), [b.x, b.y, b.z + 0.03 * (i % 4)], facing(to, [(rnd(q + 5) - 0.5) * 0.7, 0.7 + 0.3 * rnd(q + 9), 0.7])));
    }
  });
  return out;
}
/** Its trunk and its legs, without head and arms. */
function body() {
  const f = all(0.14, ell([0, Y + 0.32, -0.03], [0.53, 0.4, 0.42]), ell([0, Y + 0.56, 0], [0.36, 0.2, 0.3]), ...S2.map(s => ell([s * 0.33, Y + 0.12, 0.36], [0.19, 0.13, 0.24])));
  return sits([skin(p => Math.max(f(p) + groove(p) * 0.006 * step(0.72, 0.5, Math.hypot(p.x, p.z)), Y - 0.02 - p.y), [-0.75, Y - 0.06, -0.6], [0.75, Y + 0.95, 0.75], 0.02, S, c => { if (groove(c.p) > 0.62) tint(c, T.silver2, 0.8); })]);
}
function head() {
  const f = all(0.16, ell(H.at, H.size), ell([0, Y + 0.98, 0], [0.24, 0.2, 0.2]));
  const out = [calm(skin(p => f(p) + groove(p) * 0.006, [-0.6, Y + 0.2, -0.5], [0.6, Y + 1.3, 0.6], 0.0175, S, c => { const { x, y, z } = c.p, face = Math.hypot(x / 0.3, (y - H.at[1] - 0.02) / 0.23); if (groove(c.p) > 0.62 && !(z > 0 && face < 1.1)) tint(c, T.silver2, 0.8); if (z > 0.1) tint(c, [0x8d7f7c, 0xc9bcae, 0xe6dccb], 0.75 * (1 - step(0.8, 1.15, face))); tint(c, T.moss, 0.85 * step(0.5, 0.62, 1.3 * step(Y + 0.84 + 0.07 * Math.sin(x * 21 + 1) + 0.05 * Math.sin(x * 47), Y + 1.02 + 0.07 * Math.sin(x * 21 + 1), y))); }), H.at, 0.42)];
  // Small stone antlers, chipped and thick.
  const A = s => [[[0.15, 1.02, -0.02], [0.34, 1.24, 0], 0.085, 0.072], [[0.34, 1.24, 0], [0.6, 1.34, 0.05], 0.072, 0.058], [[0.6, 1.34, 0.05], [0.88, 1.52, 0.1], 0.058, 0.034], [[0.34, 1.24, 0], [0.33, 1.5, -0.02], 0.06, 0.036], [[0.6, 1.34, 0.05], [0.66, 1.62, 0.02], 0.05, 0.03], [[0.64, 1.35, 0.06], [0.92, 1.3, 0.2], 0.046, 0.03]].map(([a, b, r, q]) => cap([s * a[0], Y + a[1], a[2]], [s * b[0], Y + b[1], b[2]], r, q));
  for (const s of S2) out.push(skin(p => { const g = all(0.05, ...A(s))(p); return g + 0.006 * Math.sin(p.x * 26 + 1) * Math.sin(p.y * 23 + p.z * 9); }, [s < 0 ? -1.02 : 0.02, Y + 0.9, -0.16], [s < 0 ? -0.02 : 1.02, Y + 1.72, 0.3], 0.0165, S, c => { tint(c, ARM, 0.5); if (Math.sin(c.p.x * 13 + c.p.y * 17) > 0.75) tint(c, T.silver2, 0.55); if (c.p.y < Y + 1.24 && c.n.y > 0.2) tint(c, T.moss, 0.7); }));
  out.push(...bags(H, 0.155, -0.012, 0.05, 0x9c8d86), ...onEgg(H, 0, -0.045, 0.03, [st(ball(22, 16), [0x8f7a76, 0xc7ada0, 0xe6d2c0], F, F, [0.088, 0.078, 0.095])]));
  const B = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 9 - j; i++) { const k = i - (8 - j) / 2; if (Math.abs(k) > 3.2) continue; B.push([k * 0.068, H.at[1] - 0.17 - j * 0.035 + Math.abs(k) * 0.024, 0.34 + j * 0.03 - Math.abs(k) * 0.018, 0.6 - Math.abs(k) * 0.1 - (3 - j) * 0.05 + 0.03 * Math.sin(i * 5), k * 0.045, 0.34 - j * 0.03]); }
  out.push(...locks(B, [T.lichen, T.lichen, T.lichen2], 0.07)); for (const s of S2) out.push(st(petal(16, 12), T.lichen, [s * 0.015, H.at[1] - 0.125, 0.44], [0.15, 0, -s * 1.95], [0.07, 0.34, 0.055]));
  return sits(out);
}
/** Its eyes: shut, half shut as it always looks, and wide open. */
const eyes = up => sits(lids(H, 0.155, 0.06, 0.105, 0.115, { up, tilt: up > 0.8 ? 0.04 : -0.07, skin: 0xb8aa9e, line: 0x6d5d5c }));
/** Both arms, from the shoulder over the elbow to the hand. */
function arms(elbow, hold, wide) {
  const one = s => all(0.07, cap([s * 0.38, Y + 0.5, 0.03], [s * elbow[0], Y + elbow[1], elbow[2]], 0.14, 0.12), cap([s * elbow[0], Y + elbow[1], elbow[2]], [s * hold[0], Y + hold[1], hold[2]], 0.12, 0.12), ell([s * hold[0], Y + hold[1], hold[2] + 0.04], [0.13, 0.115, 0.13]));
  return sits(S2.map(s => {
    const arm = one(s), [x, y, z] = [s * hold[0], Y + hold[1], hold[2]], bits = wide ? [-1, 0, 1].map(k => ell([x + k * 0.083, y - 0.045, z + 0.155 - Math.abs(k) * 0.015], [0.05, 0.06, 0.07])) : [-1, 0, 1].map(k => ell([x - s * 0.09, y + 0.05 + k * 0.07, z + 0.1], [0.07, 0.045, 0.06]));
    const f = p => { let d = arm(p); for (const g of bits) d = blend2(d, g(p), 0.022); return d; }, lo = s < 0 ? -0.85 : 0.05, hi = s < 0 ? -0.05 : 0.85;
    return skin(f, [lo, Y + 0.05, -0.2], [hi, Y + 0.8, 0.98], 0.0175, S, c => { tint(c, ARM, 0.6); if (s < 0 && c.n.y > 0.55 && Math.sin(c.p.x * 19 + c.p.z * 13) > 0.25 && c.p.y > Y + 0.4) tint(c, T.moss, 0.85); });
  }));
}
/** What hangs from the antlers: where from, how long the string is, what it is, how big, and how far below the string it begins. */
const HANGS = [
  [-0.9, 1.29, 0.2, 0.17, tr.bell(T.gold, 0.095), 1.05, 0.2], [-0.6, 1.3, 0.09, 0.13, tr.marble(T.glassB, 0.075), 1, 0.15], [-0.78, 1.42, 0.09, 0.3, tr.key(T.copper, 0.2), 1, 0.07, [PI / 2, 0, 0]],
  [0.9, 1.29, 0.2, 0.14, tr.watch(), 0.85, 0.17, [PI / 2, 0, 0]], [0.6, 1.3, 0.09, 0.14, tr.shell(T.rose), 0.72, 0.17], [0.76, 1.42, 0.09, 0.36, tr.gem([0x3e7f86, 0x74cdbb, 0xcdf6dc], 0.05), 1, 0.12],
];
const hang = ([x, y, z, long, parts, size, drop, turn = F]) => sits([rope([[x, Y + y, z], [x + 0.003, Y + y - long / 2, z], [x, Y + y - long, z]], 0.0085, T.leather), ...G(parts, [x, Y + y - long - drop, z], turn, size)]);
/** The bowl, at 0: hollow, so that the soup can sink in it. */
const bowl = () => [st(turned([[0, 0], [0.09, 0], [0.1, 0.02], [0.19, 0.09], [0.215, 0.17], [0.2, 0.175], [0.18, 0.12], [0.11, 0.055], [0, 0.04]], 30, 34), T.copper, F, F, [1, 1, 1], c => { if (c.p.y > 0.12 && Math.hypot(c.p.x, c.p.z) > 0.19) tint(c, T.old, 0.85); })];
const SOUP = [0x9a3f52, 0xe07c6d, 0xf8b89a];
/** The soup in it, 1 wide and at 0, and what runs over the rim, from 0 at the rim: up from the soup and down into the mouth. */
const soup = () => [st(new THREE.CylinderGeometry(1, 1, 0.012, 30), SOUP)];
const pour = () => [st(tube([[0, -0.05, 0.12], [0, -0.012, 0.05], [0, 0.012, 0], [0, 0.0, -0.03], [0, -0.035, -0.05]], () => 0.022, 14, 10), SOUP, F, F, [2.3, 1, 1])];
/** Its open mouth, at 0. It only shows while it drinks: otherwise its beard covers it. */
const mouth = () => [st(ball(24, 16), [0x8f7a76, 0xc7ada0, 0xe6d2c0], [0, 0, 0], F, [0.115, 0.09, 0.05]), bare(st(ball(22, 14), [0x3f2430, 0x532e3a, 0x6b3b45], [0, 0.004, 0.02], F, [0.092, 0.068, 0.045]))];
/** One of the letters that rise while it sleeps. */
const z = () => [st(tube([[-0.5, 0.5, 0], [-0.5, 0.5, 0], [0.5, 0.5, 0], [0.5, 0.5, 0], [-0.5, -0.5, 0], [-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, -0.5, 0]], () => 0.12, 60, 9), [0xb9c4dc, 0xeef2fa, 0xffffff])];

export function parts() {
  const { stump, shelves } = still(), neck = point([0, Y + 0.48, 0.02]), out = {
    stump: { shapes: stump, most: 9000 }, shelves: { shapes: shelves, most: 14000 }, boughs: { shapes: boughs(), at: [0, 0.4, -1.2], most: 11000 },
    body: { shapes: body(), at: [0, Y, FORWARD], most: 4500 }, head: { shapes: head(), at: neck, most: 14000 },
    shut: { shapes: eyes(0.9), at: neck, most: 1400 }, half: { shapes: eyes(0.36), at: neck, most: 1400 }, wide: { shapes: eyes(0.03), at: neck, most: 1400 },
    brows: { shapes: sits(brows(H, 0.17, 0.185, 0.25, 0.056, 0.13, T.lichen)), at: neck, most: 1200 },
    rests: { shapes: arms([0.6, 0.32, 0.2], [0.43, 0.3, 0.5], true), at: point([0, Y + 0.45, 0.05]), most: 3600 }, lifts: { shapes: arms([0.62, 0.3, 0.32], [0.27, 0.45, 0.6], false), at: point([0, Y + 0.45, 0.05]), most: 3600 },
    bowl: { shapes: bowl(), at: F, most: 1400 }, soup: { shapes: soup(), at: F, most: 200 }, pour: { shapes: pour(), at: F, most: 300 }, mouth: { shapes: mouth(), at: F, most: 600 }, z: { shapes: z(), at: F, most: 500 },
  };
  HANGS.forEach((of, i) => { out[`hang${i}`] = { shapes: hang(of), at: point([of[0], Y + of[1], of[2]]), most: 1200 }; });
  return out;
}
