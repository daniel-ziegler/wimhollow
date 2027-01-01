// STAND-IN shapes of the Mender, her statue and her yarn, until her look is chosen. They only show where she is, so nothing of this may be merged.
import * as THREE from 'three';
/** How tall and how wide from her middle she is, in tiles. */
export const MENDER = { tall: 2.6, wide: 1.5 } as const;
const flat = (color: number) => new THREE.MeshLambertMaterial({ color });
export function standIn(kind: 'mender' | 'statue' | 'yarn'): THREE.Group {
  const all = new THREE.Group(), add = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) => { const mesh = new THREE.Mesh(shape, flat(color)); mesh.position.set(x, y, z); all.add(mesh); };
  if (kind === 'yarn') { add(new THREE.TorusGeometry(0.28, 0.09, 8, 20), 0x8fe6dc, 0, 0.35); return all; }
  const stone = kind === 'statue';
  add(new THREE.SphereGeometry(1.1, 20, 14), stone ? 0xa9a3b4 : 0x7ccfc8, 0.3, 1.2);
  add(new THREE.SphereGeometry(0.5, 16, 12), stone ? 0x9b95a8 : 0xe7cfd8, -0.9, stone ? 0.5 : 1, 0.4);
  return all;
}
