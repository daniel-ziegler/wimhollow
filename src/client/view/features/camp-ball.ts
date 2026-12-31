// The giant puffball that a group rolls up the road (rules/features/camp-grounds/puffball.ts). The server says where it is ten times a second, and here it rolls there.
import * as THREE from 'three';
import type { IsleNews } from '../../../rules/features/camp-grounds/stage';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';

type Ball = NonNullable<Extract<IsleNews, { t: 'ball' }>['ball']>;
const { stones, pinks, violets } = COLORS;
/** How fast it catches up with where the server says it is, and how flat its own weight presses it, as a part of its height. */
const CATCHES = 9, FLAT = 0.94;
/** Like the pink ones that grow all around: pale warts all over it, so that people see it turn, a mouth on top, and the thorns of its roots below. */
function shape(): THREE.BufferGeometry {
  const pads = Array.from({ length: 46 }, (_, i) => {
    const y = 1 - 2 * (i + 0.5) / 46, a = i * 2.39996, out = Math.sqrt(1 - y * y), way = new THREE.Vector3(Math.sin(a) * out, y, Math.cos(a) * out), size = [0.085, 0.05, 0.065, 0.04][i % 4]!;
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way), pad = new THREE.SphereGeometry(size, 12, 7).scale(1, 0.55, 1).applyQuaternion(turn).translate(way.x * 0.985, way.y * 0.985, way.z * 0.985);
    return bare(part(pad, i % 4 === 1 ? pinks[3] : stones[4]));
  });
  return join([part(new THREE.SphereGeometry(1, 36, 24), pinks[1]), ...pads, put(part(new THREE.TorusGeometry(0.13, 0.055, 8, 16).rotateX(Math.PI / 2), pinks[2]), [0, 0.99, 0]), bare(put(part(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 14), pinks[0]), [0, 1, 0])),
    ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.257; return put(part(new THREE.ConeGeometry(0.07, 0.2, 5).rotateX(Math.PI), violets[2]), [Math.sin(a) * 0.42, -0.96, Math.cos(a) * 0.42]); })]);
}
export function campBall() {
  const group = new THREE.Group(), batch = new Batch(shape()), turned = new THREE.Quaternion(), axis = new THREE.Vector3(), by = new THREE.Quaternion();
  let ball: Ball | null = null, x = 0, z = 0, pressed = 0;
  group.add(batch.group);
  return {
    group,
    set(next: Ball | null) { if (next && (!ball || Math.hypot(next.x - x, next.z - z) > 4)) { x = next.x; z = next.z; } if (!next && ball) batch.place([]); ball = next; },
    frame(seconds: number) {
      if (!ball) return;
      const k = 1 - Math.exp(-CATCHES * seconds), dx = (ball.x - x) * k, dz = (ball.z - z) * k, long = Math.hypot(dx, dz), { radius } = ball;
      x += dx; z += dz;
      if (long > 1e-5) turned.premultiply(by.setFromAxisAngle(axis.set(dz / long, 0, -dx / long), long / radius));
      // It gives a little where people lean on it.
      pressed += ((ball.pushed ? 1 : 0) - pressed) * Math.min(1, seconds * 6);
      const flat = FLAT - 0.03 * pressed;
      batch.place([new THREE.Matrix4().makeTranslation(x, heightAt(x, z) + radius * flat - 0.04, z).multiply(new THREE.Matrix4().makeScale(radius / Math.sqrt(flat), radius * flat, radius / Math.sqrt(flat))).multiply(new THREE.Matrix4().makeRotationFromQuaternion(turned))]);
    },
  };
}
