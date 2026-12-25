import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paints a shape one color and drops what can't be merged, so parts can become a single mesh. */
export function part(shape: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, turn = 0): THREE.BufferGeometry {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.deleteAttribute('uv');
  if (turn) plain.rotateY(turn);
  plain.translate(x, y, z);
  const c = new THREE.Color(color), count = plain.getAttribute('position').count, colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  plain.computeVertexNormals();
  return plain;
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const whole = mergeGeometries(parts);
  if (!whole) throw new Error('These shapes cannot be merged');
  return whole;
}

export const painted = () => new THREE.MeshLambertMaterial({ vertexColors: true });
