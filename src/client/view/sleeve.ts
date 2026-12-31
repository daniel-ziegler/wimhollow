// An arm in one piece that curves from the shoulder to wherever the hand is, so that nothing can come apart at an elbow.
import * as THREE from 'three';
import { FIST, melts } from './explorer';

const LONG = Math.hypot(...FIST);
/** From here on it is the cuff and the hand, which stay as they are. */
const CUFF = 0.62;
const STEPS = 14;

export class Sleeve {
  readonly shape = new THREE.BufferGeometry();
  /** Where the shoulder, the elbow and the hand are now, for checks. */
  readonly places = { shoulder: new THREE.Vector3(), hand: new THREE.Vector3(), elbow: new THREE.Vector3() };
  private readonly on: Float32Array;
  private readonly along: THREE.Vector3;
  /** How thick the line around it is. */
  private line = 0;
  private readonly spots = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  private readonly turns = Array.from({ length: STEPS + 1 }, () => new THREE.Quaternion());
  private readonly bow = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());

  /** arm: the usual one, which hangs from its shoulder. Its colors are shared, so that they stay the same. */
  constructor(private readonly arm: THREE.BufferGeometry, side: 1 | -1) {
    const ALONG = this.along = new THREE.Vector3(FIST[0] * side, FIST[1], FIST[2]).divideScalar(LONG);
    for (const [name, own] of Object.entries(arm.attributes)) this.shape.setAttribute(name, name === 'position' || name === 'normal' || name === 'aOut' ? own.clone() : own);
    this.shape.setIndex(arm.index);
    this.shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 60);
    const at = arm.getAttribute('position'), out = arm.getAttribute('aOut'), v = new THREE.Vector3();
    this.on = Float32Array.from({ length: at.count }, (_, i) => v.fromBufferAttribute(at, i).dot(ALONG) / LONG);
    for (let i = 0; i < out.count; i++) this.line = Math.max(this.line, v.fromBufferAttribute(out, i).length());
  }

  /** All three places are seen from the body. The arm bends round at the elbow and doesn't quite get to it. */
  curve(shoulder: THREE.Vector3, elbow: THREE.Vector3, hand: THREE.Vector3) {
    this.places.shoulder.copy(shoulder); this.places.hand.copy(hand); this.places.elbow.copy(elbow);
    const { v0, v1, v2, v3 } = this.bow, ALONG = this.along;
    const last = way.copy(hand).sub(elbow).normalize(), stiff = LONG * (1 - CUFF);
    v0.copy(shoulder); v3.copy(hand).addScaledVector(last, -stiff);
    v1.copy(shoulder).lerp(elbow, 0.72); v2.copy(v3).lerp(elbow, 0.72);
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
      // The sleeve gets its light and its line anew, from how it lies now: those of the hanging arm belong to where it hung.
      const round = 1 - Math.min(1, Math.max(0, (s - CUFF + 0.12) / 0.12)); light.copy(v.applyQuaternion(turned)).normalize();
      v.add(spot); to.position!.setXYZ(i, v.x, v.y, v.z);
      if (round > 0) {
        const line = melts(v, light) * this.line; edge.copy(light).multiplyScalar(line);
        light.lerp(v.fromBufferAttribute(from.normal!, i).applyQuaternion(turned), 1 - round).normalize(); edge.lerp(v.fromBufferAttribute(from.aOut!, i).applyQuaternion(turned), 1 - round);
        to.normal!.setXYZ(i, light.x, light.y, light.z); to.aOut!.setXYZ(i, edge.x, edge.y, edge.z);
      } else for (const name of ['normal', 'aOut'] as const) { v.fromBufferAttribute(from[name]!, i).applyQuaternion(turned); to[name]!.setXYZ(i, v.x, v.y, v.z); }
    }
    for (const name of ['position', 'normal', 'aOut'] as const) to[name]!.needsUpdate = true;
  }
}
const v = new THREE.Vector3(), way = new THREE.Vector3(), was = new THREE.Vector3(), now = new THREE.Vector3(), one = new THREE.Quaternion(), step = new THREE.Quaternion(), light = new THREE.Vector3(), edge = new THREE.Vector3();
