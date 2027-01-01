// Sparks off a blow on something big: thin slivers that shoot away from it, slow down and fall. They face the camera, which never turns.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { fewer, small } from '../../others';

const { corals, golds, stones } = COLORS;
/** One thin spark. `a` is where it flies on the screen, from straight up. One that isn't `fast` is a ray of the flash. */
interface Spark { at: THREE.Vector3; a: number; fast: number; falls: number; age: number; life: number; wide: number; colors: readonly THREE.Color[] }
export const HOT = [golds[3], golds[2], golds[1], corals[2]].map(c => new THREE.Color(c)), PALE = [0xffffff, stones[4], stones[3], stones[3]].map(c => new THREE.Color(c));
const LINE = new THREE.Color(0x1c2340), MOST = 220;
const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')), right = new THREE.Vector3(1, 0, 0).applyQuaternion(facing), up = new THREE.Vector3(0, 1, 0).applyQuaternion(facing);

export class BlowSparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly sparks: Spark[] = [];
  constructor() {
    const sliver = new THREE.BufferGeometry(); sliver.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0.5, 0.18, 0, 0, -0.5, 0, -0.5, 0.18, 0], 3)); sliver.setIndex([0, 3, 1, 3, 2, 1]);
    this.mesh = new THREE.InstancedMesh(sliver, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, forceSinglePass: true, depthTest: false, depthWrite: false, transparent: true }), MOST);
    this.mesh.setColorAt(0, LINE); // at once, as colors that come later would make it another shader
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  /** Most of them fly off to the side that the blow came from, `way`. rays: how many short ones stay where it hit, for the flash. */
  throw(x: number, y: number, z: number, way: number, count: number, size: number, colors: readonly THREE.Color[], rays = 5) {
    const { sparks } = this, to = new THREE.Vector3(Math.sin(way), 0, Math.cos(way)), side = Math.atan2(to.dot(right), to.dot(up) + 0.35);
    count = fewer(count); rays = fewer(rays); size *= small();
    for (let i = 0; i < count && sparks.length < MOST / 2; i++) {
      const spread = i % 4 === 0 ? 3.14 : 1.15, a = side + (Math.random() * 2 - 1) * spread, fast = (4 + Math.random() * 11) * size, off = (0.12 + Math.random() * 0.4) * size;
      sparks.push({ at: new THREE.Vector3(x, y, z).addScaledVector(right, Math.sin(a) * off).addScaledVector(up, Math.cos(a) * off), a, fast, falls: 0, age: 0, life: 0.18 + Math.random() * 0.3, wide: (0.035 + Math.random() * 0.05) * size, colors });
    }
    for (let i = 0, turn = Math.random() * 6; i < rays && sparks.length < MOST / 2; i++) sparks.push({ at: new THREE.Vector3(x, y, z), a: turn + i * 6.283 / rays + Math.random() * 0.5, fast: 0, falls: 0, age: 0, life: 0.07 + Math.random() * 0.05, wide: (0.06 + Math.random() * 0.04) * size, colors });
  }
  frame(seconds: number) {
    const { sparks, mesh } = this;
    // Behind each spark a dark one that is a little bigger, as its ink line. All the dark ones come first.
    const flying = new THREE.Matrix4(), turn = new THREE.Quaternion(), middle = new THREE.Vector3(), way = new THREE.Vector3(), stretch = new THREE.Vector3(), color = new THREE.Color();
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]!; s.age += seconds;
      if (s.age > s.life) { sparks.splice(i, 1); continue; }
      s.fast *= Math.exp(-seconds * 5); s.falls += seconds * 9;
      s.at.addScaledVector(right, Math.sin(s.a) * s.fast * seconds).addScaledVector(up, (Math.cos(s.a) * s.fast - s.falls) * seconds);
    }
    sparks.forEach((s, i) => {
      const t = s.age / s.life, ray = s.fast === 0, x = Math.sin(s.a) * s.fast, y = Math.cos(s.a) * s.fast - (ray ? 0 : s.falls), a = ray ? s.a : Math.atan2(x, y);
      const long = ray ? s.wide * 6 * (0.6 + 0.4 * t) : 0.1 + Math.hypot(x, y) * 0.06, wide = s.wide * (1 - t * t);
      turn.copy(facing).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a)); way.copy(right).multiplyScalar(Math.sin(a)).addScaledVector(up, Math.cos(a));
      middle.copy(s.at).addScaledVector(way, ray ? long * 0.7 : 0);
      mesh.setMatrixAt(i, flying.compose(middle, turn, stretch.set(wide + 0.035 * (1 - t), long + 0.06, 1))); mesh.setColorAt(i, LINE);
      mesh.setMatrixAt(i + sparks.length, flying.compose(middle, turn, stretch.set(wide, long, 1))); mesh.setColorAt(i + sparks.length, color.copy(s.colors[ray ? 0 : Math.min(3, Math.floor(t * 4))]!));
    });
    mesh.count = sparks.length * 2; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
