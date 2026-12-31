// An arm in one piece that curves from the shoulder to wherever the hand is, so that nothing can come apart at an elbow.
import * as THREE from 'three';
import { FIST, melts } from './explorer';

const LONG = Math.hypot(...FIST);
/** From here on it is the cuff and the hand, which stay as they are. */
const CUFF = 0.62;
const STEPS = 14;
/** Whether corners of cloth and sleeves follow a pose. Off while only the places of someone's parts are wanted (`PeopleView.posed`), because they are most of the work. */
export const CORNERS = { follow: true };

export class Sleeve {
  readonly shape = new THREE.BufferGeometry();
  /** Where the hand and the elbow are now, for checks. */
  readonly places = { hand: new THREE.Vector3(), elbow: new THREE.Vector3() };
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
    this.places.hand.copy(hand); this.places.elbow.copy(elbow);
    if (!CORNERS.follow) return;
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
    const from = this.arm.attributes as Record<string, THREE.BufferAttribute>, to = this.shape.attributes as Record<string, THREE.BufferAttribute>;
    // Plain numbers from here on: this runs for each corner of both arms of everybody who fights, in every picture.
    const fromAt = from.position!.array, fromNormal = from.normal!.array, fromOut = from.aOut!.array, toAt = to.position!.array, toNormal = to.normal!.array, toOut = to.aOut!.array, { on, line } = this;
    const { x: ax, y: ay, z: az } = ALONG, first = was.copy(ALONG).applyQuaternion(this.turns[0]!);
    for (let i = 0, o = 0; i < on.length; i++, o += 3) {
      const s = on[i]!; let qx: number, qy: number, qz: number, qw: number, sx: number, sy: number, sz: number;
      if (s >= CUFF) {
        const k = (s - CUFF) * LONG; qx = end.x; qy = end.y; qz = end.z; qw = end.w; sx = v3.x + last.x * k; sy = v3.y + last.y * k; sz = v3.z + last.z * k;
      } else if (s <= 0) {
        const q = this.turns[0]!, k = s * LONG; qx = q.x; qy = q.y; qz = q.z; qw = q.w; sx = v0.x + first.x * k; sy = v0.y + first.y * k; sz = v0.z + first.z * k;
      } else {
        const k = s / CUFF * STEPS, j = Math.min(STEPS - 1, Math.floor(k)), t = k - j, p = this.turns[j]!, q = this.turns[j + 1]!, m = this.spots[j]!, n = this.spots[j + 1]!;
        // Two neighbors mostly hardly differ, and then the straight way between them is as good as the round one.
        const dot = p.x * q.x + p.y * q.y + p.z * q.z + p.w * q.w; let u = t, r = 1 - t;
        if (Math.abs(dot) < 0.995) { const wide = Math.acos(Math.min(1, Math.abs(dot))), sin = Math.sin(wide); r = Math.sin(r * wide) / sin; u = Math.sin(t * wide) / sin; }
        if (dot < 0) u = -u;
        qx = p.x * r + q.x * u; qy = p.y * r + q.y * u; qz = p.z * r + q.z * u; qw = p.w * r + q.w * u;
        const l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw); qx *= l; qy *= l; qz *= l; qw *= l;
        sx = m.x + (n.x - m.x) * t; sy = m.y + (n.y - m.y) * t; sz = m.z + (n.z - m.z) * t;
      }
      const xx = 2 * qx * qx, yy = 2 * qy * qy, zz = 2 * qz * qz, xy = 2 * qx * qy, xz = 2 * qx * qz, yz = 2 * qy * qz, wx = 2 * qw * qx, wy = 2 * qw * qy, wz = 2 * qw * qz;
      const a = 1 - yy - zz, b = xy - wz, c = xz + wy, d = xy + wz, e = 1 - xx - zz, f = yz - wx, g = xz - wy, h = yz + wx, w = 1 - xx - yy;
      const px = fromAt[o]! - ax * s * LONG, py = fromAt[o + 1]! - ay * s * LONG, pz = fromAt[o + 2]! - az * s * LONG;
      const lx = a * px + b * py + c * pz, ly = d * px + e * py + f * pz, lz = g * px + h * py + w * pz;
      toAt[o] = lx + sx; toAt[o + 1] = ly + sy; toAt[o + 2] = lz + sz;
      const nx = fromNormal[o]!, ny = fromNormal[o + 1]!, nz = fromNormal[o + 2]!, ox = fromOut[o]!, oy = fromOut[o + 1]!, oz = fromOut[o + 2]!;
      const hx = a * nx + b * ny + c * nz, hy = d * nx + e * ny + f * nz, hz = g * nx + h * ny + w * nz, ix = a * ox + b * oy + c * oz, iy = d * ox + e * oy + f * oz, iz = g * ox + h * oy + w * oz;
      // The sleeve gets its light and its line anew, from how it lies now: those of the hanging arm belong to where it hung.
      const old = Math.min(1, Math.max(0, (s - CUFF + 0.12) / 0.12));
      if (old >= 1) { toNormal[o] = hx; toNormal[o + 1] = hy; toNormal[o + 2] = hz; toOut[o] = ix; toOut[o + 1] = iy; toOut[o + 2] = iz; continue; }
      const l = 1 / (Math.sqrt(lx * lx + ly * ly + lz * lz) || 1); v.set(lx + sx, ly + sy, lz + sz); light.set(lx * l, ly * l, lz * l);
      const thick = melts(v, light) * line, r = 1 - old, x = light.x * r + hx * old, y = light.y * r + hy * old, z = light.z * r + hz * old, m = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      toNormal[o] = x * m; toNormal[o + 1] = y * m; toNormal[o + 2] = z * m;
      toOut[o] = light.x * thick * r + ix * old; toOut[o + 1] = light.y * thick * r + iy * old; toOut[o + 2] = light.z * thick * r + iz * old;
    }
    for (const name of ['position', 'normal', 'aOut'] as const) to[name]!.needsUpdate = true;
  }
}
const v = new THREE.Vector3(), way = new THREE.Vector3(), was = new THREE.Vector3(), now = new THREE.Vector3(), one = new THREE.Quaternion(), step = new THREE.Quaternion(), light = new THREE.Vector3();
