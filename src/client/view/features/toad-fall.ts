// How the Wartlock is beaten: its shell cracks, it sways, slowly falls on its side, lies there, and sinks into the ground.
import * as THREE from 'three';
import { TOAD } from '../../../rules/features/toad';
import { Batch } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';
import { onShell } from './toad-figure';

const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));
/** When it starts to tip, in seconds, and how far it tips: past level, because the shell gets thinner to the top. */
const TIPS = 0.75, FAR = 1.74;

/** Everything about the fall at one moment. All but `tip`, in radians, and `sunk`, in tiles, go from 0 to 1. */
export function fallen(age: number) {
  const { falls, beaten } = TOAD, p = Math.min(1, Math.max(0, (age - TIPS) / (falls - TIPS))), after = Math.max(0, age - falls);
  return {
    open: over(age, 0, 0.45),
    rears: over(age, 0, 0.22) * (1 - over(age, 0.5, 1.2)),
    /** From -1 to 1: first away from where it falls, like a tree. */
    sways: Math.sin(Math.min(age, TIPS) / TIPS * Math.PI) * (1 - p),
    limp: over(age, 0.8, falls),
    // Slow at first and faster toward the ground, with one small bounce.
    tip: FAR * (p ** 2.6 - 0.05 * Math.abs(Math.sin(after * 9)) * Math.exp(-after * 5)),
    shut: age > falls - 0.5,
    sunk: 2.6 * over(age, beaten - 1.3, beaten),
  };
}

/** The cracks: each a jagged way over the shell, as places from brim to tip and around. */
const CRACKS: readonly (readonly [t: number, around: number])[][] = [
  [[0.3, 0.35], [0.24, 0.62], [0.27, 0.86], [0.17, 1.0], [0.18, 1.3], [0.08, 1.45], [0.02, 1.7]],
  [[0.3, 0.35], [0.38, 0.55], [0.41, 0.2], [0.5, 0.42], [0.53, 0.05], [0.63, 0.25]],
  [[0.3, 0.35], [0.26, 0.05], [0.3, -0.25], [0.2, -0.42], [0.22, -0.75], [0.12, -0.9], [0.1, -1.25], [0.02, -1.35]],
  [[0.17, 1.0], [0.1, 0.85], [0.03, 0.95]], [[0.41, 0.2], [0.42, -0.2], [0.35, -0.45], [0.38, -0.8]], [[0.2, -0.42], [0.12, -0.3], [0.02, -0.45]],
];
function crack(way: (typeof CRACKS)[number]) {
  const points: THREE.Vector3[] = [], ups: THREE.Vector3[] = [], FINE = 6;
  way.slice(1).forEach(([t, a], i) => { const [t0, a0] = way[i]!; for (let k = i ? 1 : 0; k <= FINE; k++) { const { at, facing } = onShell(t0 + (t - t0) * k / FINE, a0 + (a - a0) * k / FINE, 0.03); points.push(at); ups.push(facing); } });
  // A dark ribbon that lies on the shell, with a pale edge below it.
  const ribbon = (wide: number, down: number, color: number) => {
    const at: number[] = [], side = new THREE.Vector3(), last = points.length - 1;
    const edge = (i: number, s: number) => {
      side.subVectors(points[Math.min(last, i + 1)]!, points[Math.max(0, i - 1)]!).cross(ups[i]!).normalize();
      return points[i]!.clone().addScaledVector(side, s * wide * (1 - (i / last) * 0.75) * (i % FINE === FINE / 2 ? 1.35 : 1)).addScaledVector(ups[i]!, -down);
    };
    for (let i = 0; i < last; i++) { const [a, b, c, d] = [edge(i, -1), edge(i, 1), edge(i + 1, -1), edge(i + 1, 1)]; for (const p of [a, b, c, b, d, c, a, c, b, b, c, d]) at.push(...p.toArray()); }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    return bare(part(shape, color));
  };
  return [ribbon(0.05, 0, 0x14283c), ribbon(0.085, 0.012, COLORS.teals[3])];
}
export function cracks() {
  const group = new THREE.Group(), all = CRACKS.map((way, i) => ({ late: i < 3 ? 0 : 0.45, shapes: crack(way) }));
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
export const shard = () => part(new THREE.TetrahedronGeometry(0.15).scale(1.2, 0.5, 1), COLORS.teals[1]);
