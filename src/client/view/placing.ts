// Works out where everything in the scene is, without what is hidden. Three.js does it for every part of everything, also of creatures and gardens that don't show,
// and of all that hasn't moved since the last picture.
import * as THREE from 'three';
import { Fused } from './fused';

const usual = THREE.Object3D.prototype.updateMatrixWorld;
/** These say only later whether they show, so they always need their place. */
const decidesLater = (o: THREE.Object3D) => o instanceof Fused || o instanceof THREE.InstancedMesh;

/** What the place of something was worked out from. */
interface Known { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; sx: number; sy: number; sz: number; parent: THREE.Object3D | null; /** Which place of its parent, and which one of its own this is. Each new place gets the next number. */ above: number; own: number }
const KNOWN = Symbol('known');
type Placed = THREE.Object3D & { [KNOWN]?: Known };
let places = 0;

/** Like `updateMatrixWorld` of Three.js. What is hidden keeps its old place until it shows again. To read one before that, use `getWorldPosition` or `localToWorld`, which work it out. */
export function putInPlace(o: THREE.Object3D) {
  const known = (o as Placed)[KNOWN] ??= { x: NaN, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 0, sx: 0, sy: 0, sz: 0, parent: null, above: 0, own: 0 };
  if (o.matrixAutoUpdate) {
    const { position: p, quaternion: q, scale: s } = o;
    // The mark on it also says that someone else worked out its place in the meantime.
    if (o.matrixWorldNeedsUpdate || p.x !== known.x || p.y !== known.y || p.z !== known.z || q.x !== known.qx || q.y !== known.qy || q.z !== known.qz || q.w !== known.qw || s.x !== known.sx || s.y !== known.sy || s.z !== known.sz) {
      known.x = p.x; known.y = p.y; known.z = p.z; known.qx = q.x; known.qy = q.y; known.qz = q.z; known.qw = q.w; known.sx = s.x; known.sy = s.y; known.sz = s.z;
      o.updateMatrix();
    }
  }
  const { parent } = o, above = (parent as Placed | null)?.[KNOWN]?.own ?? 0, moved = o.matrixWorldNeedsUpdate || known.parent !== parent || known.above !== above;
  if (moved) {
    if (o.matrixWorldAutoUpdate) { if (parent) o.matrixWorld.multiplyMatrices(parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false;
    known.parent = parent; known.above = above; known.own = ++places;
  }
  for (const child of o.children) {
    // It misses this move, and remembers to catch up.
    if (!child.visible && !decidesLater(child)) { if (moved) child.matrixWorldNeedsUpdate = true; }
    else if (child.updateMatrixWorld === usual) putInPlace(child);
    else child.updateMatrixWorld(moved);
  }
}
