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
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  plain.computeVertexNormals();
  plain.setAttribute('aOut', outward(plain));
  return toCreasedNormals(plain, CREASE);
}
/** Which way each corner moves to make room for the ink line. Corners that touch move together, so the line has no gaps. */
function outward(shape: THREE.BufferGeometry) {
  const at = shape.getAttribute('position'), facing = shape.getAttribute('normal'), sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${Math.round(at.getX(i) * 2000)},${Math.round(at.getY(i) * 2000)},${Math.round(at.getZ(i) * 2000)}`;
  // Each direction counts once, so a flat side made of two triangles doesn't pull the corner its way.
  const seen = new Set<string>();
  for (let i = 0; i < at.count; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(facing, i), k = key(i), way = `${k}/${n.toArray().map(v => v.toFixed(1)).join()}`;
    if (seen.has(way)) continue;
    seen.add(way);
    const sum = sums.get(k);
    if (sum) sum.add(n); else sums.set(k, n);
  }
  const out = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) sums.get(key(i))!.clone().normalize().toArray(out, i * 3);
  return new THREE.BufferAttribute(out, 3);
}
/** Leaves out the ink line, for eyes, spots and other marks on a surface. */
export function bare(shape: THREE.BufferGeometry): THREE.BufferGeometry { (shape.getAttribute('aOut').array as Float32Array).fill(0); return shape; }

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const whole = mergeGeometries(parts);
  if (!whole) throw new Error('These shapes cannot be merged');
  return whole;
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
