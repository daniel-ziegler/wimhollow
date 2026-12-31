// The little heap of earth under a crop. In a planter every plant has one. In the wild it stands right in the ground, so its shape is made once more without.
import type * as THREE from 'three';

let bare = false;
/** The heap, for the list of a plant's parts, or nothing for a wild one. */
export const heaped = <T extends THREE.BufferGeometry>(heap: () => T): T[] => (bare ? [] : [heap()]);
/** Makes a plant without its heap. */
export function rooted<T>(make: () => T): T { bare = true; try { return make(); } finally { bare = false; } }
