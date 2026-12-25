// The oaks' trunks: how the foot meets the ground, and which bark is painted on it. The bark itself is drawn by paint.ts.
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import type { Solid } from './plants';

/** The ways a trunk can meet the ground. 'spikes' is the old one. */
export const FEET = ['spikes', 'plain', 'flare', 'short', 'long', 'dipping'] as const;
export type Foot = (typeof FEET)[number];
/** What is painted on a trunk. 'flat' is the old one. */
export const BARKS = ['flat', 'round', 'lines', 'ridges', 'knots', 'mossy'] as const;
export type Bark = (typeof BARKS)[number];

export const TRUNK_TALL = 3.4;
const WIDE = 0.42, NARROW = 0.6; // at the bottom, and the share of it that is left at the top
const SIDES = 44, ROWS = 16;

interface Root { turn: number; long: number; wide: number }
interface Field { high: number; flare: number; sharp: number; roots: Root[]; reach: number }

/** Where the roots go, different for each version of the tree. near is the turn that faces you, so that at least one root shows well. */
function rootsOf(foot: Foot, version: number, near: number): Root[] {
  const random = seeded(71 + version * 13), count = foot === 'flare' ? 6 : 5;
  const start = near + (version % 2 ? 0.42 : -0.38) + (random() - 0.5) * 0.3;
  return Array.from({ length: count }, (_, i) => ({ turn: start + ((i + (random() - 0.5) * 0.32) / count) * Math.PI * 2, long: 0.8 + random() * 0.45, wide: (foot === 'flare' ? 0.33 : 0.29) * (0.9 + random() * 0.25) }));
}
function fieldOf(foot: Foot, roots: Root[]): Field {
  if (foot === 'plain') return { high: 0.7, flare: 0.28, sharp: 2, roots: [], reach: 0 };
  if (foot === 'flare') return { high: 1.35, flare: 0.42, sharp: 2, roots, reach: 0.9 };
  if (foot === 'short') return { high: 0.95, flare: 0.22, sharp: 2.3, roots, reach: 1.25 };
  return { high: 0.95, flare: 0.22, sharp: 2.3, roots, reach: 0.95 };
}
const BLUNT = 0.17;
const between = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const bodyAt = (y: number) => WIDE * (1 - (1 - NARROW) * Math.max(0, y) / TRUNK_TALL);
function wideAt(f: Field, y: number, a: number) {
  // Close to the ground the roots end in a round, blunt side and not in a point.
  const low = Math.min(1, Math.max(0, 1 - (y > 0 ? Math.hypot(y, BLUNT) - BLUNT * 0.6 : BLUNT * 0.4) / f.high)), root = Math.max(0, ...f.roots.map(r => r.long * Math.exp(-(Math.abs(between(a - r.turn) / r.wide) ** 3))));
  return bodyAt(y) * (1 + 0.025 * Math.cos(a * 3 + y * 1.7) + f.flare * low ** f.sharp + f.reach * root * low ** (f.sharp + 0.5));
}

/** A shape made of rings. `around` is across the bark and `along` up it, in tiles, for painting. */
function rings(rows: number, sides: number, at: (row: number, a: number) => { spot: THREE.Vector3; around: number; along: number }) {
  const spots: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= sides; j++) {
    const { spot, around, along } = at(i, (j % sides) / sides * Math.PI * 2);
    spots.push(spot.x, spot.y, spot.z); uv.push(j === sides && around === 0 ? 1 : around, along);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, c = a + sides + 1; index.push(a, c, a + 1, c, c + 1, a + 1); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals();
  // The first and last corner of a ring are the same spot, so they must face the same way.
  const n = shape.getAttribute('normal'), one = new THREE.Vector3(), two = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) { const p = i * (sides + 1), q = p + sides; one.fromBufferAttribute(n, p).add(two.fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, one.x, one.y, one.z); n.setXYZ(q, one.x, one.y, one.z); }
  return shape;
}

/** The line that a long root follows, on the ground and at last under it. */
function rootLine(foot: Foot, r: Root, i: number, version: number) {
  const random = seeded(300 + version * 40 + i), bend = (random() < 0.5 ? -1 : 1) * (0.22 + random() * 0.3), far = (foot === 'long' ? 1.5 : 1.75) * (0.86 + r.long * 0.16);
  // How far out, how much it has turned, and how high its middle is.
  const line: [number, number, number][] = foot === 'long'
    ? [[0.2, 0, 0.3], [0.5, 0, 0.12], [0.8, 0.12, 0.015], [1.1, 0.45, -0.01], [far, 1, -0.07], [far + 0.22, 1.2, -0.2]]
    : [[0.2, 0, 0.3], [0.5, 0, 0.12], [0.78, 0.1, -0.02], [1.02, 0.3, -0.13], [1.22, 0.5, -0.1], [1.48, 0.8, -0.03], [far, 1.05, -0.08], [far + 0.3, 1.3, -0.2]];
  return new THREE.CatmullRomCurve3(line.map(([d, turned, y]) => { const a = r.turn + bend * turned; return new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d); }));
}
const thick = (foot: Foot, t: number) => (foot === 'long' ? 0.165 * (1 - 0.6 * t) : 0.155 * (1 - 0.42 * t));

export interface TrunkShape { shapes: THREE.BufferGeometry[]; /** What it covers on the ground, so that nothing grows there. */ covers: Solid[] }
/** One version of the trunk with this foot. near: the turn around the trunk that faces you. */
export function growTrunk(foot: Exclude<Foot, 'spikes'>, version: number, near: number): TrunkShape {
  const roots = foot === 'plain' ? [] : rootsOf(foot, version, near), field = fieldOf(foot, roots);
  const height = (row: number) => -0.12 + (TRUNK_TALL + 0.12) * (row / ROWS) ** 2.1;
  const shapes = [rings(ROWS, SIDES, (row, a) => {
    const y = height(row), r = wideAt(field, y, a);
    return { spot: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), around: a / (Math.PI * 2), along: y - (r - bodyAt(y)) };
  })];
  const covers: Solid[] = [{ x: 0, z: 0, r: bodyAt(0) * (1 + field.flare) + 0.14 }];
  if (foot === 'flare' || foot === 'short') for (const r of roots) { const d = wideAt(field, 0, r.turn); covers.push({ x: Math.cos(r.turn) * (d - 0.14), z: Math.sin(r.turn) * (d - 0.14), r: 0.22 }); }
  if (foot === 'long' || foot === 'dipping') roots.forEach((r, i) => {
    const line = rootLine(foot, r, i, version), long = line.getLength(), count = 18, frame = line.computeFrenetFrames(count), up = new THREE.Vector3(0, 1, 0);
    shapes.push(rings(count, 10, (row, a) => {
      const t = row / count, middle = line.getPointAt(t), side = new THREE.Vector3().crossVectors(frame.tangents[row]!, up).normalize(), top = new THREE.Vector3().crossVectors(side, frame.tangents[row]!), w = thick(foot, t);
      // Its seam is underneath. A little uneven, as roots are.
      const wide = w * (1 + 0.1 * Math.sin(t * 21 + i * 2));
      return { spot: middle.addScaledVector(side, Math.sin(a) * wide).addScaledVector(top, -Math.cos(a) * wide * 0.95), around: 0.02 + i * 0.19 + (a / (Math.PI * 2)) * 0.3, along: 0.25 - t * long };
    }));
    for (let t = 0.2; t <= 0.95; t += 0.12) { const p = line.getPointAt(t); if (p.y > -0.1) covers.push({ x: p.x, z: p.z, r: thick(foot, t) + 0.06 }); }
  });
  return { shapes, covers };
}
