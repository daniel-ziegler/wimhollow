// A weapon that slips from someone's hand, or off their back, as they are knocked out: it turns in the air, bounces once and lies flat beside them until they are up again.
// It is the same weapon as in the hand, only somewhere else (`slipped`, read by view/people.ts), so its element and everything else on it comes along.
import * as THREE from 'three';
import { heightAt } from '../mountain/ground';

/** Where a weapon that slipped away is. */
export const slipped = new Map<number, THREE.Matrix4>();

/** How long it is in the air, how long it bounces, and how long it takes back to its owner, in milliseconds. */
const FLIES = 470, BOUNCES = 170, BACK = 260;
interface Slip { at: number; from: THREE.Vector3; to: THREE.Vector3; turn: THREE.Quaternion; rests: THREE.Quaternion; size: THREE.Vector3; back: number | null }
const all = new Map<number, Slip>(), box = new THREE.Box3(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

/** It leaves from where it was drawn last. x, z: where it comes to rest. way: which way it points there. */
export function slip(id: number, joint: THREE.Object3D, shape: THREE.BufferGeometry, x: number, z: number, way: number, now: number) {
  const from = new THREE.Vector3(), quaternion = new THREE.Quaternion(), size = new THREE.Vector3();
  joint.matrixWorld.decompose(from, quaternion, size);
  shape.computeBoundingBox(); box.copy(shape.boundingBox!);
  const wide = box.max.x - box.min.x, deep = box.max.z - box.min.z, middle = box.getCenter(new THREE.Vector3()), flat = Math.min(wide, deep);
  // Its long side lies along the ground, and its flat side is on top.
  const long = new THREE.Vector3(Math.sin(way), 0, Math.cos(way)), side = new THREE.Vector3().crossVectors(long, UP);
  const rests = new THREE.Quaternion().setFromRotationMatrix(deep <= wide ? new THREE.Matrix4().makeBasis(side, long, UP) : new THREE.Matrix4().makeBasis(UP, long, side.clone().negate()));
  const to = new THREE.Vector3(x, heightAt(x, z) + flat * size.x / 2 + 0.02, z).sub(middle.multiply(size).applyQuaternion(rests));
  all.set(id, { at: now, from, to, turn: quaternion, rests, size, back: null });
}
export const hasSlipped = (id: number) => all.has(id);
export function drop(id: number) { all.delete(id); slipped.delete(id); }
/** They are up again, so it comes back to them. */
export function takesBack(id: number, now: number) { const one = all.get(id); if (one) one.back ??= now; }

/** Puts it where it is now. owner: where its owner stands, for the way back. */
export function slips(id: number, owner: { x: number; z: number }, now: number) {
  const one = all.get(id); if (!one) return;
  const ms = now - one.at, t = Math.min(1, ms / FLIES), again = (ms - FLIES) / BOUNCES;
  at.lerpVectors(one.from, one.to, t); at.y += 4 * 0.55 * t * (1 - t) + (again > 0 && again < 1 ? 4 * 0.09 * again * (1 - again) : 0);
  // One whole turn on the way, over the way from how it was held to how it lies.
  turn.slerpQuaternions(one.turn, one.rests, t * t * (3 - 2 * t)).premultiply(spin.setFromAxisAngle(UP, (1 - t) ** 1.5 * Math.PI * 2));
  if (t < 0.02) turn.copy(one.turn);
  if (one.back !== null) {
    const k = (now - one.back) / BACK;
    if (k >= 1) { drop(id); return; }
    const e = k * k * (3 - 2 * k); at.lerp(spinTo.set(owner.x, heightAt(owner.x, owner.z) + 0.6, owner.z), e); at.y += 0.5 * k * (1 - k) * 4 * 0.5; turn.premultiply(spin.setFromAxisAngle(UP, e * Math.PI));
  }
  let to = slipped.get(id); if (!to) slipped.set(id, to = new THREE.Matrix4());
  to.compose(at, turn, one.size);
}
const spinTo = new THREE.Vector3();
