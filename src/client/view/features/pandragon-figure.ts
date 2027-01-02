// The Pandragon, half dragon and half red panda. Its body is one long shape that bends along a curve, from the neck to the tip of its tail, and its head, paws, wings and
// flowers sit on that curve. A pose says where the curve runs and where its paws are, and it goes from one pose to the next.
import * as THREE from 'three';
import { slump, type Crown } from './boss-stunned';
import { GUARD } from '../../../rules/features/bosses/alike';
import { PANDA } from '../../../rules/features/bosses/pandragon';
import { bend } from '../limb';
import { BossFigure, lerp, over, Springy, type P } from './boss-figure';
import type { Core } from './cores';
import { fuse } from '../fused';
import { join, put } from '../shapes';
import { Heavy, Paws, Trail, type Stand } from './pandragon-life';
import { TailPower } from './tail-power';
import { bodyShapes, CHEEK_AT, cheekShapes, EAR_AT, earShapes, eyeShapes, flower, headParts, LIMB, LONG, muzzle, MUZZLE_AT, paw, REACH, ROSE, ROSE_PALE, shin, thickAt, thigh, wing, wreath } from './pandragon-shapes';

/** So many spots from the front are its back, and the others its tail. */
const FRONT = 8, SPOT = new THREE.Vector3();
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
/** How many points a pose gives for the curve, and in how many steps the body bends along it. */
const POINTS = 18, STEPS = 52;
/** Where things are in the numbers of a pose. */
const HEAD = POINTS * 3, PAWS = HEAD + 6, PUFF = PAWS + 16, WING = PUFF + 1;
type Pose = readonly number[];
/** x, y, z, and how far it is tipped: 0 stands flat, -1.5 shows its pads to the front. */
type Paw = readonly [number, number, number, number];
interface Drawn { spine: readonly P[]; /** From the end of the neck, and how far it nods, turns and tilts. */ head: readonly [number, number, number, number, number, number]; /** Front left, front right, back left, back right. */ paws: readonly [Paw, Paw, Paw, Paw]; puff?: number; wing?: number }
function pose({ spine, head, paws, puff = 0, wing: spread = 0.35 }: Drawn): Pose {
  const c = new THREE.CatmullRomCurve3(spine.map(p => new THREE.Vector3(...p)), false, 'centripetal'); c.arcLengthDivisions = 400;
  return [...Array.from({ length: POINTS }, (_, i) => c.getPointAt(i / (POINTS - 1)).toArray()).flat(), ...head, ...paws.flat(), puff, spread];
}
const both = (x: number, y: number, z: number, tip: number): [Paw, Paw] => [[-x, y, z, tip], [x, y, z, tip]];
const coil = (turns: number, r0: number, r1: number, y0: number, y1: number, n: number, from: number): P[] => Array.from({ length: n }, (_, i) => { const q = i / (n - 1), a = from + q * turns * TAU, r = lerp(r0, r1, q ** 0.8); return [Math.sin(a) * r, lerp(y0, y1, q), Math.cos(a) * r]; });
/** Its curled body as a wheel around the middle, which is as high as it is wide. */
const BALL = 2.25;
const POSES = {
  asleep: pose({ spine: [[0, 3.5, 0.7], [0.1, 3.1, 0], [0.5, 2.7, -0.7], ...coil(1.72, 1.35, 3.1, 2.4, 0.95, 22, Math.PI * 0.95)], head: [0, 0.35, 1.05, 0.3, 0, 0.1], paws: [[-1.3, 2.2, 3.05, 0.45], [1.3, 2.2, 2.95, 0.45], ...both(0.9, 1.6, 1.2, 0)], wing: 0 }),
  prowls: pose({ spine: [[0, 3, 2.15], [0, 2.4, 1.5], [0, 2.15, 0.5], [0, 2.2, -0.7], [0, 2, -1.8], [0.1, 1.95, -2.9], [0.5, 2.6, -4.2], [1, 3.7, -5], [1.1, 5, -5.1], [0.7, 6.2, -4.6], [0.2, 6.9, -3.6], [-0.1, 6.9, -2.5]], head: [0, 0.6, 0.85, -0.12, 0, 0], paws: [...both(1.2, 0.78, 2.15, 0), ...both(1.2, 0.78, -1.5, 0)] }),
  /** Low in front, its bottom and its tail in the air. */
  stalks: pose({ spine: [[0, 2.2, 2.9], [0, 1.7, 2], [0, 1.55, 1], [0, 2, -0.3], [0, 2.6, -1.5], [0, 2.9, -2.5], [0, 3.8, -3.4], [0.1, 5, -3.9], [0.2, 6.2, -3.8], [0.2, 7.1, -3.1], [0, 7.5, -2.1]], head: [0, 0.35, 0.95, -0.1, 0, 0], paws: [...both(1.55, 0.78, 3.2, 0), ...both(1.4, 0.78, -1.7, 0)], puff: 0.1, wing: 0.1 }),
  stands: pose({ spine: [[0, 5.7, 0.3], [0, 4.8, 0.1], [0, 3.6, 0.05], [0, 2.4, -0.05], [0.1, 1.6, -0.9], [-0.9, 1.2, -2.3], [-2.8, 1.1, -2.9], [-4.2, 1.1, -1.7], [-4.4, 1.1, 0], [-4.2, 1.4, 1.5], [-4.6, 2.2, 2.6]], head: [0, 1.05, 0.4, -0.08, 0, -0.06], paws: [...both(2.35, 3.6, 1.7, -0.6), ...both(1.5, 0.8, 1.2, 0)], puff: 0.6 }),
  looms: pose({ spine: [[0, 6.1, 0.1], [0, 5.1, -0.1], [0, 3.8, -0.05], [0, 2.5, -0.05], [0.1, 1.6, -0.9], [-0.9, 1.2, -2.3], [-2.8, 1.1, -2.9], [-4.2, 1.1, -1.7], [-4.4, 1.1, 0], [-4.2, 1.4, 1.5], [-4.6, 2.2, 2.6]], head: [0, 1.05, 0.3, -0.12, 0, 0], paws: [...both(2.9, 7.9, 0.9, -1.5), ...both(1.5, 0.8, 1.2, 0)], puff: 0.62, wing: 1 }),
  slams: pose({ spine: [[0, 3.6, 2.6], [0, 3.4, 1.4], [0, 3, 0.3], [0, 2.3, -0.6], [0, 1.7, -1.6], [-0.6, 1.4, -2.9], [-2, 1.6, -3.9], [-3.6, 2.3, -4], [-4.6, 3.3, -3], [-4.9, 4.2, -1.8], [-4.8, 4.8, -0.6]], head: [0, 0.45, 1, 0.2, 0, 0], paws: [...both(1.6, 0.75, 3.7, 0.1), ...both(1.6, 0.8, 0.2, 0)], puff: 0.45, wing: 1 }),
  // Its tail lies on the same side as when it stands, or it would sweep through its feet on the way.
  /** All four paws planted wide, its chest up: how it blows. */
  braces: pose({ spine: [[0, 3.5, 1.7], [0, 2.95, 1.25], [0, 2.45, 0.4], [0, 2.2, -0.7], [0, 1.95, -1.8], [0.1, 1.9, -2.9], [0.5, 2.5, -4.1], [1, 3.6, -4.9], [1.1, 4.9, -5], [0.7, 6.1, -4.5], [0.2, 6.8, -3.5], [-0.1, 6.8, -2.4]], head: [0, 0.75, 0.8, -0.1, 0, 0], paws: [...both(1.45, 0.78, 2.2, 0), ...both(1.45, 0.78, -1.5, 0)], puff: 0.3 }),
  sits: pose({ spine: [[0, 4.6, 0.5], [0, 3.8, 0.2], [0, 2.8, 0], [0, 1.8, -0.2], [-0.2, 1.3, -1.2], [-1.4, 1.15, -2.3], [-3, 1.1, -2], [-3.9, 1.1, -0.7], [-3.8, 1.1, 0.8], [-2.9, 1.1, 2.1], [-2.2, 1.5, 3]], head: [0, 1.05, 0.55, -0.25, 0, 0], paws: [...both(1.0, 2.5, 1.7, -0.9), ...both(1.7, 0.95, 1.9, -1.2)], puff: 0.75 }),
  sulks: pose({ spine: [[0, 1.25, 2.6], [0, 1.15, 1.5], [0, 1.15, 0.2], [0, 1.2, -1.2], [0.2, 1.15, -2.4], [1.2, 1, -3.5], [2.8, 0.95, -3.7], [4, 0.95, -2.7], [4.3, 0.95, -1.2], [3.9, 0.95, 0.2], [3.2, 0.95, 1]], head: [0, 0.2, 1, 0.22, 0, 0.16], paws: [...both(2.2, 0.7, 2.9, 0), ...both(2, 0.7, -2.5, 0)], puff: 0.2, wing: 0 }),
  leaps: pose({ spine: [[0, 2.6, 2.6], [0, 2.1, 1.6], [0, 1.9, 0.3], [0, 2, -1.1], [0, 2.4, -2.3], [0, 2.9, -3.5], [0.4, 3.7, -4.6], [0.9, 4.8, -5.3], [0.9, 6, -5.5], [0.4, 7, -5], [0, 7.5, -4]], head: [0, 0.5, 0.95, 0.35, 0, 0], paws: [...both(3, 2.5, 2.3, -0.5), ...both(2.7, 2.3, -2.6, -0.4)], puff: 0.5, wing: 1 }),
  ball: pose({ spine: [[0, BALL + 0.95, 0.3], [0, BALL + 0.7, -0.75], ...Array.from({ length: 15 }, (_, i): P => { const a = -2.2 - i / 14 * TAU * 1.55, r = 1.15 + Math.min(1, i / 3) * 0.25; return [lerp(-0.6, 0.6, i / 14), BALL + Math.cos(a) * r, Math.sin(a) * r]; })], head: [0, 0.1, 0.55, 0.9, 0, 0], paws: [...both(0.8, BALL + 0.2, 1.3, 0.5), ...both(0.9, BALL - 0.9, 0.9, 0)], puff: 0.3, wing: 0 }),
  flies: pose({ spine: [[0, 4.2, 2.6], [0, 5, 1.7], [0, 5.5, 0.5], [0.1, 4.9, -0.7], [0.4, 4.1, -1.7], [0.3, 4.2, -3], [-0.6, 5.1, -4], [-1.8, 6, -4.2], [-3, 6, -3.4], [-3.8, 5.2, -2.3], [-4.3, 4.4, -1.1]], head: [0, -0.1, 1.05, 0.02, 0, 0], paws: [...both(1.5, 3.7, 2, 0.6), ...both(1.4, 2.9, -1.9, 0.7)], wing: 1 }),
  /** Along the ground, stretched out. */
  darts: pose({ spine: [[0, 1.7, 3.6], [0, 1.9, 2.4], [0, 2.2, 1], [0, 2.1, -0.5], [0, 1.8, -2], [0, 1.9, -3.5], [0.1, 2.3, -5], [0.1, 2.6, -6.5], [0, 2.5, -8], [0, 2.2, -9.5], [0, 2.1, -11]], head: [0, 0, 1.1, 0, 0, 0], paws: [...both(1.3, 1.4, 5, -0.2), ...both(1.1, 1.2, -4, 1.2)], wing: 0.7 }),
  /** Head back, ready to shoot forward. */
  cocks: pose({ spine: [[0, 5.4, 0.7], [0, 5.9, -0.4], [0, 5.3, -1.4], [0, 4.1, -1.4], [0, 3.2, -0.6], [0.3, 2.9, 0.4 - 1.6], [0, 3.6, -2.9], [-1, 4.7, -3.6], [-2.4, 5.4, -3.6], [-3.6, 5.2, -2.8], [-4.4, 4.6, -1.7]], head: [0, -0.1, 1, 0.1, 0, 0], paws: [...both(1.5, 3.9, 1, 0.3), ...both(1.4, 2, -0.6, 0.5)], wing: 1 }),
  /** Upright and spiraling into the sky, all its flowers open. */
  blooms: pose({ spine: [[0, 6.4, 0.4], [0, 5.7, -0.5], [0.5, 5, -1.1], [1.3, 4.4, -0.7], [1.4, 3.9, 0.4], [0.5, 3.4, 1.3], [-0.8, 3, 1.1], [-1.5, 2.6, 0], [-1, 2.2, -1.3], [0.4, 1.9, -1.8], [1.7, 1.7, -1.1], [2.1, 1.5, 0.3], [1.5, 1.2, 1.6], [0.2, 1, 2.2]], head: [0, 0.7, 0.75, -0.2, 0, 0], paws: [...both(2.4, 6.6, 1.1, -1.4), ...both(1.6, 3.2, 1.6, -0.6)], wing: 1 }),
};
const mixed = (a: Pose, b: Pose, t: number): number[] => a.map((v, i) => lerp(v, b[i]!, t));
/** Which way each piece of its back runs as seen from the side, counted on so that a whole coil is more than a turn, and how long each is. */
const sided = (p: Pose) => { let was = Math.PI; return Array.from({ length: POINTS - 1 }, (_, i) => { const y = p[i * 3 + 4]! - p[i * 3 + 1]!, z = p[i * 3 + 5]! - p[i * 3 + 2]!, a = Math.atan2(y, z), d = Math.atan2(Math.sin(a - was), Math.cos(a - was)); was += d; return [was, Math.hypot(y, z)] as const; }); };
const SIDED = { prowls: sided(POSES.prowls), ball: sided(POSES.ball) };
/** From walking to a ball and back. Its back rolls up piece by piece, as a real one does: straight from pose to pose each spot would go right through its belly. rolled: how far that is, from 0 to 1, at each part of it, 0 its neck and 1 the tip of its tail. */
function rolledUp(rolled: (part: number) => number): number[] {
  const a = POSES.prowls, b = POSES.ball, to = mixed(a, b, rolled(0.1)), hips = 5, held = [1, 2].map(n => lerp(a[hips * 3 + n]!, b[hips * 3 + n]!, rolled(hips / 17)));
  for (let i = 0; i < POINTS; i++) {
    const k = rolled(i / (POINTS - 1)); to[i * 3] = lerp(a[i * 3]!, b[i * 3]!, k); if (!i) continue;
    const [from, far] = SIDED.prowls[i - 1]!, [goal, near] = SIDED.ball[i - 1]!, way = lerp(from, goal, k), long = lerp(far, near, k);
    to[i * 3 + 1] = to[i * 3 - 2]! + Math.sin(way) * long; to[i * 3 + 2] = to[i * 3 - 1]! + Math.cos(way) * long;
  }
  const up = held[0]! - to[hips * 3 + 1]!, ahead = held[1]! - to[hips * 3 + 2]!; for (let i = 0; i < POINTS; i++) { to[i * 3 + 1] = Math.max(0.85, to[i * 3 + 1]! + up); to[i * 3 + 2]! += ahead; }
  for (let i = 0; i < 16; i++) to[PAWS + i] = lerp(a[PAWS + i]!, b[PAWS + i]!, rolled(i < 8 ? 0.15 : 0.4));
  return to;
}
/** Where along its back the big flowers of the last stage open, left and right of its spikes in turn. */
const BLOOMS = [0.22, 0.25, 0.345, 0.375, 0.47, 0.5];
/** From where on its body its legs grow: the front ones and the back ones. */
const ROOTS = [0.1, 0.37];

export class PandragonFigure extends BossFigure {
  /** Turns around the middle of the curled body, for rolling. */
  private readonly wheel = this.joint(this.whole, [0, BALL, 0]); private readonly inside = this.joint(this.wheel, [0, -BALL, 0]);
  private readonly head = this.joint(this.inside); private readonly mane: THREE.Object3D; private readonly ears: THREE.Object3D[];
  private readonly faces: Record<'open' | 'cross' | 'sleepy' | 'shut', THREE.Object3D>; private readonly muzzle: Record<'all' | 'smile' | 'round', THREE.Object3D>; private readonly cheeks: THREE.Object3D[]; private gape = 0; private puffed = 0; private readonly wreath: THREE.Object3D;
  private readonly legs = [0, 1, 2, 3].map(() => ({ upper: this.joint(this.inside), lower: this.joint(this.inside), paw: this.joint(this.inside) }));
  private readonly wings = [0, 1].map(() => this.joint(this.inside)); private readonly flowers: THREE.Object3D[];
  private readonly chest = this.joint(this.inside);
  /** The light in its tail. */
  private power: TailPower | null = null; private readonly along: Float32Array; private full = 0; private strong = 0;
  /** The body: the corners as if it were straight, and the shape that is bent. */
  private readonly body: THREE.BufferGeometry; /** s: how far along it each corner is. bone, part: between which two spots of the curve, and how near to the second. round: how much its belly's roundness moves it. */
  private readonly rest: { at: Float32Array; normal: Float32Array; out: Float32Array; bone: Uint16Array; part: Float64Array; round: Float64Array };
  /** Each spot of the curve as plain numbers: to its side, up, along, and where it is. */
  private readonly bones = new Float64Array(STEPS * 12); private readonly between = new Float64Array(12);
  private readonly spots = Array.from({ length: STEPS }, () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), u: new THREE.Vector3(), s: new THREE.Vector3() }));
  private readonly curve = new THREE.CatmullRomCurve3(Array.from({ length: POINTS }, () => new THREE.Vector3()));
  /** How it gets to where its pose has it, see pandragon-life.ts. */
  private readonly steps = new Paws(); private readonly trail = new Trail(); private readonly back = new Heavy(3.4, 0.62, 1); private readonly nods = new Heavy(3, 0.55, 0.55); private readonly opensWings = new Heavy(2.6, 0.45, 0.6);
  private readonly sway = new Springy(0, 90, 15); private readonly rises = [new Springy(0, 140, 17), new Springy(0, 140, 17)]; /** How far a landing presses it down. */ private readonly press = new Springy(0, 150, 11);
  private readonly flaps = [new Springy(0, 150, 9), new Springy(0, 125, 8)]; private readonly folds = [new Springy(0, 130, 8), new Springy(0, 150, 9)]; private readonly locks = [new Springy(0, 110, 8), new Springy(0, 110, 8)];
  private readonly headWas = new THREE.Vector3(); private headTurned = [0, 0]; private fell = 0; private air = false; /** How much of that shows: nothing while it is a ball. */ private loose = 1; private heldUp = [0, 0];
  private readonly flick = new Springy(0, 90, 7); private blooming = 0; private droop = 0; private spun = 0; /** Where it was in the last picture, and in the middle how far in front of that. */ private readonly was = new THREE.Vector3(); private pressed = 0; private yaw = 0; private stage = 1;
  constructor() {
    super();
    this.body = join(bodyShapes()); this.body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 16);
    const copy = (name: string) => Float32Array.from(this.body.getAttribute(name).array), at = copy('position'), s = new Float32Array(at.length / 3);
    for (let i = 0; i < s.length; i++) { s[i] = Math.min(1, Math.max(0, at[i * 3 + 2]! / LONG)); at[i * 3 + 2]! -= s[i]! * LONG; }
    this.along = s; this.rest = { at, normal: copy('normal'), out: copy('aOut'), bone: Uint16Array.from(s, v => Math.min(STEPS - 2, Math.floor(v * (STEPS - 1)))), part: Float64Array.from(s, v => v * (STEPS - 1) - Math.min(STEPS - 2, Math.floor(v * (STEPS - 1)))), round: Float64Array.from(s, v => Math.exp(-(((v - 0.2) / 0.15) ** 2))) };
    for (const name of ['position', 'normal', 'aOut']) (this.body.getAttribute(name) as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.add(this.inside, this.body);
    const big = this.joint(this.head), [skull, mane] = headParts(); big.scale.setScalar(1.24);
    this.add(big, join(skull)); this.mane = this.joint(big); this.add(this.mane, join(mane));
    this.ears = [-1, 1].map(side => { const j = this.joint(big, [side * EAR_AT[0], EAR_AT[1], EAR_AT[2]]); this.add(j, join(earShapes(side))); return j; });
    const face = (mood: 'open' | 'cross' | 'sleepy' | 'shut') => { const j = this.joint(big); this.add(j, join(eyeShapes(mood))); return j; };
    this.faces = { open: face('open'), cross: face('cross'), sleepy: face('sleepy'), shut: face('shut') };
    const of = muzzle(), all = this.joint(big, [...MUZZLE_AT]), smile = this.joint(all), round = this.joint(all, [0, -0.07, 0.47]);
    this.add(all, of.skin); this.add(smile, of.smile); this.add(round, of.round); this.muzzle = { all, smile, round };
    this.cheeks = [-1, 1].map(s => { const j = this.joint(big, [s * CHEEK_AT[0], CHEEK_AT[1], CHEEK_AT[2]]); this.add(j, join(cheekShapes(s))); return j; });
    this.wreath = this.joint(big); this.add(this.wreath, join(wreath()));
    const limbs = [join(thigh()), join(shin()), join(paw(0.78, 0.78))] as const;
    for (const leg of this.legs) { this.add(leg.upper, limbs[0]); this.add(leg.lower, limbs[1]); this.add(leg.paw, limbs[2]); }
    this.wings.forEach((w, i) => this.add(w, join(wing(i ? 1 : -1).map(p => put(p, [0, 0, 0], [0, 0, 0], 1.45)))));
    const kinds = [join(flower([0, 0, 0], [0, 1, 0], 0.85, ROSE, ROSE_PALE)), join(flower([0, 0, 0], [0, 1, 0], 0.75, ROSE_PALE, 0xffffff))];
    this.flowers = BLOOMS.map((_, i) => { const j = this.joint(this.inside); this.add(j, kinds[i % 2]!); return j; });
  }
  get core(): Core { return { on: this.chest, at: [0, 0, 0], wide: 0.95 }; }
  get crown(): Crown { return { on: this.head, at: [0, 0.3, 0.3], up: 2.1, wide: 1.25 }; }
  /** Its body changes its shape all the time, so that is drawn by itself. */
  override fuse() { fuse(this.group, [this.body]); this.power = new TailPower(this.inside, this.body, this.along); return this; }
  /** How many of these points it hides from the camera, all in the world. from: the way to the camera, 1 long. */
  hides(points: readonly THREE.Vector3[], from: THREE.Vector3): number {
    const balls = this.spots.filter((_, i) => i % 3 === 0).map((f, i) => ({ at: this.inside.localToWorld(f.p.clone()), r: thickAt(i * 3 / (STEPS - 1)) * 1.1 }));
    balls.push({ at: this.head.localToWorld(new THREE.Vector3(0, 0.3, 0.5)), r: 1.9 }, ...this.legs.map(l => ({ at: l.paw.getWorldPosition(new THREE.Vector3()), r: 0.85 })));
    const way = new THREE.Vector3();
    return points.filter(p => balls.some(({ at, r }) => { way.subVectors(at, p); const far = way.dot(from); return far > 0 && way.lengthSq() - far * far < r * r; })).length;
  }
  /** Where the air leaves its mouth. */
  mouthAt() { return this.muzzle.round.getWorldPosition(new THREE.Vector3()); }
  /** Where the end of its tail is, for the air behind it. */
  tailAt(share = 1) { return this.inside.localToWorld(this.spots[Math.round((STEPS - 1) * share)]!.p.clone()); }

  /** Bends its body along the curve. puff: how round its belly is. */
  private bend(points: Pose, puff: number) {
    const { curve, spots, rest, body } = this;
    for (let i = 0; i < POINTS; i++) curve.points[i]!.set(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
    curve.arcLengthDivisions = 90; curve.updateArcLengths();
    for (let i = 0; i < STEPS; i++) {
      const f = spots[i]!, before = spots[i - 1]; curve.getPointAt(i / (STEPS - 1), f.p); curve.getTangentAt(i / (STEPS - 1), f.t);
      // Its back stays where it was a step before, and turns up again little by little.
      if (before) f.u.copy(before.u); else f.u.set(0, 1, f.t.y);
      f.u.y += 0.14 * (1 - Math.abs(f.t.y));
      f.u.addScaledVector(f.t, -f.u.dot(f.t)).normalize(); f.s.crossVectors(f.u, f.t);
    }
    const { bones } = this;
    spots.forEach(({ s: a, u, t, p }, i) => bones.set([a.x, a.y, a.z, u.x, u.y, u.z, t.x, t.y, t.z, p.x, p.y, p.z], i * 12));
    const [at, normal, out] = (['position', 'normal', 'aOut'] as const).map(name => { const a = body.getAttribute(name) as THREE.BufferAttribute; a.needsUpdate = true; return a.array as Float32Array; }) as [Float32Array, Float32Array, Float32Array];
    const { at: restAt, normal: restNormal, out: restOut, round, bone, part } = rest, m = this.between;
    // Corners that lie equally far along it share their place on the curve, which is most of the work.
    for (let i = 0, last = -1, share = -1; i < bone.length; i++) {
      const k = bone[i]!, q = part[i]!, j = i * 3;
      if (k !== last || q !== share) { last = k; share = q; for (let n = 0; n < 12; n++) { const a = bones[k * 12 + n]!; m[n] = a + (bones[k * 12 + 12 + n]! - a) * q; } }
      const sx = m[0]!, sy = m[1]!, sz = m[2]!, ux = m[3]!, uy = m[4]!, uz = m[5]!, tx = m[6]!, ty = m[7]!, tz = m[8]!, wide = 1 + puff * round[i]!;
      let x = restAt[j]! * wide, y = restAt[j + 1]! * wide, z = restAt[j + 2]!;
      at[j] = x * sx + y * ux + z * tx + m[9]!; at[j + 1] = x * sy + y * uy + z * ty + m[10]!; at[j + 2] = x * sz + y * uz + z * tz + m[11]!;
      x = restNormal[j]!; y = restNormal[j + 1]!; z = restNormal[j + 2]!;
      normal[j] = x * sx + y * ux + z * tx; normal[j + 1] = x * sy + y * uy + z * ty; normal[j + 2] = x * sz + y * uz + z * tz;
      x = restOut[j]!; y = restOut[j + 1]!; z = restOut[j + 2]!;
      out[j] = x * sx + y * ux + z * tx; out[j + 1] = x * sy + y * uy + z * ty; out[j + 2] = x * sz + y * uz + z * tz;
    }
  }
  /** wide: how far its small round mouth opens. puffed: how full its cheeks are of air, both from 0 to 1. */
  private opens(wide: number, puffed: number, seconds: number) {
    const k = this.gape += (wide - this.gape) * (1 - Math.exp(-seconds * 26)), c = this.puffed += (puffed - this.puffed) * (1 - Math.exp(-seconds * (puffed > this.puffed ? 13 : 24))), { all, smile, round } = this.muzzle;
    smile.visible = k < 0.12; round.visible = !smile.visible; round.scale.set(0.35 + 0.95 * k, 0.35 + 0.95 * k, 1); all.scale.set(1 - 0.12 * k, 1, 1 + 0.34 * k);
    this.cheeks.forEach((j, i) => { const s = i ? 1 : -1; j.scale.set(1 + 0.55 * c, 1 + 0.36 * c, 1 + 0.34 * c); j.position.set(s * (CHEEK_AT[0] + 0.1 * c), CHEEK_AT[1] - 0.14 * c, CHEEK_AT[2] + 0.06 * c); });
  }
  /** What its weight makes of a pose: paws that stand where they are until they take a step, a back and a head that come a little late and swing past, a tail that trails, and a body that gives when it lands. */
  private weighs(now: number[], act: string, seconds: number, spins: boolean, /** How closely its tail goes along. */ stiff: number) {
    const { group, whole } = this, turned = group.rotation.y, at: Stand = { x: group.position.x + Math.cos(turned) * whole.position.x + Math.sin(turned) * whole.position.z, y: whole.position.y, z: group.position.z - Math.sin(turned) * whole.position.x + Math.cos(turned) * whole.position.z, way: turned + this.yaw };
    const high = group.position.y + whole.position.y, flying = this.high > 0.02 || this.stage === 3 && act !== 'rears' && act !== 'rise' || act === 'rolls' && spins || (act === 'flops' || act === 'wiggles') && high > 0.3;
    // Its paws.
    const spots = [0, 1, 2, 3].map(i => [now[PAWS + i * 4]!, now[PAWS + i * 4 + 2]!] as const), stands = [0, 1, 2, 3].map(i => !flying && whole.position.y < 0.25 && now[PAWS + i * 4 + 1]! < 1.05);
    for (const i of [0, 1]) { const y = now[PAWS + i * 4 + 1]! + whole.position.y, fast = seconds > 0 ? (this.heldUp[i]! - y) / seconds : 0; if (stands[i] && y < 1.1 && fast > 3) this.press.speed += Math.min(6, fast * 0.4); this.heldUp[i] = y; }
    if (act === 'home' || act === 'beaten') stands.fill(false);
    this.steps.to(at, spots, stands, seconds).forEach(([x, z, up], i) => { const p = PAWS + i * 4; now[p] = x; now[p + 2] = z; now[p + 1]! += up; now[p + 3]! += 0.45 * up; });
    if (this.steps.landed) this.press.speed += 0.16 * this.steps.landed * this.going;
    // It comes down from a leap with all its weight.
    if (this.air && !flying) this.press.speed += Math.min(7, this.fell * 0.75); this.air = flying && this.high > 0.02; if (this.air) this.fell = 9;
    const give = this.press.to(0, seconds), [fl, fr, bl, br] = this.steps.up as [number, number, number, number], side = this.sway.to(0.2 * (fl - fr) + 0.16 * (bl - br), seconds), front = this.rises[0]!.to(0.2 * Math.max(fl, fr), seconds), rear = this.rises[1]!.to(0.16 * Math.max(bl, br), seconds);
    // Its back goes up over the leg that steps and its weight goes to the other side. Curled up it is one piece.
    const loose = this.loose = Math.max(0, Math.min(1, this.loose + seconds * (spins ? -10 : 5))), spine = this.back.to(now.slice(0, FRONT * 3), seconds), head = this.nods.to(now.slice(HEAD, HEAD + 6), seconds);
    if (loose > 0) {
      for (let i = 0; i < FRONT * 3; i++) now[i]! += (spine[i]! - now[i]!) * loose; for (let i = 0; i < 6; i++) now[HEAD + i]! += (head[i]! - now[HEAD + i]!) * loose;
      for (let i = 0; i < FRONT + 3; i++) { const k = Math.min(1, i / 7), fades = i < FRONT ? 1 : 1 - (i - FRONT + 1) / 4; now[i * 3]! += side * fades * loose; now[i * 3 + 1]! += (front * (1 - k) + rear * k - give * (0.75 - 0.25 * k)) * fades * loose; }
    }
    // With each step its tail swings to the other side, the end of it most.
    for (let i = FRONT; i < POINTS; i++) now[i * 3]! -= side * 4.5 * ((i - FRONT + 1) / (POINTS - FRONT)) ** 1.3 * loose;
    now[PUFF]! += Math.max(-0.1, give * 0.4);
    now[HEAD + 3]! += give * 0.35; now[WING] = this.opensWings.to([now[WING]!], seconds)[0]!;
    this.trail.to(at, now, FRONT, POINTS, seconds, !spins && act !== 'home', stiff);
  }
  /** What is soft on its head comes along late: its ears and its mane. */
  private trails(seconds: number) {
    const at = this.head.getWorldPosition(SPOT), was = this.headWas; if (seconds <= 0) return;
    const far = at.distanceTo(was), way = this.group.rotation.y + this.yaw + this.head.rotation.y, pace = (v: number, most: number) => Math.max(-most, Math.min(most, v / seconds)), dx = at.x - was.x, dz = at.z - was.z;
    const ahead = far > 3 ? 0 : pace(dx * Math.sin(way) + dz * Math.cos(way), 9), up = far > 3 ? 0 : pace(at.y - was.y, 9), aside = far > 3 ? 0 : pace(dx * Math.cos(way) - dz * Math.sin(way), 9), [nod, tilt] = this.headTurned as [number, number], nods = pace(this.head.rotation.x - nod, 8), tilts = pace(this.head.rotation.z - tilt, 8);
    was.copy(at); this.headTurned = [this.head.rotation.x, this.head.rotation.z];
    for (const i of [0, 1]) { this.flaps[i]!.to(-0.045 * ahead - 0.05 * nods, seconds); this.folds[i]!.to(0.05 * up + (i ? 1 : -1) * 0.03 * aside, seconds); }
    this.locks[0]!.to(-0.012 * ahead - 0.016 * nods + 0.006 * up, seconds); this.locks[1]!.to(0.012 * aside - 0.016 * tilts, seconds);
  }
  private spot(t: number) { return this.spots[Math.round(t * (STEPS - 1))]!; }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { time, going } = this;
    this.stage = Number(more.stage) || 1;
    // The stage counts from the moment at which it rears up, but it looks so only once it is up.
    const stage = this.stage, was = act === 'rears' && age < PANDA.rears.turns ? stage - 1 : stage, base = [POSES.prowls, POSES.stands, POSES.flies][stage - 1]!;
    const breath = Math.sin(time * 2.1), blown = (t: number, wide: number) => Math.exp(-(((age - t) / wide) ** 2));
    let to: number[], quick = 9, mouth = 0, cheeks = 0, mood: 'open' | 'cross' | 'sleepy' | 'shut' = 'cross', turn = 0, /** How much its tail cracks like a whip, which its pose draws by itself. */ cracks = 0, lift = 0, on = 0, tilt = 0, /** How much it is pressed flat. */ flat = 0, shakes = 0, spins = false, sways = 1, /** How far its wings are folded away, where they would go through its head. */ folds = 0, /** How much power is in its tail, and how bright that is. */ charge = 0, glows = 0;
    const paw = (i: number, x: number, y: number, z: number, tip = 0) => { const at = PAWS + i * 4; to[at]! += x; to[at + 1]! += y; to[at + 2]! += z; to[at + 3]! += tip; };
    const nod = (by: number, side = 0) => { to[HEAD + 3]! += by; to[HEAD + 4]! += side; };
    /** Leans the front of its body, the neck most. */
    const lean = (x: number, y: number, z: number, far = 6) => { for (let i = 0; i < far; i++) { const k = (1 - i / far) ** 1.4; to[i * 3]! += x * k; to[i * 3 + 1]! += y * k; to[i * 3 + 2]! += z * k; } };
    /** Bends its tail anew from where it grows, each piece by how far to the side and how high it points. much: how much of that shows. */
    const tails = (much: number, way: (k: number, high: number, long: number) => readonly [number, number]) => {
      const rests = [...to], long = Math.hypot(to[27]! - to[24]!, to[28]! - to[25]!, to[29]! - to[26]!) * 1.05;
      for (let i = 9; i < POINTS; i++) {
        const at = i * 3, before = at - 3, [side, up] = way((i - 8) / (POINTS - 9), rests[before + 1]!, long), flat = Math.cos(up) * long;
        rests[at] = rests[before]! - Math.sin(side) * flat; rests[at + 1] = rests[before + 1]! + Math.sin(up) * long; rests[at + 2] = rests[before + 2]! - Math.cos(side) * flat;
      }
      for (let i = 27; i < HEAD; i++) to[i] = lerp(to[i]!, rests[i]!, much);
      cracks = much; sways = 1 - much;
    };
    /** How steep a piece has to point to get to this height. */
    const towards = (wanted: number, high: number, long: number, most = 1.1) => Math.max(-most, Math.min(most, Math.asin(Math.max(-1, Math.min(1, (wanted - high) / long)))));
    /** Its tail, always from the same side: it crouches, turns its whole body away, and holds its tail high up on that side, trembling. Then the tail drops, its hips go first, and the tail sweeps after them, flat over the ground and far past. */
    const whip = (at: number, from: number) => {
      const winds = over(age, from, from + 0.6), back = 1 - over(age, at + 0.42, at + 0.85), shows = winds * back; if (!shows) return;
      // Once it is wound up it goes on, further and further, like a bow that is drawn.
      const pull = over(age, from + 0.3, at - 0.36), drops = over(age, at - 0.42, at - 0.18), hips = over(age, at - 0.3, at - 0.01), past = over(age, at + 0.05, at + 0.3);
      turn += shows * lerp(0.9 + 0.4 * pull, -0.95, hips); nod((0.12 + 0.1 * pull * (1 - hips)) * shows, shows * lerp(0.6 + 0.2 * pull, -0.4, hips)); lean(shows * lerp(-0.5 - 0.5 * pull, 0.7, hips), (-0.75 - 0.3 * pull * (1 - hips)) * shows - 0.25 * shows * drops * (1 - past), (0.3 - 0.5 * pull * (1 - hips)) * shows); shakes = Math.max(shakes, (0.02 + 0.03 * pull) * winds * (1 - drops)); mood = age < at - 0.3 ? 'open' : 'cross'; cheeks = Math.max(cheeks, (0.4 + 0.5 * pull) * winds * (1 - drops));
      // Its whole body bends away from the tail, and the other way as it lets go.
      for (let i = 1; i < 12; i++) to[i * 3]! += Math.sin(i / 12 * Math.PI) * shows * lerp(0.5 + 0.9 * pull, -0.75 * (1 - past), hips);
      charge = Math.max(charge, over(age, from + 0.1, at - 0.4)); glows = Math.max(glows, winds * (1 - over(age, at, at + 0.28)));
      tails(shows, (k, high, long) => {
        const q = over(age, at - 0.25 + 0.11 * k, at + 0.05 + 0.13 * k), side = lerp(0.75 + 0.35 * k + pull * (0.15 + 1.25 * k), -0.9 - 0.8 * k, q);
        return [side, towards(lerp(lerp(3.2 + (5.2 - 1.6 * pull) * k, 0.75 + 0.15 * k, drops), 1 + 2.6 * k, past * 0.8), high, long)];
      });
    };
    switch (act) {
      case 'home': to = [...POSES.asleep]; mood = 'sleepy'; sways = 0.15; to[PUFF] = 0.05 + breath * 0.05; nod(breath * 0.03); break;
      // It goes back to sleep.
      case 'beaten': to = mixed(POSES.sulks, POSES.asleep, over(age, 1.5, 2.8)); quick = 6; mood = age > 0.5 ? 'sleepy' : 'open'; mouth = age > 0.9 && age < 1.6 ? 0.5 : 0; sways = 0.15; to[PUFF]! += breath * 0.05; break;
      case 'rise': { const up = over(age, 0.7, 1.5); to = mixed(POSES.asleep, base, up); quick = 12; mood = age < 0.45 ? 'sleepy' : 'cross'; mouth = age > 0.9 ? 0.8 : 0; folds = over(age, 0.5, 0.75) * (1 - over(age, 1.55, 1.85)); nod(-0.5 * blown(1.25, 0.4)); shakes = age > 1 ? 0.03 : 0; break; }
      case 'rears': {
        const up = over(age, 0.55, PANDA.rears.turns + 0.1), from = was === 1 ? POSES.prowls : POSES.stands;
        to = mixed(mixed(from, POSES.ball, over(age, 0, 0.5) * (was === 1 ? 0.35 : 1)), stage === 2 ? POSES.looms : POSES.blooms, up); quick = 14; cheeks = over(age, 0.3, 0.75) * (1 - over(age, 0.8, 0.95)); mouth = age > 0.8 && age < 2 ? 1 : 0; mood = age < 0.75 ? 'shut' : 'cross'; shakes = up * 0.05;
        folds = over(age, 0.4, 0.6) * (1 - over(age, PANDA.rears.turns + 0.2, PANDA.rears.turns + 0.45));
        if (age > PANDA.rears.lasts - 0.5) to = mixed(to, base, over(age, PANDA.rears.lasts - 0.5, PANDA.rears.lasts));
        break;
      }
      case 'bats': {
        to = [...POSES.prowls]; quick = 26; const { lands } = PANDA.bats;
        for (const n of [0, 1]) { const at = lands[n]!, i = n, s = n ? 1 : -1, up = over(age, at - 0.6, at - 0.16) * (1 - over(age, at - 0.1, at)), down = over(age, at - 0.12, at + 0.02) * (1 - over(age, at + 0.12, at + 0.4)); paw(i, s * (1.5 * up - 1.9 * down), 3.4 * up + 0.5 * down, 0.4 * up + 2.4 * down, -1.1 * up); lean(s * (0.5 * up - 0.5 * down), 0.5 * up - 0.5 * down, -0.4 * up + 0.7 * down); turn += s * (0.32 * up - 0.4 * down); }
        whip(lands[2]!, lands[1]! + 0.25);
        break;
      }
      case 'swipes': {
        to = [...POSES.stands]; quick = 24; const { lands } = PANDA.swipes;
        // Arms wide, and clap: its whole front goes along.
        { const at = lands[0]!, wide = over(age, 0.05, at - 0.3) * (1 - over(age, at - 0.11, at)), shut = over(age, at - 0.11, at) * (1 - over(age, at + 0.2, at + 0.5)); for (const i of [0, 1]) paw(i, (i ? 1 : -1) * (2.2 * wide - 1.75 * shut), 2.1 * wide + 0.5 * shut, -1.2 * wide + 2.6 * shut, -0.7 * wide + 0.1 * shut); lean(0, 0.5 * wide - 0.5 * shut, -0.9 * wide + 1.3 * shut); nod(-0.18 * wide + 0.15 * shut); to[PUFF]! += 0.15 * wide; if (shut > 0.5) mood = 'shut'; }
        // It draws in its belly and holds its breath, and out it comes, with a hop.
        { const at = lands[1]!, holds = over(age, at - 0.55, at - 0.2) * (1 - over(age, at - 0.13, at)), out = over(age, at - 0.13, at) * (1 - over(age, at + 0.2, at + 0.5)); for (const i of [0, 1]) paw(i, (i ? 1 : -1) * (0.3 * holds + 1.2 * out), 0.8 * holds + 1.6 * out, 0.6 * holds - 2.2 * out, -0.4 * holds); lean(0, -0.5 * holds + 0.1 * out, 1 * holds - 1.1 * out); for (let i = 2; i < 7; i++) to[i * 3 + 2]! += Math.sin((i - 1) / 6 * Math.PI) * (1.5 * out - 0.8 * holds); to[PUFF]! += 0.7 * out - 0.3 * holds; nod(0.2 * holds - 0.3 * out); cheeks = holds; lift = 0.6 * blown(at - 0.05, 0.1); }
        const at = lands[2]!; if (age > lands[1]! + 0.45) { to = mixed(to, POSES.looms, over(age, lands[1]! + 0.45, at - 0.5)); to = mixed(to, POSES.slams, over(age, at - 0.16, at)); if (age > at + 0.35) to = mixed(to, POSES.stands, over(age, at + 0.35, at + 0.85)); }
        cheeks = Math.max(cheeks, over(age, at - 0.9, at - 0.4) * (1 - over(age, at - 0.1, at))); mouth = age > at - 0.1 && age < at + 0.3 ? 0.9 : 0; break;
      }
      case 'lunges': {
        // Three quick puffs: it leans back with full cheeks, and each time its head comes forward and the air is out.
        const { lands } = PANDA.lunges; quick = 26; to = [...POSES.flies]; const blows = over(age, 0, 0.3) * (1 - over(age, lands[2]! + 0.25, lands[2]! + 0.5)); nod(0.26 * blows);
        for (const n of [0, 1, 2]) { const at = lands[n]!, full = over(age, n ? at - 0.28 : 0.1, at - 0.06) * (1 - over(age, at - 0.05, at + 0.03)), out = over(age, at - 0.07, at) * (1 - over(age, at + 0.06, at + 0.24)); cheeks = Math.max(cheeks, full); mouth = Math.max(mouth, out); lean(0, 0.35 * full - 0.75 * out, -0.7 * full + 1.3 * out); nod(-0.2 * full + 0.12 * out); to[PUFF]! += 0.2 * full; }
// It comes down on its paws for its tail, and goes up again after it.
        const at = lands[3]!; to = mixed(to, POSES.prowls, over(age, lands[2]! + 0.2, lands[2]! + 0.6) * (1 - over(age, at + 0.4, at + 0.85))); whip(at, lands[2]! + 0.35);
        break;
      }
      case 'slaps': {
        // Its tail goes straight up and over its back, and holds there. Then its bottom hops, and the tail comes down flat, its tip last.
        const { lands: at, ends } = PANDA.slaps, up = over(age, 0.1, at - 0.5), back = 1 - over(age, at + 0.45, at + ends), shows = up * back, hop = over(age, at - 0.36, at - 0.18) * (1 - over(age, at - 0.12, at)), hit = over(age, at - 0.1, at), pull = over(age, 0.35, at - 0.36);
        charge = over(age, 0.1, at - 0.4); glows = over(age, 0.05, 0.4) * (1 - over(age, at + 0.05, at + 0.35)); to = mixed(base, POSES.prowls, over(age, 0, 0.35) * back); quick = 26; mood = age < at - 0.25 ? 'open' : 'cross'; cheeks = up * (1 - hit); shakes = 0.035 * over(age, 0.5, at - 0.5) * (1 - hop) * (1 - hit);
        lean(0, (-1.1 - 0.25 * pull) * shows * (1 - hit) + 0.5 * hit * back, 0.5 * shows); nod(-0.1 * shows, 0.55 * up * (1 - hit)); for (let i = 4; i < 9; i++) to[i * 3 + 1]! += ((0.95 + 0.22 * pull) * up * (1 - hit) + 0.5 * hop - 0.35 * hit * back) * (i - 3) / 5; lift = 0.5 * hop;
        tails(shows, (k, high, long) => { const q = over(age, at - 0.17 + 0.09 * k, at - 0.02 + 0.05 * k), bounce = 0.5 * k * blown(at + 0.17, 0.08); return [0, lerp(1.3 + 0.55 * k + pull * (0.1 + 0.95 * k), towards(0.8, high, long, 1.35) + bounce, q)]; });
        break;
      }
      case 'wiggles': {
        // Its bottom goes from side to side, faster and faster. Then it holds still for a moment, and that is when it jumps.
        const { aims, flies, ends } = PANDA.wiggles, down = over(age, 0, 0.3), lands = aims + flies, set = over(age, aims - 0.2, aims - 0.1), wags = down * (1 - set) * Math.sin(age * (11 + 5 * age)); quick = 22; mood = 'open';
        to = mixed(POSES.prowls, POSES.stalks, down); for (let i = 4; i < POINTS; i++) to[i * 3]! += wags * (i < 9 ? 0.42 * Math.min(1, (i - 3) / 3) : -0.5 * (i - 8) / 5); lean(0, -0.25 * set, -0.35 * set, 8);
        if (age > aims) to = mixed(to, POSES.leaps, over(age, aims, aims + 0.12));
        if (age > lands - 0.14) { to = mixed(to, POSES.slams, over(age, lands - 0.14, lands)); mood = 'cross'; }
        if (age > lands + 0.25) to = mixed(to, POSES.prowls, over(age, lands + 0.25, lands + ends));
        tilt = -0.3 * blown(aims + 0.1, 0.1) + 0.2 * blown(lands - 0.1, 0.12); break;
      }
      case 'rolls': {
        const { aims, runs, every, times, ends } = PANDA.rolls, last = (times - 1) * every + aims + runs, n = Math.min(times - 1, Math.floor(age / every)), t = age - n * every, stops = aims + runs;
        // It draws back, tucks its head in with a hop, and its back and tail roll up after it. Out of the last one it unrolls while it still turns: its head comes up first, its front paws catch it, and its tail swings out last.
        const stopped = age - last, draws = over(age, 0, 0.2) * (1 - over(age, 0.24, 0.44)), lands = over(stopped, 0, 0.13) * (1 - over(stopped, 0.2, 0.55)), final = n === times - 1;
        to = rolledUp(k => stopped > -0.3 ? 1 - over(stopped, -0.24 + 0.3 * k, 0.12 + 0.45 * k) : over(age, 0.18 + 0.16 * k, 0.5 + 0.36 * k)); quick = 18; mood = age > 0.2 && stopped < 0.1 ? 'shut' : 'open'; spins = age > 0.44 && stopped < 0.12; sways = 0;
        lean(0, 0.9 * draws - 0.85 * lands, -0.75 * draws + 0.55 * lands); nod(-0.25 * draws + 0.2 * lands); to[WING]! += 0.6 * draws + 0.65 * over(stopped, 0.05, 0.25) * (1 - over(stopped, 0.4, 0.8));
        // It shakes its dizzy head.
        nod(0, 0.3 * Math.sin((stopped - 0.4) * 21) * over(stopped, 0.38, 0.48) * (1 - over(stopped, 0.66, ends)));
        // It rocks back, hangs there for a moment, and lets go. At the other end it rocks once more, because something this heavy doesn't just stop. It only ever turns as far as it goes, see below.
        on = -1.5 * over(t, 0.5, aims - 0.2) * (1 - over(t, aims - 0.08, aims + 0.3)) + (final ? 0 : 0.75 * over(t, stops - 0.16, stops + 0.1) * (1 - over(t, stops + 0.1, stops + 0.42))); shakes = 0.03 * over(t, aims - 0.35, aims - 0.15) * (1 - over(t, aims - 0.08, aims));
        // Before the second one it hops around to somebody else.
        lift = n ? 0.9 * Math.sin(Math.PI * Math.min(1, t / 0.34)) : 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.26) / 0.32)));
        flat = 0.05 * over(t, aims, aims + 0.2) * (1 - over(t, stops - 0.2, stops)) + (final ? 0 : 0.1 * blown(stops + 0.02, 0.09)) + 0.13 * blown(n ? 0.4 : 0.64, 0.07) * (t < aims ? 1 : 0) + 0.06 * over(t, 0.5, aims - 0.2) * (1 - over(t, aims, aims + 0.1));
        break;
      }
      case 'flops': {
        const { crouch, flies, every, times } = PANDA.flops, n = Math.min(times - 1, Math.floor(age / every)), t = age - n * every, down = crouch + flies;
        to = mixed(POSES.stands, POSES.slams, over(t, 0, crouch * 0.8) * 0.8); lean(0, -0.8 * over(t, 0, crouch), 0); quick = 18;
        if (t > crouch) to = mixed(to, POSES.leaps, over(t, crouch, crouch + 0.2));
        if (t > down - 0.08) to = mixed(to, POSES.sulks, over(t, down - 0.08, down + 0.04));
        if (t > down + 0.95) to = mixed(to, POSES.stands, over(t, down + 0.95, down + 1.3));
        tilt = t > crouch && t < down ? 0.35 * over(t, crouch, crouch + 0.25) - 0.35 * over(t, down - 0.3, down) - 0.45 * blown(crouch + 0.12, 0.15) : 0; cheeks = over(t, 0.1, crouch) * (1 - over(t, down - 0.05, down + 0.1)); mouth = t > down && t < down + 0.4 ? 1 : 0; mood = t > down && t < down + 0.7 ? 'shut' : 'cross'; break;
      }
      case 'dives': {
        const { aims, runs, every, times } = PANDA.dives, n = Math.min(times - 1, Math.floor(age / every)), t = age - n * every;
        to = mixed(POSES.flies, POSES.cocks, over(t, 0.1, aims * 0.7)); lift = 2.6 * over(t, 0.1, aims * 0.8) * (1 - over(t, aims - 0.02, aims + runs * 0.4)); quick = 18;
        if (t > aims - 0.08) to = mixed(to, POSES.darts, over(t, aims - 0.08, aims + 0.12)); cheeks = over(t, 0.2, aims * 0.8);
        if (t > aims + runs) to = mixed(to, POSES.flies, over(t, aims + runs, aims + runs + 0.4));
        break;
      }
      case 'blows': {
        const { breaths, first, every, around } = PANDA.blows, ways = around[stage - 1]!, [from, side] = (more.turn ?? [0, 1]) as [number, number], n = Math.min(ways.length - 1, Math.max(0, Math.ceil((age - first - 0.12) / every))), at = first + n * every;
        to = mixed(base, POSES.braces, over(age, 0, 0.55)); quick = 24; mood = 'open';
        // It turns to the next way before it blows there. Its own way comes late over the line, so this counts from where it looks here.
        if (age > 1.15) { const want = from + side * ways[n]! * TAU / 3 - this.group.rotation.y, gap = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); turn = this.yaw + gap * Math.min(1, seconds * 11); }
        // It sucks in air until just before it blows, and its cheeks grow all the while. Then it holds them for a blink, and all of it bursts out forward.
        const began = n ? at - every + 0.24 : breaths[0]! - 0.1, sucks = over(age, began, at - 0.1) * (1 - over(age, at - 0.03, at + 0.07)), shut = over(age, at - 0.2, at - 0.11), out = blown(at, 0.1) + (n ? blown(at - every, 0.14) : 0);
        lean(0, 0.4 * sucks - 0.45 * out, -0.95 * sucks + 1.5 * out); nod(-0.16 * sucks + 0.4 * out); to[PUFF]! += 0.34 * sucks - 0.16 * out;
        cheeks = sucks > 0.01 ? 0.16 + 1.14 * sucks : 0; const drinks = over(age, began, began + 0.15) * (1 - shut); mouth = Math.max(0.42 * drinks + 0.05 * Math.sin(time * 30) * drinks, Math.min(1, out * 1.5)); if (shut > 0.3 || out > 0.1) mood = 'shut'; sways = 0.3; break;
      }
      case 'sprouts': {
        // It drums on the ground with its front paws.
        to = mixed(base, POSES.slams, stage === 1 ? 0.5 : 0.85); quick = 22; const { first, every, times } = PANDA.sprouts, end = first + (times[stage - 1]! - 1) * every, drums = over(age, 0.3, 0.6) * (1 - over(age, end - 0.5, end)), beat = age / every * Math.PI;
        for (const i of [0, 1]) paw(i, 0, 2.6 * Math.abs(Math.sin(beat + i * Math.PI / 2)) ** 1.5 * drums, 0, -0.5 * Math.abs(Math.sin(beat + i * Math.PI / 2)) * drums);
        lean(0.35 * Math.sin(beat) * drums, 0.25 * Math.abs(Math.sin(beat * 2)) * drums, 0); cheeks = 0.6 * drums; break;
      }
      case 'stomps': {
        const { first, every, order } = PANDA.stomps, all = order[stage - 1]!, n = Math.min(all.length - 1, Math.max(0, Math.ceil((age - first - 0.2) / every))), at = first + n * every; quick = 24;
        to = mixed(base, POSES.looms, over(age, 0, 0.7)); if (n) to = mixed(POSES.slams, POSES.looms, over(age, at - every + 0.2, at - 0.45));
        to = mixed(to, POSES.slams, over(age, at - 0.15, at)); if (n === all.length - 1 && age > at + 0.3) to = mixed(to, base, over(age, at + 0.3, at + 0.8));
        // How high its paws go tells which ring comes: low for the inner one, high for the outer.
        const high = over(age, at - 0.6, at - 0.25) * (1 - over(age, at - 0.12, at)), ring = all[n]!; for (const i of [0, 1]) paw(i, 0, (ring - 1.2) * 0.8 * high, 0); lean(0, (ring - 1) * 0.35 * high, 0); lift = ring * 0.5 * high; cheeks = 0.7 * high; break;
      }
      case 'blooms': {
        const { first, every, flowers } = PANDA.blooms, end = first + (flowers.length - 1) * every; to = mixed(POSES.flies, POSES.blooms, over(age, 0, 1) * (1 - over(age, end + 0.4, end + 0.95))); quick = 12; mood = 'shut';
        const n = Math.min(flowers.length - 1, Math.max(0, Math.ceil((age - first - 0.25) / every))), at = first + n * every, winds = over(age, at - 1.2, at - 0.15), out = blown(at, 0.16);
        turn = Math.sin(time * 0.7) * 0.25; lean(0, -0.7 * winds * (1 - over(age, at - 0.12, at)) + 0.7 * out, 0); for (const i of [0, 1]) paw(i, (i ? 1 : -1) * (1.3 * out - 1.1 * winds * (1 - over(age, at - 0.12, at))), 0.5 * out, 0); lift = 0.35 * Math.sin(time * 1.6); cheeks = winds * (1 - over(age, at - 0.1, at)); if (out > 0.2) { mouth = 1; mood = 'cross'; } break;
      }
      case 'hungry': {
        const calls = over(age, 0.2, 0.7); to = mixed(base, POSES.sits, calls); quick = 9; mood = 'open'; const chews = Math.abs(Math.sin(time * 9)); mouth = age > 0.5 && age < 1.5 ? 0.8 : 0; cheeks = age > 1.5 ? 0.25 + 0.45 * chews : 0;
        // It pats its belly and looks around for them.
        for (const i of [0, 1]) paw(i, 0, 0, 0.35 * Math.max(0, Math.sin(time * 8 + i * Math.PI)) * calls); nod(0.1 * Math.sin(time * 3), 0.45 * Math.sin(time * 1.3) * calls); break;
      }
      // Flat on its belly, whichever way it stood before, and up again at the end.
      case 'sulks': case 'stunned': {
        const { down, reel, breath: slow, stirs } = slump(age, act === 'sulks' ? PANDA.sulks : GUARD.stunned); to = mixed(base, POSES.sulks, down); quick = 14; mood = down < 0.5 ? 'cross' : act === 'sulks' ? 'sleepy' : 'shut'; sways = 1 - down * 0.75; to[PUFF]! += slow * 0.1; nod(slow * 0.05 - reel * 0.5, stirs * 0.12 + (act === 'sulks' ? 0.25 * Math.sin(time * 1.1) * down : 0)); mouth = reel > 0.3 ? 0.7 : 0; break;
      }
      default: {
        to = [...base]; const step = this.stride * 0.62;
        // Upright, its arms swing along. Its paws on the ground take their steps by themselves, see `weighs`.
        if (stage === 2) for (const i of [0, 1]) paw(i, 0, 0.35 * Math.sin(step + i * Math.PI) * going, 0.3 * Math.sin(step + i * Math.PI) * going);
        lean(0, 0.07 * breath, 0, 8); nod(0.08 * breath + 0.05 * going, -this.turning * 0.16); to[PUFF]! += breath * 0.035;
      }
    }
    // It is never quite still: its body sways, more towards the tail, and in the air all of it goes up and down like a wave.
    const airy = was === 3 && act !== 'beaten' && act !== 'home' ? 1 : 0; this.flick.to(this.turning * -0.35, seconds);
    for (let i = 0; i < POINTS; i++) { const k = i / (POINTS - 1), at = i * 3, late = Math.max(0, (k - 0.45) / 0.55); to[at]! += sways * (0.45 * late * Math.sin(time * 1.7 - k * 4) + this.flick.at * late * 1.6); to[at + 1]! += sways * (0.22 * late * Math.sin(time * 1.3 - k * 3) + airy * 0.3 * Math.sin(time * 2.3 - k * 7)); }
    // How high and how far in front it is goes over from one move to the next like everything else.
    to.push(lift, on); const now = [...this.joined.to(`${act} ${was}`, to, seconds, quick)], jolt = this.jolt * 0.1, ahead = now.pop()!, high = now.pop()!;
    if (act === 'blows') this.yaw = turn; else { if (Math.abs(this.yaw) > Math.PI) this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); this.yaw += (turn - this.yaw) * (1 - Math.exp(-seconds * 22)); }
    this.whole.rotation.y = this.yaw; const shiver = shakes * Math.sin(time * 70);
    this.whole.position.set(Math.sin(this.yaw) * ahead + shiver, high + this.jolt * 0.04, Math.cos(this.yaw) * ahead);
    // A ball that rolls turns by as much as its edge goes along the ground, and never on the spot.
    const way = this.group.rotation.y + this.yaw, gone = (this.group.position.x - this.was.x) * Math.sin(way) + (this.group.position.z - this.was.z) * Math.cos(way) + ahead - this.was.y; this.was.set(this.group.position.x, ahead, this.group.position.z);
    if (spins && Math.abs(gone) < 4) this.spun += gone / BALL;
    this.pressed += (flat - this.pressed) * (1 - Math.exp(-seconds * 30)); this.whole.scale.set(1 + this.pressed * 0.45, 1 - this.pressed, 1 + this.pressed * 0.45);
    this.weighs(now, act, seconds, spins, cracks > 0.3 ? 5 : act === 'rolls' ? 3 : 1);

    this.bend(now, now[PUFF]!);
    const neck = this.spots[0]!, [dx, dy, dz, pitch, yaw, roll] = now.slice(HEAD, HEAD + 6) as [number, number, number, number, number, number];
    this.head.position.set(neck.p.x + dx, neck.p.y + dy, neck.p.z + dz); this.head.rotation.set(pitch + jolt * 2, yaw, roll + jolt, 'YXZ'); this.trails(seconds);
    const twitch = Math.max(0, Math.sin(time * 1.9) - 0.93) * 6, down = this.droop += ((mood === 'shut' ? 0.35 : mood === 'sleepy' ? 0.25 : 0) - this.droop) * (1 - Math.exp(-seconds * 20)); this.ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = -s * (down + this.folds[i]!.at + (i ? twitch * Math.sin(time * 40) * 0.2 : 0)) - this.flick.at * 0.1; e.rotation.x = -this.going * 0.06 + this.flaps[i]!.at; });
    this.mane.rotation.set(this.locks[0]!.at, 0, this.locks[1]!.at);
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === mood;
    this.opens(mouth, cheeks, seconds);
    this.chest.position.copy(this.spot(0.16).p);
    // Its legs, each from its body to where the paw is, with a bend on the way.
    this.legs.forEach(({ upper, lower, paw: foot }, i) => {
      const at = PAWS + i * 4, front = i < 2, s = i % 2 ? 1 : -1, f = this.spot(ROOTS[front ? 0 : 1]!), wide = thickAt(ROOTS[front ? 0 : 1]!) * (1 + now[PUFF]! * (front ? 0.55 : 0.2)), end = new THREE.Vector3(now[at], now[at + 1], now[at + 2]);
      const root = f.p.clone().addScaledVector(f.s, -s * wide * 0.72).addScaledVector(f.u, -wide * 0.25), way = end.clone().sub(root), wants = way.length(), long = Math.min(wants, REACH); if (wants > long) { way.multiplyScalar(long / wants); end.copy(root).add(way); }
      bend({ a: upper, b: lower, long: [LIMB, LIMB], out: 0.55, size: LIMB }, root, end, new THREE.Vector3(s * 0.8, front ? -0.1 : 0.5, front ? -0.6 : 0.6), seconds);
      foot.position.copy(end); foot.rotation.set(now[at + 3]!, s * (front ? 0.08 : 0.2), 0, 'YXZ');
    });
    const back = this.spot(airy ? 0.2 : 0.13), basis = new THREE.Matrix4(), spread = now[WING]!, beat = time * (airy ? 11 : 2.1), flap = Math.sin(beat + 0.3 * Math.sin(beat)) * (airy ? 0.36 : 0.05) + (act === 'flops' ? Math.sin(time * 30) * 0.3 : 0);
    this.wings.forEach((w, i) => {
      const s = i ? 1 : -1; w.position.copy(back.p).addScaledVector(back.s, -s * 0.6).addScaledVector(back.u, 0.75);
      // Upright its back is behind it, so the wings stand on that. On four legs they stand up from it.
      w.quaternion.setFromRotationMatrix(basis.makeBasis(back.s.clone().negate(), back.t.clone().negate(), back.u.clone().negate())); w.rotateY(s * (0.75 - spread * 0.35)); w.rotateZ(s * ((spread - 0.5) * 0.7 + flap)); w.rotateX(-0.35);
      w.scale.setScalar((0.75 + spread * 0.25) * (1 - 0.8 * folds));
    });
    this.blooming += ((was === 3 ? 1 : 0) - this.blooming) * Math.min(1, seconds * 5); const opens = Math.max(0.001, this.blooming * (1 + 0.12 * Math.sin(time * 2)) * (act === 'blooms' ? 1.25 : 1));
    this.wreath.visible = this.blooming > 0.05; this.wreath.scale.setScalar(Math.min(1, opens));
    this.flowers.forEach((f, i) => { const at = this.spot(BLOOMS[i]!); f.visible = this.blooming > 0.05; const out = at.u.clone().applyAxisAngle(at.t, i % 2 ? 0.72 : -0.72); f.position.copy(at.p).addScaledVector(out, thickAt(BLOOMS[i]!) * 1.08); f.quaternion.setFromUnitVectors(UP, out); f.scale.setScalar(opens); });

    // After that it goes on to the nearest whole turn, so that it ends upright.
    if (!spins && this.spun) { const whole = Math.round(this.spun / TAU) * TAU; this.spun += (whole - this.spun) * Math.min(1, seconds * 12); if (Math.abs(whole - this.spun) < 0.02) this.spun = 0; }
    this.wheel.rotation.x = this.spun + tilt;
    // Cut off in the middle, by a stun or so, the light goes out quickly and doesn't just vanish.
    this.strong += (glows - this.strong) * (1 - Math.exp(-seconds * (glows > this.strong ? 30 : 12))); if (glows > 0.01) this.full = charge;
    this.power?.frame(this.full, this.strong, charge < 0.97, this.spots, seconds);
    this.calm(act === 'home' || act === 'beaten');
  }
}
