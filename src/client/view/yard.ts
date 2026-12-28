// What a yard is made of: low walls of rough stones with a little moss, the pillars where they meet, a gate, and a lantern on a bent branch.
import * as THREE from 'three';
import { CURVE, roundOf, type Form } from '../../rules/wall-forms';
import { handLantern } from './furniture';
import { join, put } from './shapes';
import { board, soft, times, TONES, toward, tube, type Three, type Tones } from './soft';

/** The boulders by the water have these. */
const STONES: readonly Tones[] = [[0x6a6283, 0xa59aa0, 0xc9bda6], [0x7d748f, 0xc9bda6, 0xe6d9ba], [0x5a547a, 0x8d8398, 0xb5a9a4]];
const MOSS = new THREE.Color(0x74b257);
/** From 0 to 1, always the same for the same numbers. */
const roll = (a: number, b: number) => { const k = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return k - Math.floor(k); };

/** One rough stone, with moss on top if `moss`. */
function stone([x, y, z]: Three, [wide, tall, deep]: Three, seed: number, moss = false): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 12, 8), at = g.getAttribute('position'), v = new THREE.Vector3(), flat = (n: number) => Math.sign(n) * Math.abs(n) ** 0.5;
  g.deleteAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    // Between a ball and a box, with dents.
    const a = Math.atan2(v.z, v.x), dent = 1 + 0.07 * Math.sin(a * 2 + seed * 5) + 0.05 * Math.sin(a * 3 - seed * 3 + v.y * 2);
    at.setXYZ(i, flat(v.x) * wide / 2 * dent, flat(v.y) * tall / 2 * (1 + 0.06 * Math.sin(v.x * 3 + seed)), flat(v.z) * deep / 2 * dent);
  }
  g.computeVertexNormals();
  const tone = 0.93 + 0.13 * roll(seed, 2), leans = (roll(seed, 3) - 0.5) * 0.16;
  return put(soft(g, STONES[Math.floor(roll(seed, 1) * STONES.length)]!, c => {
    times(c, tone * (0.9 + 0.1 * Math.min(1, (c.p.y / tall + 0.5) * 2)));
    if (moss && c.n.y > 0.55 && c.p.x * Math.sin(seed) > -wide * 0.12) toward(c, MOSS, 0.85);
  }), [x, y, z], [0, (roll(seed, 4) - 0.5) * 0.25, leans]);
}

/** The way along a wall of this form with turn 0: how long it is, a point on it with how far a piece there is turned, and how round it is. */
export function runOf(form: Form): { long: number; at(along: number): Three; bend: number } {
  if (form < CURVE) { const long = form ? Math.SQRT2 : 1, share = form ? Math.SQRT1_2 : 1; return { long, at: s => [(s - long / 2) * share, form ? (long / 2 - s) * share : 0, form ? Math.PI / 4 : 0], bend: 0 }; }
  const bend = roundOf(form);
  return { long: bend * Math.PI / 2, at: s => [bend * Math.sin(s / bend) - bend / 2, bend * Math.cos(s / bend) - bend / 2, s / bend], bend };
}

/** One piece of wall: a tile along x, or slanting or curved. Each `shape` lies differently. */
export function stoneWall(shape: number, form: Form = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], { long, at } = runOf(form);
  if (form) {
    [[0.13, 0.29, 0.34], [0.39, 0.28, 0.3], [0.63, 0.24, 0.27]].forEach(([y, tall, deep], row) => {
      const count = Math.round(long * (row % 2 ? 2 : 3)), cuts = Array.from({ length: count + 1 }, (_, i) => (i === 0 ? 0 : i === count ? long : long / count * (i + (roll(shape + 1, row * 3 + i * 7) - 0.5) * 0.4)));
      for (let i = 1; i <= count; i++) {
        const wide = cuts[i]! - cuts[i - 1]!, seed = shape * 17 + row * 5 + i, [x, z, turn] = at((cuts[i]! + cuts[i - 1]!) / 2);
        parts.push(put(stone([0, y! + (roll(seed, 6) - 0.5) * 0.04, (roll(seed, 7) - 0.5) * 0.04], [wide + 0.04, tall!, deep!], seed, row === 2 && (shape + i) % 4 === 1), [x, 0, z], [0, turn, 0]));
      }
    });
    return join(parts);
  }
  [[0.13, 0.29, 0.34], [0.39, 0.28, 0.3], [0.63, 0.24, 0.27]].forEach(([y, tall, deep], row) => {
    const cuts = [-0.5, ...(row % 2 ? [0.5] : [0.36, 0.69]).map(cut => cut - 0.5 + (roll(shape + 1, row * 3 + cut * 7) - 0.5) * 0.2), 0.5];
    for (let i = 1; i < cuts.length; i++) {
      const from = cuts[i - 1]!, to = cuts[i]!, seed = shape * 17 + row * 5 + i;
      parts.push(stone([(from + to) / 2, y! + (roll(seed, 6) - 0.5) * 0.04, (roll(seed, 7) - 0.5) * 0.04], [to - from + 0.03, tall!, deep!], seed, row === 2 && (shape + i) % 4 === 1));
    }
  });
  return join(parts);
}
/** Where walls meet or end. */
export const pillar = () => join([stone([0, 0.16, 0], [0.42, 0.36, 0.42], 71), stone([0.01, 0.47, 0], [0.36, 0.32, 0.37], 72), stone([0, 0.75, 0], [0.4, 0.28, 0.4], 75, true)]);

/** A low gate of boards between two thin pillars. */
export function yardGate(open: boolean): THREE.BufferGeometry {
  const wood = (shape: THREE.BufferGeometry, at: Three, tones: Tones = TONES.wood, tone = 1) => soft(put(shape, at), tones, c => times(c, tone));
  // From its hinge on, so that it swings there.
  const boards = [0, 1, 2, 3].map(i => wood(board(0.135, 0.6 + 0.05 * Math.sin(i * 1.9 + 0.8), 0.05), [0.085 + i * 0.15, 0.42, 0], TONES.wood, i % 2 ? 0.92 : 1.02));
  const bars = [wood(board(0.6, 0.075, 0.05), [0.31, 0.27, 0.045], TONES.bark), wood(board(0.6, 0.075, 0.05), [0.31, 0.58, 0.045], TONES.bark)];
  const leaf = join([...boards, ...bars, soft(put(new THREE.TorusGeometry(0.05, 0.014, 6, 14), [0.54, 0.44, 0.08]), TONES.iron)]);
  return join([
    ...[-1, 1].flatMap(s => [stone([s * 0.41, 0.15, 0], [0.23, 0.33, 0.36], 31 + s), stone([s * 0.415, 0.45, 0], [0.21, 0.32, 0.32], 35 + s), stone([s * 0.41, 0.76, 0], [0.25, 0.3, 0.36], 41 + s, s > 0)]),
    put(leaf, [-0.31, 0, 0], [0, open ? -Math.PI * 0.46 : 0, 0]),
  ]);
}

/** A lantern that hangs from a bent branch, with stones at its foot. */
export function lanternPost(): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const { solid, glow } = handLantern(true), hang = (g: THREE.BufferGeometry) => put(g, [0.27, 0.6, 0], [0, 0, 0], 0.55);
  const branch = tube([[-0.12, 0, 0], [-0.15, 0.45, 0.01], [-0.12, 0.95, 0], [-0.02, 1.3, 0], [0.14, 1.42, 0], [0.27, 1.34, 0]], t => 0.062 - 0.034 * t, 16, 8);
  return {
    solid: join([soft(branch, TONES.bark), soft(tube([[0.27, 1.36, 0], [0.27, 1.23, 0]], () => 0.013, 2, 6), TONES.iron), soft(tube([[-0.13, 0.86, 0], [-0.2, 0.98, 0.03], [-0.27, 1.03, 0.04]], t => 0.03 - 0.018 * t, 4, 6), TONES.bark), hang(solid),
      stone([-0.02, 0.07, 0.11], [0.22, 0.17, 0.18], 3), stone([-0.25, 0.06, 0.06], [0.19, 0.15, 0.18], 5, true), stone([-0.13, 0.06, -0.13], [0.24, 0.15, 0.18], 8)]),
    glow: hang(glow!),
  };
}
