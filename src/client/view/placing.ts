// Works out where everything in the scene is, without what is hidden. Three.js does it for every part of everything, also of creatures and gardens that don't show.
import * as THREE from 'three';
import { Fused } from './fused';

const usual = THREE.Object3D.prototype.updateMatrixWorld;
/** These say only later whether they show, so they always need their place. */
const decidesLater = (o: THREE.Object3D) => o instanceof Fused || o instanceof THREE.InstancedMesh;

/** Like `updateMatrixWorld` of Three.js. What is hidden keeps its old place until it shows again. To read one before that, use `getWorldPosition` or `localToWorld`, which work it out. */
export function putInPlace(o: THREE.Object3D, moved = false) {
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || moved) {
    if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false;
    moved = true;
  }
  for (const child of o.children) {
    // It misses this move, and remembers to catch up.
    if (!child.visible && !decidesLater(child)) { if (moved) child.matrixWorldNeedsUpdate = true; }
    else if (child.updateMatrixWorld === usual) putInPlace(child, moved);
    else child.updateMatrixWorld(moved);
  }
}
