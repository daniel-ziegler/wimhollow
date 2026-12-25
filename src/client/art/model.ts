import * as THREE from 'three';
import { Batch } from '../view/ink';
import { COLORS, INK } from '../view/palette';
import { bare, join, part, put } from '../view/shapes';
export type P = readonly [number, number, number];
export const O: P = [0, 0, 0];
export const v = (p: P) => new THREE.Vector3(...p);
export const ball = (a = 20, b = 14) => new THREE.SphereGeometry(1, a, b);
/** flat pointed leaf along +y from 0, unit long */
export const spike = (n = 6) => new THREE.SphereGeometry(1, n, 6).translate(0, 1, 0).scale(1, 0.5, 1);
export const lathe = (pts: readonly (readonly [number, number])[], sides = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), sides);
export function tube(points: readonly P[], thick: (t: number) => number, rows = 24, sides = 9) {
  const curve = new THREE.CatmullRomCurve3(points.map(v)), shape = new THREE.TubeGeometry(curve, rows, 1, sides), at = shape.getAttribute('position');
  for (let row = 0; row <= rows; row++) {
    const mid = curve.getPointAt(row / rows), r = thick(row / rows);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) at.setXYZ(i, mid.x + (at.getX(i) - mid.x) * r, mid.y + (at.getY(i) - mid.y) * r, mid.z + (at.getZ(i) - mid.z) * r);
  }
  return shape;
}
export const mat = (at: P = O, turn: P = O, size: P | number = 1) => new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : v(size));

export class Model {
  solid: THREE.BufferGeometry[] = []; bright: THREE.BufferGeometry[] = []; m = new THREE.Matrix4();
  private made(g: THREE.BufferGeometry, c: number, at: P, turn: P, size: P | number) { return part(put(g, at, turn, size).applyMatrix4(this.m), c); }
  add(g: THREE.BufferGeometry, c: number, at: P = O, turn: P = O, size: P | number = 1) { this.solid.push(this.made(g, c, at, turn, size)); return this; }
  mark(g: THREE.BufferGeometry, c: number, at: P = O, turn: P = O, size: P | number = 1) { this.solid.push(bare(this.made(g, c, at, turn, size))); return this; }
  glow(g: THREE.BufferGeometry, c: number, at: P = O, turn: P = O, size: P | number = 1) { this.bright.push(this.made(g, c, at, turn, size)); return this; }
  blob(c: number, at: P, size: P | number, turn: P = O) { return this.add(ball(), c, at, turn, size); }
  spot(c: number, at: P, size: P | number, turn: P = O) { return this.mark(ball(14, 10), c, at, turn, size); }
  in(at: P, turn: P, size: P | number, fn: () => void) { const old = this.m; this.m = old.clone().multiply(mat(at, turn, size)); fn(); this.m = old; return this; }
  bar(a: P, b: P, from: number, to: number, c: number, sides = 10) { return this.add(tube([a, v(a).lerp(v(b), 0.5).toArray() as unknown as P, b], t => from + (to - from) * t, 4, sides), c); }
  /** Big glossy eye facing +z. gaze: pupil shift. lid: 0 open .. 1 shut. brow: tilt, inner end down when > 0; side: -1 left on screen's right... */
  eye(at: P, r: number, side: number, o: { white?: number; brow?: number | null; browColor?: number; lid?: number; lidColor?: number; gaze?: [number, number]; pupil?: number; turn?: P } = {}) {
    const { white = COLORS.golds[3], brow = 0.42, browColor = COLORS.woods[0], lid = 0, lidColor = browColor, gaze = [0, 0], pupil = 0.56, turn = [-0.25, side * 0.18, 0] } = o;
    return this.in(at, turn, r, () => {
      this.add(ball(18, 14), white, O, O, [1, 1.08, 0.62]);
      this.mark(ball(14, 10), INK, [-side * 0.12 + gaze[0], gaze[1], 0.42], O, [pupil, pupil * 1.28, 0.3]);
      this.mark(ball(10, 8), 0xffffff, [-side * 0.12 + gaze[0] - 0.2, gaze[1] + 0.32, 0.68], O, [0.21, 0.24, 0.1]);
      if (lid) this.add(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2 * lid * 1.25), lidColor, [0, 0.02, 0.02], [0.1, 0, 0], [1.08, 1.16, 0.74]);
      if (brow !== null) this.add(new THREE.CapsuleGeometry(0.24, 1.35, 5, 10).rotateZ(Math.PI / 2), browColor, [0, 1.02, 0.42], [0.2, 0, side * brow], [1, 1, 1.2]);
    });
  }
  build(x = 0, z = 0, facing = 0, size = 1, y = 0) {
    const group = new THREE.Group();
    for (const [list, bright] of [[this.solid, false], [this.bright, true]] as const) if (list.length) { const b = new Batch(join(list), bright); b.place([new THREE.Matrix4()]); group.add(b.group); }
    group.position.set(x, y, z); group.rotation.y = facing; group.scale.setScalar(size);
    return group;
  }
}
