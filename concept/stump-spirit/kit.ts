// @ts-nocheck
// What the shapes of the spirit on the stump are made with.
import * as THREE from 'three';
import { ball, even, eye, MARK, onEgg, petal, piece, spot } from '../../src/client/view/face';
import { bare, crystal, join, put } from '../../src/client/view/shapes';
import { blend, blend as blend2, cut, rings, soft, surface, tube, turned, board, TONES } from '../../src/client/view/soft';

const F = [0, 0, 0], S2 = [-1, 1];
const ell = (c, r, turn = F) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).invert(), v = new THREE.Vector3(); return p => { v.set(p.x - c[0], p.y - c[1], p.z - c[2]).applyQuaternion(q); const a = Math.hypot(v.x / r[0], v.y / r[1], v.z / r[2]), b = Math.hypot(v.x / r[0] ** 2, v.y / r[1] ** 2, v.z / r[2] ** 2); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; }; };
const cap = (a, b, ra, rb) => p => { const d = [0, 1, 2].map(i => b[i] - a[i]), e = [p.x - a[0], p.y - a[1], p.z - a[2]], h = Math.max(0, Math.min(1, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(e[0] - d[0] * h, e[1] - d[1] * h, e[2] - d[2] * h) - ra - (rb - ra) * h; };
const all = (k, ...f) => p => { const q = { ...p }; let d = f[0](p); for (let i = 1; i < f.length; i++) d = blend(d, f[i](p), k); return d; };
const clean = g => { const a = g.getAttribute('aPale').array; for (let i = 0; i < a.length; i += 3) a[i] += 4; return g; };
const soften = (g, tones, paint) => clean(soft(g.index ? g : g, tones, paint));
const skin = (f, min, max, step, tones, paint) => soften(surface(f, min, max, step), tones, paint);
const C = {}; const col = h => C[h] ??= new THREE.Color(h);
const tint = (c, [d, m, p], k) => { c.deep.lerp(col(d), k); c.main.lerp(col(m), k); c.pale.lerp(col(p), k); };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const calm = (g, at, r) => { const p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < p.count; i++) { const k = 0.75 * (1 - step(r * 0.8, r * 1.25, Math.hypot(p.getX(i) - at[0], p.getY(i) - at[1], p.getZ(i) - at[2]))); v.fromBufferAttribute(n, i).lerp(up, k).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
const st = (g, tones, at = F, turn = F, size = [1, 1, 1], paint) => put(soften(g, tones, paint), at, turn, size);
const rope = (pts, r, tones) => soften(tube(pts, () => r, 22, 9), tones);
const T = {
  canvas: [0x9a7a5c, 0xdcbf92, 0xf0dcb4], leather: [0x5e3d33, 0x99654a, 0xbd8861], dark: [0x452e30, 0x6d4a40, 0x8d6551], teal: [0x2c5a63, 0x4f8f8d, 0x80b9ab], rust: [0x7d3c37, 0xbb6650, 0xd98d6c], brass: [0x946130, 0xd9aa55, 0xf3d68c],
  otter: [0x543a36, 0x8d644e, 0xae8567], cream: [0xb7a08c, 0xf0dfc2, 0xfff3dd], sage: [0x4d6b56, 0x90ab7c, 0xb8cb9a], shell: [0x4c4a3c, 0x837a55, 0xaca273], stone: [0x6c6a70, 0xa8a69e, 0xcbc8b8], moss: [0x44693c, 0x7ba04f, 0xa3c066], lilac: [0x5a5c8c, 0x959bcb, 0xc0c6e6], clay: [0x824a3b, 0xc07b5a, 0xdca07b], wood: TONES.wood, blue: [0x3b5478, 0x6d8db3, 0x9db9d2],
};
const jar = (at, r, tones, turn = F) => [st(turned([[0, 0], [r * 0.6, 0], [r, r * 0.8], [r * 0.85, r * 1.5], [r * 0.45, r * 1.85], [r * 0.6, r * 2.1], [r * 0.4, r * 2.12], [0, r * 2.05]], 26, 22), tones, at, turn, [1, 1, 1], c => { if (Math.abs(c.p.y - r * 1.15) < r * 0.13) tint(c, T.cream, 0.75); }), put(st(ball(12, 8), T.dark, [0, r * 2.08, 0], F, [r * 0.4, r * 0.16, r * 0.4]), at, turn)];
function lidded(s, w, h, { up = 0.45, low = 0, tilt = 0.1, skin: tone, line, look = 0 }) {
  const wide = w * 0.65, high = h * 0.66, out = [...eye(w, h)];
  if (look) out[1].translate(look * wide * 0.16, 0, 0.001);
  const lid = (share, flip) => {
    const c = 1 - share * 2, th = Math.acos(Math.max(-0.99, Math.min(0.99, c))), k = 1.13, r = Math.sin(th), turn = [0, 0, (flip ? Math.PI : 0) - s * tilt * (flip ? -0.4 : 1)];
    const g = even(bare(piece(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, th), tone, F, turn, [wide * k, high * k, wide * 0.42])), 0.85);
    const pts = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return new THREE.Vector3(Math.cos(a) * r * wide * k * 1.03, c * high * k, Math.sin(a) * r * wide * 0.44); });
    return [g, bare(piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, h * 0.045, 6), line, F, turn))];
  };
  if (up > 0.02) out.push(...lid(up, false)); if (low) out.push(...lid(low, true));
  return out;
}
const lids = (egg, x, y, w, h, o, right = {}) => S2.flatMap(s => onEgg(egg, s * x, y, 0.001, lidded(s, w, h, { ...o, ...(s > 0 ? right : {}) })));
const curve = (w, thick, up, color = MARK) => bare(piece(new THREE.TorusGeometry(w, thick, 7, 18, Math.PI * 0.74), color, F, [0, 0, up ? Math.PI * 0.13 : Math.PI * 1.13], [1, 0.72, 1]));
const V = THREE.Vector3, PI = Math.PI, PALE1 = [1, 1, 1];
Object.assign(T, {
  bark: [0x5a3b3a, 0x99654d, 0xbf8a62], rim: [0x8f5a40, 0xd29c69, 0xeec592], top: [0xa8704a, 0xe2b07c, 0xf4cf9c],
  silver: [0x6b6069, 0xa79a94, 0xd3c8b8], silver2: [0x5b5160, 0x8b7e80, 0xb3a69c], lichen: [0x8c9a8c, 0xd3dbc4, 0xf3f4e0], lichen2: [0x7e8d84, 0xbcc8b2, 0xe2e8cf],
  plum2: [0x5c4260, 0x94708f, 0xbe9cb2], rose: [0x9a5a68, 0xd3929a, 0xeebcb8], fall1: [0x8a3f34, 0xcf6f43, 0xeda163], fall2: [0x9a5a2c, 0xdf9f46, 0xf6cb78], fall3: [0x6f3440, 0xa95250, 0xd18070],
  birch: [0x988884, 0xdccfbf, 0xf6ecdc], fur: [0x6f3f38, 0xb06c49, 0xd99b68], fur2: [0x7d4a3a, 0xc4824f, 0xe8b57c], fur3: [0x5f3638, 0x975741, 0xc08259], old: [0x9c8f8a, 0xe6dcc8, 0xfff8e6],
  gold: [0x946130, 0xdcab52, 0xf8dc92], steel: [0x586079, 0x9ba7ba, 0xd6dee4], copper: [0x7f4538, 0xc87b56, 0xeeb088], glassB: [0x3f7f9c, 0x7cc6d6, 0xd2f3ee], glassG: [0x3b7d68, 0x7fcaa2, 0xcff2cf], glassR: [0x93405a, 0xda7484, 0xf8bcb4], china: [0x8e97b4, 0xe4e8ea, 0xffffff], navy: [0x2f3f63, 0x506a96, 0x8199bd],
});
/** Moves a group of parts together. */
const G = (parts, at, turn = F, size = 1) => parts.map(p => put(p, at, turn, size));
const disc = (r, h, tones, at = F, turn = F) => st(turned([[0, 0], [r * 0.96, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.94, h], [0, h]], 16, 30), tones, at, turn);
const ring = (r, t, tones, at = F, turn = F, size = PALE1) => st(new THREE.TorusGeometry(r, t, 9, 30), tones, at, turn, size);
const flatmark = (r, tones, at, turn = F) => bare(st(new THREE.CylinderGeometry(r, r, 0.004, 18), tones, at, turn));
const dark3 = c => [c, c, c];
const tr = {
  key: (t = T.gold, L = 0.3) => [ring(0.062, 0.017, t, [0, 0.02, 0], [PI / 2, 0, 0]), rope([[0, 0.02, 0.06], [0, 0.02, 0.06 + L / 2], [0, 0.02, 0.06 + L]], 0.016, t), st(board(0.075, 0.024, 0.03, 0.006), t, [0.045, 0.02, 0.03 + L]), st(board(0.055, 0.024, 0.026, 0.006), t, [0.035, 0.02, L - 0.03])],
  button: (t = T.rust, r = 0.09) => [disc(r, 0.026, t), ring(r * 0.82, r * 0.1, t, [0, 0.026, 0], [PI / 2, 0, 0]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => flatmark(r * 0.13, dark3(t[0]), [a * r * 0.27, 0.03, b * r * 0.27]))],
  cup: (t = T.china, band = T.navy) => [st(turned([[0, 0], [0.07, 0], [0.075, 0.015], [0.1, 0.05], [0.125, 0.12], [0.13, 0.17], [0.115, 0.17], [0.105, 0.12], [0, 0.1]], 26, 30), t, F, F, PALE1, c => { if (c.p.y > 0.115 && c.p.y < 0.145 && Math.hypot(c.p.x, c.p.z) > 0.115) tint(c, band, 0.9); }), ring(0.045, 0.014, t, [0.15, 0.09, 0])],
  marble: (t = T.glassB, r = 0.075) => [st(ball(24, 16), t, [0, r, 0], F, [r, r, r]), bare(st(ball(10, 8), dark3(0xffffff), [-r * 0.35, r * 1.5, r * 0.6], F, [r * 0.17, r * 0.13, r * 0.1]))],
  watch: () => [disc(0.13, 0.04, T.gold), ring(0.125, 0.018, T.gold, [0, 0.036, 0], [PI / 2, 0, 0]), flatmark(0.11, T.old, [0, 0.042, 0]), ...[[0, 0.05, 0.022], [0.035, 0.018, 0.02]].map(([x, z, w], i) => bare(st(board(0.012, 0.006, i ? 0.09 : 0.07, 0.002), dark3(0x4c3540), [i ? 0.02 : 0, 0.047, i ? 0.01 : -0.032], [0, i ? 1.9 : 0, 0]))), ...Array.from({ length: 12 }, (_, i) => flatmark(0.007, dark3(0x7a5a4c), [Math.sin(i * PI / 6) * 0.09, 0.045, Math.cos(i * PI / 6) * 0.09])), ring(0.032, 0.01, T.gold, [0, 0.02, -0.17], [PI / 2, 0, 0])],
  candle: (h = 0.2, t = T.old) => [disc(0.13, 0.025, T.copper), ring(0.128, 0.012, T.copper, [0, 0.025, 0], [PI / 2, 0, 0]), st(turned([[0, 0], [0.058, 0], [0.05, 0.03], [0.048, h * 0.7], [0.056, h * 0.8], [0.05, h], [0.035, h + 0.006], [0, h - 0.01]], 22, 22), t, [0, 0.025, 0]), rope([[0, h + 0.01, 0], [0.004, h + 0.055, 0], [0.012, h + 0.055, 0]], 0.006, dark3(0x4c3540)), bare(st(petal(12, 10), [0xf08a3c, 0xffc65a, 0xfff0a8], [0.01, h + 0.045, 0], [0, 0, 0.05], [0.028, 0.11, 0.028]))],
  bell: (t = T.gold, r = 0.11) => [st(turned([[0, r * 1.75], [r * 0.28, r * 1.71], [r * 0.48, r * 1.5], [r * 0.58, r * 1.1], [r * 0.68, r * 0.7], [r * 0.82, r * 0.36], [r * 1.0, r * 0.12], [r * 1.0, 0], [0, 0]], 44, 32), t), ring(r * 0.98, r * 0.06, t, [0, r * 0.07, 0], [PI / 2, 0, 0]), ring(r * 0.62, r * 0.035, T.leather, [0, r * 0.95, 0], [PI / 2, 0, 0]), ring(r * 0.24, r * 0.08, t, [0, r * 1.95, 0]), st(ball(14, 10), T.dark, [0, 0, 0], F, [r * 0.24, r * 0.24, r * 0.24])],
  spoon: (t = T.steel, L = 0.34) => [rope([[0, 0.015, 0], [0, 0.03, L * 0.5], [0, 0.02, L]], 0.013, t), st(ball(20, 12), t, [0, 0.025, -0.06], F, [0.055, 0.02, 0.08]), bare(st(ball(18, 10), [t[0], t[0], t[1]], [0, 0.036, -0.06], F, [0.038, 0.012, 0.058]))],
  thimble: (t = T.steel) => [st(turned([[0, 0.12], [0.03, 0.118], [0.046, 0.1], [0.058, 0.02], [0.064, 0.0], [0, 0.0]], 20, 22), t), ring(0.061, 0.008, t, [0, 0.012, 0], [PI / 2, 0, 0])],
  spool: (t = T.rust) => [disc(0.085, 0.025, T.wood), disc(0.085, 0.025, T.wood, [0, 0.15, 0]), ...[0, 1, 2, 3].map(i => ring(0.045, 0.021, t, [0, 0.04 + i * 0.031, 0], [PI / 2, 0, 0], [1.15, 1.15, 1]))],
  shell: (t = T.rose) => { const out = []; for (let i = 0; i < 16; i++) { const a = i * 0.62, r = 0.105 * (1 - i / 18), k = 0.062 * (1 - i / 19); out.push(st(ball(14, 10), i % 4 === 3 ? T.old : t, [Math.cos(a) * r, 0.1 + Math.sin(a) * r, i * 0.0045], F, [k, k, k])); } return [skin(p => Math.min(...out.map((_, i) => { const a = i * 0.62, r = 0.1 * (1 - i / 17), k = 0.058 * (1 - i / 20); return Math.hypot(p.x - Math.cos(a + 3.3) * r, p.y - 0.12 - Math.sin(a + 3.3) * r, p.z - i * 0.005) - k; })), [-0.2, -0.06, -0.1], [0.2, 0.32, 0.18], 0.011, t, c => { const a = Math.atan2(c.p.y - 0.12, c.p.x), r = Math.hypot(c.p.y - 0.12, c.p.x); if (Math.sin(a + r * 58) > 0.35 && c.p.z > 0) tint(c, T.old, 0.75); })]; },
  gem: (t = [0x3e7f86, 0x74cdbb, 0xcdf6dc], r = 0.09) => [st(crystal(r, r * 2.4).toNonIndexed?.() ?? crystal(r, r * 2.4), t, [0, 0, 0])],
  acorn: () => [st(turned([[0, 0], [0.02, 0.01], [0.06, 0.05], [0.07, 0.12], [0, 0.13]], 20, 22), T.fall2), st(turned([[0, 0.11], [0.08, 0.11], [0.085, 0.13], [0.06, 0.175], [0.015, 0.19], [0.012, 0.22], [0, 0.222]], 20, 22), T.bark)],
  cone: () => { const o = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 8 - (j > 3 ? 2 : 0); i++) { const a = (i + j * 0.5) / (8 - (j > 3 ? 2 : 0)) * PI * 2, r = 0.075 * Math.sin(0.5 + j * 0.42) + 0.01; o.push(st(petal(8, 6), j % 2 ? T.bark : T.leather, [Math.sin(a) * r * 0.5, 0.03 + j * 0.035, Math.cos(a) * r * 0.5], [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15], [0.03, 0.075, 0.018])); } return o; },
  feather: (t = T.navy) => [st(petal(14, 14), t, [0, 0.02, 0], F, [0.055, 0.46, 0.012], c => { if (Math.abs(c.p.x) < 0.007) tint(c, T.old, 0.9); if (Math.sin(c.p.y * 46) > 0.6 && c.p.y > 0.1) tint(c, T.old, 0.75); }), rope([[0, -0.08, 0], [0, 0.03, 0]], 0.006, T.old)],
  book: (t = T.fall3) => [st(board(0.3, 0.02, 0.22, 0.006), t, [0, 0.01, 0]), st(board(0.28, 0.06, 0.2, 0.004), T.old, [0.003, 0.048, 0]), st(board(0.3, 0.02, 0.22, 0.006), t, [0, 0.086, 0]), st(board(0.024, 0.09, 0.222, 0.008), t, [-0.145, 0.048, 0]), bare(st(board(0.09, 0.004, 0.09, 0.001), T.gold, [0.02, 0.098, 0], [0, PI / 4, 0]))],
  pot: (t = T.teal) => [st(turned([[0, 0], [0.12, 0], [0.13, 0.015], [0.2, 0.1], [0.2, 0.18], [0.12, 0.26], [0, 0.265]], 28, 34), t, F, F, PALE1, c => { if (Math.abs(c.p.y - 0.14) < 0.022) tint(c, T.old, 0.85); }), st(turned([[0, 0], [0.11, 0], [0.1, 0.025], [0.03, 0.05], [0.02, 0.065], [0.034, 0.085], [0, 0.105]], 20, 26), t, [0, 0.255, 0]), st(tube([[0.16, 0.08, 0], [0.27, 0.13, 0], [0.3, 0.24, 0], [0.35, 0.27, 0]], k => 0.048 - 0.024 * k, 18, 14), t), st(tube([[-0.16, 0.21, 0], [-0.3, 0.24, 0], [-0.33, 0.12, 0], [-0.17, 0.07, 0]], () => 0.018, 20, 10), t)],
  mirror: () => [st(new THREE.TorusGeometry(0.12, 0.022, 10, 34), T.gold, [0, 0.36, 0], F, [0.85, 1.05, 1]), bare(st(new THREE.CylinderGeometry(0.118, 0.118, 0.012, 34), [0x7fb4c8, 0xbfe4e6, 0xf2fdf6], [0, 0.36, 0], [PI / 2, 0, 0], [0.85, 1, 1.05])), rope([[0, 0.23, 0], [0, 0.12, 0], [0, 0.0, 0]], 0.02, T.gold), bare(st(board(0.02, 0.13, 0.004, 0.001), dark3(0xffffff), [-0.03, 0.37, 0.01], [0, 0, -0.6]))],
  coin: () => [disc(0.06, 0.016, T.gold), flatmark(0.016, dark3(T.gold[0]), [0, 0.018, 0])],
  bottle: (t = T.glassG) => [st(turned([[0, 0], [0.075, 0], [0.085, 0.03], [0.085, 0.13], [0.03, 0.19], [0.028, 0.24], [0.038, 0.25], [0.034, 0.265], [0, 0.26]], 28, 26), t), st(turned([[0, 0], [0.026, 0], [0.03, 0.05], [0, 0.052]], 10, 14), T.wood, [0, 0.255, 0])],
  peg: (t = T.wood) => [st(turned([[0, 0], [0.065, 0], [0.065, 0.025], [0.035, 0.06], [0.026, 0.13], [0.045, 0.15], [0.026, 0.165], [0.046, 0.2], [0.03, 0.245], [0, 0.255]], 34, 22), t)],
  coins: () => [0, 1, 2, 3].flatMap(i => G(tr.coin(), [0.008 * Math.sin(i * 3), i * 0.018, 0.008 * Math.cos(i * 4)])),
};
const brows = (H, x, y, long, thick, up, tones, n = 3) => S2.flatMap(s => Array.from({ length: n }, (_, i) => { const k = i - (n - 1) / 2; return onEgg(H, s * (x + k * long * 0.16), y + k * long * 0.12 * Math.sin(up) + Math.abs(k) * 0.004, thick * 0.35, [st(petal(14, 12).translate(0, -0.5, 0), tones, F, [0.1, 0, -s * (PI / 2 - up - k * 0.22)], [thick, long, thick * 0.8])]); }).flat());
const bags = (H, x, y, w, color) => S2.flatMap(s => onEgg(H, s * x, y, 0.004, [curve(w, w * 0.12, false, color)]));
const hand = (p, r, tone, turn = F) => G([st(ball(18, 12), tone, F, F, [r, r * 0.95, r]), ...[-1, 0, 1].map(k => st(ball(12, 9), tone, [k * r * 0.6, -r * 0.25, r * 0.75], F, [r * 0.38, r * 0.42, r * 0.5]))], p, turn);
const locks = (list, tones, wide = 0.08) => list.map(([x, y, z, long, lean = 0, fwd = 0.1, w = 1], i) => st(petal(12, 12), tones[(i * 7) % tones.length], [x, y, z], [PI - fwd, 0, lean], [wide * w, long, wide * 0.55 * w]));
const arc = (x, y, r, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
// Invented signs, on purpose unlike any real alphabet.
const RUNES = [[Array.from({ length: 22 }, (_, i) => [Math.cos(i * 0.5) * (0.08 + i * 0.034), Math.sin(i * 0.5) * (0.08 + i * 0.034) + 0.1]), [[-0.4, -0.95], [0.4, -0.95]]], [arc(0, 0.25, 0.62, -0.5, PI + 0.5), [[0, 0.3], [0, -0.95]], [[-0.3, -0.95], [0.3, -0.95]]], [arc(-0.1, 0, 0.8, 0.9, 2 * PI - 0.9), arc(0.3, 0, 0.17, 0, 2 * PI)], [arc(-0.35, 0.6, 0.35, PI, 0).concat(arc(0.35, 0.6, 0.35, PI, 2 * PI)), arc(-0.35, -0.1, 0.35, PI, 0).concat(arc(0.35, -0.1, 0.35, PI, 2 * PI)), arc(0, -0.85, 0.12, 0, 2 * PI)], [[[0, 1], [0.6, 0], [0, -1], [-0.6, 0], [0, 1]], arc(0, 0, 0.18, 0, 2 * PI)], [arc(0, 0.45, 0.45, 0, 2 * PI), [[-0.6, -0.35], [0.6, -0.35]], [[-0.35, -0.8], [0.35, -0.8]]]];
/** A flat stone, standing, with a rune cut into it. */
const rune = (i, w = 0.2, h = 0.28, tones = T.stone, line = [0x4d4854, 0x625c66, 0x746e74]) => {
  const f = p => { const q = [p.x / w * 2, (p.y - h / 2) / h * 2]; return (Math.pow(Math.abs(q[0]) ** 3.2 + Math.abs(q[1] + 0.06 * Math.sin(q[0] * 3 + i)) ** 3.2, 1 / 3.2) - 1) * w * 0.42 + Math.max(0, Math.abs(p.z) - 0.028) * 1.3 + Math.sin(p.x * 31 + i) * Math.sin(p.y * 27) * 0.003; };
  return [skin(p => Math.max(f(p) - 0.006, Math.abs(p.z) - 0.05), [-w * 0.75, -0.05, -0.08], [w * 0.75, h * 1.2, 0.08], 0.0125, tones, c => { if (c.p.y < h * 0.25 + 0.03 * Math.sin(c.p.x * 30 + i)) tint(c, T.moss, i % 3 ? 0 : 0.8); }), ...RUNES[i % 6].map(l => bare(st(tube(l.length === 2 ? [l[0], [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], l[1]].map(([x, y]) => [x * w * 0.3, h / 2 + y * h * 0.3, 0.05]) : l.flatMap((q, k) => k ? [[(q[0] + l[k - 1][0]) / 2, (q[1] + l[k - 1][1]) / 2], q, q] : [q, q]).map(([x, y], k) => [x * w * 0.3 + k * 1e-4, h / 2 + y * h * 0.3, 0.05]), () => 0.0105, 40, 8), line)))];
};
/** A book standing on a shelf, its back to the viewer. */
const spine = (t, w, h, d = 0.17) => [st(board(w, h, d, 0.012), t, [0, h / 2, 0]), bare(st(board(w * 0.8, 0.014, 0.004, 0.001), T.gold, [0, h * 0.8, d / 2 + 0.002])), bare(st(board(w * 0.8, 0.014, 0.004, 0.001), T.gold, [0, h * 0.2, d / 2 + 0.002]))];
/** What is left of a hollow trunk: a floor at h, and at the back a broken wall with shelves. b: the angle from the back, to the right. */
const HR = 1.78, HD = 0.88, TH = 0.17;
const hwob = b => 1 + 0.025 * Math.sin(b * 5 + 0.6) + 0.018 * Math.sin(b * 8 + 1);
const tri = x => Math.abs((((x / PI) % 2) + 2) % 2 - 1) * 2 - 1;
const wallAt = b0 => { const b = Math.atan2(Math.sin(b0), Math.cos(b0)), e = step(1.95, 0.95, Math.abs(b + 0.06)); return e * (1.4 + 0.17 * tri(b * 6.1 + 0.9) + 0.12 * tri(b * 13 + 0.3) + 0.12 * Math.sin(b * 2 + 2.6)) + 0.07 * step(2.4, 1.6, Math.abs(b)); };
const inner = (b, k = 0) => { const r = HR * hwob(b) - TH - k; return [Math.sin(b) * r, -Math.cos(b) * r * HD]; };
function hollowStump(h) {
  const roots = b => Math.max(0, Math.cos(b * 7 + 0.9)) ** 2, out = [], S = b => 0.02 * Math.sin(b * 46 + 0.8);
  const g = rings(110, 420, (t, a) => {
    const b = a + PI / 2, W = wallAt(b), top = h + W; let r, y;
    if (t < 0.5) { const u = t / 0.5; y = -0.05 + u * (top + 0.05); const low = Math.max(0, 1 - Math.max(0, y) / 0.75); r = HR * hwob(b) + 0.62 * low ** 2.6 * (0.25 + roots(b)) + S(b + 0.05 * Math.sin(y * 6)) * (1 - u ** 8); }
    else if (t < 0.56) { const u = (t - 0.5) / 0.06; y = top + 0.012 * Math.sin(u * PI); r = HR * hwob(b) - TH * u * (0.9 + 0.1 * u); }
    else { const u = (t - 0.56) / 0.44; y = top - u * (W + 0.03); r = HR * hwob(b) - TH - 0.012 * Math.sin(b * 30 + y * 3) * Math.min(1, W); }
    return new V(Math.sin(b) * r, y, -Math.cos(b) * r * HD);
  });
  out.push(st(g, T.bark, F, F, PALE1, c => {
    const { x, y, z } = c.p, b = Math.atan2(x, -z / HD), r = Math.hypot(x, z / HD), q = HR * hwob(b), top = h + wallAt(b), inside = r < q - TH * 0.75;
    if (y > top - 0.035 && r < q + 0.01) return tint(c, T.rim, 0.9);
    if (inside) { tint(c, [0x7a4c40, 0xb87f5a, 0xd8a578], 0.9); if (Math.sin(b * 38 + Math.sin(y * 5) * 1.2) > 0.72) tint(c, [0x6a4038, 0x9c6749, 0xbd8662], 0.8); return; }
    if (Math.sin(b * 46 + 0.8 + Math.sin(y * 6)) > 0.62) tint(c, [0x4a3034, 0x7f5043, 0xa06d50], 0.75);
    const m = Math.sin(b * 3 + 0.4) * 0.5 + Math.sin(b * 7.3 + 2) * 0.3 + 0.4 * step(0.35, 0, y) + 0.3 * step(h * 0.55, h, y); tint(c, T.moss, step(0.66, 0.74, m));
  }));
  const lid = (k, y, t) => { const gg = rings(2, 120, (s, a) => { const b = a + PI / 2, r = (HR * hwob(b) - TH * 0.55) * k * s; return new V(Math.sin(b) * r, h + y, -Math.cos(b) * r * HD); }), n = gg.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); const a = gg.index.array, q = gg.getAttribute('position'), [A, B, D] = [a.length - 3, a.length - 2, a.length - 1].map(i => new V().fromBufferAttribute(q, a[i])); if (B.sub(A).cross(D.sub(A)).y < 0) a.reverse(); return bare(st(gg, t)); };
  [[1, T.top], [0.86, T.rim], [0.848, T.top], [0.68, T.rim], [0.667, T.top], [0.5, T.rim], [0.487, T.top], [0.32, T.rim], [0.307, T.top]].forEach(([k, t], i) => out.push(lid(k, 0.006 + i * 0.006, t)));
  return out;
}
/** A shelf along the inside of the wall. */
function shelf(from, to, y, deep = 0.3) {
  const N = 30, sh = new THREE.Shape(), P = [...Array.from({ length: N + 1 }, (_, i) => inner(from + (to - from) * i / N, -0.05)), ...Array.from({ length: N + 1 }, (_, i) => { const u = 1 - i / N; return inner(from + (to - from) * u, deep * (0.9 + 0.1 * Math.sin(u * 9)) * Math.min(1, 0.35 + 6 * Math.min(u, 1 - u))); })];
  P.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y - 0.055, 0);
  const out = [st(g, [0x9a6242, 0xdca76f, 0xf5cf98])];
  for (const u of [0.12, 0.5, 0.88]) { const b = from + (to - from) * u, [x, z] = inner(b, 0.0), [x2, z2] = inner(b, deep * 0.72); out.push(rope([[x, y - 0.24, z], [(x + x2) / 2, y - 0.17, (z + z2) / 2], [x2, y - 0.05, z2]], 0.024, T.bark)); }
  return out;
}
const onShelf = (b, y, parts, size = 1, k = 0.15, lean = 0) => { const [x, z] = inner(b, k); return G(G(parts, F, [0, 0, lean], size), [x, y, z], [0, -b, 0]); };
/** Books side by side from b on. */
const books = (b, y, list, k = 0.13) => { const out = []; for (const [t, w, h, lean = 0] of list) { const a = w / (HR * 0.86); b += a / 2 + 0.006 + Math.abs(lean) * 0.07; out.push(...onShelf(b, y, spine(t, w, h), 1, k, lean)); b += a / 2 + Math.abs(lean) * 0.05; } return out; };
export { F, S2, V, PI, THREE, T, G, all, ell, cap, skin, tint, step, calm, st, rope, curve, lids, jar, tr, brows, bags, hand, locks, rune, books, shelf, onShelf, hollowStump, onEgg, ball, petal, tube, turned, put, bare, join, blend2 };
