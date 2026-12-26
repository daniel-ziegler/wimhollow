// Shapes are made with far more corners than a picture has points to show them with. This joins corners that lie closer together than anyone could see.
import * as THREE from 'three';

/** Numbers that say what something is and how it is lit, which joined corners must share, and how fine to look at each. */
const APART: Record<string, number> = { color: 64, aDeep: 12, aPale: 12, normal: 1.4, uv: 32 };

/** One number for a list of whole numbers, so long that two lists never share it by chance. Much faster than text. */
let one = 0, two = 0;
const start = () => { one = 0x2545f491; two = 0x9e3779b9; }, add = (n: number) => { one = Math.imul(one ^ n, 0x5bd1e995); one ^= one >>> 15; two = Math.imul(two ^ n, 0x1b873593); two ^= two >>> 13; }, key = () => (one >>> 0) * 0x200000 + (two >>> 11);

/** The same shape with corners at least about `step` apart, in its own units. Small parts keep finer ones, so that eyes and mouths stay as they are: `most` is the share of a part's size that may be lost. */
export function simpler(shape: THREE.BufferGeometry, step: number, most = 0.16): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), names = Object.keys(shape.attributes), count = shape.index?.count ?? at.count, cornerAt = (i: number) => (shape.index ? shape.index.getX(i) : i);
  if (count < 300 * 3) return shape;
  // Corners in one place belong together, and triangles that share corners make a part.
  const spots = new Map<number, number>(), spotOf = new Uint32Array(at.count), up: number[] = [];
  for (let i = 0; i < at.count; i++) {
    start(); add(Math.round(at.getX(i) * 1e4)); add(Math.round(at.getY(i) * 1e4)); add(Math.round(at.getZ(i) * 1e4));
    const at4 = key();
    let spot = spots.get(at4);
    if (spot === undefined) { spots.set(at4, spot = up.length); up.push(spot); }
    spotOf[i] = spot;
  }
  const top = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; };
  for (let i = 0; i < count; i += 3) { const a = top(spotOf[cornerAt(i)]!); up[top(spotOf[cornerAt(i + 1)]!)] = a; up[top(spotOf[cornerAt(i + 2)]!)] = top(a); }
  const boxes = new Map<number, THREE.Box3>(), p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { const part = top(spotOf[i]!); let box = boxes.get(part); if (!box) boxes.set(part, box = new THREE.Box3()); box.expandByPoint(p.fromBufferAttribute(at, i)); }
  const steps = new Map([...boxes].map(([part, box]) => { const s = box.getSize(p).toArray().sort((a, b) => a - b); return [part, Math.min(step, Math.max(s[1]! * most, 1e-5))]; }));
  // All corners in one small cell of a part move to one place, so that no gap opens. They stay apart only in how they are lit and colored.
  const cells = new Map<number, number>(), sums: number[] = [], own = new Map<number, number>(), first: number[] = [], cellOf: number[] = [], corner = new Uint32Array(at.count), adds: { name: string; size: number; from: ArrayLike<number>; sum: number[] }[] = [];
  for (const name of names) if (name !== 'position') { const a = shape.getAttribute(name) as THREE.BufferAttribute; adds.push({ name, size: a.itemSize, from: a.array, sum: [] }); }
  const many: number[] = [], looks = adds.flatMap(a => (APART[a.name] ? [{ ...a, fine: APART[a.name]! }] : []));
  for (let i = 0; i < at.count; i++) {
    const part = top(spotOf[i]!), s = steps.get(part)!;
    start(); add(part); add(Math.round(at.getX(i) / s)); add(Math.round(at.getY(i) / s)); add(Math.round(at.getZ(i) / s));
    const where = key();
    let cell = cells.get(where);
    if (cell === undefined) { cells.set(where, cell = cells.size); sums.push(0, 0, 0, 0); }
    sums[cell * 4]! += at.getX(i); sums[cell * 4 + 1]! += at.getY(i); sums[cell * 4 + 2]! += at.getZ(i); sums[cell * 4 + 3]!++;
    start(); add(cell);
    for (const { size, from, fine } of looks) for (let k = 0; k < size; k++) add(Math.round(from[i * size + k]! * fine));
    const look = key();
    let to = own.get(look);
    if (to === undefined) { own.set(look, to = first.length); first.push(i); cellOf.push(cell); many.push(0); for (const a of adds) for (let k = 0; k < a.size; k++) a.sum.push(0); }
    corner[i] = to; many[to]!++;
    for (const a of adds) for (let k = 0; k < a.size; k++) a.sum[to * a.size + k]! += a.from[i * a.size + k]!;
  }
  const index: number[] = [], known = new Set<number>();
  for (let i = 0; i < count; i += 3) {
    const a = corner[cornerAt(i)]!, b = corner[cornerAt(i + 1)]!, c = corner[cornerAt(i + 2)]!, x = cellOf[a]!, y = cellOf[b]!, z = cellOf[c]!;
    if (x === y || y === z || x === z) continue;
    start(); for (const n of x < y && x < z ? [x, y, z] : y < z ? [y, z, x] : [z, x, y]) add(n);
    const sides = key();
    if (!known.has(sides)) { known.add(sides); index.push(a, b, c); }
  }
  const out = new THREE.BufferGeometry(), places = new Float32Array(first.length * 3);
  cellOf.forEach((cell, i) => { for (let k = 0; k < 3; k++) places[i * 3 + k] = sums[cell * 4 + k]! / sums[cell * 4 + 3]!; });
  out.setAttribute('position', new THREE.BufferAttribute(places, 3));
  for (const { name, size, sum } of adds) {
    const values = Float32Array.from(sum, (v, i) => v / many[Math.floor(i / size)]!);
    if (name === 'normal') for (let i = 0; i < values.length; i += 3) { const l = Math.hypot(values[i]!, values[i + 1]!, values[i + 2]!) || 1; values[i]! /= l; values[i + 1]! /= l; values[i + 2]! /= l; }
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  out.setIndex(index);
  Object.assign(out.userData, shape.userData);
  return out;
}