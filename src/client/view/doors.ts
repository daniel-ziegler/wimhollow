// Doors that aren't planks or panels: painted ones, colored glass, iron, cloth, leaves, stone and wicker. They come in every style, which gives the frame and the paint or cloth its color.
// Each is drawn from its hinge at 0, on both of its faces, so that it can turn. at: where a point this far from the hinge is along x.
import * as THREE from 'three';
import type { Cut } from '../../rules/house';
import { COLORS } from './palette';
import { bare, fine, put } from './shapes';
import { petal, soft, tube, type Tones } from './soft';
import { box, roll, type Look } from './house';

const { golds } = COLORS, QUARTER = Math.PI / 2;
const GOLD: Tones = [golds[0], golds[1], golds[2]], IRON: Tones = [0x2c3040, 0x4b5265, 0x7c8598], REED: Tones = [0x8f6a40, 0xcfa566, 0xecd09a], CREAM: Tones = [0xd9c39c, 0xfff0d2, 0xfffaf0], ROSE: Tones = [0xa94a62, 0xe07f8c, 0xf8b6b4];
const LEAVES: readonly Tones[] = [[0x2f6844, 0x57995a, 0x8cc47c], [0x3c7a48, 0x6fae5e, 0xa4d284], [0x28594a, 0x478468, 0x78b48c]];
/** Colored glass, a little pale, so that it goes with every style. */
const GLASS: readonly Tones[] = [[0x4f9fb0, 0x7cc8cc, 0xb4e6de], [0xc07a88, 0xeba6a6, 0xfad0c6], [0xc89a48, 0xf2cc78, 0xfde8b0], [0x6a9f68, 0x9ccc8c, 0xccecb4], [0x8478b4, 0xb4a4d8, 0xdccff0]];
/** The cloth of a style: the color of its doors, and rose where those are brown, or it would look like wood. */
export const clothOf = (door: Tones): Tones => { const [, main] = door, r = main >> 16, g = (main >> 8) & 255, b = main & 255; return r > g * 1.1 && r > b * 1.3 ? ROSE : door; };
export const OTHER_DOORS = ['flower', 'moon', 'stained', 'irongate', 'curtain', 'leaves', 'slab', 'woven'] as const satisfies readonly Cut[];
export const isOther = (cut: Cut): cut is (typeof OTHER_DOORS)[number] => (OTHER_DOORS as readonly Cut[]).includes(cut);
const bright = (color: number) => { const c = new THREE.Color(color); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
const disc = (r: number, deep: number, tones: Tones, x: number, y: number, z = 0) => soft(new THREE.CylinderGeometry(r, r, deep, 28).rotateX(QUARTER).translate(x, y, z), tones);
/** The same on both faces. */
const faces = (draw: (z: 1 | -1) => THREE.BufferGeometry[]) => [...draw(1), ...draw(-1)];

export function otherLeaf(cut: (typeof OTHER_DOORS)[number], wide: number, high: number, { door, trim, base }: Look, at: (far: number) => number, open: boolean): THREE.BufferGeometry[] {
  const mid = at(wide / 2), foot = 0.05, top = high - 0.02, tall = top - foot, RIM = 0.085, all: THREE.BufferGeometry[] = [], b = (w: number, low: number, up: number, deep: number, tones: Tones, x = mid, by = 1) => box(w, up - low, deep, tones, [x, (low + up) / 2, 0], 0, by);
  const rim = (tones: Tones, deep = 0.1) => [at(RIM / 2), at(wide - RIM / 2)].map(x => b(RIM, foot, top, deep, tones, x)).concat(b(wide - 2 * RIM + 0.01, foot, foot + RIM, deep - 0.004, tones), b(wide - 2 * RIM + 0.01, top - RIM, top, deep - 0.004, tones));
  const small = Math.min(1, wide / 0.76);
  if (cut === 'flower') {
    // Painted in one color, with a tall flower on it.
    all.push(b(wide - 0.02, foot + 0.01, top - 0.01, 0.06, door, mid, 1.05), ...rim(door, 0.09)); const y = foot + 0.66 * tall, own = bright(door[1]) > 0.42 ? ROSE : CREAM, green = bright(door[1]) > 0.42 ? LEAVES[0]! : LEAVES[1]!;
    all.push(...faces(s => [...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + 0.2; return fine(put(soft(new THREE.SphereGeometry(1, 12, 8).scale(0.052, 0.088, 0.012), own), [mid + Math.sin(a) * 0.115 * small, y + Math.cos(a) * 0.115 * small, s * 0.036], [0, 0, -a], small)); }), disc(0.055 * small, 0.03, GOLD, mid, y, s * 0.038),
      bare(box(0.024, y - 0.19 - foot - RIM, 0.016, green, [mid, (y - 0.19 + foot + RIM) / 2, s * 0.034])),
      ...[[-1, 0.3], [1, 0.42]].map(([side, h]) => fine(put(soft(new THREE.SphereGeometry(1, 12, 8).scale(0.042, 0.105, 0.012), green), [mid + side! * 0.085, foot + h! * tall - 0.06, s * 0.036], [0, 0, -side! * 0.95])))]));
  } else if (cut === 'moon') {
    all.push(b(wide - 0.02, foot + 0.01, top - 0.01, 0.06, door, mid, 0.94), ...rim(door, 0.09));
    const y = foot + 0.68 * tall, r = 0.17 * small, shape = new THREE.Shape(), way = Math.sign(at(1)); shape.absarc(0, 0, r, 0.75, Math.PI * 2 - 0.75, false); const x = Math.cos(0.75) * r, k = Math.sin(0.75) * r, c = x + 0.02 * small, R = Math.hypot(k, c - x); shape.absarc(c, 0, R, -Math.atan2(k, x - c), Math.atan2(k, x - c), true);
    const moon = () => { const g = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.011); g.computeVertexNormals(); return soft(way < 0 ? g.rotateY(Math.PI) : g, GOLD); };
    all.push(...faces(s => [put(moon(), [mid - way * 0.02, y, s * 0.036]), ...[[0.09, 0.02, 0.026], [0.17, 0.17, 0.017], [-0.17, -0.27, 0.02], [0.05, -0.33, 0.026], [0.19, -0.21, 0.015], [-0.07, -0.47, 0.016], [0.16, -0.52, 0.021]].map(([dx, dy, size]) => disc(size! * small, 0.022, GOLD, mid + way * dx! * small, y + dy!, s * 0.036))]));
  } else if (cut === 'stained') {
    // A round pane, and rays of colored glass from it to the frame.
    const half = wide / 2 - RIM, low = foot + 0.27 * tall, up = top - RIM, y = low + (up - low) * 0.56, r = 0.115 * small, N = 10, edge = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a); return Math.min(half / Math.max(1e-6, Math.abs(dx)), (dy > 0 ? up - y : y - low) / Math.max(1e-6, Math.abs(dy))); };
    const corners = [[half, up - y], [-half, up - y], [-half, low - y], [half, low - y]].map(([dx, dy]) => (Math.atan2(dy!, dx!) + Math.PI * 2) % (Math.PI * 2));
    all.push(...rim(trim), b(wide - 2 * RIM, foot + RIM, low, 0.07, door), b(wide - 2 * RIM, low - 0.035, low + 0.02, 0.098, trim));
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, z = (i + 1) / N * Math.PI * 2, on = [a, ...corners.filter(c => c > a && c < z).sort((p, q) => p - q), z], arc = Array.from({ length: 4 }, (_, k) => z - (z - a) * k / 3);
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([...on.map(t => new THREE.Vector2(Math.cos(t) * edge(t), Math.sin(t) * edge(t))), ...arc.map(t => new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r))]), { depth: 0.024, bevelEnabled: false }).translate(mid, y, -0.012);
      all.push(bare(soft(g, GLASS[[0, 1, 2, 3, 4, 0, 2, 1, 3, 4][i]!]!)));
      const far = edge(a); all.push(fine(put(box(far - r, 0.024, 0.045, IRON, [0, 0, 0]), [mid + Math.cos(a) * (far + r) / 2, y + Math.sin(a) * (far + r) / 2, 0], [0, 0, a]), 0.4));
    }
    all.push(bare(disc(r, 0.03, GLASS[2]!, mid, y)), fine(soft(new THREE.TorusGeometry(r, 0.016, 7, 26).scale(1, 1, 1.4).translate(mid, y, 0), IRON), 0.4));
  } else if (cut === 'irongate') {
    // Bars with curls between them, which you see through.
    const n = Math.max(4, Math.round((wide - 0.06) / 0.17)), rail = (y: number) => b(wide - 0.02, y - 0.022, y + 0.022, 0.05, IRON), low = foot + 0.36 * tall, up = foot + 0.6 * tall, bars = Array.from({ length: n + 1 }, (_, i) => 0.03 + (wide - 0.06) * i / n);
    all.push(rail(foot + 0.05), rail(low), rail(up), rail(top - 0.05));
    for (const [i, far] of bars.entries()) { const end = i === 0 || i === n; if (end) all.push(b(0.05, foot, top, 0.055, IRON, at(far))); else for (const [from, to] of [[foot + 0.05, low], [up, top - 0.05]] as const) all.push(soft(new THREE.CylinderGeometry(0.016, 0.016, to - from, 8).translate(at(far), (from + to) / 2, 0), IRON), soft(new THREE.SphereGeometry(0.03, 10, 8).translate(at(far), (from + to) / 2, 0), GOLD)); }
    const curls = wide > 1 ? 3 : 2, w = (wide - 0.08) / curls, size = Math.min(w / 2, (up - low) / 2) - 0.03;
    for (let i = 0; i < curls; i++) for (const s of [1, -1]) all.push(soft(tube(Array.from({ length: 20 }, (_, k) => { const t = k / 19, a = t * Math.PI * 3, R = size * (0.18 + 0.52 * (1 - t)); return [at(0.04 + w * (i + 0.5)) + s * (Math.cos(a) * R - size * 0.32), (low + up) / 2 + s * (Math.sin(a) * R + size * 0.28), 0] as const; }), () => 0.015, 30, 6), IRON));
  } else if (cut === 'curtain') {
    // Cloth on a rod. Open, it is gathered at its side.
    const n = Math.round(wide / 0.105), room = open ? wide * 0.34 : wide - 0.02, each = room / n, line = top - 0.09;
    all.push(soft(new THREE.CylinderGeometry(0.022, 0.022, wide + 0.04, 10).rotateZ(QUARTER).translate(mid, line + 0.03, 0), trim));
    for (let i = 0; i < n; i++) {
      const x = at(0.01 + (i + 0.5) * each), z = i % 2 ? 0.014 : -0.014, by = i % 2 ? 1.06 : 0.92, tones = clothOf(door).map(c => new THREE.Color(c).multiplyScalar(by).getHex()) as unknown as Tones, fold = (r: number, from: number, to: number, of: Tones, more = 1) => fine(soft(new THREE.CylinderGeometry(r * 0.94, r * more, to - from, 12).scale(1, 1, open ? 1 : 0.6).translate(x, (from + to) / 2, z), of), 0.6), r = Math.max(0.035, each * 0.62);
      all.push(fold(r, foot + 0.2, line, tones), fold(r * 1.03, foot + 0.12, foot + 0.2, CREAM), fold(r * 1.03, foot + 0.02, foot + 0.12, tones, 1.05), soft(new THREE.TorusGeometry(0.03, 0.009, 6, 14).rotateY(QUARTER).translate(x, line + 0.03, 0), GOLD));
    }
    if (open) all.push(box(room + 0.05, 0.07, 0.13, GOLD, [at(room / 2 + 0.01), foot + 0.5 * tall, 0]));
  } else if (cut === 'leaves') {
    // Rows of leaves that hang over each other, in a frame of bark.
    const rows = 7, n = Math.max(3, Math.round((wide - 0.1) / 0.2)), h = (tall - 0.12) / rows;
    all.push(b(wide - 0.05, foot + 0.02, top - 0.02, 0.03, LEAVES[2]!, mid, 0.8), ...[at(0.03), at(wide - 0.03)].map(x => b(0.06, foot, top, 0.15, trim, x)), b(wide - 0.1, top - 0.07, top, 0.146, trim));
    for (let i = 0; i < rows; i++) { const shift = i % 2 ? 0.5 : 0, many = n - (i % 2 ? 1 : 0), w = (wide - 0.12) / n; for (let k = 0; k < many; k++) { const s = i * 7 + k * 3, x = at(0.06 + (k + 0.5 + shift) * w), y = foot + 0.05 + (i + 1) * h, long = Math.min(h * 1.55, y - foot + 0.01); all.push(...faces(z => [put(soft(petal({ long, wide: w * 1.2, thick: 0.014, cup: 0, bend: 0, tip: 1.6, belly: 0.5, rows: 8, sides: 8 }), LEAVES[Math.floor(roll(s, 4) * 3)]!), [x, y, z * 0.024], [z * -0.1, z < 0 ? Math.PI : 0, Math.PI + (roll(s, 2) - 0.5) * 0.12])])); } }
  } else if (cut === 'slab') {
    // One heavy stone with old rings cut into it.
    const y = foot + 0.63 * tall, dark = base.map(c => new THREE.Color(c).multiplyScalar(0.72).getHex()) as unknown as Tones;
    all.push(box(wide - 0.01, tall, 0.12, base, [mid, foot + tall / 2, 0], 0, 1.04, 0.045));
    all.push(...faces(s => [...[0.24, 0.165, 0.09].map(r => bare(soft(new THREE.TorusGeometry(r * small, 0.013, 6, 36).scale(1, 1, 0.4).translate(mid, y, s * 0.06), dark))), bare(disc(0.034 * small, 0.01, dark, mid, y, s * 0.06)), ...[0.2, 0.29].map((k, i) => bare(box((wide - 0.2) * (i ? 1 : 0.7), 0.024, 0.012, dark, [mid, foot + k * tall, s * 0.059])))]));
  } else {
    // Reeds, over and under upright ones.
    const n = Math.max(4, Math.round((wide - 2 * RIM) / 0.12)), w = (wide - 2 * RIM) / n, rows = 17, h = (tall - 2 * RIM) / rows;
    all.push(...rim(trim), b(wide - 2 * RIM, foot + RIM, top - RIM, 0.02, REED, mid, 0.62));
    for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) all.push(fine(box(w + 0.012, h * 0.88, 0.036, REED, [at(RIM + (k + 0.5) * w), foot + RIM + (i + 0.5) * h, (i + k) % 2 ? 0.018 : -0.018], 0, 0.93 + 0.13 * roll(i, k), 0.014), 0.5));
  }
  return all;
}
