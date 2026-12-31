// Reads shapes that were made ahead (concept/furniture/pack.ts), for furniture and the spirit on its stump.
import * as THREE from 'three';

/** One layer of a piece in the file: how many corners it has, and where its lists begin. */
export interface Layer { corners: number; place: number; rest: number; index: readonly [from: number, count: number] }
/** Places are kept in this many parts of a tile. */
const FINE = 8000;
export function unpack(file: ArrayBuffer, from: number, { corners, place, rest, index }: Layer): THREE.BufferGeometry {
  const at = new Int16Array(file, from + place, corners * 3), b = new Uint8Array(file, from + rest, corners * 16), s = new Int8Array(file, from + rest, corners * 16);
  const [position, normal, aOut, aDeep, color, aPale] = Array.from({ length: 6 }, () => new Float32Array(corners * 3)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  for (let i = 0; i < corners; i++) for (let k = 0; k < 3; k++) {
    const n = i * 3 + k, r = i * 16 + k;
    position[n] = at[n]! / FINE; normal[n] = s[r]! / 127; aOut[n] = s[r + 3]! / 127;
    aDeep[n] = (b[r + 6]! / 255) ** 2; color[n] = (b[r + 9]! / 255) ** 2; aPale[n] = (b[r + 12]! / 255) ** 2 + ((b[i * 16 + 15]! >> (k * 2)) & 3) * 2;
  }
  const shape = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries({ position, normal, aOut, aDeep, color, aPale })) shape.setAttribute(name, new THREE.BufferAttribute(list, 3));
  return shape.setIndex(new THREE.BufferAttribute(new Uint16Array(file, from + index[0], index[1]), 1));
}
