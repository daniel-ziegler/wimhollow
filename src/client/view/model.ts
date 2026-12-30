// Building a creature from many small parts: lathes, tubes and blobs, placed inside each other.
import * as THREE from 'three';
import { bare, part, put } from './shapes';

export type P = readonly [number, number, number];
type P2 = readonly [number, number];
export const O: P = [0, 0, 0];
export const v = (p: P) => new THREE.Vector3(...p);
export const ball = (wide = 12, high = 9) => new THREE.SphereGeometry(1, wide, high);
export const lathe = (points: readonly P2[]) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 28);
/** A limb or a run of honey along a curve, as thick as `thick` says from 0 at its start to 1 at its end. */
export function tube(points: readonly P[], thick: (t: number) => number, rows = 10, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map(v)), shape = new THREE.TubeGeometry(curve, rows, 1, sides), at = shape.getAttribute('position');
  for (let row = 0; row <= rows; row++) {
    const mid = curve.getPointAt(row / rows), r = thick(row / rows);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) at.setXYZ(i, mid.x + (at.getX(i) - mid.x) * r, mid.y + (at.getY(i) - mid.y) * r, mid.z + (at.getZ(i) - mid.z) * r);
  }
  return shape;
}
/** Collects the parts of one shape. `in` places everything added inside it. */
export class Model {
  readonly parts: THREE.BufferGeometry[] = [];
  private place = new THREE.Matrix4();
  add(shape: THREE.BufferGeometry, color: number, at: P = O, turn: P = O, size: P | number = 1) { this.parts.push(part(put(shape, at, turn, size).applyMatrix4(this.place), color)); return this; }
  /** A part that has its colors already. */
  solid(shape: THREE.BufferGeometry) { shape.getAttribute('aOut').applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(this.place)); this.parts.push(shape.applyMatrix4(this.place)); return this; }
  mark(shape: THREE.BufferGeometry, color: number, at: P = O, turn: P = O, size: P | number = 1) { this.add(shape, color, at, turn, size); bare(this.parts.at(-1)!); return this; }
  blob(color: number, at: P, size: P | number) { return this.add(ball(), color, at, O, size); }
  spot(color: number, at: P, size: P | number, turn: P = O) { return this.mark(ball(8, 6), color, at, turn, size); }
  in(at: P, turn: P, fn: () => void) { const old = this.place; this.place = old.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')).setPosition(...at)); fn(); this.place = old; return this; }
}
