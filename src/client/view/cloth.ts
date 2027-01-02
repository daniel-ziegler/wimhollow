// A little life in a player's clothes. The tip of the hood trails behind and swings, the hem follows the legs, and the two ends of the scarf hang from the neck.
// Only for looks: nothing here is sent, and every browser works it out for itself.
import * as THREE from 'three';
import { along, APART, ENDS, JOINTS, type Part } from './explorer';
import { CORNERS } from './sleeve';
import { ChainCurve } from './chain-curve';
import { looseOf, type HoodId } from './hoods';
import { between as smooth } from '../../rules/numbers';

/** How far things move, in the figure's own units. The figure is 42 tall. */
const SWAY = { hood: 1.7, hoodTrail: 1.8, hoodBob: 0.7, hem: 0.8, hemLegs: 1.1, hemTrail: 0.9, hemBob: 0.35, turn: 0.35 };
/** The ends of the scarf are chains of points with weight, which lie on the cloak and trail in the wind of walking.
 * wind: how much the air holds them back. calm: how soon they come to rest. apart: how much they lean away from each other.
 * flutter: how much they wave while walking. stiff: how little they fold. jolt: how much starting and stopping throws them.
 * rubs: how soon the cloak stops what lies on it. Without that they slide from side to side on it forever, because its push costs them no speed.
 * turn: how far they swing out behind a turn, at most `most` of their weight. */
const SCARF = { weight: 330, wind: 0.85, calm: 9, apart: 0.13, flutter: 150, stiff: 0.15, rubs: 60, jolt: 0.12, turn: 0.05, most: 0.26, links: 7 };
/** The back of the cloak: how far it reaches out from the middle, and at which height. The scarf stays `GAP` outside it. Up at the neck it is close, so that the ends pass under what is wrapped around there. */
const BACK = [[9.9, 5], [9.4, 7.3], [7.6, 13], [6.5, 18], [5.35, 22], [4.6, 24], [4.4, 28]] as const, TOP = 28, GAP = 0.75, WIDEST = Math.max(...BACK.map(([out]) => out)) + GAP;
/** Longer pictures than this, as after a pause, count as this long, in seconds. */
const LONGEST = 0.1;

interface Loose { rest: Float32Array; which: number[]; much: number[] }
/** For each corner of the scarf's flat ends, which place along them it hangs on. Many share one. */
interface Hung { which: Uint16Array; places: { end: number; t: number; at: THREE.Vector3; along: THREE.Vector3; across: THREE.Vector3; out: THREE.Vector3 }[] }
/** Both are the same for everyone in the same clothes, so they are worked out once for each shape. */
const looseIn = new WeakMap<object, Loose>(), hungIn = new WeakMap<object, Hung>();
interface Link { p: THREE.Vector3; v: THREE.Vector3 }
interface Spring { at: number; v: number }
/** The part of the body that bends, from how high up and how long, in the figure's own units. Everything above it goes along as it is. */
const WAIST = { from: 6, long: 12 };
/** Where a point of the body is once they bend at the waist, see `bend` in Pose. */
export function bent<T extends { y: number; z: number }>(p: T, bend: number): T {
  const up = p.y - WAIST.from;
  if (Math.abs(bend) < 1e-3 || up <= 0) return p;
  const a = bend * Math.min(1, up / WAIST.long), round = WAIST.long / bend, past = Math.max(0, up - WAIST.long), { z } = p, s = Math.sin(a), c = Math.cos(a);
  p.y = WAIST.from + round * s + past * c - z * s; p.z = round * (1 - c) + past * s + z * c;
  return p;
}
/** How someone moves right now. ahead and side: which way they go, seen from the way they look. */
export interface Motion { seconds: number; stride: number; sway: number; ahead: number; side: number; turn: number; /** As in Pose. */ bend?: number }

/** How loose a corner of the cloak is, from 0 to 1: the most at its hem. */
const SKIRT = (_x: number, y: number) => (1 - smooth(4, 19, y)) ** 1.2;
/** Goes after `to`, a little late, and swings past it once or twice when it stops. */
function follow(s: Spring, to: number, seconds: number, stiff: number, calm: number): number {
  for (let left = seconds; left > 0; left -= 0.008) { const t = Math.min(left, 0.008); s.v += ((to - s.at) * stiff * stiff - s.v * 2 * calm * stiff) * t; s.at += s.v * t; }
  return s.at;
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), limit = (v: number, most: number) => Math.max(-most, Math.min(most, v));
const all = new THREE.Matrix4(), back = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), change = new THREE.Vector3(), right = new THREE.Vector3(), turned = new THREE.Quaternion(), along3 = new THREE.Quaternion(), NOWHERE = new THREE.Vector3(), SIDEWAYS = new THREE.Vector3(1, 0, 0), pushed = new THREE.Vector3();
const joint = new THREE.Vector3(...JOINTS.tail), at = { y: 0, z: 0 };
/** Moves a point that is inside the cloak out to its surface. */
function outside(p: THREE.Vector3): boolean {
  const k = Math.max(0, 1 - (p.y - 5) / 16), z = (p.z + k * 1.2) / 0.88, far = Math.sqrt(p.x * p.x + z * z); // called hundreds of times for each person in a picture, and Math.hypot is slow
  if (far >= WIDEST) return false;
  const least = along(BACK, Math.min(p.y, TOP)) + GAP;
  if (far >= least) return false;
  p.x *= least / far; p.z = z * least / far * 0.88 - k * 1.2;
  return true;
}

/** The clothes of one person. `shapes` replaces those parts, because their corners move. */
export class Cloth {
  readonly shapes: Record<'head' | 'body' | 'tail', THREE.BufferGeometry>;
  private readonly hood: Loose;
  private readonly skirt: Loose;
  private readonly scarf: Record<'position' | 'normal' | 'aOut', ArrayLike<number>> & { hung: Hung };
  private readonly springs = { x: { at: 0, v: 0 }, z: { at: 0, v: 0 }, hemX: { at: 0, v: 0 }, hemZ: { at: 0, v: 0 }, swing: { at: 0, v: 0 } };
  private chains: Link[][] | null = null;
  private readonly was = { x: 0, z: 0, turn: 0 };
  private bends = false;
  private readonly speed = new THREE.Vector3();
  /** How the cloak was turned in the picture before. */
  private readonly held = new THREE.Quaternion();

  constructor(shapes: Record<Part, THREE.BufferGeometry>, hood: HoodId) {
    const head = this.copy(shapes.head, ['position']), body = this.copy(shapes.body, ['position']), tail = this.copy(shapes.tail, ['position', 'normal', 'aOut']);
    this.shapes = { head, body, tail };
    this.hood = this.loosen(shapes.head, looseOf(hood)); this.skirt = this.loosen(shapes.body, SKIRT);
    this.scarf = { position: shapes.tail.getAttribute('position').array, normal: shapes.tail.getAttribute('normal').array, aOut: shapes.tail.getAttribute('aOut').array, hung: hang(shapes.tail) };
    tail.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  }
  dispose() { for (const shape of Object.values(this.shapes)) shape.dispose(); }

  /** A copy with corners of its own. It shares everything else with the first. */
  private copy(shape: THREE.BufferGeometry, own: string[]) {
    const out = new THREE.BufferGeometry();
    for (const [key, a] of Object.entries(shape.attributes)) out.setAttribute(key, own.includes(key) ? (a as THREE.BufferAttribute).clone().setUsage(THREE.DynamicDrawUsage) : a);
    return out.setIndex(shape.index);
  }
  private loosen(shape: THREE.BufferGeometry, loose: (x: number, y: number, z: number) => number): Loose {
    const at = shape.getAttribute('position'), which: number[] = [], much: number[] = [], known = looseIn.get(at);
    if (known) return known;
    for (let i = 0; i < at.count; i++) { const k = loose(at.getX(i), at.getY(i), at.getZ(i)); if (k > 0.005) { which.push(i); much.push(k); } }
    const found = { rest: at.array as Float32Array, which, much };
    looseIn.set(at, found);
    return found;
  }
  /** For someone nobody sees right now. Their scarf hangs down afresh when they come back. */
  rest() { this.chains = null; }

  /** Where the scarf ends right now, seen from its joint. For scripts/shakes.mjs. */
  readonly ends = ENDS.map(() => new THREE.Vector3());

  /** Call after the pose is set. `up` is what turns and leans inside of the group, and the scarf hangs on it. */
  move(group: THREE.Object3D, up: THREE.Object3D, motion: Motion) {
    if (!CORNERS.follow) return;
    const seconds = Math.min(LONGEST, motion.seconds), { stride, sway, ahead, side, turn } = motion, c = this.springs;
    if (!this.chains) this.was.turn = turn;
    const whole = angle(turn - this.was.turn), spun = seconds > 0 ? limit(whole / seconds, 8) : 0;
    this.hang(group, up, { ...motion, seconds }, limit(follow(c.swing, spun, seconds, 11, 0.7) * SCARF.turn, SCARF.most));
    this.was.turn = turn;
    const step = Math.sin(stride) * sway, bob = Math.cos(stride * 2) * sway;
    const x = follow(c.x, step * SWAY.hood - side * sway * SWAY.hoodTrail + spun * SWAY.turn, seconds, 15, 0.35), z = follow(c.z, -ahead * sway * SWAY.hoodTrail, seconds, 12, 0.35);
    const hemX = follow(c.hemX, step * SWAY.hem - side * sway * SWAY.hemTrail - spun * SWAY.turn * 0.4, seconds, 18, 0.4), hemZ = follow(c.hemZ, -ahead * sway * SWAY.hemTrail, seconds, 14, 0.4);
    // These write straight into the lists for the graphics chip, because a group has tens of thousands of corners in every picture.
    const { head, body } = this.shapes, headAt = head.getAttribute('position'), bodyAt = body.getAttribute('position');
    {
      const { rest, which, much } = this.hood, to = headAt.array as Float32Array, y = bob * SWAY.hoodBob + z * 0.25;
      for (let n = 0; n < which.length; n++) { const i = which[n]! * 3, k = much[n]!; to[i] = rest[i]! + x * k; to[i + 1] = rest[i + 1]! + y * k; to[i + 2] = rest[i + 2]! + z * k; }
    }
    {
      // Each side of the skirt goes along with the leg behind it.
      const { rest, which, much } = this.skirt, to = bodyAt.array as Float32Array, bend = motion.bend ?? 0, bends = Math.abs(bend) > 1e-3;
      if (bends || this.bends) to.set(rest);
      for (let n = 0; n < which.length; n++) {
        const i = which[n]! * 3, k = much[n]!, legs = -limit(rest[i]! / 4, 1) * step * ahead * SWAY.hemLegs, front = smooth(-4, 4, rest[i + 2]!);
        to[i] = rest[i]! + hemX * k; to[i + 1] = rest[i + 1]! + bob * SWAY.hemBob * k; to[i + 2] = rest[i + 2]! + (hemZ * (1 - front * 0.7) + legs * (0.8 + front * 0.8)) * k;
      }
      if (bends) for (let i = 0; i < to.length; i += 3) { at.y = to[i + 1]!; at.z = to[i + 2]!; bent(at, bend); to[i + 1] = at.y; to[i + 2] = at.z; }
      this.bends = bends;
    }
    headAt.needsUpdate = bodyAt.needsUpdate = true;
  }

  private hang(group: THREE.Object3D, up: THREE.Object3D, { seconds, stride, sway, bend = 0 }: Motion, swing: number) {
    // The points are kept beside the figure, and don't feel each bounce of a step, which would throw them about: `flutter` moves them in time with the steps instead.
    const { x, z } = group.position, size = group.scale.x, { links } = SCARF, { was, speed, held } = this;
    turned.copy(group.quaternion).multiply(up.quaternion).multiply(along3.setFromAxisAngle(SIDEWAYS, bend)); all.compose(NOWHERE, turned, group.scale); back.copy(all).invert();
    const fresh = !this.chains;
    if (!this.chains) {
      this.chains = ENDS.map(({ at, long, lean }) => Array.from({ length: links + 1 }, (_, i) => { const p = new THREE.Vector3(at[0] + lean * i * 0.15, at[1] - long * i / links, at[2] - 1); outside(p); return { p: p.applyMatrix4(all), v: new THREE.Vector3() }; }));
      was.x = x; was.z = z;
    }
    const chains = this.chains;
    // Whatever turns or leans the cloak takes them all the way along, and `swing` pulls them aside evenly. Points that stay behind by themselves get dragged around the cloak, and flap and twist.
    if (!fresh) { along3.copy(turned).multiply(held.invert()); for (const chain of chains) for (const q of chain) { q.p.applyQuaternion(along3); q.v.applyQuaternion(along3); } }
    held.copy(turned);
    if (seconds > 0) {
      const dx = (x - was.x) / seconds, dz = (z - was.z) / seconds;
      change.copy(speed);
      if (Math.hypot(dx, dz) < 40) speed.lerp(v.set(dx, 0, dz), 1 - Math.exp(-seconds * 14)); // faster than any dash: they were put somewhere else
      const steps = Math.max(1, Math.ceil(seconds / 0.006)), t = seconds / steps, blow = Math.min(1.5, speed.length() / 5);
      change.sub(speed).multiplyScalar(SCARF.jolt / steps); right.set(1, 0, 0).applyQuaternion(turned).setY(0).normalize();
      for (let n = 0; n < steps; n++) chains.forEach((chain, c) => this.fall(chain, c, t, size, sway * blow, stride, swing));
    }
    was.x = x; was.z = z;
    this.drape(chains);
  }
  private fall(chain: Link[], c: number, t: number, size: number, flutter: number, stride: number, swing: number) {
    const { at, long, lean } = ENDS[c]!, { links } = SCARF, piece = long / links * size;
    chain[0]!.p.set(at[0], at[1], at[2]).applyMatrix4(all);
    const from = FROM; chain.forEach((q, i) => { from[i]!.copy(q.p); LIES[i] = false; });
    for (let i = 1; i <= links; i++) {
      const q = chain[i]!;
      q.v.add(change).addScaledVector(q.v, -SCARF.calm * t).addScaledVector(this.speed, -SCARF.wind * t); q.v.y -= SCARF.weight * size * t;
      q.v.addScaledVector(right, ((lean * SCARF.apart + swing) * SCARF.weight + Math.sin(stride - i * 0.45 + c * 0.9) * flutter * SCARF.flutter * i / links) * size * t);
      q.p.addScaledVector(q.v, t);
    }
    for (let again = 0; again < 4; again++) for (let i = 1; i <= links; i++) { // as long as before, and never inside the cloak
      const a = chain[i - 1]!.p, b = chain[i]!.p, d = v.subVectors(b, a), far = d.length(), off = (far - piece) / (far || 1);
      if (i > 1) b.addScaledVector(w.copy(a).multiplyScalar(2).sub(chain[i - 2]!.p).sub(b), SCARF.stiff);
      if (i === 1) b.addScaledVector(d, -off); else { b.addScaledVector(d, -off / 2); a.addScaledVector(d, off / 2); }
      // The cloak only holds it back. Its push isn't counted as speed, or the end would be thrown off it again and again.
      w.copy(b).applyMatrix4(back); if (outside(w)) { pushed.copy(b); b.copy(w.applyMatrix4(all)); from[i]!.add(b).sub(pushed); LIES[i] = true; }
    }
    for (let i = 1; i <= links; i++) { const q = chain[i]!; q.v.subVectors(q.p, from[i]!).divideScalar(t).multiplyScalar(LIES[i] ? Math.exp(-SCARF.rubs * t) : 1).clampLength(0, 12); }
  }
  /** Bends the two flat shapes along their chains. */
  private drape(chains: Link[][]) {
    chains.forEach((chain, c) => { chain.forEach((q, i) => CURVES[c]!.points[i]!.copy(q.p).applyMatrix4(back)); CURVES[c]!.bend(); this.ends[c]!.copy(CURVES[c]!.points.at(-1)!).sub(joint); });
    const { tail } = this.shapes, { position, normal, aOut, hung: { which, places } } = this.scarf, p = tail.getAttribute('position'), n = tail.getAttribute('normal'), o = tail.getAttribute('aOut');
    for (const { end, t, at, along: way, across, out } of places) {
      CURVES[end]!.at(t, at); CURVES[end]!.way(t, way);
      out.set(at.x, 0, (at.z + 0.5) / 0.88).normalize(); across.crossVectors(way, out).normalize();
      out.crossVectors(across, way).normalize(); across.negate();
    }
    const toP = p.array as Float32Array, toN = n.array as Float32Array, toO = o.array as Float32Array;
    for (let i = 0, k = 0; i < which.length; i++, k += 3) {
      const { end, at, along: d, across: a, out: u } = places[which[i]!]!;
      let x = position[k]! - (end ? APART : -APART), y = Math.max(0, -position[k + 1]! - ENDS[end]!.long), z = position[k + 2]!;
      toP[k] = a.x * x + d.x * y + u.x * z + at.x - joint.x; toP[k + 1] = a.y * x + d.y * y + u.y * z + at.y - joint.y; toP[k + 2] = a.z * x + d.z * y + u.z * z + at.z - joint.z;
      x = normal[k]!; y = -normal[k + 1]!; z = normal[k + 2]!;
      toN[k] = a.x * x + d.x * y + u.x * z; toN[k + 1] = a.y * x + d.y * y + u.y * z; toN[k + 2] = a.z * x + d.z * y + u.z * z;
      x = aOut[k]!; y = -aOut[k + 1]!; z = aOut[k + 2]!;
      toO[k] = a.x * x + d.x * y + u.x * z; toO[k + 1] = a.y * x + d.y * y + u.y * z; toO[k + 2] = a.z * x + d.z * y + u.z * z;
    }
    p.needsUpdate = n.needsUpdate = o.needsUpdate = true;
  }
}
/** Where the points of an end were before a step. */
const FROM = Array.from({ length: SCARF.links + 1 }, () => new THREE.Vector3());
/** Which of them lie on the cloak. */
const LIES = Array.from({ length: SCARF.links + 1 }, () => false);
/** The way each end hangs right now, seen from the figure. */
const CURVES = ENDS.map(() => new ChainCurve(SCARF.links + 1));
function hang(tail: THREE.BufferGeometry): Hung {
  const position = tail.getAttribute('position'), known = hungIn.get(position);
  if (known) return known;
  const places: Hung['places'] = [], numbers = new Map<number, number>();
  const which = Uint16Array.from({ length: position.count }, (_, i) => {
    const end = position.getX(i) > 0 ? 1 : 0, t = Math.min(1, Math.max(0, -position.getY(i) / ENDS[end]!.long)), key = end * 1000 + Math.round(t * 500);
    let number = numbers.get(key);
    if (number === undefined) { numbers.set(key, number = places.length); places.push({ end, t, at: new THREE.Vector3(), along: new THREE.Vector3(), across: new THREE.Vector3(), out: new THREE.Vector3() }); }
    return number;
  });
  const found = { which, places };
  hungIn.set(position, found);
  return found;
}
