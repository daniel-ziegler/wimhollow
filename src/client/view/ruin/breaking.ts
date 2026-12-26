// Cuts stones. A stone is a list of loose triangles until finish() makes it a part.
import * as THREE from 'three';
import { part } from '../shapes';

export type Point = THREE.Vector3;
export const at = (x: number, y: number, z: number): Point => new THREE.Vector3(x, y, z);
export interface Triangle { points: [Point, Point, Point]; color: THREE.Color }
export type Stone = Triangle[];
/** Repeatable random numbers, with the few ways of asking that stones need. */
export class Dice {
  constructor(private readonly roll: () => number) {}
  chance(share: number) { return this.roll() < share; }
  between(a: number, b: number) { return a + (b - a) * this.roll(); }
  /** Between a and b, or as far below zero. */
  either(a: number, b: number) { return this.between(a, b) * (this.chance(0.5) ? -1 : 1); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.roll() * list.length)]!; }
}

/** Takes a shape apart. Finished parts keep their colors. */
export function loose(shape: THREE.BufferGeometry, color?: number): Stone {
  const plain = shape.index ? shape.toNonIndexed() : shape, p = plain.getAttribute('position'), c = plain.getAttribute('color'), own = new THREE.Color(color ?? 0xffffff);
  return Array.from({ length: p.count / 3 }, (_, i) => ({
    points: [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i * 3 + k)) as Triangle['points'], color: color === undefined && c ? new THREE.Color().fromBufferAttribute(c, i * 3) : own,
  }));
}
/** Makes a part of it, with its ink line. null when nothing is left. */
export function finish(stone: Stone): THREE.BufferGeometry | null {
  if (!stone.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(stone.flatMap(t => t.points.flatMap(p => p.toArray())), 3));
  const done = part(g, 0xffffff);
  done.setAttribute('color', new THREE.Float32BufferAttribute(stone.flatMap(({ color: { r, g: green, b } }) => [r, green, b, r, green, b, r, green, b]), 3));
  return done;
}

/** The flat sides of a solid without hollows, each with its corners in order, turning left as seen from outside. */
export type Sides = readonly (readonly Point[])[];
/** A cube around the middle. */
export const cube = (half: number): Sides => {
  const sides = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(([x, y, z]) => [1, -1].map(way => {
    const out = at(x!, y!, z!), a = at(y!, z!, x!), b = out.clone().cross(a).multiplyScalar(way);
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => out.clone().multiplyScalar(way).addScaledVector(a, u!).addScaledVector(b, v!).multiplyScalar(half));
  }));
  return sides;
};
/** Keeps what lies below a plane and closes the cut. */
export function cut(sides: Sides, normal: Point, far: number): Sides {
  const kept: Point[][] = [], rim: Point[] = [];
  for (const side of sides) {
    const over = side.map(p => p.dot(normal) - far), left: Point[] = [];
    side.forEach((p, i) => {
      const k = (i + 1) % side.length, a = over[i]!, b = over[k]!;
      if (a <= 0) left.push(p);
      if (a > 0 !== b > 0) { const q = p.clone().lerp(side[k]!, a / (a - b)); left.push(q); rim.push(q); }
    });
    if (left.length > 2) kept.push(left);
  }
  // Every corner of the cut was found on two sides.
  const corners = rim.filter((p, i) => rim.findIndex(q => q.distanceToSquared(p) < 1e-10) === i);
  if (corners.length < 3) return kept;
  const middle = corners.reduce((sum, p) => sum.add(p), at(0, 0, 0)).divideScalar(corners.length), u = corners[0]!.clone().sub(middle).normalize(), v = normal.clone().cross(u);
  const turn = (p: Point) => Math.atan2(p.clone().sub(middle).dot(v), p.clone().sub(middle).dot(u));
  return [...kept, corners.map(p => ({ p, turn: turn(p) })).sort((a, b) => a.turn - b.turn).map(({ p }) => p)];
}
const WHITE = new THREE.Color(0xffffff);
/** The same solid as triangles. */
export const triangles = (sides: Sides): Stone => sides.flatMap(side => side.slice(2).map((p, i) => ({ points: [side[0]!, side[i + 1]!, p], color: WHITE })));

/** One flat side of a stone. */
export interface Side { normal: Point; flat: number }
export function sidesOf(stone: Stone): Side[] {
  const sides: Side[] = [];
  for (const { points: [a, b, c] } of stone) {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)), area = normal.length() / 2;
    if (area < 1e-7) continue;
    normal.normalize();
    const flat = a.dot(normal);
    if (!sides.some(s => s.normal.dot(normal) > 0.999 && Math.abs(s.flat - flat) < 0.004)) sides.push({ normal, flat });
  }
  return sides;
}
