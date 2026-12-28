// Small flowers that spring up out of the ground for a moment, sway, and sink away again: the garden of Life patches.
import * as THREE from 'three';
import { inkFill, inkLine, marks, SOLID } from './ink';
import { join, part, put } from './shapes';
import { petal, soft, TONES, type Tones } from './soft';
import { clamp } from '../../rules/numbers';

/** The most of each kind that stand at once, and how long one takes to come up and to go, in milliseconds. */
const MOST = 40, UP = 380, GOES = 320;
const PETALS: readonly Tones[] = [[0xd9a7c4, 0xf6d3e2, 0xfff4f7], [0xcfc58e, 0xfbf3c8, 0xfffdf0], [0x9d8ad0, 0xcdbdf0, 0xf0e8ff]];
/** About one tile tall, so that its size is its height. */
const flower = (tones: Tones) => join([
  part(new THREE.CylinderGeometry(0.03, 0.045, 0.72, 5), 0x4d9a4a, 0, 0.36),
  ...[0.4, 3.4].map((turn, i) => soft(put(petal({ long: 0.42, wide: 0.2, thick: 0.025, bend: -0.4, cup: 0.15, rows: 4 }).rotateX(0.95), [0, 0.12 + i * 0.12, 0], [0, turn, 0]), TONES.leaf)),
  ...Array.from({ length: 5 }, (_, i) => soft(put(petal({ long: 0.36, wide: 0.32, thick: 0.03, bend: -0.2, cup: 0.12, tip: 0.9, rows: 4 }).rotateX(1.05), [0, 0.74, 0], [0, i / 5 * Math.PI * 2, 0]), tones)),
  part(new THREE.IcosahedronGeometry(0.1, 1), 0xf2b93a, 0, 0.8),
]);
interface One { kind: number; x: number; z: number; tall: number; turn: number; at: number; lasts: number }

export class LittleFlowers {
  readonly group = new THREE.Group();
  private readonly meshes = PETALS.map(tones => {
    const shape = flower(tones);
    return [inkFill(marks(SOLID)), inkLine(marks(SOLID), true)].map(paint => { const m = new THREE.InstancedMesh(shape, paint, MOST); m.count = 0; m.frustumCulled = false; this.group.add(m); return m; });
  });
  private all: One[] = [];
  /** wait and lasts: in milliseconds. tall: in tiles. */
  add(x: number, z: number, tall: number, lasts: number, wait = 0) { this.all.push({ kind: Math.floor(Math.random() * PETALS.length), x, z, tall, turn: Math.random() * 6.283, at: performance.now() + wait, lasts: Math.max(lasts, UP + GOES) }); }
  clear() { this.all = []; }
  frame(now: number) {
    this.all = this.all.filter(f => now < f.at + f.lasts);
    const place = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), angles = new THREE.Euler(), n = PETALS.map(() => 0);
    for (const f of this.all) {
      const age = now - f.at, up = clamp(age / UP), gone = clamp((age - f.lasts + GOES) / GOES); if (age < 0 || n[f.kind]! >= MOST) continue;
      // It shoots up a bit too far and comes back, and the head opens after the stem.
      const over = 1 + 2.2 * (up - 1) ** 3 + 1.2 * (up - 1) ** 2, high = Math.max(0.01, over * (1 - gone * gone)) * f.tall, wide = Math.max(0.01, clamp(up * 1.5 - 0.3) * (1 - gone)) * f.tall, sway = 0.13 * Math.sin(age / 210 + f.turn);
      const k = n[f.kind]!++; place.compose(at.set(f.x, 0, f.z), turn.setFromEuler(angles.set(0.28 + sway, 0.7, sway * 0.7)).multiply(TWIST.setFromAxisAngle(UPWARD, f.turn + (1 - up) * 1.6)), size.set(wide, high, wide));
      for (const m of this.meshes[f.kind]!) m.setMatrixAt(k, place);
    }
    this.meshes.forEach((both, kind) => { for (const m of both) { m.count = n[kind]!; m.instanceMatrix.needsUpdate = true; } });
  }
}
const TWIST = new THREE.Quaternion(), UPWARD = new THREE.Vector3(0, 1, 0);
