// @ts-nocheck
// The Mender: an old snail whose shell is a ball of yarn. Cut into the parts that move by themselves, and her broken statue, her lost yarn and the ball of yarn that gives light.
// Everything stands at 0 on the ground and looks to +z. Her shell winds into a coil on her right side (-x), which the camera sees.
import { F, S2, V, PI, THREE, all, ell, cap, skin, tint, step, calm, st, rope, onEgg, ball, petal, tube, put, blend2, bare, curve } from '../stump-spirit/kit';
import { eye, MARK, spot } from '../../src/client/view/face';
import { rings } from '../../src/client/view/soft';

export const TONE = {
  skin: [0x8f83ba, 0xcdc2e6, 0xece4f8], belly: [0xa193c4, 0xdcd2ee, 0xf6f0fc], hair: [0x8b92a8, 0xd3dae0, 0xf6f8f6], hair2: [0x7e869e, 0xbcc6d0, 0xe4eaec],
  cream: [0xb08a6c, 0xf1dfbb, 0xfff6dc], rose: [0xa35a62, 0xe59a95, 0xf9c8ba], deep: [0x8a5f55, 0xb98a72, 0xcfa488], glow: [0xe0a35a, 0xffe08a, 0xfff8cf],
  teal: [0x24606a, 0x3f9c98, 0x7cc7b6], teal2: [0x1e525e, 0x338683, 0x62b0a4], steel: [0x586079, 0x9ba7ba, 0xe4eaf0], cloth: [0xb49a68, 0xf0dfae, 0xfff4d4], patch: [0x7d6f92, 0xb3a5c4, 0xd4c9de],
  stone: [0x8a8078, 0xcdc3b0, 0xeee6d2], stone2: [0x766c68, 0xaea494, 0xcfc6b2], moss: [0x55793f, 0x8bb155, 0xb5d074], crack: [0x5d544f, 0x6d635c, 0x7c7168],
};
const T = TONE, unit = a => new V(...a).normalize(), rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A ball wound out of strands. Each winding goes around `axis`, `many` strands side by side, the first one `from` strands off the middle, and lies on top of those before it. Strands that another winding covers are left out. */
export function wound(at, R, thick, windings, { around = 56, sides = 6, low = -Infinity } = {}) {
  const list = windings.map(([axis, from, many, tones, layer], i) => ({ n: unit(axis), from, many, tones, r: R + (layer ?? i) * thick * 0.55 })), wide = thick * 0.94, out = [];
  const covers = (w, p) => { const d = p.dot(w.n) / (thick * 2 * 0.97); return d > w.from + 0.25 && d < w.from + w.many - 1.25; };
  list.forEach((w, i) => {
    const u = new V(0.31, 0.9, 0.27).cross(w.n).normalize(), v = w.n.clone().cross(u);
    for (let k = 0; k < w.many; k++) {
      const s = (w.from + k) * thick * 2 * 0.97, r2 = w.r * w.r - s * s; if (r2 < thick * thick * 4) continue;
      const r = Math.sqrt(r2), tone = w.tones[k % w.tones.length], g = new THREE.TorusGeometry(r, wide, sides, around), m = new THREE.Matrix4().makeBasis(u, v, w.n).setPosition(w.n.clone().multiplyScalar(s));
      // A strand isn't quite round: it lies a little flat on the ball.
      g.applyMatrix4(m);
      const p = g.getAttribute('position'), idx = g.index.array, keep = [], c = new V(), e = new V();
      for (let q = 0; q < idx.length; q += 3) {
        c.set(0, 0, 0); for (let h = 0; h < 3; h++) c.add(e.fromBufferAttribute(p, idx[q + h])); c.divideScalar(3);
        if (c.y < low || c.length() < w.r - wide * 0.3 || list.some((o, j) => j > i && covers(o, c))) continue;
        keep.push(idx[q], idx[q + 1], idx[q + 2]);
      }
      if (!keep.length) continue;
      g.setIndex(keep);
      out.push(st(g, tone, at));
    }
  });
  return [st(ball(40, 26), T.deep, at, F, [R * 0.985, R * 0.985, R * 0.985]), ...out];
}
/** A thick rope of yarn that winds into the coil of a snail, as if more yarn was wrapped around it. It faces -x. */
export function coil(at, R, { turns = 2.3, thick = 0.165, rows = 300, sides = 12 } = {}) {
  const spot = t => { const a = 2.3 + turns * 2 * PI * t, r = R * (0.05 + 0.95 * t ** 0.9), x = -0.4 * Math.sqrt(Math.max(0, 1 - 0.94 * (r / R) ** 2)); return new V(x, Math.sin(a) * r, Math.cos(a) * r); };
  let long = 0; for (let i = 1; i <= 200; i++) long += spot(i / 200).distanceTo(spot((i - 1) / 200));
  const wraps = Math.round(long / 0.088), w = t => thick * (0.62 + 0.38 * t) * Math.min(1, 0.55 + t * 12) * Math.sqrt(Math.min(1, (1 - t) * 14)), ridge = t => Math.abs(Math.sin(PI * wraps * t));
  const g = rings(rows, sides, (t, a) => {
    const along = spot(Math.min(1, t + 1e-3)).sub(spot(Math.max(0, t - 1e-3))).normalize(), out = new V(-1, 0, 0).addScaledVector(along, along.x).normalize(), over = along.clone().cross(out), k = t === 0 ? 0 : w(t) * (0.94 + 0.08 * ridge(t));
    return spot(t).addScaledVector(out, Math.cos(a) * k).addScaledVector(over, Math.sin(a) * k);
  }, (t, a) => new V(t, 0, 0));
  return [st(g, T.cream, at, F, [1, 1, 1], c => {
    const t = c.l.x; if (Math.floor(wraps * t) % 7 > 4) tint(c, T.rose, 0.8);
    if (ridge(t) < 0.34) { c.main.lerp(c.deep, 0.42); c.pale.lerp(c.deep, 0.34); }
    tint(c, T.glow, 0.95 * (1 - step(0.02, 0.5, t)));
  })];
}

const BALL = [0, 1.3, -0.62], R = 1.02;
const WINDINGS = [
  [[0.25, 1, 0.1], -9, 19, [T.cream, T.cream, T.rose], 0],
  [[0.1, 0.35, 1], -3, 6, [T.cream, T.cream, T.rose, T.cream]],
  [[0.75, 0.15, -0.75], -2, 5, [T.cream, T.rose, T.cream]],
  [[0.9, -0.55, 0.35], 0, 5, [T.rose, T.cream, T.cream]],
  [[-0.35, 0.3, 0.95], 1, 5, [T.cream, T.cream, T.rose]],
];
function shell() {
  return [...wound(BALL, R, 0.056, WINDINGS, { low: -0.95 }), ...coil([BALL[0] - 0.86, BALL[1] - 0.14, BALL[2] + 0.06], 0.6),
    // The end of the yarn, which runs down to her lap.
    rope([[-0.55, 0.52, -0.1], [-0.62, 0.42, 0.25], [-0.5, 0.5, 0.55], [-0.38, 0.6, 0.75]], 0.05, T.cream)];
}
const HEAD = { at: [0, 1.66, 0.82], size: [0.4, 0.39, 0.36] }, NECK = [0, 1.32, 0.78];
const foot = all(0.3, ell([0, 0.1, -0.5], [0.72, 0.26, 1.35]), ell([0, 0.12, -1.75], [0.3, 0.16, 0.6]), ell([0, 0.2, 0.75], [0.62, 0.34, 0.62]), cap([0, 0.35, 0.72], [0, 1.15, 0.78], 0.42, 0.27));
function body() {
  return [skin(p => { const a = Math.atan2(p.x, p.z + 0.5), low = 1 - step(0.05, 0.24, p.y); return Math.max(foot(p) - 0.035 * low * (1 + Math.sin(a * 13)) , -p.y - 0.01); }, [-1, -0.05, -2.5], [1, 1.5, 1.6], 0.036, T.skin, c => {
    const { x, y, z } = c.p; tint(c, T.belly, step(0.25, 0.6, z + 0.15 * y) * step(0.5, 0.2, Math.abs(x)) * step(1.1, 0.7, y) * 0.9);
    const s = Math.sin(x * 11 + 1) * Math.sin(z * 9 + 2) * Math.sin(y * 8 + 1); if (s > 0.55 && z < 0.35) tint(c, [0x8075ac, 0xb7a9d8, 0xd6caec], 0.9);
  })];
}
/** Her shawl: knitted in rows, with a knot in front and a fringe. */
function shawl() {
  const N = 96, out = [], edge = b => 0.56 + 0.05 * Math.cos(b * 2) - 0.1 * Math.cos(b), at = [0, 1.34, 0.77];
  const point = (t, a) => { const b = a + PI / 2, u = t < 0.5 ? t * 2 : 2 - t * 2, inr = t < 0.5 ? 0 : 0.045, fall = edge(b) * u, r = 0.27 + 0.33 * Math.sin(Math.min(1, u * 1.05) * PI / 2) + 0.05 * u * Math.sin(b * 7) - inr; return new V(Math.sin(b) * r * 1.06, -fall * (0.35 + 0.65 * u) + 0.02, Math.cos(b) * r); };
  out.push(st(rings(40, N, point), T.teal, at, F, [1, 1, 1], c => { const b = Math.atan2(c.p.x, c.p.z); if (Math.sin(c.p.y * 74 + 1.6 * Math.abs(((b * 18 / PI) % 2 + 2) % 2 - 1)) > 0.45) tint(c, T.teal2, 0.9); }));
  for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * PI, p = point(0.5, a), long = 0.13 + 0.03 * rnd(i); out.push(st(tube([[p.x, p.y + 0.02, p.z], [p.x * 1.05, p.y - long * 0.5, p.z * 1.05], [p.x * 1.04, p.y - long, p.z * 1.04]], t => 0.021 + 0.008 * t, 5, 6), T.teal, at)); }
  const k = [0, 1.13, 1.27];
  out.push(st(ball(18, 12), T.teal, k, F, [0.095, 0.08, 0.075]), ...S2.map(s => st(petal(14, 10), T.teal, [k[0] + s * 0.03, k[1] - 0.02, k[2] + 0.02], [PI - 0.25, 0, s * 0.42], [0.075, 0.25, 0.035], c => { if (Math.sin(c.p.y * 90) > 0.5) tint(c, T.teal2, 0.8); })));
  return out;
}
function head({ hair = true } = {}) {
  const f = all(0.14, ell(HEAD.at, HEAD.size), cap(NECK, [0, 1.5, 0.8], 0.24, 0.27), ell([0, 1.57, 1.0], [0.24, 0.17, 0.2]));
  const out = [calm(skin(f, [-0.6, 1.1, 0.3], [0.6, 2.2, 1.4], 0.024, T.skin), HEAD.at, 0.45)];
  // The small smile sits under the middle of her face.
  out.push(...onEgg({ at: HEAD.at, size: [0.4, 0.39, 0.37] }, 0, -0.1, 0.03, [curve(0.07, 0.014, false)]));
  for (const s of S2) out.push(...onEgg(HEAD, s * 0.262, -0.02, 0.006, [spot(0xf0a3b0, F, [0.062, 0.04, 0.012])]));
  if (hair) {
    const cover = ell([0, 1.79, 0.68], [0.415, 0.335, 0.36]);
    out.push(skin(p => { const a = Math.atan2(p.x, p.z - 0.56), y = p.y; return Math.max(cover(p) - 0.018 * Math.abs(Math.sin(a * 6.5)), -(p.y - 1.74 + (p.z - 0.72) * -0.62) * 0.8); }, [-0.55, 1.35, 0.2], [0.55, 2.3, 1.2], 0.022, T.hair, c => { const a = Math.atan2(c.p.x, c.p.z - 0.56); if (Math.abs(Math.sin(a * 6.5)) < 0.3) tint(c, T.hair2, 0.85); }));
    // Her bun is wound like her yarn, and a needle holds it.
    const B = [0, 2.2, 0.56], BR = 0.215;
    out.push(skin(p => { const q = Math.atan2(p.y - B[1], p.x) + (p.z - B[2]) * 7; return ell(B, [BR * 1.08, BR * 0.92, BR])(p) - 0.014 * Math.abs(Math.sin(q * 3.5)); }, [-0.32, 1.9, 0.25], [0.32, 2.5, 0.9], 0.02, T.hair, c => { const q = Math.atan2(c.p.y - B[1], c.p.x) + (c.p.z - B[2]) * 7; if (Math.abs(Math.sin(q * 3.5)) < 0.3) tint(c, T.hair2, 0.85); }));
    out.push(...needle([-0.42, 2.06, 0.66], [0.5, 2.38, 0.5], 0.024));
  }
  return out;
}
function needle(from, to, r) {
  const a = new V(...from), b = new V(...to), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize()), e = new THREE.Euler().setFromQuaternion(q), turn = [e.x, e.y, e.z], long = a.distanceTo(b);
  const parts = [st(tube([[0, 0, 0], [0, long * 0.5, 0], [0, long, 0]], t => r * Math.min(1, 0.12 + t * 3), 14, 9), T.steel), st(new THREE.TorusGeometry(r * 1.9, r * 0.62, 7, 16), T.steel, [0, long + r * 2, 0], F, [0.75, 1.6, 1])];
  return parts.map(p => put(p, from, turn));
}
/** One of her feelers, from where it turns at the top of her head. */
const FEELER = s => [s * 0.19, 1.95, 0.98];
const feeler = s => [skin(all(0.05, cap([s * 0.19, 1.9, 0.94], [s * 0.3, 2.2, 1.08], 0.058, 0.044), cap([s * 0.3, 2.2, 1.08], [s * 0.37, 2.29, 1.13], 0.044, 0.05), ell([s * 0.39, 2.31, 1.14], [0.078, 0.07, 0.07])), s < 0 ? [-0.6, 1.75, 0.75] : [0.05, 1.75, 0.75], s < 0 ? [-0.05, 2.5, 1.35] : [0.6, 2.5, 1.35], 0.0185, T.skin)];
const EYES = { x: 0.155, y: 0.075 };
const open = () => S2.flatMap(s => onEgg(HEAD, s * EYES.x, EYES.y, 0.002, [...eye(0.105, 0.118)]));
const shut = () => S2.flatMap(s => onEgg(HEAD, s * EYES.x, EYES.y - 0.01, 0.022, [curve(0.066, 0.014, false)]));
/** Her arms, each from its shoulder. The left one holds the cloth, and the right one sews. */
const SHOULDER = s => [s * 0.4, 1.0, 0.86], HAND = { left: [0.2, 0.83, 1.5], right: [-0.2, 0.9, 1.5] };
const arm = (s, hand) => { const a = SHOULDER(s), e = [s * 0.5, 0.78, 1.16]; return skin(all(0.05, cap(a, e, 0.13, 0.115), cap(e, hand, 0.11, 0.095), ell(hand, [0.12, 0.105, 0.115]), ell([hand[0] - s * 0.07, hand[1] + 0.06, hand[2] + 0.05], [0.05, 0.05, 0.055])), [Math.min(a[0], e[0], hand[0]) - 0.25, 0.5, 0.6], [Math.max(a[0], e[0], hand[0]) + 0.25, 1.25, 1.75], 0.024, T.skin); };
const cloth = () => {
  const g = new THREE.BoxGeometry(0.44, 0.44, 0.018, 22, 22, 1), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.03 * Math.sin(p.getX(i) * 9 + 1) * Math.cos(p.getY(i) * 6) + 0.05 * Math.max(0, -p.getY(i) - 0.05)); g.computeVertexNormals();
  return put(st(g, T.cloth, F, F, [1, 1, 1], c => {
    const { x, y } = c.p, m = Math.max(Math.abs(x + 0.01), Math.abs(y)); if (m < 0.125) tint(c, T.patch, 1); else if (m < 0.155 && Math.sin((x + y) * 60) > 0) tint(c, T.rose, 1); else if (m > 0.172 && m < 0.198 && Math.sin((x - y) * 50) > 0) tint(c, T.deep, 0.8);
  }), [0.03, 0.7, 1.64], [-0.42, 0, 0.08]);
};
const left = () => [arm(1, HAND.left), cloth()];
const right = () => [arm(-1, HAND.right), ...needle([-0.05, 0.73, 1.72], [-0.25, 1.06, 1.56], 0.015), rope([[-0.28, 1.1, 1.54], [-0.4, 0.95, 1.62], [-0.3, 0.72, 1.7], [-0.1, 0.72, 1.7]], 0.012, T.rose)];

export const parts = () => ({
  body: { shapes: body(), at: F, most: 6500 }, shell: { shapes: shell(), at: [0, 0.35, -0.5], most: 17000 }, shawl: { shapes: shawl(), at: [0, 1.0, 0.78], most: 8500 },
  head: { shapes: head(), at: NECK, most: 8000 }, feelerL: { shapes: feeler(1), at: FEELER(1), most: 420 }, feelerR: { shapes: feeler(-1), at: FEELER(-1), most: 420 },
  open: { shapes: open(), at: NECK, most: 1200 }, shut: { shapes: shut(), at: NECK, most: 400 }, left: { shapes: left(), at: SHOULDER(1), most: 1900 }, right: { shapes: right(), at: SHOULDER(-1), most: 1900 },
});
/** What people see far from her too: in a small file of its own. */
export const yarn = () => ({
  // The yarn that she lost: a loose tangle, at 0 on the ground.
  yarn: { shapes: tangle(), at: F, most: 2400 },
  // The ball that gives light, 1 wide from its middle.
  light: { shapes: wound(F, 0.9, 0.1, [[[0.2, 1, 0.1], -5, 11, [T.glow, T.cream], 0], [[0.1, 0.3, 1], -2, 4, [T.glow, T.glow, T.rose]], [[1, 0.2, -0.5], -1, 4, [T.glow, T.cream]]], { around: 36, sides: 6 }), at: F, most: 3600 },
});
function tangle() {
  const loop = (x, z, r, high, turn, tilt) => { const g = new THREE.TorusGeometry(r, 0.036, 9, 48); return st(g, rnd(x * 9 + z) > 0.5 ? T.cream : T.rose, [x, high, z], [PI / 2 + tilt, 0, turn], [1, 0.78, 1]); };
  return [loop(0, 0, 0.27, 0.06, 0.2, 0.05), loop(0.06, 0.05, 0.24, 0.13, 1.2, -0.16), loop(-0.06, 0.02, 0.22, 0.2, 2.3, 0.22), loop(0.03, -0.05, 0.19, 0.27, 0.6, -0.3), loop(0, 0.02, 0.13, 0.33, 1.8, 0.4),
    st(tube([[0.2, 0.05, 0.12], [0.42, 0.045, 0.22], [0.5, 0.045, 0.02], [0.68, 0.045, 0.08], [0.78, 0.045, 0.26]], () => 0.036, 44, 9), T.cream)];
}
/** Her statue as it is left: gray stone with moss on top, a crack through the shell, both hands gone, and one feeler broken off. */
export function statue() {
  const hollow = new Set(), carved = [...body(), ...shell(), ...head(), ...feeler(1), ...S2.map(s => skin(p => Math.max(cap(SHOULDER(s), [s * 0.5, 0.78, 1.16], 0.14, 0.12)(p), (p.z - 1.1 + 0.014 * Math.sin(p.x * 30 + p.y * 24))), [s * 0.45 - 0.35, 0.5, 0.6], [s * 0.45 + 0.35, 1.25, 1.4], 0.026, T.skin)),
    ...S2.flatMap(s => onEgg(HEAD, s * EYES.x, EYES.y, 0.0, [(g => (hollow.add(g), g))(bare(st(ball(20, 12), T.skin, F, F, [0.07, 0.08, 0.016])))])), skin(p => cap([-0.19, 1.9, 0.94], [-0.235, 2.02, 1.0], 0.06, 0.055)(p), [-0.4, 1.7, 0.7], [0, 2.2, 1.2], 0.02, T.skin)];
  const c = {}; const tone = k => (c[k] ??= T[k].map(h => new THREE.Color(h)));
  for (const g of carved) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), lists = ['aDeep', 'color', 'aPale'].map(name => { if (!g.getAttribute(name)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3)); return g.getAttribute(name); });
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], m = lists[1], light = Math.min(1.06, 0.78 + 0.32 * (0.3 * m.getX(i) + 0.59 * m.getY(i) + 0.11 * m.getZ(i))), spots = Math.sin(x * 5 + 1) * Math.sin(z * 4.4 + 2) + 0.4 * Math.sin(x * 13 + z * 11), face = Math.hypot(x / 0.42, (y - 1.66) / 0.34) < 1.1 && z > 0.85, green = face ? 0 : step(0.93, 0.98, n.getY(i) + 0.3 * spots), worn = step(0.5, 0.75, Math.sin(x * 7 + y * 5 + 2) * Math.sin(z * 6 - y * 4));
      const dent = hollow.has(g), big = lists[2].getX(i) > 3 ? 4 : 0;
      lists.forEach((list, k) => { const t = tone('stone')[k].clone().multiplyScalar(light).lerp(tone('stone2')[k], worn * 0.5).lerp(tone('moss')[k], green * 0.92); if (dent) t.copy(tone('crack')[k]).lerp(tone('stone2')[k], 0.35); list.setXYZ(i, t.r + (k === 2 ? big : 0), t.g, t.b); });
    }
  }
  // The crack runs over the shell, just above its strands.
  const line = pts => bare(st(tube(pts.map(([a, b]) => { const r = R + 0.16; return [BALL[0] + Math.sin(a) * Math.cos(b) * r, BALL[1] + Math.sin(b) * r, BALL[2] + Math.cos(a) * Math.cos(b) * r]; }), t => 0.03 * Math.sin(PI * Math.min(1, t * 0.9 + 0.12)), 40, 6), T.crack));
  const cracks = [line([[-0.9, 1.2], [-0.72, 0.95], [-0.86, 0.72], [-0.6, 0.48], [-0.68, 0.25], [-0.45, 0.02]]), line([[-0.86, 0.72], [-1.05, 0.6], [-1.02, 0.42]])];
  // What fell off lies beside her. She stands on the old stone circle that is painted into the market.
  const hand = [skin(all(0.04, cap([0, 0.14, 0], [0.24, 0.15, 0.05], 0.1, 0.1), ell([0.3, 0.15, 0.06], [0.12, 0.1, 0.11])), [-0.25, -0.02, -0.25], [0.55, 0.4, 0.35], 0.024, T.stone), skin(all(0.04, cap([0, 0.05, 0], [0.16, 0.06, 0.06], 0.042, 0.046), ell([0.19, 0.06, 0.07], [0.07, 0.06, 0.06])), [-0.1, -0.02, -0.1], [0.32, 0.18, 0.2], 0.018, T.stone)];
  return { statue: { shapes: [...carved, ...cracks, put(hand[0], [-0.95, 0.07, 1.45], [0, 0.6, 0]), put(hand[1], [0.2, 0.07, 1.72], [0, -0.5, 0])], at: F, most: 24000 } };
}
