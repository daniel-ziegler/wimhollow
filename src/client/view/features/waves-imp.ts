// The stand-in imp for the attack on the lantern. Replace it when combat.ts draws the real thistle imp.
import * as THREE from 'three';
import { join, painted, part } from '../shapes';

const PLUM = 0x6d4d86, PLUM_LIGHT = 0x8a65a0, PLUM_DARK = 0x4b3560, INK = 0x1d1830, CREAM = 0xfff3c0, WHITE = 0xffffff, PINKS = [0xc94f86, 0xd9618f, 0xe27fa6];
const LINE = 0.016;

/** Collects painted parts, and a slightly bigger copy of each that shows as a thin line around it. */
class Inked {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly lines: THREE.BufferGeometry[] = [];
  add(shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number, line = true): this {
    if (line) {
      const big = shape.clone(), at = big.getAttribute('position'), out = big.getAttribute('normal');
      for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) + out.getX(i) * LINE, at.getY(i) + out.getY(i) * LINE, at.getZ(i) + out.getZ(i) * LINE);
      this.lines.push(part(big, INK, x, y, z));
    }
    this.parts.push(part(shape, color, x, y, z));
    return this;
  }
  done() { return { paint: join(this.parts), line: join(this.lines) }; }
}
const ball = (x: number, y = x, z = x) => { const g = new THREE.SphereGeometry(1, 14, 10).scale(x, y, z); g.computeVertexNormals(); return g; };
const petal = (long: number, wide: number, out: number, way: number) => new THREE.ConeGeometry(wide, long, 5).translate(0, long / 2, 0).rotateX(out).rotateY(way);

function body() {
  const imp = new Inked().add(ball(0.29, 0.28, 0.26), PLUM, 0, 0.36, 0).add(ball(0.18, 0.17, 0.12), PLUM_LIGHT, 0, 0.29, 0.16, false);
  for (const side of [-1, 1]) {
    imp.add(ball(0.09, 0.06, 0.12), PLUM_DARK, side * 0.13, 0.06, 0.04);
    imp.add(ball(0.1, 0.115, 0.06), CREAM, side * 0.11, 0.43, 0.215).add(ball(0.05, 0.07, 0.03), INK, side * 0.1, 0.42, 0.265, false).add(ball(0.018), WHITE, side * 0.1 - 0.02, 0.45, 0.292, false);
    imp.add(new THREE.CapsuleGeometry(0.028, 0.15, 3, 6).rotateZ(Math.PI / 2 + side * 0.42), PLUM_DARK, side * 0.115, 0.545, 0.225);
    imp.add(new THREE.ConeGeometry(0.028, 0.07, 5).rotateX(Math.PI), CREAM, side * 0.05, 0.27, 0.275, false);
  }
  // A thistle flower for hair.
  for (const [ring, [count, out, long]] of ([[9, 0.95, 0.26], [7, 0.55, 0.32], [4, 0.2, 0.36]] as const).entries())
    for (let i = 0; i < count; i++) imp.add(petal(long, 0.055, out, ((i + ring / 2) / count) * Math.PI * 2), PINKS[ring]!, 0, 0.56, -0.03);
  return imp.done();
}
const arms = () => {
  const imp = new Inked();
  for (const side of [-1, 1]) imp.add(new THREE.CapsuleGeometry(0.05, 0.16, 3, 7).rotateZ(side * 0.5), PLUM_LIGHT, side * 0.05, -0.08, 0).add(ball(0.065), PLUM_DARK, side * 0.1, -0.19, 0.01);
  // Moved out to the shoulders one by one, so both can swing around the same line.
  return imp.done();
};

const SHAPES = { body: null as ReturnType<typeof body> | null, arms: null as ReturnType<typeof arms> | null, shade: null as THREE.BufferGeometry | null };
const paint = Object.assign(painted(), { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
const line = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
/** Shows it through treetops, like people. */
const hidden = new THREE.MeshBasicMaterial({ color: 0xe27fa6, transparent: true, opacity: 0.4, depthFunc: THREE.GreaterDepth, depthWrite: false,
  stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
const shade = new THREE.MeshBasicMaterial({ color: 0x0f3437, transparent: true, opacity: 0.4, depthWrite: false });

export class ImpFigure {
  readonly group = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly arms = new THREE.Group();
  private x: number; private z: number; private facing: number; private raise = 0; private stride = Math.random() * 6; private squash = 0; private age = 0;
  goal: { x: number; z: number; facing: number; doing: number };

  constructor(x: number, z: number, facing: number) {
    this.x = x; this.z = z; this.facing = facing;
    this.goal = { x, z, facing, doing: 0 };
    const b = SHAPES.body ??= body(), a = SHAPES.arms ??= arms();
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const made = new THREE.Mesh(g, m); made.renderOrder = order; return made; };
    this.upper.add(mesh(b.paint, paint, 1), mesh(b.line, line, 1), mesh(b.paint, hidden, 2), this.arms);
    this.arms.add(mesh(a.paint, paint, 1), mesh(a.line, line, 1));
    this.arms.position.set(0, 0.42, 0.06); this.arms.scale.x = 2.6;
    const shadow = mesh(SHAPES.shade ??= new THREE.CircleGeometry(0.32, 18).rotateX(-Math.PI / 2), shade, 0);
    shadow.position.set(0.08, 0.03, -0.06);
    this.group.add(this.upper, shadow);
  }

  hurt() { this.squash = 1; }

  frame(seconds: number) {
    const share = 1 - Math.exp(-seconds * 14), { goal } = this;
    const dx = (goal.x - this.x) * share, dz = (goal.z - this.z) * share, turn = Math.atan2(Math.sin(goal.facing - this.facing), Math.cos(goal.facing - this.facing));
    this.x += dx; this.z += dz; this.facing += turn * share; this.age += seconds;
    this.stride += Math.hypot(dx, dz) * 7;
    this.raise += ((goal.doing === 1 ? 1 : 0) - this.raise) * (1 - Math.exp(-seconds * (goal.doing === 1 ? 7 : 26)));
    this.squash *= Math.exp(-seconds * 9);
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.facing;
    // It pops out of the ground when it comes.
    const grown = Math.min(1, this.age / 0.35);
    this.upper.scale.set(1 + this.squash * 0.3, grown * (1 - this.squash * 0.3 + this.raise * 0.08), 1 + this.squash * 0.3);
    this.upper.position.y = Math.abs(Math.sin(this.stride)) * 0.09;
    this.upper.rotation.set(-this.raise * 0.25 - this.squash * 0.4, 0, Math.sin(this.stride) * 0.09);
    this.arms.rotation.x = -this.raise * 2.5 - 0.2;
  }
}
