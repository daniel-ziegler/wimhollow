// What the cooking fire grows into, step by step: a pan and a board beside it, then a stone kitchen, then an oven and a ghost that chops. The fire, its frame and the pot stay as they are.
// Everything is in the frame's own measure: x runs along the bar, and +z faces whoever cooks. features/cooking.ts turns it.
import * as THREE from 'three';
import { plank } from './furniture';
import { COLORS } from './palette';
import { bare, boulder, join, part, put } from './shapes';
import * as S from './slicing/shapes';
import { board, hoop, mark, petal, soft, times, TONES, tube, turned, veined, type Three, type Tones } from './soft';

/** 1 is the fire with its pot, as people first build it. */
export const STEPS = 4;
const { stones } = COLORS, TAU = Math.PI * 2, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), O: Three = [0, 0, 0];
const STONE: readonly Tones[] = [[0x5a547a, 0xa59aa0, 0xd8cbb6], [0x5a547a, 0x958b9c, 0xc9bda6], [0x635c80, 0xb8ab9f, 0xe6d9ba], [0x544e74, 0x8d849a, 0xbdb1a8]];
const CLAY: Tones = [0xa8644e, 0xe3a680, 0xf8d2a6], IRON: Tones = [0x2b2748, 0x57527f, 0x948fbe], COPPER: Tones = [0x8f4a3c, 0xe08a5a, 0xffc394];
/** Where the pan's own fire and the oven's are, for the flames that move. */
export const PAN = { x: 1.27, z: 0.14, y: [0, 0, 0.16, 0.34, 0.34] } as const, OVEN = { x: 1.36, y: 0.72, z: -0.5 } as const;
const LEFT = { x: -1.55, z: 0.1 } as const;

const hash = (n: number) => { const k = Math.sin(n * 91.7) * 43758.5; return k - Math.floor(k); };
/** A wall of worn stones around a dark middle. It stands on 0. `gap`: where its front stays open, from and to, up to a height. */
function masonry(wide: number, tall: number, deep: number, seed: number, gap?: readonly [from: number, to: number, high: number]): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [bare(part(new THREE.BoxGeometry(wide - 0.1, tall - 0.02, deep - 0.1), 0x4b4568, 0, tall / 2))], rows = Math.max(2, Math.round(tall / 0.17)), high = tall / rows;
  const row = (long: number, r: number, side: number, place: (along: number, y: number) => readonly [Three, number]) => {
    let at = -long / 2, n = 0;
    while (at < long / 2 - 0.02) {
      const h = hash(seed + r * 17 + side * 31 + n), size = Math.min(long / 2 - at, 0.2 + 0.15 * h), middle = at + size / 2;
      if (!(gap && side === 0 && middle > gap[0] && middle < gap[1] && (r + 0.5) * high < gap[2])) {
        const [where, turn] = place(middle, (r + 0.5) * high);
        out.push(soft(put(board(size - 0.012, high - 0.01, 0.12, 0.034), where, [(h - 0.5) * 0.06, turn + (h - 0.5) * 0.08, 0]), STONE[Math.floor(h * 37) % 4]!, c => times(c, 0.95 + 0.1 * h)));
      }
      at += size; n++;
    }
  };
  for (let r = 0; r < rows; r++) {
    row(wide, r, 0, (a, y) => [[a, y, deep / 2 - 0.05], 0]);
    row(wide, r, 1, (a, y) => [[a, y, -deep / 2 + 0.05], 0]);
    row(deep - 0.08, r, 2, (a, y) => [[wide / 2 - 0.05, y, a], Math.PI / 2]);
    row(deep - 0.08, r, 3, (a, y) => [[-wide / 2 + 0.05, y, a], Math.PI / 2]);
  }
  return out;
}
/** Flat stones in the grass, which hold it all together. */
const flags = (spots: readonly (readonly [x: number, z: number, size: number])[]) => spots.map(([x, z, size], i) => soft(put(turned([[0, 0], [0.98, 0], [1, 0.5], [0.93, 1], [0, 1]], 6, 9), [x, 0, z], [0, hash(i) * 6, 0], [size, 0.075, size * (0.72 + 0.2 * hash(i + 9))]), STONE[i % 4]!));

/** A pan with something good in it, from its underside up. */
function pan(tones: Tones = IRON): THREE.BufferGeometry[] {
  const parts = [soft(turned([[0, 0], [0.24, 0], [0.285, 0.03], [0.325, 0.1], [0.31, 0.105], [0.27, 0.045], [0, 0.036]], 20, 30), tones), soft(put(hoop(0.318, 0.014), [0, 0.103, 0], [Math.PI / 2, 0, 0]), [0x3c3762, 0x77719f, 0xb7b2d8]),
    bare(soft(new THREE.CylinderGeometry(0.262, 0.255, 0.012, 28).translate(0, 0.048, 0), [0xb8743c, 0xf2b63d, 0xffdf86])),
    // The handle points to the front and right, where a hand can reach it.
    soft(tube([[0.27, 0.085, 0.14], [0.38, 0.115, 0.2], [0.47, 0.13, 0.245]], () => 0.022, 8, 8), IRON), soft(tube([[0.45, 0.128, 0.235], [0.58, 0.14, 0.3], [0.7, 0.135, 0.365]], t => 0.03 + 0.006 * Math.sin(t * 3), 10, 9), TONES.wood)];
  // Slices of squash, small mushrooms and a few leaves.
  for (const [x, z, a] of [[-0.12, 0.08, 0.3], [0.07, 0.13, 1.4], [0.14, -0.04, 2.6], [-0.02, -0.14, 4], [-0.16, -0.08, 5]] as const) parts.push(soft(put(turned([[0, 0], [0.066, 0], [0.074, 0.016], [0.06, 0.034], [0, 0.03]], 8, 14), [x, 0.054, z], [0.12, a, 0.1]), [0xb85a34, 0xf28d42, 0xffc27c]), soft(put(turned([[0, 0], [0.027, 0], [0.022, 0.006], [0, 0.007]], 4, 9), [x, 0.09, z], [0.12, a, 0.1]), TONES.cream));
  for (const [x, z, a] of [[0.02, 0.01, 0], [-0.07, 0.17, 2], [0.17, 0.08, 4]] as const) parts.push(soft(put(turned([[0, 0], [0.018, 0], [0.018, 0.035], [0.052, 0.036], [0.044, 0.07], [0, 0.084]], 12, 14), [x, 0.062, z], [0.5, a, 0.2]), [0x8a5240, 0xdca468, 0xffe0ae]));
  for (const [x, z, a] of [[-0.05, 0.06, 1], [0.1, -0.13, 3]] as const) parts.push(soft(put(petal({ long: 0.1, wide: 0.05, thick: 0.012, bend: -0.4 }), [x, 0.075, z], [1.2, a, 0]), TONES.leaf, veined));
  return parts;
}
const grate = (y: number, wide = 0.36) => [-0.22, -0.11, 0, 0.11, 0.22].map(x => soft(tube([[x, y, -wide], [x, y, wide]], () => 0.014, 2, 7), IRON)).concat([-0.25, 0.25].map(z => soft(tube([[-0.34, y, z], [0.34, y, z]], () => 0.016, 2, 7), IRON)));
const embers = (y: number, wide: number) => Array.from({ length: 9 }, (_, i) => bare(part(boulder(0.05 + 0.02 * hash(i), i + 40, 0), [0xf2743a, 0xffb04c, 0xd9483c][i % 3]!, Math.sin(i * 2.4) * wide * Math.sqrt(i / 9), y, Math.cos(i * 2.4) * wide * Math.sqrt(i / 9))));

/** The board, the bowl and a knife from the chopping table, on whatever they stand on. */
const chopping = (top: number, knife: S.KnifeId | null, size = 0.47) => put(join([S.choppingBoard().translate(S.PLATE.x, S.PLATE.thick / 2, 0), S.bowl().translate(S.BOWL.x + 0.02, 0, S.BOWL.z), ...(knife ? [put(S.KNIVES[knife].shape(), [S.PLATE.x - 0.05, S.PLATE.thick + 0.03, 0.2], [-Math.PI / 2, 0, 0.12], 1.25)] : [])]), [LEFT.x, top, LEFT.z], O, size);
const counterTop = (x: number, z: number, wide: number, deep: number, y: number, seed: number) => [0, 1, 2].map(i => plank(wide, 0.07, deep / 3 - 0.006, [x, y + 0.035, z + (i - 1) * deep / 3], hash(seed + i)));

const GLASS: readonly Tones[] = [[0xa02a44, 0xec5560, 0xffa38e], [0xcf7430, 0xfbb04c, 0xffe19a], [0x44348a, 0x7b69cc, 0xb8abf2], [0x2f7f83, 0x59b3a4, 0xa6e2d0]];
const jar = (x: number, y: number, z: number, n: number, size = 1) => [soft(put(turned([[0, 0], [0.07, 0], [0.085, 0.03], [0.085, 0.12], [0.06, 0.155], [0, 0.156]], 14, 18), [x, y, z], O, size), GLASS[n % 4]!), soft(put(turned([[0, 0.15], [0.066, 0.15], [0.07, 0.17], [0.05, 0.2], [0, 0.205]], 8, 14), [x, y, z], O, size), TONES.cream)];
/** Something tied up by its stems to dry, from the string down. */
const herbs = (x: number, y: number, z: number, tones: Tones, n: number) => [soft(tube([[x, y, z], [x, y - 0.09, z]], () => 0.009, 2, 5), TONES.cream), ...Array.from({ length: 7 }, (_, i) => soft(put(petal({ long: 0.2 + 0.05 * hash(i + n), wide: 0.085, thick: 0.014, bend: 0.3 }), [x, y - 0.08, z], [Math.PI - 0.32 * Math.cos(i * 0.9), i * TAU / 7, 0.3 * Math.sin(i * 0.9)]), tones, veined))];
function shelf(x: number, z: number, y: number, grand: boolean) {
  const wide = 1.25, parts = [-1, 1].flatMap(s => [soft(tube([[x + s * (wide / 2 - 0.07), -0.03, z], [x + s * (wide / 2 - 0.05), y * 0.5, z + 0.01], [x + s * (wide / 2 - 0.08), y + 0.2, z]], t => 0.05 - 0.01 * t, 10, 9), TONES.bark), soft(put(hoop(0.054, 0.015), [x + s * (wide / 2 - 0.07), y - 0.07, z], [Math.PI / 2, 0, 0]), TONES.cream)]);
  parts.push(plank(wide + 0.12, 0.05, 0.24, [x, y, z + 0.04], 0.3));
  [-0.34, -0.12, 0.1, 0.34].forEach((dx, i) => parts.push(...jar(x + dx, y + 0.025, z + 0.05, i + (grand ? 1 : 0), [1, 0.82, 1.08, 0.9][i])));
  parts.push(...herbs(x - 0.32, y - 0.02, z + 0.12, TONES.leaf, 1), ...herbs(x - 0.02, y - 0.02, z + 0.12, [0x5a58bd, 0x8b78d8, 0xc3b4ff], 2), ...(grand ? [] : herbs(x + 0.3, y - 0.02, z + 0.12, TONES.coral, 3)));
  if (grand) parts.push(...put2(pan(COPPER).slice(0, 2), [x + 0.33, y - 0.24, z + 0.12], [Math.PI / 2 + 0.05, 0, 0], 0.52));
  return parts;
}
const put2 = (parts: THREE.BufferGeometry[], at: Three, turn: Three, size: number) => parts.map(p => put(p, at, turn, size));

/** An arch that is open to the front, as a flat shape: its middle at the bottom. */
const arch = (x: number, y: number, z: number, wide: number, tall: number, color: number) => { const edge = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return V(x + Math.cos(a) * wide, y + tall * 0.45 + Math.sin(a) * tall * 0.55, z); }); return mark(V(x, y + tall * 0.4, z), [V(x + wide, y, z), ...edge, V(x - wide, y, z)], V(0, 0, 1), [color, color, color]); };
/** The oven: a clay dome on a stone foot, with a toadstool for a chimney. */
function oven(): { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] } {
  const { x, y } = OVEN, z = -0.95, front = z + 0.6, foot = y - 0.02;
  const dome = soft(put(turned([[0, 0], [0.62, 0], [0.63, 0.16], [0.56, 0.42], [0.36, 0.63], [0, 0.72]], 22, 34), [x, foot, z]), CLAY, c => times(c, 0.97 + 0.05 * Math.sin(c.p.x * 9 + c.p.y * 13)));
  const stonesAround = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8), r = 0.3; return soft(put(board(0.125, 0.13, 0.16, 0.03), [x + Math.cos(a) * r, foot + 0.17 + Math.sin(a) * r * 0.92, front + 0.0], [0, 0, a]), STONE[(i * 3) % 4]!); });
  const feet = [-1, 1].map(s => soft(put(board(0.13, 0.17, 0.17, 0.03), [x + s * 0.3, foot + 0.085, front]), STONE[1]!)), sill = soft(put(board(0.8, 0.06, 0.24, 0.024), [x, foot + 0.01, front + 0.06]), STONE[2]!);
  const top = foot + 0.6, cx = x + 0.12, cz = z - 0.1;
  const stem = soft(put(turned([[0, 0], [0.17, 0], [0.135, 0.18], [0.125, 0.42], [0.15, 0.52], [0, 0.53]], 14, 20), [cx, top, cz]), TONES.cream);
  const cap = [soft(put(turned([[0, 0.02], [0.2, -0.02], [0.36, -0.04], [0.4, 0.0], [0.36, 0.13], [0.22, 0.27], [0.08, 0.32], [0, 0.32]], 20, 32), [cx, top + 0.52, cz]), TONES.coral),
    ...([[0.4, 0.25, 0.062], [1.25, 0.31, 0.05], [2.3, 0.26, 0.058], [0.85, 0.12, 0.05], [-0.45, 0.31, 0.05], [3.6, 0.3, 0.05], [-0.1, 0.13, 0.045]] as const).map(([a, r, size]) => soft(put(new THREE.SphereGeometry(1, 12, 8), [cx + Math.sin(a) * r, top + 0.52 + (r < 0.2 ? 0.292 : r < 0.27 ? 0.232 : 0.17), cz + Math.cos(a) * r], [0, 0, 0], [size, size * 0.45, size]), TONES.cream))];
  const bread = [soft(put(turned([[0, 0], [0.12, 0], [0.14, 0.04], [0.1, 0.1], [0, 0.12]], 10, 18), [x + 0.02, foot + 0.04, front + 0.13], O, [1.15, 1, 0.8]), [0x9a5a34, 0xe0a058, 0xffd79a])];
  return { solid: [...masonry(1.36, foot, 1.02, 70).map(p => p.translate(x, 0, z)), dome, ...feet, ...stonesAround, sill, stem, ...cap, ...bread], glow: [arch(x, foot + 0.02, front + 0.035, 0.245, 0.4, 0xb8402f), arch(x, foot + 0.02, front + 0.045, 0.19, 0.29, 0xf2743a), arch(x, foot + 0.02, front + 0.055, 0.125, 0.18, 0xffd06a)] };
}
/** Small lanterns on a string behind it all. */
function lights(): { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] } {
  const at = (t: number): Three => [-0.98 + 2.2 * t, 1.62 + 0.1 * t - 0.3 * Math.sin(Math.PI * t), -0.85 - 0.1 * t], solid = [soft(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), () => 0.011, 24, 5), TONES.bark)], glow: THREE.BufferGeometry[] = [];
  for (const t of [0.14, 0.32, 0.5, 0.68, 0.86]) { const [x, y, z] = at(t); solid.push(soft(put(turned([[0, 0], [0.045, -0.02], [0.05, -0.045], [0, -0.045]], 6, 10), [x, y, z]), TONES.gold)); glow.push(soft(put(turned([[0, -0.17], [0.045, -0.15], [0.066, -0.1], [0.045, -0.045], [0, -0.04]], 10, 14), [x, y, z]), [0xffc35c, 0xffdf86, 0xfff6cc])); }
  return { solid, glow };
}

/** Everything that this step adds to the fire. */
export function kitchen(step: number): { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] } {
  const solid: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], { x, z } = PAN;
  if (step === 2) {
    // A second, smaller ring of stones with a grate over it, and a stump to chop on.
    solid.push(...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return part(boulder(0.13 + 0.022 * (i * 3 % 4), i + 21), stones[1 + i % 3]!, x + Math.sin(a) * 0.35, 0.13, z + Math.cos(a) * 0.35); }), ...[...grate(0.29), ...put2(pan(), [0, 0.305, 0], O, 1)].map(p => p.translate(x, 0, z)));
    glow.push(...embers(0.1, 0.24).map(p => p.translate(x, 0, z)));
    solid.push(put(join([S.stumpSide(), S.stumpTop()]), [LEFT.x, 0, LEFT.z], O, [0.46, 0.68, 0.56]), chopping(0.44, 'flint', 0.44));
  }
  if (step >= 3) {
    solid.push(...flags([[-0.75, 0.62, 0.27], [-0.2, 0.78, 0.3], [0.38, 0.72, 0.28], [0.85, 0.75, 0.24], [-0.85, -0.12, 0.2], [0.8, -0.1, 0.18], [0.1, 1.2, 0.27], [-0.5, 1.12, 0.22], [0.62, 1.15, 0.2], [-0.35, -0.72, 0.25], [0.3, -0.75, 0.24]]));
    // A second, outer row of stones makes a hearth of the fire.
    solid.push(...Array.from({ length: 15 }, (_, i) => { const a = i / 15 * TAU; return part(boulder(0.115 + 0.02 * (i * 7 % 3), i + 60), stones[1 + (i + 1) % 3]!, Math.sin(a) * 0.63, 0.075, Math.cos(a) * 0.63); }));
    // On the left a counter to chop at, on the right one with the pan let into it.
    solid.push(...masonry(1.22, 0.56, 0.74, 5).map(p => p.translate(LEFT.x, 0, LEFT.z)), ...counterTop(LEFT.x, LEFT.z, 1.34, 0.84, 0.55, 3), chopping(0.625, step === 3 ? 'amber' : null, 0.44));
    solid.push(...masonry(0.92, 0.5, 0.8, 33, [-0.24, 0.24, 0.34]).map(p => p.translate(x, 0, z)), ...[...grate(0.515, 0.33), ...put2(pan(step === 4 ? COPPER : IRON), [0, 0.53, 0], O, 1)].map(p => p.translate(x, 0, z)));
    glow.push(arch(x, 0.03, z + 0.36, 0.22, 0.3, 0x9c3a36), arch(x, 0.03, z + 0.37, 0.16, 0.2, 0xf2743a), arch(x, 0.03, z + 0.38, 0.09, 0.11, 0xffd06a));
    solid.push(...shelf(LEFT.x, step === 4 ? -1 : -0.5, step === 4 ? 1.42 : 1.22, step === 4));
  }
  if (step === 4) {
    const { solid: clay, glow: fire } = oven(), string = lights();
    solid.push(...clay, ...string.solid); glow.push(...fire, ...string.glow);
    // The ghost with its cook's hat, and the haunted sword over the board.
    const g = 0.66, at: Three = [LEFT.x - 0.02, 1.06, -0.5];
    glow.push(put(join([S.ghost(true), put(S.hat(), [0.015, 0.265, -0.02], [-0.12, 0, -0.1])]), at, [-0.2, 0.1, 0], g), put(S.sword(), [LEFT.x - 0.45, 0.94, LEFT.z + 0.02], [0.1, 0, 0.16], 0.44));
    for (const [cx, cz, high] of [[-2.05, -0.12, 0.2], [-1.2, -0.17, 0.13]] as const) { solid.push(put(S.candle(high), [cx, 0.62, cz], O, 0.62)); glow.push(put(S.flame(), [cx, 0.62 + high * 0.62 + 0.01, cz], O, 0.62)); }
    solid.push(put(S.toadstools(), [LEFT.x, 0, LEFT.z], O, [0.46, 0.6, 0.6]));
  }
  return { solid, glow };
}
