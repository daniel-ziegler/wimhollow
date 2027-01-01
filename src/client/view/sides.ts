// What of a shape can show at all. The camera always looks from the same side, so the graphics chip would only work out the other sides to throw them away again.
// The picture stays the same: only what never shows is left out, and a shadow's small corners that are closer than a point of the screen become one.
import * as THREE from 'three';

/** How a copy is turned: one bit for each quarter turn. ANY is for some other turn about its own middle, FREE for one that leans, is pressed flat or is mirrored. */
export const ANY = 16, FREE = 32;
/** Shapes with fewer corners than this cost next to nothing. */
const LEAST = 600;
/** In tiles. Nobody sees a shadow's edge move by half of this. */
const GRAIN = 0.03;
/** Copies of other sizes are drawn whole: a large one would show the grain, and the line around a tiny one is wider than its parts. */
export const SMALLEST = 0.5, LARGEST = 1.4;
/** The widest ink line in tiles, and a little more on sides that are seen nearly from their edge. */
const WIDEST = 0.045, SPARE = 0.03;

export function turnOf(m: THREE.Matrix4): number {
  const e = m.elements, size = e[5]!, slack = size * 1e-3, flat = (n: number) => Math.abs(n) < slack;
  if (!(size > 0) || !flat(e[1]!) || !flat(e[4]!) || !flat(e[6]!) || !flat(e[9]!) || !flat(e[0]! - e[10]!) || !flat(e[2]! + e[8]!) || !flat(Math.hypot(e[0]!, e[2]!) - size)) return FREE;
  const c = e[0]! / size, s = e[8]! / size;
  return c > 0.9999 ? 1 : s > 0.9999 ? 2 : c < -0.9999 ? 4 : s < -0.9999 ? 8 : ANY;
}

const cornersOf = (shape: THREE.BufferGeometry) => { const { index } = shape, { count } = shape.getAttribute('position'); return index ? index.array : Uint32Array.from({ length: count }, (_, i) => i); };
export const isWorth = (shape: THREE.BufferGeometry) => (shape.index ?? shape.getAttribute('position')).count >= LEAST && !shape.morphAttributes.position;

/** The same corners with fewer triangles. */
export function some(shape: THREE.BufferGeometry, index: ArrayLike<number>) {
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shape.attributes)) out.setAttribute(name, a);
  out.setIndex(new THREE.BufferAttribute(shape.getAttribute('position').count < 65536 ? new Uint16Array(index) : new Uint32Array(index), 1));
  return out;
}

/** Without the triangles that show their wrong side in every one of these turns. `line` is for the ink line, which is the inside of a slightly larger shape.
 * from: toward the camera. */
export function seenFrom(shape: THREE.BufferGeometry, turns: number, from: THREE.Vector3, line: boolean): THREE.BufferGeometry {
  const at = shape.getAttribute('position').array, out = line ? shape.getAttribute('aOut')?.array : undefined, index = cornersOf(shape), kept: number[] = [], sign = line ? -1 : 1, level = Math.hypot(from.x, from.z);
  // Toward the camera as a copy with that turn has it: turned back.
  const ways = [0, 1, 2, 3].filter(i => turns & (1 << i)).map(i => { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [from.x * c - from.z * s, from.x * s + from.z * c] as const; });
  const shows = (a: number, b: number, c: number, wide: number) => {
    const p = (i: number, k: number) => at[i * 3 + k]! + (out ? out[i * 3 + k]! * wide / Math.max(1, Math.hypot(out[i * 3]!, out[i * 3 + 1]!, out[i * 3 + 2]!)) : 0);
    const ax = p(a, 0), ay = p(a, 1), az = p(a, 2), ux = p(b, 0) - ax, uy = p(b, 1) - ay, uz = p(b, 2) - az, vx = p(c, 0) - ax, vy = p(c, 1) - ay, vz = p(c, 2) - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, long = Math.hypot(x, y, z), least = -SPARE * long;
    if (long < 1e-12) return wide > 0;
    if (turns & ANY) return y * from.y * sign + Math.hypot(x, z) * level > least;
    return ways.some(([wx, wz]) => (x * wx + y * from.y + z * wz) * sign > least);
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]!, b = index[i + 1]!, c = index[i + 2]!;
    if (shows(a, b, c, 0) || (out && (shows(a, b, c, WIDEST / 2) || shows(a, b, c, WIDEST)))) kept.push(a, b, c);
  }
  return some(shape, kept);
}

/** For a shadow, which needs no colors: corners that are nearly in the same place become one, and triangles that are then gone or there twice are left out. */
export function coarse(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = shape.getAttribute('position').array, pale = shape.getAttribute('aPale')?.array, index = cornersOf(shape), { count } = shape.getAttribute('position');
  const known = new Map<number, number>(), now = new Int32Array(count).fill(-1), spots: number[] = [], kept: number[] = [], there = new Set<number>();
  const cell = (n: number) => Math.round(n / GRAIN) + 32768;
  const spotOf = (i: number) => {
    if (now[i]! >= 0) return now[i]!;
    const key = (cell(at[i * 3]!) * 65536 + cell(at[i * 3 + 1]!)) * 65536 + cell(at[i * 3 + 2]!);
    let spot = known.get(key);
    if (spot === undefined) { known.set(key, spot = spots.length / 3); spots.push(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!); }
    return (now[i] = spot);
  };
  for (let i = 0; i < index.length; i += 3) {
    // What is part of the ground throws none, see `settled` in hideaway-shapes.ts.
    if (pale && pale[index[i]! * 3 + 2]! > 9) continue;
    const a = spotOf(index[i]!), b = spotOf(index[i + 1]!), c = spotOf(index[i + 2]!);
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c), high = Math.max(a, b, c), key = (low * 131072 + (a + b + c - low - high)) * 131072 + high;
    if (there.has(key)) continue;
    there.add(key); kept.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spots), 3));
  out.setIndex(new THREE.BufferAttribute(spots.length / 3 < 65536 ? new Uint16Array(kept) : new Uint32Array(kept), 1));
  return out;
}
