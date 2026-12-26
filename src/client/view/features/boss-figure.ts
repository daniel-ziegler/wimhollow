// What the figures of the bosses after the Wartlock share: parts that light up when hit, and red where something hides them.
import * as THREE from 'three';
import { fuse } from '../fused';
import { Batch, fill, HIDDEN, inkFlash, inkGhost, inkHalo, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { bare, part, put } from '../shapes';

export type P = readonly [number, number, number];
export const v = (p: P) => new THREE.Vector3(...p);
export const ball = (wide = 20, high = 14) => new THREE.SphereGeometry(1, wide, high);
export const blob = (at: P, size: P, color: number, turn: P = [0, 0, 0]) => part(put(ball(), at, turn, size), color);
/** A round bar between two points. */
export function bar(a: P, b: P, from: number, to: number, color: number, sides = 10) {
  const way = v(b).sub(v(a)), shape = new THREE.CylinderGeometry(to, from, way.length(), sides);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  return part(shape, color, ...v(a).addScaledVector(way, 0.5).toArray());
}
/** A tube through points, as thick as `thick` says along the way. */
export function tube(points: readonly P[], thick: (t: number) => number, color: number, rows = 24, sides = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map(v)), shape = new THREE.TubeGeometry(curve, rows, 1, sides), at = shape.getAttribute('position');
  for (let row = 0; row <= rows; row++) {
    const mid = curve.getPointAt(row / rows), r = thick(row / rows);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) at.setXYZ(i, mid.x + (at.getX(i) - mid.x) * r, mid.y + (at.getY(i) - mid.y) * r, mid.z + (at.getZ(i) - mid.z) * r);
  }
  return part(shape, color);
}
/** A thin line on a surface, for a mouth. */
export const stroke = (points: readonly P[], thick: number, color: number) => bare(tube(points, t => thick * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.6, color, 16, 6));

export const lerp = THREE.MathUtils.lerp;
export const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
/** 0 before `from`, 1 after `to`. */
export const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));

const RED = new THREE.Color(0xe0322e), WHITE = new THREE.Color(0xfff8e4);
const LINE = inkLine(marks(SOLID), true), OUTLINE = inkHalo(0xe0322e, 4.9);
const GHOST = inkGhost(0xe0322e, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilFuncMask: SOLID | PERSON | HIDDEN, stencilWriteMask: HIDDEN, stencilZPass: THREE.InvertStencilOp }, 0.1);

/** Follows a number like something on a spring: late at first, and then a little too far. */
export class Springy {
  private speed = 0;
  constructor(public at = 0, private readonly stiff = 130, private readonly damp = 9) {}
  to(goal: number, seconds: number) { for (let left = Math.min(seconds, 0.1); left > 0; left -= 0.016) { const s = Math.min(left, 0.016); this.speed += ((goal - this.at) * this.stiff - this.speed * this.damp) * s; this.at += this.speed * s; } return this.at; }
}

/** Joins one move to the next. When `key` changes, all numbers go on from where they are, as fast as they were going, and meet the new move soon after. */
export class Joined {
  private key = ''; private shown: number[] | null = null; private readonly pace: number[] = []; private readonly off: number[] = []; private readonly drift: number[] = [];
  /** `quick`: how soon they meet, about 3 / quick seconds. `angle`: which number is an angle, for which a whole turn is nothing. */
  to(key: string, goal: readonly number[], seconds: number, quick: number, angle = -1): number[] {
    const { off, drift, pace, shown } = this;
    if (!shown) { this.key = key; for (let i = 0; i < goal.length; i++) off[i] = drift[i] = pace[i] = 0; return this.shown = [...goal]; }
    if (key !== this.key) {
      this.key = key;
      goal.forEach((g, i) => { const d = shown[i]! - g; off[i] = i === angle ? Math.atan2(Math.sin(d), Math.cos(d)) : d; drift[i] = Math.max(-6, Math.min(6, pace[i]!)); });
    }
    const fade = Math.exp(-quick * seconds);
    return this.shown = goal.map((g, i) => {
      const c = drift[i]! + quick * off[i]!;
      off[i] = (off[i]! + c * seconds) * fade; drift[i] = (drift[i]! - quick * c * seconds) * fade;
      const at = g + off[i]!; if (seconds > 0.001) pace[i] = i === angle ? 0 : (at - shown[i]!) / seconds;
      return at;
    });
  }
}

export abstract class BossFigure {
  /** Put it where the boss is. */
  readonly group = new THREE.Group();
  /** Everything that moves with the body. */
  protected readonly whole = new THREE.Group();
  private readonly red: THREE.Mesh[] = []; private readonly flashes: THREE.Mesh[] = [];
  private readonly flash = inkFlash(0xfff8e4);
  private since = 1e9; private strong = 0; private bright = 0;
  protected readonly joined = new Joined();
  /** How much a blow still shakes it. */
  protected jolt = 0; protected time = 0; protected stride = 0; protected going = 0;
  /** How fast it turns, softened: more than 0 to its left. And how high it is in the air, from 0 to 1 and back, and how much of the way is behind it. */
  protected turning = 0; protected high = 0; protected flown = 0;
  private looked = 0;
  constructor() { this.group.add(this.whole); }

  protected joint(to: THREE.Object3D, at: P = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...at); to.add(g); return g; }
  protected add(to: THREE.Object3D, shape: THREE.BufferGeometry, bright = false) {
    const all = new THREE.Group();
    if (bright) { const b = new Batch(shape, true, LINE); b.place([new THREE.Matrix4()]); all.add(b.group); }
    else {
      for (const [paint, order] of [[fill, 0], [LINE, 0], [shadow, 0], [GHOST, 1], [OUTLINE, 2]] as const) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.frustumCulled = false; all.add(m); if (order) this.red.push(m); }
      const white = new THREE.Mesh(shape, this.flash); white.renderOrder = 3; white.frustumCulled = false; white.visible = false; all.add(white); this.flashes.push(white);
    }
    to.add(all);
    return all;
  }
  /** Draws all of its parts at once. Call it when they are all there. */
  fuse() { fuse(this.group); return this; }
  /** Without any red: asleep, or beaten. */
  protected calm(on: boolean) { for (const m of this.red) m.visible = !on; }
  /** A blow landed. strong: 1 for most. bright: how white it gets. */
  hurt(strong: number, bright: number) { this.jolt = this.strong = strong; this.bright = bright; this.since = 0; }
  /** Goes on while the picture holds still. */
  shine(ms: number) {
    this.since += ms;
    const white = Math.max(0, 1 - (this.since / (150 + 60 * this.strong)) ** 3) * this.bright;
    this.flash.uniforms.uFlash!.value = white;
    for (const m of this.flashes) m.visible = white > 0.01;
    OUTLINE.uniforms.uColor!.value.copy(RED).lerp(WHITE, white);
  }
  pose(act: string, age: number, moved: number, seconds: number, more: Record<string, unknown>) {
    this.time += seconds; this.stride += moved * 2.6;
    if (seconds > 0) this.going += (Math.min(1, moved / seconds / 1.1) - this.going) * Math.min(1, seconds * 8);
    this.jolt *= Math.exp(-seconds * 8);
    const turn = this.group.rotation.y - this.looked; this.looked = this.group.rotation.y;
    if (seconds > 0) this.turning += (Math.max(-4, Math.min(4, Math.atan2(Math.sin(turn), Math.cos(turn)) / seconds)) - this.turning) * Math.min(1, seconds * 7);
    const air = more.air as [number, number] | null | undefined;
    this.flown = air ? Math.min(1, Math.max(0, (age - air[0]) / (air[1] - air[0]))) : 0; this.high = 4 * this.flown * (1 - this.flown);
    this.move(act, age, seconds, more);
  }
  protected abstract move(act: string, age: number, seconds: number, more: Record<string, unknown>): void;
}
