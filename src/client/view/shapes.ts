import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const CREASE = 0.72; // corners sharper than this stay sharp, so gems and rocks keep their facets and round things look round

/** Paints a shape one color and drops what can't be merged, so parts can become a single mesh. Each part gets its own ink line. */
export function part(shape: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, turn = 0): THREE.BufferGeometry {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.deleteAttribute('uv');
  if (turn) plain.rotateY(turn);
  plain.translate(x, y, z);
  const c = new THREE.Color(color), count = plain.getAttribute('position').count, colors = new Float32Array(count * 3);
  for (let i = 0; i < colors.length; i += 3) { colors[i] = c.r; colors[i + 1] = c.g; colors[i + 2] = c.b; }
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  plain.computeVertexNormals();
  plain.setAttribute('aOut', outward(plain));
  return toCreasedNormals(plain, CREASE);
}
/** Which way each corner moves to make room for the ink line. Corners that touch move together, so the line has no gaps. */
export function outward(shape: THREE.BufferGeometry) {
  const at = shape.getAttribute('position').array, facing = shape.getAttribute('normal').array, count = at.length / 3;
  // Corners at the same spot share a number. Whole shapes are made while people play, so this looks them up in plain lists, which is much faster than by name.
  let room = 1;
  while (room < count * 2) room *= 2;
  const table = new Int32Array(room), spots = new Int32Array(count * 3), spotOf = new Int32Array(count), sums = new Float64Array(count * 3);
  // Each direction counts once, so a flat side made of two triangles doesn't pull the corner its way. `ways` are those a spot has had, each with the one before it.
  const ways = new Int32Array(count), before = new Int32Array(count), last = new Int32Array(count).fill(-1);
  const rounded = (v: number) => { const r = Math.floor(Math.abs(v) * 10 + 0.5) * 2; return v < 0 ? r + 1 : r; };
  let found = 0;
  for (let i = 0; i < count; i++) {
    const x = Math.round(at[i * 3]! * 2000), y = Math.round(at[i * 3 + 1]! * 2000), z = Math.round(at[i * 3 + 2]! * 2000);
    let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (room - 1), spot = table[slot]! - 1;
    while (spot >= 0 && (spots[spot * 3] !== x || spots[spot * 3 + 1] !== y || spots[spot * 3 + 2] !== z)) { slot = (slot + 1) & (room - 1); spot = table[slot]! - 1; }
    if (spot < 0) { spot = found++; table[slot] = spot + 1; spots[spot * 3] = x; spots[spot * 3 + 1] = y; spots[spot * 3 + 2] = z; }
    spotOf[i] = spot;
    const nx = facing[i * 3]!, ny = facing[i * 3 + 1]!, nz = facing[i * 3 + 2]!, way = rounded(nx) + rounded(ny) * 32 + rounded(nz) * 1024;
    let known = last[spot]!;
    while (known >= 0 && ways[known] !== way) known = before[known]!;
    if (known >= 0) continue;
    ways[i] = way; before[i] = last[spot]!; last[spot] = i;
    sums[spot * 3]! += nx; sums[spot * 3 + 1]! += ny; sums[spot * 3 + 2]! += nz;
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const s = spotOf[i]! * 3, x = sums[s]!, y = sums[s + 1]!, z = sums[s + 2]!, share = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    out[i * 3] = x * share; out[i * 3 + 1] = y * share; out[i * 3 + 2] = z * share;
  }
  return new THREE.BufferAttribute(out, 3);
}
/** Corners sharper than CREASE stay sharp. */
export const creased = (shape: THREE.BufferGeometry) => toCreasedNormals(shape, CREASE);
/** Leaves out the ink line, for eyes, spots and other marks on a surface. */
export function bare(shape: THREE.BufferGeometry): THREE.BufferGeometry { (shape.getAttribute('aOut').array as Float32Array).fill(0); return shape; }

/** A finer ink line that keeps close to the part's own color. `share` is how wide it is, from 0 to 1. */
export function fine(shape: THREE.BufferGeometry, share = 0.55): THREE.BufferGeometry { const out = shape.getAttribute('aOut').array as Float32Array; for (let i = 0; i < out.length; i++) out[i]! *= share; return shape; }

/** Makes one shape of many, which can be joined again. Turn `share` off for a shape that has to keep three corners for every triangle, such as one that changes into another. */
export function join(parts: THREE.BufferGeometry[], share = true): THREE.BufferGeometry {
  const all = parts.map(p => (p.index ? p.toNonIndexed() : p));
  // Next to parts with soft tones (soft.ts), the others say that they have none.
  if (all.some(p => p.hasAttribute('aDeep'))) for (const p of all) for (const tone of ['aDeep', 'aPale']) if (!p.hasAttribute(tone)) p.setAttribute(tone, new THREE.BufferAttribute(new Float32Array(p.getAttribute('position').count * 3), 3));
  // The same for the grain of timber (house.ts).
  if (all.some(p => p.hasAttribute('aGrain'))) for (const p of all) if (!p.hasAttribute('aGrain')) p.setAttribute('aGrain', new THREE.BufferAttribute(new Float32Array(p.getAttribute('position').count * 4), 4));
  const whole = mergeGeometries(all);
  if (!whole) throw new Error('These shapes cannot be merged');
  return share ? shareCorners(whole) : whole;
}
/** Triangles that meet at a corner and agree on everything about it share it, so the graphics chip works it out once. The shape looks exactly the same. */
export function shareCorners(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  // All numbers of a corner are compared as bits. Where it is and where it faces already tell nearly all of them apart, so only those go into the hash: the loading screen does this for some hundred thousand corners.
  const all = Object.values(shape.attributes), { count } = shape.getAttribute('position'), now = new Uint32Array(count), firsts = new Int32Array(count);
  const bits = all.map(({ array }) => new Int32Array((array as Float32Array).buffer, (array as Float32Array).byteOffset, array.length)), sizes = all.map(a => a.itemSize), many = all.length, spot = bits[all.indexOf(shape.getAttribute('position') as THREE.BufferAttribute)]!, facing = shape.hasAttribute('normal') ? bits[all.indexOf(shape.getAttribute('normal') as THREE.BufferAttribute)]! : spot;
  let room = 1, found = 0;
  while (room < count * 2) room *= 2;
  const table = new Int32Array(room), hashes = new Int32Array(count);
  const same = (a: number, b: number) => { for (let n = 0; n < many; n++) { const of = bits[n]!, size = sizes[n]!; for (let k = 0, i = a * size, j = b * size; k < size; k++) if (of[i + k] !== of[j + k]) return false; } return true; };
  for (let i = 0; i < count; i++) {
    const at = i * 3;
    let hash = Math.imul(spot[at]!, 0x9e3779b1); hash ^= hash >>> 15;
    hash = Math.imul(hash ^ spot[at + 1]!, 0x9e3779b1); hash ^= hash >>> 15;
    hash = Math.imul(hash ^ spot[at + 2]!, 0x9e3779b1); hash ^= hash >>> 15;
    hash = Math.imul(hash ^ facing[at]! ^ Math.imul(facing[at + 1]!, 31) ^ Math.imul(facing[at + 2]!, 1009), 0x9e3779b1); hash ^= hash >>> 15;
    let slot = hash & (room - 1), known = table[slot]!;
    for (; known; slot = (slot + 1) & (room - 1), known = table[slot]!) if (hashes[known - 1] === hash && same(i, firsts[known - 1]!)) break;
    if (!known) { hashes[found] = hash; firsts[found++] = i; table[slot] = known = found; }
    now[i] = known - 1;
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shape.attributes)) {
    const from = a.array as Float32Array, { itemSize } = a, to = new Float32Array(found * itemSize);
    for (let i = 0, at = 0; i < found; i++) for (let k = 0, of = firsts[i]! * itemSize; k < itemSize; k++) to[at++] = from[of + k]!;
    out.setAttribute(name, new THREE.BufferAttribute(to, itemSize));
  }
  const { index } = shape, of = index ? index.array : now, last = found < 65536 ? new Uint16Array(of.length) : new Uint32Array(of.length);
  for (let i = 0; i < last.length; i++) last[i] = index ? now[of[i]!]! : of[i]!;
  out.setIndex(new THREE.BufferAttribute(last, 1));
  return out;
}

type Three = readonly [number, number, number];
/** Stretches, turns and moves a shape, in that order. Works on finished parts too: their ink line turns with them. */
export function put(shape: THREE.BufferGeometry, [x, y, z]: Three = [0, 0, 0], [rx, ry, rz]: Three = [0, 0, 0], size: Three | number = 1) {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), out = shape.getAttribute('aOut'), v = new THREE.Vector3();
  if (out) for (let i = 0; i < out.count; i++) { v.fromBufferAttribute(out, i).applyQuaternion(turn); out.setXYZ(i, v.x, v.y, v.z); }
  return shape.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size)));
}

/** A box with cut corners, which looks softer than a plain one. */
export function block(wide: number, tall: number, deep: number, cut = 0.03): THREE.BufferGeometry {
  const w = wide / 2 - cut, h = tall / 2 - cut, d = deep / 2 - cut, shape = new THREE.Shape([[-w - cut, -h], [-w, -h - cut], [w, -h - cut], [w + cut, -h], [w + cut, h], [w, h + cut], [-w, h + cut], [-w - cut, h]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: d * 2 + cut * 2, bevelEnabled: false }).translate(0, 0, -d - cut);
}
/** A six-sided crystal standing on the ground, with a point on top. */
export const crystal = (radius: number, tall: number) => {
  const tip = radius * 1.5, ring = [[0, 0], [radius * 0.72, 0], [radius, tall - tip], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(ring, 6);
};
/** A leaf standing up, folded along its middle. */
export function leaf(long: number, wide: number, bend = 0.25): THREE.BufferGeometry {
  const rows = 6, at: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, w = wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.09)) * (i === rows ? 0 : 1) / 2, y = long * t, z = bend * long * t * t;
    at.push(-w, y, z + w * 0.35, 0, y, z, w, y, z + w * 0.35, 0, y, z - 0.02);
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b, b + 4, a, b + 4, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  return g;
}
/** A rough stone. The same number always gives the same stone. */
export function boulder(radius: number, seed: number, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(radius, detail), at = g.getAttribute('position'), v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const k = Math.sin(Math.round(v.x / radius * 50) * 12.9 + Math.round(v.y / radius * 50) * 78.2 + Math.round(v.z / radius * 50) * 37.7 + seed) * 43758.5;
    v.multiplyScalar(0.84 + 0.3 * (k - Math.floor(k)));
    at.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Soft, evenly lit paint, for the placeholder valley. */
export const painted = () => new THREE.MeshLambertMaterial({ vertexColors: true });
/** Leaves out the triangles that nobody can see: those without any width, as at the tip of a leaf, and those wholly under the ground. */
export function trimmed(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), index = shape.index, count = index?.count ?? at.count, kept: number[] = [], [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < count; i += 3) {
    const [p, q, r] = [0, 1, 2].map(k => index?.getX(i + k) ?? i + k) as [number, number, number];
    a.fromBufferAttribute(at, p); b.fromBufferAttribute(at, q); c.fromBufferAttribute(at, r);
    if (Math.max(a.y, b.y, c.y) > -0.03 && b.sub(a).cross(c.sub(a)).lengthSq() > 1e-14) kept.push(p, q, r);
  }
  shape.setIndex(kept);
  return shape;
}
