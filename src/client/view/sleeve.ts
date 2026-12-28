// An arm in one piece that curves from the shoulder to wherever the hand is, so that nothing can come apart at an elbow.
import * as THREE from 'three';
import { FIST } from './explorer';

const LONG = Math.hypot(...FIST), ALONG = new THREE.Vector3(...FIST).divideScalar(LONG);
/** From here on it is the cuff and the hand, which stay as they are. */
const CUFF = 0.62;
/** Which way the elbow goes, seen from the body: out to the side, a little down, and back. */
const ELBOW = new THREE.Vector3(-0.62, -0.3, -0.72).normalize();
const STEPS = 14;

export class Sleeve {
  readonly shape = new THREE.BufferGeometry();
  private readonly on: Float32Array;
  private readonly spots = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  private readonly turns = Array.from({ length: STEPS + 1 }, () => new THREE.Quaternion());
  private readonly bow = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());

  /** arm: the usual one, which hangs from its shoulder. Its colors are shared, so that they stay the same. */
  constructor(private readonly arm: THREE.BufferGeometry) {
    for (const [name, own] of Object.entries(arm.attributes)) this.shape.setAttribute(name, name === 'position' || name === 'normal' || name === 'aOut' ? own.clone() : own);
    this.shape.setIndex(arm.index);
    this.shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 60);
    const at = arm.getAttribute('position'), v = new THREE.Vector3();
    this.on = Float32Array.from({ length: at.count }, (_, i) => v.fromBufferAttribute(at, i).dot(ALONG) / LONG);
  }

  /** Both places are seen from the body. */
  curve(shoulder: THREE.Vector3, hand: THREE.Vector3) {
    const { v0, v1, v2, v3 } = this.bow, axis = v.copy(hand).sub(shoulder), far = Math.max(0.5, axis.length()); axis.divideScalar(far);
    // The shorter the way, the further the elbow stands out. Only the part of it that is across the arm counts, so that it never flips over.
    const out = Math.max(0.8, Math.sqrt(Math.max(0, (LONG * 0.62) ** 2 - (far / 2) ** 2)));
    elbow.copy(ELBOW).addScaledVector(axis, -ELBOW.dot(axis)).multiplyScalar(out).addScaledVector(axis, far * 0.45).add(shoulder);
    const last = way.copy(hand).sub(elbow).normalize(), stiff = LONG * (1 - CUFF);
    v0.copy(shoulder); v3.copy(hand).addScaledVector(last, -stiff);
    v1.copy(shoulder).lerp(elbow, 0.75); v2.copy(v3).addScaledVector(last, -Math.min(3, far * 0.25));
    was.copy(ALONG); const turn = one.identity();
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS; this.bow.getPoint(t, this.spots[i]!); this.bow.getTangent(t, now);
      turn.premultiply(step.setFromUnitVectors(was, now)); this.turns[i]!.copy(turn); was.copy(now);
    }
    // The hand points exactly the way the forearm goes.
    const end = this.turns[STEPS]!; end.premultiply(step.setFromUnitVectors(was, last));
    const from = this.arm.attributes as Record<string, THREE.BufferAttribute>, to = this.shape.attributes as Record<string, THREE.BufferAttribute>, spot = now, turned = one;
    for (let i = 0; i < this.on.length; i++) {
      const s = this.on[i]!; v.fromBufferAttribute(from.position!, i).addScaledVector(ALONG, -s * LONG);
      if (s >= CUFF) { turned.copy(end); spot.copy(v3).addScaledVector(last, (s - CUFF) * LONG); } else if (s <= 0) { turned.copy(this.turns[0]!); spot.copy(v0).addScaledVector(was.copy(ALONG).applyQuaternion(turned), s * LONG); } else {
        const k = s / CUFF * STEPS, j = Math.min(STEPS - 1, Math.floor(k));
        turned.slerpQuaternions(this.turns[j]!, this.turns[j + 1]!, k - j); spot.lerpVectors(this.spots[j]!, this.spots[j + 1]!, k - j);
      }
      v.applyQuaternion(turned).add(spot); to.position!.setXYZ(i, v.x, v.y, v.z);
      for (const name of ['normal', 'aOut'] as const) { v.fromBufferAttribute(from[name]!, i).applyQuaternion(turned); to[name]!.setXYZ(i, v.x, v.y, v.z); }
    }
    for (const name of ['position', 'normal', 'aOut'] as const) to[name]!.needsUpdate = true;
  }
}
const v = new THREE.Vector3(), elbow = new THREE.Vector3(), way = new THREE.Vector3(), was = new THREE.Vector3(), now = new THREE.Vector3(), one = new THREE.Quaternion(), step = new THREE.Quaternion();
