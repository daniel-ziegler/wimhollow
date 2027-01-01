// Finds the parts of a tree or bush that nobody can ever see, because nearer leaves hide them. The camera never turns, so that is known when a shape is made.
import * as THREE from 'three';
import { ACROSS, DOWN, STAMPS } from './stamps';

const DOTS = 28; // points of the picture along each tile
const MASK = 64; // points along a stamp
const DEEPEST = 12; // how far from its edge a point can count, in the same points. More than anything sways.
/** How far leaves can sway apart, in tiles, with room for soft edges. Only what stays hidden even then is left out. */
const SWAY = 0.07;
const FAR = 1e9;

/** What a worker needs to know of the stamps, which it can't read itself: the points of each, by its place on the sheet. */
export type Stamped = ReadonlyMap<number, Uint8Array>;
/** Which points of a stamp have anything drawn on them. */
export class Masks {
  private readonly known: Map<number, Uint8Array>;
  constructor(private readonly sheet: (CanvasImageSource & { width: number; height: number }) | null, known: Stamped = new Map()) { this.known = new Map(known); }
  /** All that treetops and bushes are made of. */
  forLeaves(): Stamped { for (const name of ['leaves', 'solid', 'dots', 'platter'] as const) this.of(STAMPS.indexOf(name)); return this.known; }
  of(cell: number) {
    let mask = this.known.get(cell);
    if (!mask) this.known.set(cell, mask = this.read(cell));
    return mask;
  }
  /** For each point: 0 where the stamp is clear, and otherwise how many points further in from its edge it is, up to DEEPEST, plus one. */
  private read(cell: number) {
    if (!this.sheet) throw new Error(`Nobody sent the stamp ${cell}`);
    const page = document.createElement('canvas'), wide = this.sheet.width / ACROSS, tall = this.sheet.height / DOWN;
    page.width = page.height = MASK;
    const g = page.getContext('2d', { willReadFrequently: true })!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.sheet, (cell % ACROSS) * wide, Math.floor(cell / ACROSS) * tall, wide, tall, 0, 0, MASK, MASK);
    const dots = g.getImageData(0, 0, MASK, MASK).data, deep = new Uint8Array(MASK * MASK);
    const clear = (x: number, y: number) => x < 0 || y < 0 || x >= MASK || y >= MASK || dots[(y * MASK + x) * 4 + 3]! < 250;
    for (let y = 0; y < MASK; y++) for (let x = 0; x < MASK; x++) {
      if (dots[(y * MASK + x) * 4 + 3]! < 3) continue;
      let near = clear(x, y) ? 0 : DEEPEST ** 2;
      if (near) for (let b = 1 - DEEPEST; b < DEEPEST; b++) for (let a = 1 - DEEPEST; a < DEEPEST; a++) if (a * a + b * b < near && clear(x + a, y + b)) near = a * a + b * b;
      deep[y * MASK + x] = 1 + Math.floor(Math.sqrt(near));
    }
    return deep;
  }
}

interface Corners { /** Away from the spot, across the screen, for a leaf. */ offset: readonly number[]; /** The spot, and what the corner belongs to. */ at: readonly number[]; uv: readonly number[]; index: readonly number[] }
interface Dot { x: number; y: number; u: number; v: number }
interface View { right: THREE.Vector3; up: THREE.Vector3; away: THREE.Vector3 }
/** A round, solid part behind the leaves. */
export type Heart = readonly [x: number, y: number, z: number, radius: number];

/** The index of a shape without everything that is always hidden. */
export function seenIndex({ offset, at, uv, index }: Corners, hearts: readonly Heart[], masks: Masks, { right, up, away }: View, parts: { leaf: number; heart: number; core: number; line: number }) {
  const across = (i: number) => at[i * 4]! * right.x + at[i * 4 + 1]! * right.y + at[i * 4 + 2]! * right.z, upward = (i: number) => at[i * 4]! * up.x + at[i * 4 + 1]! * up.y + at[i * 4 + 2]! * up.z;
  const far = (i: number) => at[i * 4]! * away.x + at[i * 4 + 1]! * away.y + at[i * 4 + 2]! * away.z, isLeaf = (i: number) => at[i * 4 + 3]! <= parts.leaf;
  let left = FAR, low = FAR, most = -FAR, high = -FAR;
  for (let i = 0; i < at.length / 4; i++) {
    const x = across(i), y = upward(i), r = isLeaf(i) ? Math.hypot(offset[i * 3]!, offset[i * 3 + 1]!) : 0.1;
    left = Math.min(left, x - r); most = Math.max(most, x + r); low = Math.min(low, y - r); high = Math.max(high, y + r);
  }
  const wide = Math.ceil((most - left) * DOTS) + 1, tall = Math.ceil((high - low) * DOTS) + 1;
  /** How far away the nearest thing is that always covers a point. */
  const cover = new Float32Array(wide * tall).fill(FAR);

  type Each = (dot: number, deep: number, points: number) => boolean;
  /** The same for one part of a leaf that bends (hollow-trees.ts): two triangles over a stretch of its stamp, with the stamp's whole width between the first corner and the last. */
  const partPoints = (from: number, each: Each) => {
    const [p, , , , , q] = [0, 1, 2, 3, 4, 5].map(k => index[from + k]!) as [number, number, number, number, number, number], cx = across(p) - left, cy = upward(p) - low, points = MASK / Math.hypot(offset[q * 3]! - offset[p * 3]!, offset[q * 3 + 1]! - offset[p * 3 + 1]!);
    const column = Math.floor(uv[p * 2]! * ACROSS + 1e-6), row = Math.floor(uv[p * 2 + 1]! * DOWN + 1e-6), mask = masks.of(column + row * ACROSS);
    for (const t of [0, 3]) {
      const [a, b, c] = [0, 1, 2].map(k => { const i = index[from + t + k]!; return { x: (cx + offset[i * 3]!) * DOTS, y: (cy + offset[i * 3 + 1]!) * DOTS, u: (uv[i * 2]! * ACROSS - column) * MASK, v: (uv[i * 2 + 1]! * DOWN - row) * MASK }; }) as [Dot, Dot, Dot];
      const whole = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if (!whole) continue;
      for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y < tall && y <= Math.max(a.y, b.y, c.y); y++) for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x < wide && x <= Math.max(a.x, b.x, c.x); x++) {
        const dx = x + 0.5 - a.x, dy = y + 0.5 - a.y, k = (dx * (c.y - a.y) - (c.x - a.x) * dy) / whole, l = ((b.x - a.x) * dy - dx * (b.y - a.y)) / whole;
        if (k < 0 || l < 0 || k + l > 1) continue;
        const u = Math.min(MASK - 1, Math.max(0, Math.floor(a.u + k * (b.u - a.u) + l * (c.u - a.u)))), v = Math.min(MASK - 1, Math.max(0, Math.floor(a.v + k * (b.v - a.v) + l * (c.v - a.v)))), deep = mask[v * MASK + u]!;
        if (deep && !each(y * wide + x, deep, points)) return;
      }
    }
  };
  /** Goes over the points of one leaf until `each` says stop. `from` is where it begins in the index. */
  const leafPoints = (from: number, each: Each) => {
    const first = index[from]!;
    if (Math.abs(uv[index[from + 2]! * 2 + 1]! - uv[first * 2 + 1]!) * DOWN < 0.9) return partPoints(from, each);
    // Its corners go around, so the first and second lie along one side, and the first and fourth along the other.
    const a = first * 3, cx = across(first), cy = upward(first), sx = offset[a + 3]! - offset[a]!, sy = offset[a + 4]! - offset[a + 1]!, size = Math.hypot(sx, sy), r = size * 0.7072;
    const cell = Math.floor(uv[first * 2]! * ACROSS + 1e-6) + Math.floor(uv[first * 2 + 5]! * DOWN + 1e-6) * ACROSS, mask = masks.of(cell), step = MASK / DOTS / (size * size);
    for (let y = Math.max(0, Math.floor((cy - r - low) * DOTS)); y < tall && y <= (cy + r - low) * DOTS; y++) for (let x = Math.max(0, Math.floor((cx - r - left) * DOTS)); x < wide && x <= (cx + r - left) * DOTS; x++) {
      const dx = x + 0.5 - (cx - left) * DOTS, dy = y + 0.5 - (cy - low) * DOTS;
      const u = MASK / 2 + (dx * sx + dy * sy) * step, v = MASK / 2 + (dx * sy - dy * sx) * step;
      if (u < 0 || v < 0 || u >= MASK || v >= MASK) continue;
      const deep = mask[(v | 0) * MASK + (u | 0)]!;
      if (deep && !each(y * wide + x, deep, MASK / size)) return;
    }
  };
  for (const [x, y, z, radius] of hearts) {
    const cx = (x * right.x + y * right.y + z * right.z - left) * DOTS, cy = (x * up.x + y * up.y + z * up.z - low) * DOTS, back = x * away.x + y * away.y + z * away.z, r = (radius * 0.97 - SWAY) * DOTS;
    for (let b = Math.ceil(cy - r); b <= cy + r; b++) for (let a = Math.ceil(cx - r); a <= cx + r; a++) {
      const rest = r * r - (a + 0.5 - cx) ** 2 - (b + 0.5 - cy) ** 2;
      if (rest > 0) cover[b * wide + a] = Math.min(cover[b * wide + a]!, back - Math.sqrt(rest) / DOTS + 0.02);
    }
  }
  for (let i = 0; i < index.length; i += isLeaf(index[i]!) ? 6 : 3) if (isLeaf(index[i]!)) {
    const back = far(index[i]!);
    leafPoints(i, (dot, deep, points) => { if (deep > SWAY * points + 1 && back < cover[dot]!) cover[dot] = back; return true; });
  }

  const shown: number[] = [];
  for (let i = 0; i < index.length;) {
    const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
    let seen = false;
    if (isLeaf(a)) {
      const back = far(a) - 1e-4;
      leafPoints(i, dot => !(seen = cover[dot]! >= back));
    } else {
      const xs = [a, b, c].map(across), ys = [a, b, c].map(upward), front = (xs[1]! - xs[0]!) * (ys[2]! - ys[0]!) - (xs[2]! - xs[0]!) * (ys[1]! - ys[0]!) > 0;
      const part = at[a * 4 + 3]!;
      // Of a round heart you only see the near side, and an ink line is only drawn on the far side.
      if (front ? part !== parts.line : part !== parts.heart && part !== parts.core) {
        const back = Math.min(far(a), far(b), far(c)) - 0.05, room = 0.05;
        for (let y = Math.max(0, Math.floor((Math.min(...ys) - room - low) * DOTS)); !seen && y < tall && y <= (Math.max(...ys) + room - low) * DOTS; y++)
          for (let x = Math.max(0, Math.floor((Math.min(...xs) - room - left) * DOTS)); !seen && x < wide && x <= (Math.max(...xs) + room - left) * DOTS; x++) seen = cover[y * wide + x]! >= back;
      }
    }
    const end = i + (isLeaf(a) ? 6 : 3);
    for (; i < end; i++) if (seen) shown.push(index[i]!);
  }
  return shown;
}
