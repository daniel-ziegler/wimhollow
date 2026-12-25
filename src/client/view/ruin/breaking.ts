// Breaks stones: cuts, ragged edges and cracks. A stone is a list of loose triangles until finish() makes it a part.
import * as THREE from 'three';
import { bare, part } from '../shapes';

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
export function sizeOf(stone: Stone) { const box = new THREE.Box3(); for (const t of stone) for (const p of t.points) box.expandByPoint(p); return box; }

const FRESH = 0.87; // broken faces are this much darker
/** Keeps what lies below a plane and closes the cut, unless `open`. */
export function cut(stone: Stone, normal: Point, distance: number, open = false): Stone {
  const kept: Stone = [], edges: { a: Point; b: Point; color: THREE.Color }[] = [];
  for (const { points, color } of stone) {
    const over = points.map(p => p.dot(normal) - distance);
    if (over.every(d => d <= 1e-6)) { kept.push({ points, color }); continue; }
    if (over.every(d => d >= -1e-6)) continue;
    const left: Point[] = [], crossing: Point[] = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, a = over[i]!, b = over[j]!;
      if (a <= 0) left.push(points[i]!);
      if ((a > 0) !== (b > 0)) { const q = points[i]!.clone().lerp(points[j]!, a / (a - b)); left.push(q); crossing.push(q); }
    }
    for (let i = 1; i < left.length - 1; i++) kept.push({ points: [left[0]!, left[i]!, left[i + 1]!], color });
    if (crossing.length === 2 && crossing[0]!.distanceToSquared(crossing[1]!) > 1e-10) edges.push({ a: crossing[0]!, b: crossing[1]!, color });
  }
  if (open || !edges.length) return kept;
  const middle = at(0, 0, 0), color = edges[0]!.color.clone().multiplyScalar(FRESH);
  for (const { a, b } of edges) middle.add(a).add(b);
  middle.divideScalar(edges.length * 2);
  for (const { a, b } of edges) {
    const out = b.clone().sub(a).cross(middle.clone().sub(a)).dot(normal) > 0;
    kept.push({ points: out ? [a, b, middle] : [b, a, middle], color });
  }
  return kept;
}
/** Breaks off everything above a line of [across, height]. `axis` is what it runs along. */
export function ragged(stone: Stone, axis: 'x' | 'z', line: readonly (readonly [number, number])[]): Stone {
  const along = axis === 'x' ? at(1, 0, 0) : at(0, 0, 1), ends = [[-50, line[0]![1]] as const, ...line, [50, line.at(-1)![1]] as const];
  return ends.slice(1).flatMap(([c, d], i) => {
    const [a, b] = ends[i]!;
    if (c - a < 1e-4) return [];
    const normal = along.clone().multiplyScalar(b - d).add(at(0, c - a, 0)).normalize();
    const strip = cut(cut(stone, along, c, true), along.clone().negate(), -a, true);
    // Closed as one piece first, so that the cut has no seams.
    return strip.length ? cut(cut(cut(stone, normal, along.clone().multiplyScalar(a).add(at(0, b, 0)).dot(normal)), along, c, true), along.clone().negate(), -a, true) : [];
  });
}

/** One flat side of a stone. u runs across it and v up. */
export interface Side { normal: Point; u: Point; v: Point; flat: number; area: number; triangles: [Point, Point, Point][] }
export function sidesOf(stone: Stone): Side[] {
  const sides: Side[] = [];
  for (const { points: [a, b, c] } of stone) {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)), area = normal.length() / 2;
    if (area < 1e-7) continue;
    normal.normalize();
    const flat = a.dot(normal);
    let side = sides.find(s => s.normal.dot(normal) > 0.999 && Math.abs(s.flat - flat) < 0.004);
    if (!side) {
      const u = Math.abs(normal.y) > 0.95 ? at(1, 0, 0) : at(0, 1, 0).cross(normal).normalize(), v = normal.clone().cross(u).normalize();
      sides.push(side = { normal, u: v.clone().cross(normal).normalize(), v, flat, area: 0, triangles: [] });
    }
    side.area += area;
    side.triangles.push([a, b, c].map(p => at(p.dot(side.u), p.dot(side.v), 0)) as [Point, Point, Point]);
  }
  return sides;
}
export const isOn = ({ triangles }: Side, x: number, y: number) => triangles.some(t => {
  const turns = t.map((p, i) => { const q = t[(i + 1) % 3]!; return (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x); });
  return turns.every(n => n >= -1e-6) || turns.every(n => n <= 1e-6);
});
export function somewhereOn({ triangles }: Side, dice: Dice): [number, number] {
  const [a, b, c] = dice.pick(triangles);
  let s = dice.between(0, 1), t = dice.between(0, 1);
  if (s + t > 1) { s = 1 - s; t = 1 - t; }
  return [a.x + (b.x - a.x) * s + (c.x - a.x) * t, a.y + (b.y - a.y) * s + (c.y - a.y) * t];
}

/** The last point on a side on the way from one point in some direction. */
export function edgeFrom(side: Side, [x, y]: readonly [number, number], way: number): [number, number] {
  let far = 0;
  while (far < 3 && isOn(side, x + Math.cos(way) * (far + 0.015), y + Math.sin(way) * (far + 0.015))) far += 0.015;
  return [x + Math.cos(way) * far, y + Math.sin(way) * far];
}

/** Flat marks on the sides of a stone, all together one part without an ink line. */
export class Marks {
  private readonly triangles: Stone = [];
  /** Puts a flat shape on a side, just above it. */
  shape({ normal, u, v, flat }: Side, corners: readonly (readonly [number, number])[], color: THREE.Color, lift = 0.004) {
    const [first, ...rest] = corners.map(([x, y]) => u.clone().multiplyScalar(x).addScaledVector(v, y).addScaledVector(normal, flat + lift));
    for (let i = 1; i < rest.length; i++) {
      const points: Triangle['points'] = [first!, rest[i - 1]!, rest[i]!];
      if (points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).dot(normal) < 0) points.reverse();
      this.triangles.push({ points, color });
    }
  }
  /**
   * A crack that wanders from a point, splits, and thins out to nothing. It turns a little at every step and now and then
   * sharply, and it ends where the side of the stone ends.
   */
  crack(side: Side, dice: Dice, from: readonly [number, number], heading: number, long: number, wide: number, color: THREE.Color, splits = 2) {
    const line: { x: number; y: number; way: number; wide: number }[] = [];
    let [x, y] = from, way = heading, gone = 0;
    while (gone < long && isOn(side, x, y)) {
      // Never quite even: it swells and narrows as it goes.
      line.push({ x, y, way, wide: wide * (1 - gone / long) ** 0.7 * dice.between(0.55, 1.25) });
      const step = dice.between(0.018, 0.055);
      way = heading + (way - heading) * 0.35 + (dice.chance(0.3) ? dice.either(0.7, 1.25) : dice.either(0.1, 0.6));
      x += Math.cos(way) * step; y += Math.sin(way) * step; gone += step;
      if (splits > 0 && line.length > 1 && dice.chance(0.32)) this.crack(side, dice, [x, y], way + dice.either(0.55, 1.2), (long - gone) * dice.between(0.35, 0.75), line.at(-1)!.wide * 0.7, color, splits - 1);
    }
    if (line.length < 3) return;
    line.at(-1)!.wide = 0.003;
    const edges = line.map(p => { const dx = -Math.sin(p.way) * p.wide / 2, dy = Math.cos(p.way) * p.wide / 2; return [[p.x + dx, p.y + dy], [p.x - dx, p.y - dy]] as const; });
    for (let i = 1; i < edges.length; i++) { const [a, b] = edges[i - 1]!, [c, d] = edges[i]!; this.shape(side, [a, b, d, c], color); }
  }
  /** A small blot, such as a pit or lichen. It is left out where it would hang over the edge. */
  blot(side: Side, dice: Dice, size: number, color: THREE.Color) {
    const [x, y] = somewhereOn(side, dice), n = 7, corners = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = size * dice.between(0.65, 1.2); return [x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r] as const; });
    if (corners.every(([a, b]) => isOn(side, a, b))) this.shape(side, corners, color, 0.003);
  }
  finish(): THREE.BufferGeometry | null { const done = finish(this.triangles); return done && bare(done); }
}
