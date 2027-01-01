// Flapkins: small colorful creatures that fly from flower to flower with their ears. They are only for looks, so the rules know nothing about them.
import * as THREE from 'three';
import { chance, CHUNK } from '../../../rules/forest';
import { Batch, inkPairs } from '../ink';
import type { Look } from '../land';
import { bare, fine, join, part } from '../shapes';
import { SKY } from '../sky';
import { NUMBERS, PLANTS, SIZES, type Bed, type Solid } from './plants';
import type { PlantKind } from './style';
import { smooth as ease } from '../../../rules/numbers';

/** Each has two colors: its body and ears, and the tip of its tail and the inside of its ears. */
const COLORS: readonly (readonly [body: number, tip: number])[] = [
  [0xa996ee, 0xffc2d6], [0xf58fb4, 0xffdf8a], [0xffb35c, 0xfff0d2], [0x58b2f2, 0xfff0b4], [0xffdb58, 0xff9d78],
];
const SIZE = 0.112;
/** What stands for the two colors in its shape, so that all of them are drawn together. */
const BODY = 0xff0000, TIP = 0x00ff00;
const PAINTS = inkPairs(COLORS, SIZE);
/** How wide the outline is. Below 0.6 it also keeps to the color of what it goes around. */
const OUTLINE = 0.5;
/** The share of chunks with enough flowers that have some, and the most in one of them. */
const SOME = 0.85, MOST = 4, FEWEST_FLOWERS = 5;
const STOPS = 5; // flowers that each one goes round
const STAY = 0.35; // how much of its time it sits on a flower
const SHY = 1.15; // tiles between it and someone's body before it flies off
const LOVED: ReadonlySet<PlantKind> = new Set(['lupin', 'foxglove', 'daisy', 'wild', 'poppy', 'iris', 'spire', 'snowbell']);

// ---- its shape, facing +z ----
const EAR = [[0, 0.1], [0.22, 0.42], [0.62, 0.72], [1.1, 0.66], [1.38, 0.2], [1.24, -0.34], [0.76, -0.56], [0.28, -0.36], [0, -0.12]] as const;
const INSIDE = EAR.map(([x, z]) => [0.78 + (x - 0.78) * 0.64, 0.08 + (z - 0.08) * 0.64] as const);
/** A flat shape with a soft edge. */
function pane(points: readonly (readonly [number, number])[], color: number, y = 0) {
  const thick = 0.05, outline = new THREE.Shape();
  outline.moveTo(...points[0]!);
  outline.splineThru(points.slice(1).map(p => new THREE.Vector2(...p)));
  outline.closePath();
  return part(new THREE.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 1, curveSegments: 4 }).rotateX(Math.PI / 2), color, 0, y + thick / 2, 0);
}
/** The same from above and from below, so that turning it over makes the other ear. */
const ear = (color: number, inside: number) => join([fine(pane(EAR, color), OUTLINE), bare(pane(INSIDE, inside, 0.022)), bare(pane(INSIDE, inside, -0.022))]);

/** Head, body and tail in one smooth stroke that ends in a curl. */
function body(color: number, tip: number) {
  const rings = 30, around = 10, turning = 0.7;
  const line = new THREE.CatmullRomCurve3([[0, 0, 0.5], [0, 0.02, 0.2], [0, 0, -0.25], [0, -0.04, -0.75], [0, 0, -1.2], [0, 0.22, -1.6], [0, 0.58, -1.68]].map(p => new THREE.Vector3(...p)));
  const wide = (t: number) => 0.36 * (t < 0.2 ? Math.sqrt(1 - (1 - t / 0.2) ** 2) : (1 - (t - 0.2) / 0.8) ** 1.15 * (1 + 0.25 * Math.sin((t - 0.2) / 0.8 * Math.PI)));
  const tube = new THREE.TubeGeometry(line, rings, 1, around), at = tube.getAttribute('position'), v = new THREE.Vector3(), middle = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    line.getPointAt(i / rings, middle);
    for (let j = 0; j <= around; j++) { const n = i * (around + 1) + j; v.fromBufferAttribute(at, n).sub(middle).multiplyScalar(wide(i / rings)).add(middle); at.setXYZ(n, v.x, v.y, v.z); }
  }
  const shape = fine(part(tube, color), OUTLINE), paint = shape.getAttribute('color'), end = new THREE.Color(tip);
  for (let i = turning * rings * around * 6; i < paint.count; i++) paint.setXYZ(i, end.r, end.g, end.b);
  return join([shape]);
}

// ---- where they live and how they fly ----
interface Stop { x: number; y: number; z: number }
interface Flapkin {
  readonly color: number; stops: Stop[];
  /** Seconds from one flower to the next, and its own number, which makes its way of flying different. */
  readonly pace: number; readonly own: number;
  /** How far it was scared away from where it would be, and how fast that changes. */
  readonly off: THREE.Vector3; readonly drift: THREE.Vector3;
  /** Where it was in the last picture. */
  readonly at: THREE.Vector3;
  heading: number; lean: number;
  /** Where its ears are in their beat, how hard they beat from 0 to 1, and how high the last beats took it. */
  beat: number; effort: number; lift: number;
  fresh: boolean;
}
interface Ground { readonly cx: number; readonly cz: number; readonly bed: Bed; readonly planted: boolean }

/** The flowers of a chunk that they like. They are the same for everyone. */
function flowersIn({ data, upTo }: Bed, cx: number, cz: number): Stop[] {
  const found: Stop[] = [];
  for (let i = 0; i < upTo.at(-1)! * NUMBERS; i += NUMBERS) {
    const kind = PLANTS[data[i + 2]! >> 2]!;
    if (LOVED.has(kind)) found.push({ x: (cx + data[i]! / 65535) * CHUNK, y: SIZES[kind][1] * 0.8, z: (cz + data[i + 1]! / 65535) * CHUNK });
  }
  return found;
}
/** Whether the straight way from one flower to another keeps clear of trees, rocks and buildings. */
function clear(a: Stop, b: Stop, solids: readonly Solid[]) {
  const dx = b.x - a.x, dz = b.z - a.z, long = dx * dx + dz * dz || 1;
  return solids.every(s => { const t = Math.min(1, Math.max(0, ((s.x - a.x) * dx + (s.z - a.z) * dz) / long)); return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) > s.r + 0.35; });
}
/** A round of flowers, each in reach of the one before, and the last of the first. */
function roundOf(flowers: readonly Stop[], solids: readonly Solid[], own: number): Stop[] {
  const round: Stop[] = [];
  for (let n = 0; n < 40 && round.length < STOPS; n++) {
    const next = flowers[Math.floor(chance(own, n, 101) * flowers.length)]!, last = round.at(-1);
    if (!last || (round.every(s => Math.hypot(s.x - next.x, s.z - next.z) > 0.9) && Math.hypot(last.x - next.x, last.z - next.z) < 4.5 && clear(last, next, solids) && clear(next, round[0]!, solids))) round.push(next);
  }
  return round;
}

const PLACE = new THREE.Matrix4(), PART = new THREE.Matrix4(), TURN = new THREE.Quaternion(), EULER = new THREE.Euler(), SPOT = new THREE.Vector3(), SCALE = new THREE.Vector3(), GOAL = new THREE.Vector3(), WAS = new THREE.Vector3();
const EDGE = 3; // tiles past the edge of the screen

export class Flapkins {
  readonly group = new THREE.Group();
  private readonly body = new Batch(body(BODY, TIP), PAINTS.fill, PAINTS.line);
  private readonly ears = new Batch(ear(BODY, TIP), PAINTS.fill, PAINTS.line);
  private bodies: THREE.Matrix4[] = [];
  private pairs: THREE.Matrix4[] = [];
  /** Blows that they fly away from, and for how many more seconds. */
  private scares: { x: number; z: number; reach: number; left: number }[] = [];
  private readonly homes = new Map<string, { bed: Bed; flapkins: Flapkin[] }>();

  /** `solidsIn` says what stands in and around a chunk. */
  constructor(private readonly solidsIn: (cx: number, cz: number) => Solid[]) { this.group.add(this.body.group, this.ears.group); }
  /** Their paints, so that the loading screen makes them ready. */
  first(): THREE.Object3D[] { return [PAINTS.fill, PAINTS.line].map(paint => new THREE.InstancedMesh(this.body.shape, paint, 1)); }

  private settle({ cx, cz, bed }: Ground, before: readonly Flapkin[]): Flapkin[] {
    const flowers = flowersIn(bed, cx, cz);
    if (flowers.length < FEWEST_FLOWERS || chance(cx, cz, 100) > SOME) return [];
    const solids = this.solidsIn(cx, cz), found: Flapkin[] = [];
    for (let i = Math.floor(chance(cx, cz, 102) * MOST); i >= 0; i--) {
      const own = (cz * 4096 + cx) * MOST + i, stops = roundOf(flowers, solids, own), known = before.find(f => f.own === own);
      if (stops.length < 2) continue;
      if (known) { known.stops = stops; found.push(known); continue; }
      found.push({ color: (Math.floor(chance(cx, cz, 104) * COLORS.length) + i * 2) % COLORS.length, stops, pace: 5.5 + chance(own, 2, 103) * 3, own, off: new THREE.Vector3(), drift: new THREE.Vector3(), at: new THREE.Vector3(), heading: 0, lean: 0, beat: chance(own, 3, 103) * 6, effort: 0, lift: 0, fresh: true });
    }
    return found;
  }

  /** A blow lands here. Whoever sits or flies within reach goes up and away, and comes back by itself. */
  startle(x: number, z: number, reach: number) { if (this.scares.length < 8) this.scares.push({ x, z, reach, left: 0.35 }); }

  frame(look: Look, chunks: Iterable<Ground>) {
    if (this.scares.length) this.scares = this.scares.filter(s => (s.left -= look.elapsed) > 0);
    const { focus } = look, reach = Math.hypot(look.wide / 2, look.tall) + EDGE, seen = new Set<string>();
    this.bodies = []; this.pairs = [];
    // The real time, so that everyone sees them at the same flowers.
    const seconds = Date.now() / 1000, elapsed = Math.min(look.elapsed, 0.1), asleep = SKY.uDark.value > 0.6 || SKY.uRain.value > 0.4;
    for (const chunk of chunks) {
      if (!chunk.planted || Math.hypot((chunk.cx + 0.5) * CHUNK - focus.x, (chunk.cz + 0.5) * CHUNK - focus.z) > reach + CHUNK * 0.71) continue;
      const key = `${chunk.cx},${chunk.cz}`;
      seen.add(key);
      let home = this.homes.get(key);
      if (home?.bed !== chunk.bed) this.homes.set(key, home = { bed: chunk.bed, flapkins: this.settle(chunk, home?.flapkins ?? []) });
      for (const flapkin of home.flapkins) this.fly(flapkin, look, seconds, elapsed, asleep);
    }
    for (const key of this.homes.keys()) if (!seen.has(key)) this.homes.delete(key);
    this.body.place(this.bodies); this.ears.place(this.pairs);
  }

  private fly(f: Flapkin, look: Look, seconds: number, elapsed: number, asleep: boolean) {
    const { own, stops, off, drift } = f, t = seconds + chance(own, 4, 103) * 1000, turn = Math.floor(t / f.pace), way = Math.min(1, (t / f.pace - turn) / (1 - STAY));
    // From one flower to the next, slow at both ends. At night it stays at the one where it is.
    const from = stops[turn % stops.length]!, to = stops[(turn + 1) % stops.length]!, along = ease(way), wasScared = Math.min(1, off.length() * 2.5);
    const air = asleep ? wasScared : Math.max(wasScared, Math.min(1, way * 7, (1 - way) * 7));
    const s = (speed: number, n: number) => Math.sin(t * speed + own * n);
    if (asleep) GOAL.set(stops[0]!.x, stops[0]!.y, stops[0]!.z);
    else GOAL.set(from.x + (to.x - from.x) * along, from.y + (to.y - from.y) * along + Math.sin(way * Math.PI) * 0.45, from.z + (to.z - from.z) * along);
    // Never straight: it swings to the sides and tumbles up and down, in no pattern that you could follow.
    GOAL.x += air * (s(2.3, 1.7) * 0.2 + s(5.1, 2.9) * 0.1 + s(8.7, 0.7) * 0.035);
    GOAL.z += air * (s(2.7, 2.3) * 0.2 + s(4.6, 1.1) * 0.1 + s(9.4, 3.1) * 0.035);
    GOAL.y += air * (s(3.1, 1.3) * 0.12 + s(6.7, 2.1) * 0.05);

    // Away from whoever comes close, up and over them, and back when they have gone.
    let scared = false;
    for (const { x, z, r } of look.walkers) {
      const dx = GOAL.x + off.x - x, dz = GOAL.z + off.z - z, far = Math.hypot(dx, dz) || 0.01, near = SHY + r - far;
      if (near <= 0) continue;
      scared = true;
      drift.x += dx / far * near * 34 * elapsed; drift.z += dz / far * near * 34 * elapsed;
      drift.y += Math.max(0, 1.1 - off.y) * 14 * elapsed;
    }
    for (const { x, z, reach } of this.scares) {
      const dx = GOAL.x + off.x - x, dz = GOAL.z + off.z - z, far = Math.hypot(dx, dz) || 0.01, near = 1 - far / reach;
      if (near <= 0) continue;
      scared = true;
      drift.x += dx / far * (0.4 + near) * 26 * elapsed; drift.z += dz / far * (0.4 + near) * 26 * elapsed;
      drift.y += Math.max(0, 1.7 - off.y) * 11 * elapsed;
    }
    drift.addScaledVector(off, -(scared ? 0.6 : 2.2) * elapsed).multiplyScalar(Math.exp(-elapsed * 2.6));
    off.addScaledVector(drift, elapsed);
    if (!scared && off.length() < 0.02 && drift.length() < 0.05) { off.set(0, 0, 0); drift.set(0, 0, 0); }
    off.y = Math.max(off.y, 0);

    // A few quick beats that carry it up, then a short glide on raised ears.
    const works = scared || s(2.9, 4.1) + s(1.7, 0.9) * 0.6 > -0.55;
    f.effort += ((works ? 1 : 0) - f.effort) * (1 - Math.exp(-elapsed * 14));
    f.beat += elapsed * (scared ? 40 : 27 + s(1.3, 5.3) * 4);
    f.lift += ((f.effort - 0.6) * 0.3 - f.lift) * (1 - Math.exp(-elapsed * 5));
    const beat = Math.sin(f.beat);
    // Sitting, it slowly opens and closes its ears. Asleep it keeps them closed.
    const flying = 0.42 + f.effort * (0.12 + beat * 0.88), sitting = asleep ? 1.3 + s(0.9, 1) * 0.05 : 0.8 + s(1.5, 2.2) * 0.5, raise = sitting + (flying - sitting) * air;
    WAS.copy(f.at);
    f.at.copy(GOAL).add(off);
    f.at.y += air * (f.lift - beat * f.effort * 0.045);

    // It looks where it goes and leans into the turn.
    const vx = (f.at.x - WAS.x) / Math.max(elapsed, 0.001), vz = (f.at.z - WAS.z) / Math.max(elapsed, 0.001), speed = Math.hypot(vx, vz), aim = Math.atan2(vx, vz);
    if (f.fresh) { f.fresh = false; f.heading = Math.atan2(to.x - from.x, to.z - from.z); }
    else if (speed > 0.25 && air > 0.3) {
      const by = Math.atan2(Math.sin(aim - f.heading), Math.cos(aim - f.heading)), share = 1 - Math.exp(-elapsed * 4.5);
      f.heading += by * share; f.lean += (Math.max(-0.5, Math.min(0.5, -by * 0.5)) - f.lean) * share;
    } else f.lean *= Math.exp(-elapsed * 5);

    const { bodies, pairs } = this;
    PLACE.compose(f.at, TURN.setFromEuler(EULER.set(-0.15 - Math.cos(f.beat) * f.effort * air * 0.12, f.heading, f.lean, 'YXZ')), SCALE.setScalar(PAINTS.sizeOf(f.color)));
    bodies.push(PLACE.clone());
    for (const side of [1, -1]) {
      TURN.setFromEuler(EULER.set(0, -side * 0.08, side > 0 ? raise : Math.PI - raise, 'YXZ'));
      pairs.push(PART.compose(SPOT.set(side * 0.2, 0.2, 0.14), TURN, SCALE.setScalar(1)).premultiply(PLACE).clone());
    }
  }

  dispose() { this.body.shape.dispose(); this.ears.shape.dispose(); }
}
