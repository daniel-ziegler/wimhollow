// Grass that stands in a fire on the ground: its blades are in front of the flames, turn brown and sink away, so that the fire is seen to burn in it.
import * as THREE from 'three';
import { inkFill, marks, SOLID } from '../view/ink';
import { bare, join, part } from '../view/shapes';

const GREEN = [0x4c9854, 0x5aa556, 0x3a8451], BROWN = [0x8a4a2a, 0xa65f2e, 0x6f3b2b], MOST = 420;
/** Three thin blades that fan out. */
const tuft = (colors: readonly number[]) => join([[-0.42, 0.75, -0.055], [0.06, 1, 0], [0.46, 0.66, 0.055]].map(([lean, tall, x], i) => {
  const g = new THREE.BufferGeometry(), tip = lean! * tall! * 0.6;
  g.setAttribute('position', new THREE.Float32BufferAttribute([x! - 0.075, 0, 0, x! + 0.075, 0, 0, x! + tip, tall!, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3], 3)); g.setIndex([0, 1, 2]);
  return bare(part(g, colors[i]!));
}));
export interface Blade { x: number; z: number; tall: number; lean: number; /** From 0, green, to 1, burnt. */ burnt: number }
export class Grass {
  readonly group = new THREE.Group();
  private readonly paint = inkFill({ ...marks(SOLID), side: THREE.DoubleSide });
  private readonly meshes = [GREEN, BROWN].map(c => { const m = new THREE.InstancedMesh(tuft(c), this.paint, MOST); m.count = 0; m.frustumCulled = false; this.group.add(m); return m; });
  private all: Blade[] = [];
  clear() { this.all = []; }
  add(b: Blade) { this.all.push(b); }
  /** Hands this moment's blades to the graphics card, all turned to the camera. */
  settle(right: THREE.Vector3) {
    const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), way = Math.atan2(-right.z, right.x), n = [0, 0], at = new THREE.Vector3(), size = new THREE.Vector3(), angles = new THREE.Euler();
    for (const b of this.all) { const k = b.burnt > 0.5 ? 1 : 0; if (n[k]! >= MOST || b.tall < 0.02) continue; this.meshes[k]!.setMatrixAt(n[k]!++, m.compose(at.set(b.x, 0.01, b.z), turn.setFromEuler(angles.set(0, way, b.lean, 'YXZ')), size.set(0.34 + b.tall * 0.5, b.tall, 1))); }
    this.meshes.forEach((mesh, k) => { mesh.count = n[k]!; mesh.instanceMatrix.needsUpdate = true; });
  }
}
