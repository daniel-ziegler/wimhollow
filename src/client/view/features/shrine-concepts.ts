// Eight ideas for the shrines, to choose from. Only pages made with SHOW=shrines have them, and window.__shrine says which one, and in what state:
// { design: 0 to 7, state: 'ready' | 'up' | 'used', age: seconds since the level-up began }. Nobody else sees any of this.
// Every design is built facing the camera: x is right on the screen, z comes toward you.
import * as THREE from 'three';
import type { Game } from '../../game';
import { eye } from '../face';
import { handLantern } from '../furniture';
import { Batch, INK_VALUES, ON_GROUND } from '../ink';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { bare, join, part, put } from '../shapes';
import { SKY } from '../sky';
import { board, hoop, petal, rings, soft, times, TONES, toward, tube, turned, veined, type Corner, type Three, type Tones } from '../soft';
import { glows, STONE, worn } from './levels';
import type { Scene } from './scene';
import { BODY, card, FACING, LIGHT, PAINT, PIECES, POOL, rgb, setPieces, setWisps, STUFF, WINGS, WISPS, type Loose } from './wim';

export const CONCEPTS = __TRY__.includes('show=shrines');
type State = 'ready' | 'up' | 'used';
interface Ask { design: number; state: State; age: number; heart?: number; hue?: 'lilac' | 'mint' | 'gold' | 'blue' }
const TAU = Math.PI * 2, { sin, cos, PI } = Math;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const own = (i: number, k: number) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const PALE_STONE: Tones = [0x6b6385, 0xc3b8ae, 0xf0e5c9], DULL: Tones = [0x3f3b5c, 0x77708c, 0x9c95a6];
const FLAME: Tones = [0x5aa6f2, 0x9bd3ff, 0xeefaff], WHITE_HOT: Tones = [0xa9dcff, 0xe6f7ff, 0xffffff];
const PALE_BARK: Tones = [0x6a6088, 0xcfc3cf, 0xfbf1e6], GREY_BARK: Tones = [0x4b4568, 0x8b8398, 0xb3aab4];
const BRASS_OLD: Tones = [0x2f4a5c, 0x5f8f8c, 0x8fb8a6], SILK: Tones = [0x8d7fb8, 0xdccdea, 0xffffff], HUSK: Tones = [0x51496c, 0x8f86a0, 0xb5acb8];
const FOOT: Tones = [0x8a6a94, 0xe2bfcf, 0xfdeae2], WATER_DARK: Tones = [0x1d4254, 0x2b5f70, 0x3f7f88];

/** What one design shows in one state. */
interface Look {
  solid: THREE.BufferGeometry[]; glow?: THREE.BufferGeometry[];
  /** Wisps like Wim: where, how large, and whether only a flame with no wings. */
  wisps?: { at: Three; size: number; plain?: boolean }[];
  /** Soft round lights: x, y, z, size, strength, clear middle. */
  lights?: readonly (readonly [number, number, number, number, number, number])[];
  /** Wisps that wind up out of something, as from Wim's lantern: foot, size and how far along they are. */
  streams?: { at: Three; size: number; t: number }[];
  /** Light on the ground: x, z and how wide. */
  pool?: readonly [number, number, number];
}
interface Design { name: string; tint: 'blue' | 'gold' | 'rose'; draw(state: State): Look }

/** Flat stones in the grass around its foot. */
const paving = (out: number, count: number, tones: Tones = STONE, from = 0, to = TAU) => Array.from({ length: count }, (_, i) => {
  const a = from + (to - from) * i / count, k = sin(i * 12.9) * 0.5;
  return soft(put(board(0.4 + 0.06 * k, 0.14, 0.32, 0.05), [sin(a) * (out + 0.04 * k), 0.03 + 0.025 * k, cos(a) * (out + 0.04 * k)], [0.05 * k, a + 0.12 * k, 0.04 * k]), i % 3 ? tones : PALE_STONE, worn);
});
/** A drop of flame that stands on its round end. */
const drop = (wide: number, tall: number, tones: Tones, curl = 0.05) => soft(rings(9, 10, (t, a) => {
  const r = wide * sin(PI * t ** 0.6) ** 0.85 * (t < 1 ? 1 : 0);
  return V(cos(a) * r + curl * sin(t * 5) * t, tall * t, sin(a) * r);
}), tones);
const tuft = (x: number, z: number, turn: number, size = 1) => [0, 1, 2].map(i => soft(put(petal({ long: (0.3 + 0.06 * (i % 2)) * size, wide: 0.14 * size, thick: 0.02, bend: 0.6, cup: 0.15 }).rotateX(0.7), [x, 0.02, z], [0, turn + (i - 1) * 0.75, 0]), TONES.leaf, veined));
const line = (points: readonly Three[], from: number, to: number, tones: Tones, paint?: (c: Corner) => void, rows = 18, sides = 10) => soft(tube(points, t => from + (to - from) * t, rows, sides), tones, paint);

/** 1. The lantern from the start of the game, grown large, on a crook of living wood. */
const lantern: Design = { name: 'lantern', tint: 'blue', draw(state) {
  const lit = state !== 'used', big = 1.22, at: Three = [-0.2, 0.62, 0.1], shape = handLantern(lit, 'blue');
  const hang = (g: THREE.BufferGeometry) => put(put(g, [0, 0, 0], [0, 0.3, 0], big), at, [0, 0, lit ? 0 : 0.09]);
  const bark = (c: Corner) => times(c, 0.9 + 0.12 * sin(c.l.y * 40 + c.l.x * 3));
  const solid = [
    hang(shape.solid), line([[0.72, -0.05, -0.1], [0.62, 0.55, -0.1], [0.78, 1.25, -0.08], [0.62, 1.98, -0.02], [0.16, 2.38, 0.05], [-0.22, 2.3, 0.1], [-0.3, 2.08, 0.1], [-0.17, 2.02, 0.1]], 0.13, 0.045, TONES.bark, bark, 30),
    line([[0.7, 0.1, 0], [0.86, 0.02, 0.16], [1.04, -0.05, 0.2]], 0.09, 0.03, TONES.bark, bark, 8), line([[0.68, 0.1, 0], [0.5, 0.02, 0.18], [0.34, -0.05, 0.24]], 0.09, 0.03, TONES.bark, bark, 8),
    line([[0.7, 1.55, -0.05], [0.9, 1.75, 0], [1.02, 1.72, 0.05]], 0.05, 0.02, TONES.bark, bark, 8),
    ...([[1.0, 1.74, 0.08, 0.9, 0.3], [0.96, 1.7, 0.1, 2.3, 0.24], [0.5, 2.2, 0.06, -0.4, 0.28], [0.66, 1.96, 0.08, 1.2, 0.25], [0.16, 2.42, 0.08, 0.2, 0.24]] as const).map(([x, y, z, a, long]) => soft(put(petal({ long, wide: long * 0.6, thick: 0.02, bend: 0.3, cup: 0.2 }), [x, y, z], [0.4, 0, -a]), TONES.leaf, veined)),
    ...tuft(0.6, 0.25, 0.3), ...tuft(0.95, 0.1, 1.2, 0.8),
  ];
  const mid: Three = [at[0], at[1] + 0.52, at[2]];
  if (state === 'used') return { solid };
  return { solid, glow: [hang(shape.glow!)], lights: [[...mid, 1.25, 0.55, 0]], pool: [at[0], at[2] + 0.1, 1.3],
    ...(state === 'ready' ? { wisps: [{ at: [mid[0], mid[1] - 0.18, mid[2] + 0.3], size: 0.72 }] } : { streams: [{ at: [mid[0], mid[1] + 0.05, mid[2]], size: 1.25, t: 1.45 }] }) };
} };

/** 2. Wim carved in stone. It spreads its wings while it has something to give, and folds them afterwards. */
const statue: Design = { name: 'statue', tint: 'blue', draw(state) {
  const on = state !== 'used', tones = on ? PALE_STONE : DULL, base = 0.52;
  const wing = (side: number) => [0, 1, 2].map(i => {
    const long = (on ? [1.12, 0.92, 0.66] : [0.92, 0.78, 0.6])[i]!, lean = on ? [0.72, 1.12, 1.55][i]! : [2.72, 2.9, 3.05][i]!;
    const root: Three = on ? [side * 0.13, base + 0.42 - i * 0.07, -0.08 + i * 0.05] : [side * (0.27 + 0.02 * i), base + 0.86 - i * 0.08, 0.02 + i * 0.07];
    return { long, root, lean: -side * lean };
  });
  const feather = (w: ReturnType<typeof wing>[number], wide: number, share = 1, forward = 0) => put(petal({ long: w.long * share, wide, thick: 0.05, bend: 0.12, cup: 0.12, belly: 0.55, tip: 1.6, rows: 9, sides: 8 }), [w.root[0], w.root[1], w.root[2] + forward], [0, 0, w.lean]);
  const wings = [...wing(1), ...wing(-1)];
  const solid = [
    soft(turned([[0, 0], [0.62, 0], [0.64, 0.1], [0.56, 0.17], [0.46, 0.18], [0.44, 0.3], [0.47, 0.42], [0.52, 0.47], [0.5, 0.54], [0, 0.55]], 24, 28), STONE, worn),
    soft(turned([[0, base], [0.17, base + 0.02], [0.29, base + 0.2], [0.29, base + 0.38], [0.2, base + 0.62], [0.12, base + 0.85], [0.05, base + 1.08], [0, base + 1.2]], 20, 20), tones, c => { worn(c); c.p.x += 0; }),
    ...[-1, 1].map(s => line([[s * 0.16, base + 0.3, 0.05], [s * 0.27, base + 0.55, 0.05], [s * 0.24, base + 0.75, 0.05], [s * 0.3, base + 0.9, 0.05]], 0.12, 0.015, tones, worn, 10)),
    ...wings.map(w => soft(feather(w, on ? 0.34 : 0.3), tones, worn)), ...paving(0.86, 8), ...tuft(-0.62, 0.5, -0.6), ...tuft(0.66, 0.42, 0.8, 0.9),
  ];
  if (!on) return { solid };
  const glow = [put(drop(0.13, 0.46, FLAME), [0, base + 0.12, 0.24]), put(drop(0.07, 0.25, WHITE_HOT), [0, base + 0.15, 0.35]), ...wings.map(w => soft(feather(w, 0.085, 0.86, 0.09), FLAME))].map(bare);
  return { solid, glow, pool: [0, 0.2, 1.5], lights: [[0, base + 0.45, 0.3, 1.2, 0.5, 0]], ...(state === 'up' && { wisps: [{ at: [0, base + 0.5, 0.4], size: 2.5 }] }) };
} };

/** 3. A ring of stones that light holds up. Without it, the upper ones lie on the ground. */
const gate: Design = { name: 'gate', tint: 'blue', draw(state) {
  const on = state !== 'used', count = 12, R = 0.98, high = 1.22, out = state === 'up' ? 1.12 : 1, twist = state === 'up' ? 0.26 : 0;
  const lying: Record<number, readonly [Three, Three]> = { 4: [[-0.98, 0.12, 0.5], [0.1, 0.5, 0.08]], 5: [[-0.42, 0.13, 0.72], [0, 1.2, 0]], 6: [[0.34, 0.12, 0.62], [0, -0.3, 0.05]], 7: [[0.98, 0.12, 0.5], [0.05, 0.9, 0]], 8: [[1.3, 0.12, 0.05], [0, 0.2, 0.05]] };
  const solid: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const free = i > 2 && i < 10, a = i / count * TAU + PI + (free ? twist : 0), k = own(i, 3), gap = free ? 0.05 : 0, r = R * (free ? out : 1);
    const fallen = on ? undefined : lying[i], spot: readonly [Three, Three] = fallen ?? [[-sin(a) * r, high + cos(a) * r, 0.03 * (k - 0.5)], [0, 0, a]];
    const stone = (g: THREE.BufferGeometry) => put(put(g, [0, 0, 0], fallen ? [PI / 2 * 0, 0, 0] : [0, 0, 0]), ...spot);
    solid.push(soft(stone(board(0.47 - gap, 0.3 + 0.05 * k, 0.36 + 0.04 * k, 0.05)), on ? (i % 3 ? PALE_STONE : STONE) : i % 3 ? DULL : STONE, worn));
    if (on) glow.push(bare(soft(stone(put(board(0.15, 0.09, 0.03, 0.012), [0, 0, 0.19 + 0.02 * k], [0, 0, 0.785])), FLAME)));
  }
  solid.push(soft(put(board(1.15, 0.2, 0.62, 0.06), [0, 0.07, 0]), STONE, worn), ...paving(0.95, 5, STONE, -0.95, 0.95), ...tuft(-0.72, 0.2, -0.8), ...tuft(0.74, 0.15, 0.9));
  if (!on) return { solid };
  return { solid, glow, pool: [0, 0.35, 1.5], lights: [[0, high, 0, 1.25, 0.75, 0], [0, high, 0, 0.8, 0.4, 0]], wisps: [{ at: [0, high - 0.32, 0.1], size: state === 'up' ? 2.3 : 1.9 }] };
} };

/** 4. A small white tree whose leaves are flames. They go with whoever levels up, and leave it bare. */
const tree: Design = { name: 'tree', tint: 'blue', draw(state) {
  const tones = state === 'used' ? GREY_BARK : PALE_BARK, rough = (c: Corner) => { const k = sin(c.p.y * 21 + c.p.x * 9) + sin(c.p.y * 34 + 1); if (k > 1.2) times(c, 0.72); };
  const limbs: { points: Three[]; from: number; to: number }[] = [
    { points: [[0.06, -0.05, 0], [-0.05, 0.4, 0], [0.06, 0.85, 0], [0, 1.2, 0]], from: 0.17, to: 0.1 },
    { points: [[0, 1.1, 0], [-0.28, 1.4, 0.05], [-0.62, 1.55, 0.05], [-0.85, 1.85, 0]], from: 0.09, to: 0.02 }, { points: [[0, 1.1, 0], [0.3, 1.45, 0], [0.64, 1.58, 0.05], [0.82, 1.92, 0]], from: 0.09, to: 0.02 },
    { points: [[0, 1.1, 0], [0.04, 1.6, -0.1], [-0.08, 2, -0.1], [0.06, 2.4, -0.1]], from: 0.09, to: 0.02 }, { points: [[0, 0.95, 0], [-0.25, 1.05, 0.25], [-0.5, 1.08, 0.4], [-0.72, 1.3, 0.45]], from: 0.07, to: 0.015 },
    { points: [[0.03, 0.85, 0], [0.3, 0.95, 0.25], [0.55, 1.05, 0.4], [0.78, 1.22, 0.4]], from: 0.07, to: 0.015 }, { points: [[-0.3, 1.42, 0.05], [-0.4, 1.75, 0], [-0.36, 2.12, 0]], from: 0.045, to: 0.015 },
    { points: [[0.34, 1.48, 0], [0.42, 1.8, -0.05], [0.4, 2.18, -0.05]], from: 0.045, to: 0.015 },
  ];
  const solid = [...limbs.map(l => line(l.points, l.from, l.to, tones, rough, 14, 9)), ...[-2.4, -1, 0.35, 1.4, 2.6].map((a, i) => line([[0.05, 0.16, 0], [sin(a) * 0.25, 0.07, cos(a) * 0.25], [sin(a) * (0.5 + 0.08 * (i % 2)), -0.03, cos(a) * 0.5]], 0.09, 0.03, tones, rough, 7, 8)),
    ...paving(0.82, 9), ...tuft(-0.45, 0.4, -0.5, 0.8), ...tuft(0.5, 0.35, 0.7, 0.9)];
  if (state === 'used') return { solid };
  const leaves: THREE.BufferGeometry[] = [], lights: [number, number, number, number, number, number][] = [];
  limbs.slice(1).forEach(({ points }, n) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
    for (let i = 0; i < 14; i++) {
      const id = n * 14 + i, t = 0.3 + 0.7 * i / 13;
      if (state === 'up' && own(id, 8) < 0.62) continue;
      const p = curve.getPoint(t), side = i % 2 ? 1 : -1, size = 0.75 + 0.55 * own(id, 1);
      leaves.push(put(drop(0.085, 0.32, own(id, 2) > 0.7 ? WHITE_HOT : FLAME, 0.03), [p.x + side * 0.07 * own(id, 5), p.y, p.z + 0.1 * (own(id, 6) - 0.3)], [0, own(id, 4) * TAU, -side * (0.35 + 0.5 * own(id, 3)) * (i === 13 ? 0.2 : 1)], size));
    }
    const end = points.at(-1)!; lights.push([end[0], end[1], end[2], 0.62, state === 'up' ? 0.22 : 0.42, 0]);
  });
  return { solid, glow: leaves, lights: [...lights, [0, 1.6, 0, 1.4, 0.4, 0]], pool: [0, 0.2, 1.6], ...(state === 'up' && { streams: [{ at: [-0.35, 1.05, 0.4], size: 1.5, t: 1.5 }] }) };
} };

/** 5. A large, gentle snail with a lantern for a shell. The wisp lives in it, and the snail goes in to sleep once it has flown. */
const snail: Design = { name: 'snail', tint: 'blue', draw(state) {
  const on = state !== 'used', cx = 0.2, cy = on ? 0.82 : 0.66, R = 0.62, IRON: Tones = [0x38335c, 0x6d6797, 0x9d98c0];
  const coil = Array.from({ length: 30 }, (_, i): Three => { const k = i / 29, a = 2.6 - k * TAU * 1.75, r = R * (0.98 - 0.86 * k); return [cx + cos(a) * r, cy + sin(a) * r, 0.2 + 0.27 * Math.sqrt(Math.max(0, 1 - (r / R) ** 2))]; });
  const shell = put(new THREE.SphereGeometry(R, 26, 18), [cx, cy, 0], [0, 0, 0], [1, 1, 0.68]);
  const solid = [
    line(coil, 0.075, 0.03, on ? TONES.gold : IRON, undefined, 60, 9),
    ...[0.35, 1.25, 2.15].map(a => soft(put(new THREE.TorusGeometry(R * 1.005, 0.03, 7, 30, PI), [cx, cy, 0], [0, 0, 0], [1, 1, 1]).applyMatrix4(new THREE.Matrix4().makeTranslation(cx, cy, 0).multiply(new THREE.Matrix4().makeScale(1, 1, 0.68)).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-cx, -cy, 0))), IRON)),
    ...paving(1.05, 7, STONE, -1.4, 1.4), ...tuft(1.0, 0.35, 0.9), ...tuft(-0.95, 0.5, -0.7, 0.8),
  ];
  const glow: THREE.BufferGeometry[] = [];
  if (on) {
    solid.push(soft(rings(24, 14, (t, a) => {
      // From its tail along the ground, and up into the neck.
      const x = 1.12 - 1.75 * Math.min(1, t * 1.25), y = t > 0.62 ? 0.62 * ((t - 0.62) / 0.38) ** 1.3 : 0, r = (t < 0.5 ? 0.3 * sin(PI * t) ** 0.7 : 0.3 - 0.11 * (t - 0.5) * 2) * (t > 0.93 ? Math.sqrt(Math.max(0, 1 - ((t - 0.93) / 0.07) ** 2)) : 1);
      return V(x - (t > 0.8 ? 0.35 * (t - 0.8) : 0) + sin(a) * r * (t > 0.7 ? (t - 0.7) * 1.6 : 0), 0.18 + y + sin(a) * r * 0.72, 0.1 + cos(a) * r * 1.1);
    }), FOOT));
    solid.push(soft(put(new THREE.SphereGeometry(0.25, 20, 14), [-0.74, 0.84, 0.14], [0, 0, 0], [1, 0.92, 1]), FOOT));
    for (const s of [-1, 1]) solid.push(line([[-0.76 + s * 0.09, 1, 0.12], [-0.8 + s * 0.15, 1.2, 0.12], [-0.8 + s * 0.2, 1.36, 0.14]], 0.045, 0.034, FOOT, undefined, 8), soft(new THREE.SphereGeometry(0.075, 12, 10).translate(-0.8 + s * 0.2, 1.4, 0.14), FOOT));
    // Its face looks a little to the left, toward whoever comes.
    for (const s of [-1, 1]) { solid.push(...eye(0.075, 0.1).map(g => put(g, [-0.78 + s * 0.105, 0.87, 0.375 - 0.02 * s], [0, -0.15 + s * 0.3, 0]))); solid.push(bare(soft(put(new THREE.SphereGeometry(0.04, 10, 8), [-0.76 + s * 0.15, 0.79, 0.335], [0, 0, 0], [1, 0.6, 0.35]), [0xe08a9c, 0xf2a0ac, 0xf6b4ba]))); }
    solid.push(bare(part(put(new THREE.TorusGeometry(0.032, 0.008, 5, 10, PI), [-0.785, 0.795, 0.392], [0, 0, PI]), 0x5f3943)));
    glow.push(soft(shell, [0x63aef0, 0xa6dcff, 0xe9f8ff], c => toward(c, new THREE.Color(0xffffff), 0.5 * Math.max(0, 1 - Math.hypot(c.p.x - cx, c.p.y - cy + 0.1) / 0.45))));
  } else {
    solid.push(soft(shell, [0x2f2c4d, 0x57527a, 0x7a759b]), soft(put(new THREE.SphereGeometry(0.4, 20, 12), [-0.12, 0.16, 0.08], [0, 0, 0], [1.25, 0.42, 1]), [0x5f4d74, 0xa58ca4, 0xc9b1b8]));
  }
  if (!on) return { solid };
  const mid: Three = [cx, cy, 0.45];
  return { solid, glow, pool: [0.1, 0.4, 1.5], lights: [[...mid, 1.2, 0.5, 0]], wisps: state === 'ready' ? [{ at: [cx, cy - 0.2, 0.6], size: 0.95 }] : [], ...(state === 'up' && { streams: [{ at: [cx - 0.1, cy + 0.35, 0.3], size: 1.45, t: 1.5 }] }) };
} };

/** 6. A low pool of light with wisps over it. Afterwards the water is dark and still. */
const pool: Design = { name: 'pool', tint: 'blue', draw(state) {
  const on = state !== 'used', count = 13, R = 1.02;
  const solid = Array.from({ length: count }, (_, i) => { const a = i / count * TAU + 0.12, k = own(i, 2), tall = 0.36 + 0.16 * k + (cos(a) < -0.6 ? 0.22 : 0); return soft(put(board(0.5, tall, 0.34, 0.07), [sin(a) * R, tall / 2 - 0.05, cos(a) * R], [-0.1, a, 0.05 * (k - 0.5)]), on ? (i % 3 ? PALE_STONE : STONE) : i % 3 ? STONE : DULL, worn); });
  const water = new THREE.CircleGeometry(0.94, 40).rotateX(-PI / 2).translate(0, 0.25, 0);
  solid.push(...tuft(-0.95, 0.75, -0.8), ...tuft(1.05, 0.7, 0.8), ...tuft(1.25, 0.1, 1.5, 0.8));
  const ripple = (r: number, tones: Tones) => bare(soft(put(new THREE.RingGeometry(r, r + 0.028, 40).rotateX(-PI / 2), [0.05, 0.262, 0.05]), tones));
  if (!on) {
    solid.push(bare(soft(water, WATER_DARK)));
    for (const [x, z, r] of [[-0.35, 0.2, 0.2], [0.32, -0.1, 0.24], [0.1, 0.5, 0.15]] as const) solid.push(soft(put(new THREE.CylinderGeometry(r, r, 0.02, 18, 1, false, 0.3, TAU - 0.6), [x, 0.27, z]), TONES.teal));
    return { solid };
  }
  const glow = [bare(soft(water, [0x4aa2ee, 0x7cc6fb, 0x8fd2ff], c => toward(c, new THREE.Color(0xf4fcff), 0.85 * Math.max(0, 1 - Math.hypot(c.p.x, c.p.z) / 0.9)))), ripple(0.42, WHITE_HOT), ripple(0.68, WHITE_HOT)];
  return { solid, glow, pool: [0, 0.2, 1.9], lights: [[0, 0.4, 0, 1.45, 0.5, 0]], ...(state === 'ready' ? { wisps: [{ at: [0, 0.62, 0], size: 1.45 }, { at: [-0.52, 0.42, 0.22], size: 0.62, plain: true }, { at: [0.5, 0.46, 0.3], size: 0.72, plain: true }] }
    : { wisps: [{ at: [0, 1.55, 0], size: 2 }], streams: [{ at: [0, 0.2, 0], size: 1.75, t: 1.5 }, { at: [0.05, 0.1, 0.2], size: 1.3, t: 1.95 }] }) };
} };

/** 7. A bell under a small roof. Ringing it is the level-up, and afterwards it stands on the ground, dull. */
const bell: Design = { name: 'bell', tint: 'gold', draw(state) {
  const on = state !== 'used', tilt = state === 'up' ? 0.34 : 0, ROOF: Tones = [0x8f3352, 0xe25a48, 0xff9a68], wood = (c: Corner) => times(c, 0.93 + 0.08 * sin(c.p.y * 30 + c.p.x * 22));
  const solid = [
    ...[-1, 1].flatMap(s => [soft(put(board(0.17, 1.95, 0.17, 0.03), [s * 0.78, 0.95, 0], [0, 0, s * 0.05]), TONES.bark, wood), soft(put(board(0.36, 0.2, 0.36, 0.05), [s * 0.83, 0.07, 0]), STONE, worn)]),
    soft(put(board(1.72, 0.14, 0.15, 0.03), [0, 1.66, 0]), TONES.wood, wood),
    ...[-1, 1].flatMap(s => [0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => [0, 1, 2].map(row => soft(put(board(0.29, 0.06, 0.27, 0.028), [(i - 3.5) * 0.28, 2.26 - 0.125 * (row + 0.35) + 0.014 * (i - 3.5) ** 2, s * (0.11 + 0.18 * row)], [s * 0.72, 0, (i - 3.5) * 0.05]), ROOF, c => times(c, 0.93 + 0.14 * own(i + row * 8, 4)))))),
    line([[-1.16, 2.42, 0], [-0.6, 2.28, 0], [0, 2.24, 0], [0.6, 2.28, 0], [1.16, 2.42, 0]], 0.065, 0.065, [0x6e2946, 0xb8434a, 0xe8705a]),
    ...paving(1.02, 6, STONE, -1.1, 1.1), ...tuft(-1.02, 0.3, -0.9), ...tuft(1.02, 0.3, 0.9),
  ];
  const tones = on ? TONES.gold : BRASS_OLD, place = (g: THREE.BufferGeometry) => (on ? put(g, [0, 1.56, 0], [0, 0, tilt]) : put(g, [0.06, 0.8, 0.1], [0, 0, 0.07]));
  solid.push(place(soft(turned([[0, 0], [0.09, -0.01], [0.24, -0.08], [0.3, -0.25], [0.33, -0.48], [0.42, -0.68], [0.47, -0.77], [0.42, -0.79], [0, -0.74]], 26, 28), tones)), place(soft(hoop(0.345, 0.024).rotateX(PI / 2).translate(0, -0.5, 0), on ? [0x9a5a28, 0xd99a3a, 0xf6c552] : [0x274050, 0x4c7674, 0x6f9c92])), place(soft(put(hoop(0.075, 0.026), [0, 0.04, 0]), tones)));
  if (on) solid.push(place(soft(put(new THREE.SphereGeometry(0.085, 14, 10), [-tilt * 0.6, -0.83, 0]), TONES.iron)), place(line([[0, -0.86, 0.05], [0.02, -1.05, 0.06], [-0.02, -1.2, 0.06]], 0.03, 0.05, TONES.teal, undefined, 6)));
  else solid.push(line([[0, 1.6, 0.05], [0.02, 1.45, 0.06], [-0.03, 1.3, 0.05]], 0.02, 0.02, TONES.wood, undefined, 6));
  if (!on) return { solid };
  const ring = (r: number, thick: number, tone: Tones) => bare(soft(put(new THREE.TorusGeometry(r, thick, 6, 56), [0, 1.1, 0.05]).applyMatrix4(new THREE.Matrix4()), tone));
  return { solid, pool: [0, 0.3, 1.4], lights: [[0, 1.2, 0.3, 1.15, state === 'up' ? 0.75 : 0.5, 0], ...[0, 1, 2, 3, 4, 5].map(i => [sin(i * 1.9) * 0.62, 0.75 + 0.75 * own(i, 2), 0.4, 0.13, 0.9, 1] as const)],
    ...(state === 'up' && { glow: [ring(0.72, 0.022, [0xffd872, 0xffe9a8, 0xfff8dd]), ring(1.02, 0.016, [0xffd872, 0xffe9a8, 0xfff8dd]), ring(1.32, 0.01, [0xffd872, 0xffe9a8, 0xfff8dd])] }) };
} };

/** 8. A cocoon of silk between two bent branches. A moth of light comes out, and leaves an empty husk. */
const cocoon: Design = { name: 'cocoon', tint: 'rose', draw(state) {
  const on = state === 'ready', bark = (c: Corner) => times(c, 0.9 + 0.12 * sin(c.l.y * 40 + c.l.x * 3)), WOOD: Tones = [0x4b3560, 0x7d6283, 0xb08fa4];
  const solid = [
    ...[-1, 1].map(s => line([[s * 0.62, -0.05, 0], [s * 0.92, 0.55, -0.02], [s * 0.86, 1.3, 0], [s * 0.42, 2.02, 0], [-s * 0.12, 2.36, 0.02 * s], [-s * 0.42, 2.34, 0.04 * s]], 0.14, 0.025, WOOD, bark, 26)),
    ...[-1, 1].flatMap(s => [line([[s * 0.9, 1.1, 0], [s * 1.12, 1.3, 0.02], [s * 1.16, 1.52, 0.02]], 0.05, 0.012, WOOD, bark, 7), line([[s * 0.72, 0.1, 0], [s * 0.95, 0.03, 0.2], [s * 1.12, -0.04, 0.26]], 0.09, 0.03, WOOD, bark, 7)]),
    ...paving(0.62, 7), ...tuft(-0.6, 0.35, -0.6), ...tuft(0.62, 0.35, 0.8),
  ];
  const threads = (tones: Tones) => ([[-0.74, 1.62], [0.74, 1.62], [-0.88, 1], [0.88, 1]] as const).map(([x, y]) => line([[x, y, 0.02], [x * 0.55, y - 0.02, 0.05], [x * 0.2, y + (y > 1.3 ? -0.12 : 0.08), 0.08]], 0.012, 0.02, tones, undefined, 6, 5));
  const cord = (tones: Tones) => line([[0, 2.24, 0.02], [0.01, 2.05, 0.03], [0, 1.88, 0.03]], 0.025, 0.05, tones, undefined, 6);
  if (on) {
    const wound = (c: Corner) => { const k = sin(c.p.y * 34 + c.p.x * 7 + 0.6 * sin(c.p.x * 11)); times(c, k > 0.55 ? 0.8 : 1); };
    const drops = soft(turned([[0, 0.5], [0.13, 0.56], [0.33, 0.82], [0.38, 1.1], [0.3, 1.42], [0.16, 1.72], [0.06, 1.88], [0, 1.92]], 40, 28), [0xc88fd6, 0xf3cdec, 0xffffff], wound);
    return { solid: [...solid, cord(SILK), ...threads(SILK)], glow: [drops], lights: [[0, 1.1, 0.2, 1.15, 0.6, 0]], pool: [0, 0.2, 1.4] };
  }
  const halves = [-1, 1].map(s => soft(put(petal({ long: 1.18, wide: 0.44, thick: 0.03, bend: 0.25, cup: -0.75, belly: 0.62, tip: 1, rows: 10, sides: 10 }), [s * 0.05, 1.86, 0.02], [0.08, s * 0.75, PI + s * (state === 'up' ? 0.42 : 0.2)]), state === 'up' ? SILK : HUSK));
  const back = soft(put(petal({ long: 1.1, wide: 0.5, thick: 0.03, bend: 0, cup: 0.5, belly: 0.62, tip: 1, rows: 10, sides: 10 }), [0, 1.84, -0.1], [0, 0, PI]), state === 'up' ? SILK : [0x2f2946, 0x574f70, 0x787090]);
  const tones = state === 'up' ? SILK : HUSK;
  solid.push(back, ...halves, cord(tones), ...threads(tones).slice(state === 'up' ? 0 : 2));
  if (state === 'used') return { solid };
  // Two large wings and two small ones on each side, with a paler edge and an eye spot, and a small wisp for a body.
  const wing = (s: number, long: number, wide: number, lean: number, y: number, z: number, tones: Tones) => bare(soft(put(petal({ long, wide, thick: 0.02, belly: 0.68, tip: 0.8, bend: 0.1, rows: 12, sides: 10 }), [s * 0.05, y, z], [0, 0, -s * lean]), tones));
  const DEEP: Tones = [0xd77bc0, 0xf0a5dc, 0xf7c3ea], LIGHT_ROSE: Tones = [0xf2b4e0, 0xffe0f5, 0xffffff];
  const glow = [-1, 1].flatMap(s => [wing(s, 1.25, 0.86, 0.95, 1.3, 0.62, DEEP), wing(s, 1.1, 0.66, 0.95, 1.31, 0.68, LIGHT_ROSE), wing(s, 0.86, 0.66, 1.95, 1.24, 0.56, DEEP), wing(s, 0.74, 0.5, 1.95, 1.24, 0.6, LIGHT_ROSE),
    bare(soft(put(new THREE.SphereGeometry(0.13, 16, 10), [s * 0.72, 1.78, 0.72], [0, 0, 0], [1, 1, 0.2]), DEEP)), bare(soft(put(new THREE.SphereGeometry(0.06, 12, 8), [s * 0.72, 1.78, 0.76], [0, 0, 0], [1, 1, 0.2]), [0xffffff, 0xffffff, 0xffffff]))]);
  return { solid, glow, lights: [[0, 1.4, 0.3, 1.5, 0.6, 0]], pool: [0, 0.2, 1.5], wisps: [{ at: [0, 1.12, 0.8], size: 1.15, plain: true }] };
} };

const DESIGNS: readonly Design[] = [lantern, statue, gate, tree, snail, pool, bell, cocoon];
const TINTS = { blue: { a: 0xd8f0ff, b: 0x86c4fb, glow: 0xa6d6ff, dots: ['vec3(.62, .84, 1.)', 'vec3(.95, .99, 1.)'] }, gold: { a: 0xfff3c0, b: 0xf6c552, glow: 0xffe2a0, dots: ['vec3(1., .87, .52)', 'vec3(1., .97, .82)'] }, rose: { a: 0xfff0fb, b: 0xef9fd8, glow: 0xffc9ee, dots: ['vec3(1., .7, .92)', 'vec3(1., .95, 1.)'] } } as const;

/** One wisp in Wim's own paint, with a color and a moment of its own. */
function makeWisp(tint: keyof typeof TINTS) {
  const { a, b, glow } = TINTS[tint], group = new THREE.Group(), whole = { value: new THREE.Vector2(1, 1) }, time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } };
  const list = (): Loose => ({ value: Array.from({ length: PIECES }, () => new THREE.Vector4()) }), round = new THREE.PlaneGeometry(2, 2), box = new THREE.PlaneGeometry(1.7, 1.6).translate(0, 0.52, 0), tall = new THREE.PlaneGeometry(1.5, 1.75).translate(0, 0.8, 0);
  const add = (shape: THREE.BufferGeometry, paint: THREE.ShaderMaterialParameters, order: number) => { const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, ...paint })); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); return mesh; };
  const halo = ([[0, 0, 0.65, 0.28], [0, 0.16, 0.7, 0.32], [0, 0.38, 0.6, 0.24], [0.24, 0.05, 0.52, 0.24], [-0.24, 0.05, 0.52, 0.24]] as const).map(([x, y, wide, strong]) => {
    const mesh = add(round, { uniforms: { ...FACING, uShape: whole, uDark: SKY.uDark, uC: rgb(glow), uK: { value: strong } }, vertexShader: card('.4'), fragmentShader: LIGHT }, 14);
    mesh.position.copy(RIGHT).multiplyScalar(x).addScaledVector(UP, y); mesh.scale.setScalar(wide); return mesh;
  });
  const stuff = (look: string, near: string, order: number, shape: THREE.BufferGeometry) => {
    const pos = list(), form = list(), count = { value: 0 };
    return { pos, form, count, mesh: add(shape, { uniforms: { ...FACING, ...time, uShape: whole, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(a), uB: rgb(b), uPos: pos, uForm: form, uPieces: count }, vertexShader: card(near), fragmentShader: look }, order) };
  };
  const wings = stuff(WINGS, '.6', 16, box), body = stuff(BODY, '.64', 17, box), stream = stuff(WISPS, '.8', 18, tall);
  const clock = (t: number) => { t = ((t % 6) + 6) % 6; time.uT.value = t / 6; time.uBeat.value = t * TAU / 6 * 5; time.uBend.value = 0.04 * sin(t * TAU / 6); return t; };
  const only = (flame: boolean, winged: boolean) => { for (const m of halo) m.visible = flame; body.mesh.visible = flame; wings.mesh.visible = winged; stream.mesh.visible = !flame; group.visible = true; };
  return {
    group,
    burn(at: THREE.Vector3, size: number, seconds: number, plain = false) {
      only(true, !plain); group.position.copy(at); group.scale.setScalar(size);
      const t = clock(seconds); wings.count.value = setPieces(t, 6, 3, true, wings.pos, wings.form, 1); body.count.value = setPieces(t, 15, 4.2, false, body.pos, body.form, 1);
    },
    pour(at: THREE.Vector3, size: number, t: number) { only(false, false); group.position.copy(at); group.scale.setScalar(size); clock(t); stream.count.value = setWisps(t, stream.pos, stream.form); },
  };
}

/** Lights for the ring: relatives of Wim in the same paint, without its body and wings. They lie in the ring's own plane, and `Q` is the point in it, with the inside of the ring at .47. */
const HEARTS = [
  // Comets of light that chase each other around, with an open middle.
  `float d = 1., away = .5; for (int i = 0; i < 6; i++) { float f = float(i), big = mod(f, 2.) < .5 ? 1. : .62, turn = 6.2832*(f/6. + uT) + .2*sin(6.2832*(uT*2. + f*.37)), long1 = 2.35*big;
    float a = mod(atan(p.x, p.y) - turn + 3.1416, 6.2832) - 3.1416, r = length(p), u = -a/long1, home = (big > .9 ? .33 : .17) + .02*sin(6.2832*(uT*3. + f*.21));
    float in1 = clamp(u, 0., 1.), k = r - home - .07*in1*in1 - .022*sin(in1*7. - 6.2832*uT*3. + f)*in1, w = .105*big*pow(1. - in1, .75)*(1. - .22*exp(-in1*9.));
    vec2 head = home*vec2(sin(turn), cos(turn)); float e = u < 0. ? length(p - head) - .105*big*.78 : u > 1. ? length(vec2(k, (u - 1.)*long1*r)) : (abs(k) - w)*.9;
    e -= .05*climb(vec2(k*16. + f*3.1, in1*3.2), 6., f)*smoothstep(.12, .7, in1); if (e < d) away = mix(away, .12 + .8*in1, .9); d = melt(e, d, .02); }
  show(d, away, climb(p*vec2(11., 6.), 5., 51.), 1.);`,
  // A thin veil that rises from the foot of the ring and frays at the top.
  `float r = length(p), h = (p.y + .47)/.94, n = climb(vec2(p.x*7. + 2.3, p.y*2.2), 6., 5.) + .35*climb(vec2(p.x*15., p.y*4.5), 13., 9.);
  float lean = p.x + .035*sin(6.2832*(uT*2. - h*1.1)), top = .06 + .13*sin(lean*21. + 6.2832*uT) *cos(lean*9. - 6.2832*uT*2.) + .2*(1. - abs(lean)/.47) + .2*n;
  float d = max(r - .49, (p.y - top)*.42), away = clamp(h*1.05 - .1, 0., 1.), gone = .92 - .3*smoothstep(.35, .9, h); gone *= 1.;
  float fold = climb(vec2(lean*13., p.y*1.6), 5., 51.)*1.5 + .3*sin(lean*34. + 6.2832*uT*2.); show(d, away, fold, gone);`,
  // A few small flames that drift around each other.
  `float d = 1., away = .5; for (int i = 0; i < 5; i++) { float f = float(i), size = i == 0 ? 1.55 : .84 + .16*mod(f*1.7, 2.), a = 6.2832*(f*.25 + uT);
    vec2 c = i == 0 ? vec2(.012*sin(6.2832*uT), -.13 + .02*sin(6.2832*uT*2.)) : vec2(.31*sin(a), .24*cos(a) - .09 + .025*sin(6.2832*(uT*3. + f*.3))); vec2 q = (p - c)/size; float h = q.y/.3, up = max(h, 0.);
    q.x -= .085*up*up*sin(6.2832*(uT*3. - up*.5 + f*.3)) + (i == 0 ? 0. : .06*cos(a)*up); float e = q.y < 0. ? length(q) - .072 : (abs(q.x) - (h < 1. ? .072*pow(1. - h, 1.1)*(1. + .25*sin(3.1416*min(1., h*1.7))) : -(h - 1.)*.1))*.86;
    float k2 = q.y/.2, side = i % 2 == 0 ? 1. : -1.; e = melt(e, q.y < 0. ? 1. : (abs(q.x - side*(.035 + .05*k2)) - (k2 < 1. ? .036*(1. - k2) : -(k2 - 1.)*.1))*.86, .02);
    e = (e - .034*climb(q*vec2(11., 6.) + f*4., 6., f)*smoothstep(.2, 1., up))*size; if (e < d) away = .08 + .8*clamp(up, 0., 1.); d = min(d, e); }
  show(d, away, climb(p*vec2(13., 5.), 5., 51.), 1.);`,
  // A flower of flames that turns slowly and breathes.
  `float r = length(p), breath = 1. + .07*sin(6.2832*uT*2.), d = 1., away = clamp(r/.42, 0., 1.);
  for (int j = 0; j < 2; j++) { float s = float(j), long1 = (j == 0 ? .44 : .27)*breath, a = atan(p.x, p.y) - 6.2832*uT/5. - s*.6283 - 1.9*r*(1. + .3*sin(6.2832*uT)) - .12*climb(vec2(r*5., s), 6., s + 3.); float cell = 6.2832/5.; a = mod(a + cell*.5, cell) - cell*.5;
    float t = r/long1, w = (j == 0 ? .135 : .085)*pow(max(sin(3.1416*pow(clamp(t, 0., 1.), .72)), 0.), .85)*(1. - .2*t), e = t < 1. ? (abs(a)*r - w)*.85 : length(vec2(a*r, r - long1)); d = melt(e, d, .014); }
  d = melt(d, r - .085, .03); d -= .02*climb(p*vec2(9., 6.), 6., 7.)*smoothstep(.1, .4, r); show(d, away*.9, climb(p*vec2(12., 8.), 5., 51.) + .4*smoothstep(.16, .0, r), 1.);`,
] as const;
/** Pale and strong color of each, and what glows around it. */
const HUES = { lilac: [0xefe9ff, 0xa996f7, 0xcabdff], mint: [0xe2fff4, 0x6fd8c0, 0xaaf3df], gold: [0xfff6d8, 0xf7bd55, 0xffdf9a], blue: [0xd8f0ff, 0x86c4fb, 0xa6d6ff] } as const;
type Hue = keyof typeof HUES;
const HEART_SIZE = 1.72;
function makeHeart(look: string) {
  const uA = rgb(0), uB = rgb(0), uC = rgb(0), uK = { value: 0.5 }, time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } }, group = new THREE.Group();
  const none = { value: Array.from({ length: PIECES }, () => new THREE.Vector4()) }, plane = new THREE.PlaneGeometry(1.2, 1.2);
  const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...PAINT, side: THREE.DoubleSide, uniforms: { ...time, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA, uB, uPos: none, uForm: none, uPieces: { value: 0 } },
    vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `${STUFF} void main() { vec2 p = vAt; ${look} }` }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PAINT, uniforms: { ...FACING, uShape: { value: new THREE.Vector2(1, 1) }, uDark: SKY.uDark, uC, uK }, vertexShader: card('-.1'), fragmentShader: LIGHT }));
  mesh.renderOrder = 15; halo.renderOrder = 14; mesh.frustumCulled = halo.frustumCulled = false; group.add(mesh, halo); mesh.scale.setScalar(HEART_SIZE); halo.scale.setScalar(1.35);
  return { group, show(place: THREE.Matrix4, hue: Hue, seconds: number) { const [a, b, c] = HUES[hue]; uA.value = rgb(a).value; uB.value = rgb(b).value; uC.value = rgb(c).value; time.uT.value = seconds % 6 / 6; group.visible = true; group.position.setFromMatrixPosition(place); group.quaternion.setFromRotationMatrix(place); } };
}

export function shrineConcepts(game: Game): Scene {
  const group = new THREE.Group(), ask = (window as unknown as { __shrine: Ask }).__shrine ??= { design: 2, state: 'ready', age: 1.5, heart: 0, hue: 'lilac' };
  const kits = Object.fromEntries((['blue', 'gold', 'rose'] as const).map(tint => {
    const wisps = Array.from({ length: 5 }, () => makeWisp(tint)), dots = glows(...TINTS[tint].dots);
    const ground = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...PAINT, uniforms: { uC: rgb(TINTS[tint].glow), uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: POOL, ...ON_GROUND })); m.rotation.x = -PI / 2; m.renderOrder = 3; m.frustumCulled = false; return m; });
    group.add(...wisps.map(w => w.group), dots.mesh, ...ground);
    return [tint, { wisps, dots, ground }];
  }));
  const hearts = HEARTS.map(makeHeart);
  for (const heart of hearts) group.add(heart.group);
  panel(ask);
  const made = new Map<string, { look: Look; solid: Batch; glow: Batch | null }>();
  return {
    group,
    frame(now) {
      const shrine = [...game.land.things.values()].find(t => t.kind === 'shrine');
      for (const { solid, glow } of made.values()) { solid.place([]); glow?.place([]); }
      for (const { wisps, dots, ground } of Object.values(kits)) { dots.begin(); dots.end(); for (const g of [...wisps.map(w => w.group), ...ground]) g.visible = false; }
      for (const heart of hearts) heart.group.visible = false;
      if (!shrine) return;
      const design = DESIGNS[ask.design] ?? lantern, ring = design === gate && ask.heart !== undefined, hue = ask.hue ?? 'lilac', key = `${design.name} ${ask.state} ${ring ? hue : ''}`, { wisps, dots, ground } = kits[design.tint]!;
      let one = made.get(key);
      if (!one) {
        const look = design.draw(ask.state); one = { look, solid: new Batch(join(look.solid)), glow: look.glow?.length ? new Batch(ring ? tinted(join(look.glow), hue) : join(look.glow), true) : null };
        made.set(key, one); group.add(one.solid.group); if (one.glow) group.add(one.glow.group);
      }
      const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(42)).setPosition(shrine.x, 0, shrine.z), at = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(place), t = now / 1000;
      one.solid.place([place]); one.glow?.place([place]);
      const { look } = one;
      let next = 0;
      if (ring && ask.state !== 'used') hearts[ask.heart!]!.show(place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.22, 0.02)), hue, t);
      for (const { at: w, size, plain } of ring ? [] : look.wisps ?? []) { wisps[next]!.burn(at(...w), size, t + next * 1.7, plain); next++; }
      for (const s of look.streams ?? []) wisps[next++]!.pour(at(...s.at), s.size, s.t);
      dots.begin();
      for (const [x, y, z, size, strong, core] of ring ? [] : look.lights ?? []) { const p = at(x, y, z); dots.add(p.x, p.y, p.z, size, strong, core); }
      const lie = (n: number, x: number, z: number, wide: number) => { ground[n]!.visible = true; ground[n]!.position.set(x, 0.03, z); ground[n]!.scale.setScalar(wide); };
      if (look.pool && !ring) { const p = at(look.pool[0], 0, look.pool[1]); lie(0, p.x, p.z, look.pool[2]); }
      if (ask.state === 'up') {
        // The same for every design: the light winds up around whoever levels up.
        const { x, z } = game.position;
        lie(1, x, z, 1.5);
        dots.add(x, 0.6, z, 1.25, 0.5, 0);
        if (design.tint !== 'gold') wisps[next++]!.pour(V(x, 0.02, z).addScaledVector(LOOK_FROM, -1.75), 1.75, ask.age);
        for (let i = 0; i < 22; i++) { const k = own(i, 4), a = own(i, 5) * TAU + k * 2.6, out = 0.68 - 0.26 * k; dots.add(x + sin(a) * out, 0.1 + 1.9 * k, z + cos(a) * out, 0.08 + 0.06 * own(i, 6), 0.95 * (1 - Math.max(0, k - 0.75) * 3), 1); }
      }
      dots.end();
    },
  };
}

/** The marks on the stones, in the color of the light. */
function tinted(shape: THREE.BufferGeometry, hue: Hue) {
  const [a, b] = HUES[hue], tones = { aDeep: new THREE.Color(b), color: new THREE.Color(b).lerp(new THREE.Color(a), 0.45), aPale: new THREE.Color(a) };
  for (const [name, c] of Object.entries(tones)) { const list = shape.getAttribute(name); for (let i = 0; i < list.count; i++) list.setXYZ(i, c.r, c.g, c.b); }
  return shape;
}
/** Buttons to go through the lights and colors. */
function panel(ask: Ask) {
  const box = document.createElement('div'); box.id = 'ring-choice';
  box.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:50;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:auto';
  const row = <T,>(names: readonly (readonly [T, string])[], now: () => T, pick: (to: T) => void) => {
    const line = document.createElement('div'); line.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center';
    const all = names.map(([value, name]) => { const b = document.createElement('button'); b.textContent = name; b.style.cssText = 'padding:7px 13px;font-size:15px'; b.onclick = () => { pick(value); b.blur(); mark(); }; line.append(b); return [b, value] as const; });
    const mark = () => { for (const [b, value] of all) { b.style.outline = value === now() ? '3px solid #1d1830' : 'none'; b.setAttribute('aria-pressed', String(value === now())); } };
    mark(); box.append(line);
  };
  row([[0, 'Whirl'], [1, 'Veil'], [2, 'Little flames'], [3, 'Fire flower']], () => ask.heart ?? 0, to => { ask.heart = to; });
  row([['lilac', 'Lilac'], ['mint', 'Mint'], ['gold', 'Gold'], ['blue', 'Blue']] as const, () => ask.hue ?? 'lilac', to => { ask.hue = to; });
  const style = document.createElement('style'); style.textContent = '#shrine{display:none!important}@media(max-width:700px){#ring-choice{top:auto!important;bottom:165px;width:96vw}}';
  document.body.append(style, box);
}
