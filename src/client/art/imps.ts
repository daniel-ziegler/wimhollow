// Concept art, not used by the game: eight takes on the thistle imp, in tiles, facing +z. cub() and hog() were picked.
// Each takes a pose, "calm" or "leap" (in the air, mid-pounce).
import * as THREE from 'three';
import { COLORS, INK } from '../view/palette';
import { ball, lathe, Model, O, spike, tube, type P } from './model';
const { plums, pinks, golds, violets, woods } = COLORS, TAU = Math.PI * 2, WHITE = 0xffffff, CREAM = 0xfbeed2, BLUSH = 0xec86aa;
const TUFT = [violets[2], pinks[0], pinks[2], 0xf58fbd, 0xffc4dc];
export type Pose = 'calm' | 'leap';
const both = (fn: (s: number) => void) => [-1, 1].forEach(fn);
const wrap = (n: number, fn: (a: number, i: number) => void, off = 0) => { for (let i = 0; i < n; i++) fn((i + off) / n * TAU, i); };

/** A thistle flower opening along +y. */
function tuft(m: Model, at: P, turn: P, s: number, colors: readonly number[] = TUFT, wide = 1) {
  m.in(at, turn, s, () => colors.forEach((c, k) => {
    const n = [12, 11, 9, 7, 3][k]!, up = [0.2, 0.48, 0.78, 1.08, 1.4][k]!, long = [0.68, 0.84, 0.94, 1, 1][k]!;
    wrap(n, (a, i) => m.add(spike(), c, [Math.sin(a) * (0.25 - k * 0.05), k * 0.03, Math.cos(a) * (0.25 - k * 0.05)], [(Math.PI / 2 - up) * wide, a, 0], [0.11, long * (0.92 + (i * 7 % 5) * 0.04), 0.065]), k * 0.5);
  }));
}
export interface Face { /** Color of the petals over the eyes. angry tilts them down. size: their length as a share of the eye's width. */ brow?: number; angry?: boolean | 'kind'; browSize?: number; x: number; y: number; w: number; h?: number; iris: number; glint: number; pupil?: number; lid?: number; slant?: number; skin?: number; my?: number; mouth: 'cat' | 'pout' | 'open' | 'grin' | 'smile' | 'none' | 'tiny'; mw?: number; blush?: number | null; bx?: number; by?: number }
/** A face on an egg of size R around the present origin. x and y are shares of R; sizes are in tiles. */
export function face(m: Model, R: P, f: Face) {
  const at = (x: number, y: number, out = 0): P => [x * R[0], y * R[1], Math.sqrt(Math.max(0, 1 - x * x - y * y)) * R[2] + out];
  const on = (x: number, y: number, out: number, fn: () => void) => { const p = at(x, y), n = new THREE.Vector3(p[0] / R[0] ** 2, p[1] / R[1] ** 2, p[2] / R[2] ** 2).normalize(); m.in([p[0] + n.x * out, p[1] + n.y * out, p[2] + n.z * out], [-Math.asin(n.y), Math.atan2(n.x, n.z), 0], 1, fn); };
  const w = f.w, h = f.h ?? w * 1.15, pup = f.pupil ?? 0.62;
  both(s => on(s * f.x, f.y, -w * 0.05, () => {
    m.add(ball(24, 16), INK, O, O, [w, h, w * 0.4]);
    m.spot(f.iris, [0, -h * 0.1, w * 0.14], [w * 0.84, h * 0.8, w * 0.33]);
    m.spot(f.glint, [0, -h * 0.42, w * 0.21], [w * 0.52, h * 0.34, w * 0.27]);
    m.spot(INK, [0, h * 0.1, w * 0.25], [w * pup, h * pup, w * 0.27]);
    m.spot(WHITE, [-w * 0.3, h * 0.34, w * 0.45], [w * 0.29, h * 0.27, w * 0.12]); m.spot(WHITE, [w * 0.34, -h * 0.3, w * 0.44], [w * 0.12, h * 0.11, w * 0.08]);
    if (f.brow !== undefined) { const k = (f.browSize ?? 1) * w; m.add(spike(10), f.brow, [s * k * 0.86, h * (f.angry === 'kind' ? 1.42 : f.angry ? 0.98 : 1.18), w * 0.42], [-0.12, 0, s * (f.angry === 'kind' ? 1.4 : f.angry ? 2.12 : 1.86)], [k * 0.36, k * 1.75, k * 0.34]); }
    if (f.lid) m.add(new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, f.lid), f.skin ?? plums[2], O, [0.12, 0, s * (f.slant ?? 0)], [w * 1.1, h * 1.08, w * 0.62]);
  }));
  if (f.blush !== null) both(s => on(s * (f.bx ?? f.x + 0.2), f.by ?? f.y - 0.42, 0, () => m.spot(f.blush ?? BLUSH, O, [w * 0.55, w * 0.32, 0.008])));
  const y = f.my ?? f.y - 0.45, k = f.mw ?? w * 1.1, line = (pts: [number, number][]) => m.mark(tube(pts.map(([a, b]) => at(a * k / R[0], y + b * k / R[1], 0.002)), t => 0.011 * (0.6 + 0.4 * Math.sin(Math.PI * t)), 20, 6), INK);
  const fang = (x: number, dy: number, up = false) => on(x * k / R[0], y + dy * k / R[1], 0.004, () => m.add(new THREE.ConeGeometry(0.018, 0.042, 8), 0xfffaf0, [0, up ? 0.02 : -0.02, 0], [up ? 0 : Math.PI, 0, 0]));
  if (f.mouth === 'cat') { line([[-0.9, 0.2], [-0.65, -0.2], [-0.25, -0.2], [0, 0.18]]); line([[0, 0.18], [0.25, -0.2], [0.65, -0.2], [0.9, 0.2]]); both(s => fang(s * 0.45, -0.22)); }
  if (f.mouth === 'pout') { line([[-0.6, -0.2], [-0.3, 0.12], [0, 0.2], [0.3, 0.12], [0.6, -0.2]]); fang(0.35, 0.05); }
  if (f.mouth === 'tiny') { line([[-0.55, -0.22], [-0.25, 0.08], [0, 0.18], [0.25, 0.08], [0.55, -0.22]]); fang(0, 0.12); }
  if (f.mouth === 'smile') line([[-0.6, 0.15], [-0.3, -0.15], [0, -0.22], [0.3, -0.15], [0.6, 0.15]]);
  if (f.mouth === 'grin') { line([[-1.1, 0.35], [-0.6, -0.12], [0, -0.25], [0.6, -0.12], [1.1, 0.35]]); fang(0.6, -0.12); fang(-0.6, -0.12); }
  if (f.mouth === 'open') { on(0, y, 0, () => { m.spot(0x5a1f48, O, [k * 0.85, k * 0.62, 0.014]); m.spot(pinks[2], [0, -k * 0.28, 0.006], [k * 0.5, k * 0.27, 0.012]); }); both(s => fang(s * 0.45, 0.5)); }
}
const leaf = (m: Model, at: P, turn: P, size: P, c: number, inner?: number) => m.in(at, turn, 1, () => { m.add(spike(10), c, O, O, size); if (inner) m.mark(spike(10), inner, [0, size[1] * 0.12, size[2] * 0.6], O, [size[0] * 0.55, size[1] * 0.74, size[2] * 0.7]); });
/** A pointed ear along +y, widest near its base. */
const ear = () => { const g = new THREE.SphereGeometry(1, 16, 14).translate(0, 1, 0).scale(1, 0.5, 1), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = 1.45 * (1 - p.getY(i) ** 1.6 * 0.86); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } g.computeVertexNormals(); return g; };
const foot = (m: Model, at: P, s = 1, c: number = woods[0]) => m.blob(c, at, [0.075 * s, 0.05 * s, 0.105 * s]);

/** A lion cub on four paws, with the thistle for a mane. */
export function cub(p: Pose) {
  const m = new Model(), up = p === 'leap', fur = plums[2], R: P = [0.29, 0.25, 0.24];
  m.in([0, up ? 0.3 : 0, 0], [up ? -0.42 : 0, 0, 0], 1, () => {
    m.add(ball(26, 18), fur, [0, 0.27, -0.17], O, [0.2, 0.18, 0.28]);
    both(s => {
      m.add(tube([[s * 0.13, 0.26, -0.33], [s * 0.16, 0.14, -0.36], [s * 0.15, 0.04, up ? -0.55 : -0.34]], t => 0.075 - 0.02 * t), plums[1]); m.blob(plums[0], [s * 0.15, 0.045, up ? -0.55 : -0.31], [0.07, 0.05, 0.09]);
      const hand: P = up ? [s * 0.27, 0.34, 0.42] : [s * 0.14, 0.045, 0.12];
      m.add(tube([[s * 0.12, 0.27, 0], [s * (up ? 0.22 : 0.15), up ? 0.24 : 0.15, up ? 0.2 : 0.04], hand], t => 0.07 - 0.012 * t), plums[1]); m.blob(plums[0], hand, [0.075, up ? 0.075 : 0.05, 0.085]);
    });
    m.add(tube([[0, 0.32, -0.42], [0.08, 0.36, -0.62], [0.2, 0.55, -0.68]], t => 0.035 - 0.008 * t), fur); tuft(m, [0.2, 0.54, -0.68], [0, 0, -0.35], 0.24);
    m.in([0, 0.52, 0.12], [up ? 0.05 : -0.3, up ? 0 : 0.12, up ? 0 : 0.08], 1, () => {
      ([[17, 0.36, -0.55, 0, violets[2]], [16, 0.35, -0.3, 0.5, pinks[0]], [15, 0.29, -0.05, 0, 0xf58fbd], [14, 0.215, 0.2, 0.5, 0xffc4dc]] as const).forEach(([n, long, tilt, off, c], k) => wrap(n, (a, i) => m.in(O, [0, 0, a], 1, () => m.add(spike(), c, [0, 0.17, -0.1 + k * 0.035], [tilt, 0, 0], [0.058, long * (0.94 + i % 3 * 0.06) * (up ? 1.15 : 1), 0.028])), off));
      m.add(ball(28, 20), fur, [0, 0, 0.05], O, R);
      both(s => m.in([s * 0.19, 0.2, 0.09], [0, 0, -s * 0.5], 1, () => { m.blob(fur, O, [0.085, 0.09, 0.05]); m.spot(pinks[2], [0, 0.005, 0.035], [0.05, 0.055, 0.03]); }));
      m.in([0, 0, 0.05], O, 1, () => { face(m, R, { x: 0.46, y: 0.02, w: 0.083, h: 0.095, iris: golds[1], glint: golds[2], mouth: up ? 'open' : 'cat', my: up ? -0.5 : -0.52, mw: 0.075, brow: 0xf58fbd, angry: up, by: -0.36, bx: 0.7 }); m.spot(0x5a2a4d, [0, -0.08, 0.232], [0.03, 0.02, 0.02]); });
    });
  });
  return m;
}
/** Nothing but fluff, a face and feet. */
export function puff(p: Pose) {
  const m = new Model(), up = p === 'leap', c: P = [0, 0.43, 0];
  both(s => foot(m, [s * 0.13, up ? 0.12 : 0.05, up ? -0.02 : 0.1], 1.05));
  m.in([0, up ? 0.16 : 0, 0], [up ? -0.38 : -0.3, 0, 0], 1, () => m.in(c, O, 1, () => {
    m.add(ball(24, 18), pinks[1], O, O, 0.29);
    const n = 210; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), z = Math.cos(a) * r; if (z > 0.66) continue;
      const col = y > 0.62 ? 0xffc4dc : y > 0.2 ? 0xf58fbd : y > -0.2 ? pinks[2] : y > -0.55 ? pinks[0] : violets[2];
      m.add(spike(), col, [Math.sin(a) * r * 0.2, y * 0.2, z * 0.2], [Math.acos(y) , a, 0], [0.05, (0.23 + i % 4 * 0.016) * (up ? 1.35 : 1) * (y < -0.6 ? 0.75 : 1), 0.028]); }
    const R: P = [0.255, 0.215, 0.13];
    m.in([0, -0.005, 0.2], O, 1, () => { m.add(ball(28, 18), plums[2], O, O, R); face(m, R, { x: 0.45, y: 0.08, w: 0.08, h: 0.094, iris: 0x8a4fb8, glint: 0xd3a0f0, pupil: 0.66, mouth: up ? 'open' : 'pout', my: -0.5, mw: 0.065, bx: 0.76, by: -0.28, ...(up ? { lid: 0.85, slant: 0.45 } : {}) }); });
    both(s => m.add(new THREE.CapsuleGeometry(0.04, 0.09, 6, 10), plums[1], [s * (up ? 0.36 : 0.31), up ? 0.18 : -0.12, 0.2], [0.3, 0, s * (up ? -0.7 : 0.6)]));
  }));
  return m;
}
/** Hides under a thistle bud that is far too big for it. */
export function budcap(p: Pose) {
  const m = new Model(), up = p === 'leap', skin = plums[1];
  both(s => foot(m, [s * 0.1, up ? 0.16 : 0.05, up ? -0.1 : 0.07], 0.95, woods[0]));
  m.in([0, up ? 0.18 : 0, 0], [up ? -0.12 : -0.1, 0, 0], 1, () => {
    m.add(lathe([[0, 0.06], [0.13, 0.07], [0.2, 0.16], [0.205, 0.27], [0.19, 0.4], [0, 0.52]]), skin);
    both(s => { const h: P = up ? [s * 0.4, 0.5, 0.18] : [s * 0.27, 0.16, 0.12]; m.add(tube([[s * 0.17, 0.3, 0.03], [s * 0.29, up ? 0.32 : 0.25, 0.08], h], t => 0.045 - 0.006 * t), skin); m.blob(plums[0], h, 0.058); });
    const R: P = [0.215, 0.2, 0.2];
    m.in([0, 0.3, 0.02], [up ? -0.1 : -0.3, 0, 0], 1, () => { m.add(ball(26, 18), skin, O, O, R); face(m, R, { x: 0.42, y: up ? 0.16 : 0.12, w: 0.074, h: 0.088, iris: golds[1], glint: golds[3], pupil: 0.5, mouth: up ? 'open' : 'smile', my: -0.46, mw: 0.06, bx: 0.72, by: -0.3 }); });
    // the bud: scales in rows, each with a pale thorn
    m.in([0, up ? 0.52 : 0.47, -0.04], [up ? -0.35 : -0.1, 0, up ? 0.1 : 0.2], 1, () => {
      const prof: [number, number][] = [[0.25, 0], [0.32, 0.06], [0.345, 0.16], [0.31, 0.28], [0.22, 0.38], [0.15, 0.43]];
      m.add(lathe([[0, 0.02], ...prof, [0, 0.45]]), violets[0]);
      prof.slice(0, 5).forEach(([r, y], k) => wrap(13 - k * 2, (a) => { const c = [violets[2], violets[1], violets[2], violets[1], 0xa596e6][k]!; m.in([Math.sin(a) * r * 0.98, y + 0.0, Math.cos(a) * r * 0.98], [[-0.05, -0.05, -0.32, -0.75, -0.9][k]! + 0.22, a, 0], 1, () => { m.add(spike(8), c, [0, -0.03, 0], O, [0.085 - k * 0.008, 0.185, 0.03]); m.add(new THREE.ConeGeometry(0.014, 0.05, 6), golds[3], [0, 0.17, 0]); }); }, k * 0.5));
      tuft(m, [0, 0.4, 0], O, up ? 0.44 : 0.38, [pinks[0], pinks[2], 0xf58fbd, 0xffc4dc, 0xffdcea], up ? 1 : 0.62);
    });
  });
  return m;
}
/** A hedgehog whose spines are petals. */
export function hog(p: Pose) {
  const m = new Model(), up = p === 'leap', fur = CREAM, back = plums[1];
  both(s => foot(m, [s * 0.13, up ? 0.1 : 0.045, up ? -0.12 : -0.12], 0.95));
  m.in([0, up ? 0.12 : 0, 0], [up ? -0.75 : -0.12, 0, 0], 1, () => {
    m.add(ball(28, 20), back, [0, 0.29, -0.1], O, [0.27, 0.235, 0.31]);
    const n = 230, C: P = [0.25, 0.22, 0.3]; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), z = Math.cos(a) * r, x = Math.sin(a) * r; if (y < -0.35 || z > 0.42 + Math.max(0, y) * 0.35) continue;
      const d = new THREE.Vector3(x * 0.95, y * 0.9 + 0.12, z * 0.7 - (up ? 0.2 : 0.55)).normalize(), t = (z + 1) / 1.7, c = y < -0.05 ? violets[2] : t > 0.75 ? 0xffc4dc : t > 0.5 ? 0xf58fbd : t > 0.28 ? pinks[2] : pinks[0];
      m.add(spike(), c, [x * C[0] * 0.85, 0.29 + y * C[1] * 0.85, -0.1 + z * C[2] * 0.85], [Math.acos(d.y), Math.atan2(d.x, d.z), 0], [0.05, 0.25 + i % 4 * 0.016, 0.03]); }
    both(s => { m.add(ball(), fur, up ? [s * 0.24, 0.42, 0.2] : [s * 0.13, 0.07, 0.17], up ? [0.5, 0, -s * 0.7] : O, up ? [0.05, 0.1, 0.05] : [0.06, 0.06, 0.075]); });
    const R: P = [0.225, 0.195, 0.2];
    m.in([0, 0.31, 0.16], [up ? 0.55 : -0.26, 0, 0], 1, () => {
      both(s => { m.blob(back, [s * 0.18, 0.13, -0.02], [0.07, 0.075, 0.04]); m.spot(pinks[2], [s * 0.18, 0.13, 0.015], [0.042, 0.047, 0.025]); });
      m.add(ball(28, 20), fur, O, O, R);
      m.add(lathe([[0, 0], [0.1, 0], [0.08, 0.05], [0.045, 0.095], [0, 0.11]]).rotateX(Math.PI / 2), fur, [0, -0.055, 0.155], [0.05, 0, 0]);
      m.add(ball(), 0x5a2a4d, [0, -0.045, 0.27], O, [0.034, 0.028, 0.026]); m.spot(WHITE, [-0.01, -0.032, 0.292], [0.009, 0.007, 0.004]);
      face(m, R, { x: 0.5, y: 0.2, w: 0.062, h: 0.074, iris: 0x7d3f5e, glint: 0xe27fa6, pupil: 0.66, skin: back, mouth: 'smile', my: -0.62, mw: 0.05, bx: 0.76, by: -0.18, brow: pinks[2], browSize: 0.75, angry: 'kind' });
    });
  });
  return m;
}
/** Gone to seed: a white dandelion-like head that floats. */
export function down(p: Pose) {
  const m = new Model(), up = p === 'leap', skin = violets[2];
  m.in([0, up ? 0.3 : 0.13, 0], [up ? -0.05 : -0.1, 0, up ? 0.12 : 0], 1, () => {
    m.add(lathe([[0, 0], [0.05, 0.03], [0.12, 0.13], [0.135, 0.22], [0.1, 0.34], [0, 0.38]]), skin);
    wrap(8, a => m.add(spike(8), violets[0], [Math.sin(a) * 0.08, 0.31, Math.cos(a) * 0.08], [2.35, a, 0], [0.05, 0.16, 0.02]));
    both(s => { leaf(m, [s * 0.1, 0.23, 0.03], [0.2, 0, -s * (up ? 0.7 : 1.9)], [0.055, 0.26, 0.025], violets[1]); m.add(tube([[s * 0.05, 0.07, 0], [s * 0.07, -0.02, 0.01], [s * (up ? 0.13 : 0.06), -0.09, up ? -0.1 : 0.03]], t => 0.028 - 0.01 * t), violets[0]); });
    const R: P = [0.235, 0.215, 0.215];
    m.in([0, 0.52, 0], [-0.3, 0, 0], 1, () => {
      const n = 190; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), z = Math.cos(a) * r; if (z > 0.42 || y < -0.55) continue; const l = (0.44 + i % 3 * 0.035) * (up ? 1.12 : 1), turn: P = [Math.acos(y), a, 0];
        m.in(O, turn, 1, () => { m.mark(new THREE.CylinderGeometry(0.006, 0.006, l, 5), 0xd9cdf0, [0, l / 2, 0]); m.add(spike(6), i % 3 ? 0xfffaf0 : 0xe9dcf8, [0, l * 0.55, 0], O, [0.036, l * 0.55, 0.036]); }); }
      m.add(ball(28, 20), skin, O, O, R);
      face(m, R, { x: 0.46, y: 0.0, w: 0.078, h: 0.092, iris: 0x4a6fd0, glint: 0xb4dcfa, pupil: 0.62, skin, mouth: up ? 'open' : 'smile', my: -0.5, mw: 0.055, bx: 0.74, by: -0.36, lid: up ? 0.85 : 0.75, slant: up ? 0.4 : -0.1 });
    });
  });
  return m;
}
/** The storybook imp: big leaf ears, a thistle mohawk and a tail. */
export function goblin(p: Pose) {
  const m = new Model(), up = p === 'leap', skin = plums[2], R: P = [0.3, 0.235, 0.24];
  m.in([0, up ? 0.24 : 0, 0], [up ? 0.12 : 0, 0, 0], 1, () => {
    both(s => { m.add(tube([[s * 0.08, 0.2, 0], [s * (up ? 0.2 : 0.1), 0.12, up ? 0.08 : 0.02], [s * (up ? 0.17 : 0.1), 0.05, up ? -0.06 : 0.03]], t => 0.055 - 0.01 * t), plums[1]); foot(m, [s * (up ? 0.17 : 0.1), 0.045, up ? -0.04 : 0.06], 0.85, plums[0]);
      const h: P = up ? [s * 0.42, 0.52, 0.2] : [s * 0.25, 0.14, 0.14]; m.add(tube([[s * 0.11, 0.33, 0.02], [s * 0.26, up ? 0.35 : 0.27, 0.06], h], t => 0.042 - 0.006 * t), plums[1]); for (const q of [-0.6, 0, 0.6]) m.add(spike(8), plums[1], h, [up ? 0.2 : 2.6, 0, q - s * 0.2], [0.026, 0.105, 0.022]); });
    m.add(lathe([[0, 0.12], [0.13, 0.15], [0.155, 0.24], [0.11, 0.38], [0, 0.42]]), skin);
    wrap(11, a => m.add(spike(8), violets[1], [Math.sin(a) * 0.1, 0.3, Math.cos(a) * 0.1], [2.65, a, 0], [0.055, 0.2, 0.022])); wrap(11, a => m.add(spike(8), violets[2], [Math.sin(a) * 0.08, 0.34, Math.cos(a) * 0.08], [2.5, a, 0], [0.045, 0.15, 0.02]), 0.5);
    m.add(tube([[0, 0.2, -0.12], [0.1, 0.12, -0.32], [0.32, 0.2, -0.38], [0.4, 0.42, -0.3]], t => 0.034 - 0.012 * t), skin); tuft(m, [0.4, 0.41, -0.3], [0, 0, -0.1], 0.17);
    m.in([0, 0.6, 0.02], [up ? -0.42 : -0.34, 0, up ? 0 : -0.07], 1, () => {
      both(s => m.in([s * 0.2, 0.03, -0.01], [0, -s * 0.3, -s * (up ? 0.85 : 1.22)], 1, () => { m.add(ear(), skin, O, O, [0.115, 0.52, 0.035]); m.mark(ear(), pinks[2], [0, 0.07, 0.022], O, [0.07, 0.38, 0.026]); }));
      m.add(ball(28, 20), skin, O, O, R);
      for (let i = 0; i < 9; i++) { const t = i / 8, a = 0.72 - t * 2.3; for (const s of [-1, 0, 1]) m.add(spike(), s ? (i % 2 ? pinks[0] : pinks[2]) : i % 2 ? 0xffc4dc : 0xf58fbd, [s * 0.02, Math.cos(a) * R[1] * 0.9, Math.sin(a) * R[2] * 0.9], [a * 0.95 - (up ? 0 : 0.1), 0, -s * 0.32], [0.042, (0.34 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.3))) * (s ? 0.8 : 1), 0.034]); }
      face(m, R, { x: 0.43, y: -0.02, w: 0.085, h: 0.1, iris: pinks[1], glint: pinks[3], mouth: up ? 'open' : 'grin', my: -0.5, mw: 0.075, lid: up ? 1.05 : 0.8, slant: 0.35, bx: 0.72, by: -0.4 });
    });
  });
  return m;
}
/** A round little bird. Real finches love thistles. */
export function finch(p: Pose) {
  const m = new Model(), up = p === 'leap', body = plums[1], R: P = [0.3, 0.3, 0.29];
  both(s => { const y = up ? 0.2 : 0; m.add(tube([[s * 0.1, 0.18 + y, 0], [s * 0.11, 0.09 + y, 0], [s * 0.11, 0.03 + y, up ? 0.1 : 0.03]], () => 0.019, 8, 7), golds[0]); for (const q of [-0.5, 0, 0.5]) m.add(new THREE.CapsuleGeometry(0.017, 0.06, 4, 7).rotateX(Math.PI / 2), golds[0], [s * 0.11 + Math.sin(q) * 0.045, 0.018 + y, (up ? 0.1 : 0.03) + Math.cos(q) * 0.045], [up ? 0.5 : 0, q, 0]); });
  m.in([0, up ? 0.22 : 0, 0], [up ? -0.3 : -0.26, 0, 0], 1, () => m.in([0, 0.4, 0], O, 1, () => {
    m.add(ball(30, 22), body, O, O, R); m.mark(ball(26, 18), CREAM, [0, -0.09, 0.075], O, [0.235, 0.2, 0.235]);
    for (let i = -2; i <= 2; i++) m.add(spike(8), [pinks[0], pinks[2], 0xf58fbd][Math.abs(i)]!, [i * 0.03, -0.04, -0.24], [-1.15, 0, i * 0.24], [0.055, 0.32, 0.022]);
    both(s => { for (let k = 2; k >= 0; k--) leaf(m, [s * (0.265 - k * 0.004), 0.06, -0.02 - k * 0.02], up ? [0.1, 0, -s * (0.75 + k * 0.4)] : [0.1, 0, -s * (2.45 + k * 0.2)], up ? [0.085, 0.5 - k * 0.05, 0.028] : [0.075, 0.36 - k * 0.04, 0.05], [violets[2], violets[1], violets[0]][k]!); });
    tuft(m, [0, 0.245, -0.03], [-0.3, 0, 0], up ? 0.4 : 0.34, TUFT, up ? 1 : 0.8);
    face(m, R, { x: 0.42, y: 0.18, w: 0.078, h: 0.09, iris: 0x8a4fb8, glint: 0xd3a0f0, pupil: 0.68, skin: body, mouth: 'none', lid: up ? 1 : 0.65, slant: 0.42, bx: 0.66, by: -0.16 });
    m.in([0, -0.015, 0.285], [0, 0, 0], 1, () => { m.add(new THREE.ConeGeometry(0.058, 0.13, 10).rotateX(Math.PI / 2), golds[1], [0, 0.012, 0.045], [up ? -0.4 : 0.12, 0, 0], [1.1, 0.75, 1]); m.add(new THREE.ConeGeometry(0.045, 0.08, 10).rotateX(Math.PI / 2), golds[0], [0, -0.025, 0.025], [up ? 0.65 : 0.25, 0, 0], [1.1, 0.7, 1]); });
  }));
  return m;
}
/** A root baby that pulled itself out of the ground. */
export function root(p: Pose) {
  const m = new Model(), up = p === 'leap', pale = 0xf7dfc4, rosy = 0xe9a0b4;
  m.in([0, up ? 0.2 : 0, 0], [up ? -0.28 : -0.12, 0, up ? -0.08 : 0], 1, () => {
    both(s => { m.add(tube([[s * 0.09, 0.2, 0], [s * 0.13, 0.1, 0.02], [s * (up ? 0.2 : 0.14), 0.02, up ? -0.12 : 0.06], [s * (up ? 0.24 : 0.2), up ? -0.04 : 0.02, up ? -0.18 : 0.16]], t => 0.085 * (1 - t) + 0.014), pale);
      m.add(tube([[s * 0.24, 0.4, 0.04], [s * 0.36, up ? 0.46 : 0.33, 0.09], up ? [s * 0.45, 0.62, 0.14] : [s * 0.38, 0.21, 0.14]], t => 0.05 * (1 - t) + 0.016), pale); m.add(tube([[s * 0.36, up ? 0.47 : 0.32, 0.09], [s * 0.42, up ? 0.47 : 0.29, 0.12], [s * 0.47, up ? 0.51 : 0.26, 0.13]], t => 0.022 * (1 - t) + 0.009, 10), pale); });
    m.add(lathe([[0, 0.1], [0.12, 0.12], [0.24, 0.22], [0.3, 0.36], [0.285, 0.5], [0.2, 0.61], [0, 0.66]]), pale);
    m.mark(lathe([[0.2905, 0.475], [0.291, 0.5], [0.21, 0.612], [0, 0.668]]), rosy); wrap(9, (a) => m.mark(spike(8), rosy, [Math.sin(a) * 0.268, 0.52, Math.cos(a) * 0.268], [Math.PI - 0.12, a, 0], [0.06, 0.13, 0.03]));
    for (const [a, y, l] of [[0.75, 0.25, 0.05], [-0.9, 0.31, 0.06], [-0.5, 0.2, 0.04]] as const) { const r = 0.292 - Math.abs(y - 0.38) * 0.3; m.mark(new THREE.CapsuleGeometry(0.007, l, 3, 5).rotateZ(Math.PI / 2), 0xd9a583, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]); }
    m.in([0, 0.385, 0], O, 1, () => face(m, [0.3, 0.29, 0.3], { x: 0.4, y: 0.08, w: 0.07, h: 0.085, iris: 0x5b3a8c, glint: 0xb884d6, pupil: 0.7, skin: pale, mouth: up ? 'open' : 'pout', my: -0.3, mw: 0.058, bx: 0.64, by: -0.18, blush: 0xf09aa6, ...(up ? { lid: 0.9, slant: 0.45 } : {}) }));
    wrap(9, a => leaf(m, [Math.sin(a) * 0.08, 0.63, Math.cos(a) * 0.08], [Math.cos(a) > 0.5 ? 1.25 : 1.6, a, 0], [0.065, Math.cos(a) > 0.5 ? 0.2 : 0.3, 0.026], violets[1]));
    tuft(m, [0, 0.64, -0.01], [-0.12, 0, 0], up ? 0.46 : 0.4, TUFT.slice(1), up ? 0.95 : 0.6);
  });
  return m;
}
export const IMPS = { cub, puff, budcap, hog, down, goblin, finch, root };
