// How the Wartlock is beaten: its shell cracks, its legs give way, it drops onto its belly with a thump, and it sinks into the ground.
import * as THREE from 'three';
import { TOAD } from '../../../rules/features/toad';
import { Batch } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';
import { onShell } from './toad-figure';

const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));
/** When its legs begin to give way, in seconds, and how low its belly comes to lie. */
const GIVES = 0.7, LOW = -0.2;
/** How long after the thump each leg comes down, in seconds. The thump throws them up. */
export const PLOPS: readonly number[] = [0.24, 0.36, 0.3, 0.42, 0.2, 0.34];

/** Everything about the fall at one moment. */
export function fallen(age: number) {
  const { falls, beaten } = TOAD, p = Math.min(1, Math.max(0, (age - GIVES) / (falls - GIVES))), after = Math.max(0, age - falls), down = age >= falls;
  const tall = 0.12 + 0.26 * over(age, 0, 0.3);
  return {
    open: over(age, 0, 0.7),
    /** How far its body is above where it stands. Slow at first and faster toward the ground, with one small bounce. */
    y: tall + (LOW - tall) * p ** 2.4 + (down ? 0.09 * Math.abs(Math.sin(after * 10)) * Math.exp(-after * 6) : 0),
    /** From -1 to 1: it staggers as it gives way. */
    sways: Math.sin(age * 5.2) * over(age, 0.15, 0.5) * (1 - p),
    limp: over(age, falls - 0.7, falls + 0.12),
    /** How flat the thump presses it. */
    squash: down ? 0.17 * Math.cos(after * 15) * Math.exp(-after * 5.5) : 0,
    /** The shell drops a moment later, like a hat over its eyes. */
    slump: over(age, falls + 0.02, falls + 0.2) - (after > 0.2 ? 0.35 * Math.sin((after - 0.2) * 16) * Math.exp(-(after - 0.2) * 7) : 0),
    /** How far up each leg is thrown, in radians. */
    kicks: PLOPS.map(plop => !down ? 0 : after < plop ? 0.95 * Math.sin(after / plop * Math.PI) : 0.09 * Math.abs(Math.sin((after - plop) * 16)) * Math.exp(-(after - plop) * 9)),
    spread: p,
    shut: age > falls - 0.12,
    sunk: 3.2 * over(age, beaten - 1.3, beaten),
  };
}

/** The cracks: each a way over the shell, as places from brim to tip and around, and how wide the brush is at its widest. */
const CRACKS: readonly { wide: number; late: number; way: readonly (readonly [t: number, around: number])[] }[] = [
  { wide: 0.027, late: 0, way: [[0.33, 0.38], [0.27, 0.56], [0.26, 0.8], [0.19, 0.95], [0.17, 1.2], [0.1, 1.36], [0.03, 1.62]] },
  { wide: 0.027, late: 0, way: [[0.33, 0.38], [0.39, 0.46], [0.43, 0.26], [0.51, 0.34], [0.56, 0.12], [0.66, 0.2]] },
  { wide: 0.025, late: 0, way: [[0.33, 0.38], [0.29, 0.12], [0.3, -0.16], [0.22, -0.38], [0.21, -0.66], [0.13, -0.86], [0.09, -1.16]] },
  { wide: 0.017, late: 0.4, way: [[0.19, 0.95], [0.12, 0.88], [0.08, 0.98], [0.03, 0.92]] }, { wide: 0.017, late: 0.4, way: [[0.43, 0.26], [0.43, -0.05], [0.37, -0.3], [0.38, -0.6]] },
  { wide: 0.017, late: 0.4, way: [[0.22, -0.38], [0.15, -0.32], [0.09, -0.44], [0.04, -0.4]] }, { wide: 0.014, late: 0.5, way: [[0.26, 0.8], [0.31, 0.95], [0.33, 1.2]] }, { wide: 0.014, late: 0.5, way: [[0.39, 0.46], [0.41, 0.72], [0.46, 0.86]] },
];
/** One stroke of a brush over the shell: it swells and thins along the way and ends in a hair, with a thin light line beside it. */
function crack({ wide, way }: (typeof CRACKS)[number], seed: number) {
  const curve = new THREE.CatmullRomCurve3(way.map(([t, a]) => new THREE.Vector3(t * 3, a, 0)), false, 'catmullrom', 0.32), rows = way.length * 14, spots = curve.getPoints(rows).map(({ x, y }, i) => onShell(x / 3 + Math.sin(i * 0.9 + seed) * 0.0022, y, 0.02));
  const stroke = (from: number, to: number, half: (u: number) => number, aside: number, up: number, color: number) => {
    const at: number[] = [], side = new THREE.Vector3();
    const edge = (i: number, s: number) => {
      side.subVectors(spots[Math.min(rows, i + 1)]!.at, spots[Math.max(0, i - 1)]!.at).cross(spots[i]!.facing).normalize();
      return spots[i]!.at.clone().addScaledVector(side, aside + s * half(i / rows)).addScaledVector(spots[i]!.facing, up);
    };
    for (let i = Math.round(from * rows); i < Math.round(to * rows); i++) { const [a, b, c, d] = [edge(i, -1), edge(i, 1), edge(i + 1, -1), edge(i + 1, 1)]; for (const p of [a, b, c, b, d, c, a, c, b, b, c, d]) at.push(...p.toArray()); }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    return bare(part(shape, color));
  };
  const brush = (u: number) => wide * (1 - u) ** 0.6 * (0.72 + 0.28 * Math.sin(u * 19 + seed * 2));
  return [stroke(0, 1, brush, 0, 0.004, CRACK), stroke(0.08, 0.72, u => 0.009 * Math.sin(Math.min(1, Math.max(0, (u - 0.08) / 0.64)) * Math.PI), wide + 0.012, 0, COLORS.teals[3])];
}
/** Dark teal, softer than ink. */
const CRACK = 0x173f52;
export function cracks() {
  const group = new THREE.Group(), all = CRACKS.map((one, i) => ({ late: one.late, shapes: crack(one, i) }));
  for (const { shapes } of all) for (const shape of shapes) { const b = new Batch(shape); b.place([new THREE.Matrix4()]); group.add(b.group); }
  group.visible = false;
  return {
    group,
    /** How far they have run, from 0 to 1. */
    open(far: number) {
      group.visible = far > 0;
      for (const { late, shapes } of all) for (const shape of shapes) shape.setDrawRange(0, Math.floor(shape.getAttribute('position').count / 12 * Math.max(0, (far - late) / (1 - late))) * 12);
    },
  };
}
/** Shut eyes, over the open ones. */
export function lids(): THREE.Group {
  const shape = join([-1, 1].flatMap(k => {
    const line = Array.from({ length: 9 }, (_, i) => { const a = -1 + i / 4, x = Math.sin(a) * 0.3, y = -0.02 - Math.cos(a) * 0.1; return new THREE.Vector3(k * 0.475 + x, 1.5 + y, 0.905 + 0.385 * Math.sqrt(Math.max(0, 1 - (x / 0.31) ** 2 - (y / 0.3) ** 2))); });
    return [part(put(new THREE.SphereGeometry(1, 24, 16), [k * 0.475, 1.5, 0.9], [0, 0, 0], [0.31, 0.3, 0.38]), COLORS.plums[2]), bare(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, 0.026, 8), INK))];
  }));
  const batch = new Batch(shape);
  batch.place([new THREE.Matrix4()]); batch.group.visible = false;
  return batch.group;
}
/** A piece of the shell. */
export const shard = () => part(new THREE.TetrahedronGeometry(0.1).scale(1.2, 0.5, 1), COLORS.teals[1]);
