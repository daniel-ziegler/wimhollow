// What bursts off a perfect blow, at a rock or a tree: thin splinters of light that fly outward at uneven lengths and angles, in place of a plain ring that only grows.
import * as THREE from 'three';
import { out3 } from '../rules/numbers';

const MANY = 13;
const uneven = (i: number, salt: number) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };

/** Faces the camera like the other marks of a blow. `fly` says where the splinters are. */
export function shardShape(): THREE.BufferGeometry {
  const index: number[] = []; for (let i = 0; i < MANY * 4; i += 4) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MANY * 12), 3)).setIndex(index);
}
/** Moves them out by about 1. They get shorter and thinner until nothing is left, so they never fade. w: from 0 to 1. more: how much larger each is, for the dark one behind that makes the line of ink. thin: how wide they are, for large ones. */
export function fly(mesh: THREE.Mesh, w: number, more = 0, thin = 1) {
  mesh.visible = w >= 0 && w < 1; if (!mesh.visible) return;
  const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, goes = out3(w), left = 1 - w * w, ink = more * left;
  for (let i = 0; i < MANY; i++) {
    const way = (i + (uneven(i, 1) - 0.5) * 0.7) / MANY * Math.PI * 2, x = Math.sin(way), y = Math.cos(way);
    const head = 0.3 + (0.45 + 0.4 * uneven(i, 3)) * goes, long = (0.16 + 0.2 * uneven(i, 2)) * left, wide = (0.032 + 0.024 * uneven(i, 4)) * thin * left + ink, foot = head - long - ink * 2, tip = head + ink * 3, thick = foot + (tip - foot) * 0.35;
    // Thickest close to its foot, and pointed at both ends.
    at.setXY(i * 4, x * foot, y * foot); at.setXY(i * 4 + 1, x * thick - y * wide, y * thick + x * wide); at.setXY(i * 4 + 2, x * thick + y * wide, y * thick - x * wide); at.setXY(i * 4 + 3, x * tip, y * tip);
  }
  at.needsUpdate = true;
}
