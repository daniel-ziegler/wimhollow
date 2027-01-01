// Shapes are made with far more corners than a picture has points to show them with. This joins corners that lie closer together than anyone could see.
import * as THREE from 'three';

/** Numbers that say what something is and how it is lit, which joined corners must share, and how fine to look at each. */
const APART: Record<string, number> = { color: 64, aDeep: 12, aPale: 12, normal: 1.4, uv: 32 };

/** Numbers every different list of `wide` whole numbers in the order they come, for at most `most` lists. Put the list in `list` and call `of`. It compares whole lists and makes no text or objects, because a figure has ten thousands of corners and everyone waits for them behind the loading screen. */
class Numbered {
  readonly list: Int32Array; count = 0;
  private readonly table: Int32Array; private readonly lists: Int32Array;
  constructor(private readonly wide: number, most: number) {
    let room = 16;
    while (room < most * 2) room *= 2;
    this.table = new Int32Array(room); this.lists = new Int32Array(most * wide); this.list = new Int32Array(wide);
  }
  of(): number {
    const { list, lists, table, wide } = this, last = table.length - 1;
    let hash = 0x2545f491;
    for (let k = 0; k < wide; k++) { hash = Math.imul(hash ^ list[k]!, 0x5bd1e995); hash ^= hash >>> 15; }
    for (let slot = hash & last; ; slot = (slot + 1) & last) {
      const had = table[slot]! - 1;
      if (had < 0) { const id = this.count++; table[slot] = id + 1; lists.set(list, id * wide); return id; }
      let k = 0;
      while (k < wide && lists[had * wide + k] === list[k]) k++;
      if (k === wide) return had;
    }
  }
}

/** The same shape with corners at least about `step` apart, in its own units. Small parts keep finer ones, so that eyes and mouths stay as they are: `most` is the share of a part's size that may be lost. */
export function simpler(shape: THREE.BufferGeometry, step: number, most = 0.16): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), names = Object.keys(shape.attributes), all = at.count, count = shape.index?.count ?? all, cornerAt = (i: number) => (shape.index ? shape.index.getX(i) : i);
  if (count < 300 * 3) return shape;
  const px = new Float64Array(all), py = new Float64Array(all), pz = new Float64Array(all);
  for (let i = 0; i < all; i++) { px[i] = at.getX(i); py[i] = at.getY(i); pz[i] = at.getZ(i); }
  // Corners in one place belong together, and triangles that share corners make a part.
  const spots = new Numbered(3, all), spotOf = new Int32Array(all), { list: spot } = spots;
  for (let i = 0; i < all; i++) { spot[0] = Math.round(px[i]! * 1e4); spot[1] = Math.round(py[i]! * 1e4); spot[2] = Math.round(pz[i]! * 1e4); spotOf[i] = spots.of(); }
  const up = Int32Array.from({ length: spots.count }, (_, i) => i), top = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; };
  for (let i = 0; i < count; i += 3) { const a = top(spotOf[cornerAt(i)]!); up[top(spotOf[cornerAt(i + 1)]!)] = a; up[top(spotOf[cornerAt(i + 2)]!)] = top(a); }
  const partOf = new Int32Array(all), low = new Float64Array(spots.count * 3).fill(Infinity), high = new Float64Array(spots.count * 3).fill(-Infinity), steps = new Float64Array(spots.count);
  for (let i = 0; i < all; i++) {
    const part = partOf[i] = top(spotOf[i]!), x = part * 3;
    low[x] = Math.min(low[x]!, px[i]!); low[x + 1] = Math.min(low[x + 1]!, py[i]!); low[x + 2] = Math.min(low[x + 2]!, pz[i]!);
    high[x] = Math.max(high[x]!, px[i]!); high[x + 1] = Math.max(high[x + 1]!, py[i]!); high[x + 2] = Math.max(high[x + 2]!, pz[i]!);
  }
  for (let part = 0; part < spots.count; part++) if (up[part] === part) { const x = part * 3, s = [high[x]! - low[x]!, high[x + 1]! - low[x + 1]!, high[x + 2]! - low[x + 2]!].sort((a, b) => a - b); steps[part] = Math.min(step, Math.max(s[1]! * most, 1e-5)); }
  // All corners in one small cell of a part move to one place, so that no gap opens. They stay apart only in how they are lit and colored.
  const adds: { name: string; size: number; from: ArrayLike<number>; sum: Float64Array }[] = [];
  for (const name of names) if (name !== 'position') { const a = shape.getAttribute(name) as THREE.BufferAttribute; adds.push({ name, size: a.itemSize, from: a.array, sum: new Float64Array(all * a.itemSize) }); }
  const looks = adds.flatMap(a => (APART[a.name] ? [{ ...a, fine: APART[a.name]! }] : []));
  const cells = new Numbered(4, all), { list: where } = cells, own = new Numbered(1 + looks.reduce((sum, a) => sum + a.size, 0), all), { list: look } = own;
  const sums = new Float64Array(all * 4), cellOf = new Int32Array(all), corner = new Int32Array(all), many = new Int32Array(all);
  for (let i = 0; i < all; i++) {
    const part = partOf[i]!, s = steps[part]!;
    where[0] = part; where[1] = Math.round(px[i]! / s); where[2] = Math.round(py[i]! / s); where[3] = Math.round(pz[i]! / s);
    const cell = cells.of(), c = cell * 4;
    sums[c]! += px[i]!; sums[c + 1]! += py[i]!; sums[c + 2]! += pz[i]!; sums[c + 3]!++;
    look[0] = cell;
    let w = 1;
    for (const { size, from, fine } of looks) for (let k = 0; k < size; k++) look[w++] = Math.round(from[i * size + k]! * fine);
    const to = own.of();
    corner[i] = to; cellOf[to] = cell; many[to]!++;
    for (const { size, from, sum } of adds) for (let k = 0; k < size; k++) sum[to * size + k]! += from[i * size + k]!;
  }
  const index: number[] = [], known = new Numbered(3, count / 3), { list: sides } = known;
  for (let i = 0; i < count; i += 3) {
    const a = corner[cornerAt(i)]!, b = corner[cornerAt(i + 1)]!, c = corner[cornerAt(i + 2)]!, x = cellOf[a]!, y = cellOf[b]!, z = cellOf[c]!;
    if (x === y || y === z || x === z) continue;
    if (x < y && x < z) { sides[0] = x; sides[1] = y; sides[2] = z; } else if (y < z) { sides[0] = y; sides[1] = z; sides[2] = x; } else { sides[0] = z; sides[1] = x; sides[2] = y; }
    const had = known.count;
    if (known.of() === had) index.push(a, b, c);
  }
  const out = new THREE.BufferGeometry(), left = own.count, places = new Float32Array(left * 3);
  for (let i = 0; i < left; i++) for (let k = 0; k < 3; k++) places[i * 3 + k] = sums[cellOf[i]! * 4 + k]! / sums[cellOf[i]! * 4 + 3]!;
  out.setAttribute('position', new THREE.BufferAttribute(places, 3));
  for (const { name, size, sum } of adds) {
    const values = new Float32Array(left * size);
    for (let i = 0; i < left; i++) for (let k = 0; k < size; k++) values[i * size + k] = sum[i * size + k]! / many[i]!;
    if (name === 'normal') for (let i = 0; i < values.length; i += 3) { const l = Math.hypot(values[i]!, values[i + 1]!, values[i + 2]!) || 1; values[i]! /= l; values[i + 1]! /= l; values[i + 2]! /= l; }
    out.setAttribute(name, new THREE.BufferAttribute(values, size));
  }
  out.setIndex(index);
  Object.assign(out.userData, shape.userData);
  return out;
}