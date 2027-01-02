// How an axe goes into a trunk: wound up far behind the shoulder with the whole body, and from there round into the wood.
import * as THREE from 'three';
import type { Blade, Pose } from '../game';
import { between, onBlade, SHOULDERED } from '../view/people';
import { poseOf, type Stance } from '../view/features/combat';
import { clamp, mix, out3, smooth } from '../../rules/numbers';
import { AXE } from './items';

const CALM: Stance = [0, 0, 0, 0, 0, 0, 0, 0], /** Coiled up: the chest turned away, the knees bent and the weight on the back foot. */ UP: Stance = [-1.3, -0.2, 2.2, -1.1, 0, 0, 1, 0.35, -0.15], DOWN: Stance = [0.55, 0.16, 1.9, 0.9, 0, 0, 0.7, 0.6];
/** Knocked back by a trunk that didn't give. */
const KNOCKED: Stance = [-0.85, -0.42, -1.2, -0.8, 0, 0, 1, 0.3];
/** Angles go from ahead around the side to behind, in radians. HIGH is how far the circle lies over to the side when the axe is up. HIPS: how far all of them turns away from the tree then, on top of the chest. */
const RAISED = 2.85, HIGH = 0.5, HIPS = -0.35;
/** When the axe is up: how long the arms are, which way they point, far behind the shoulder and clear of the hood, and how far up the handle the other hand is. */
const WOUND = { far: 1.2, yaw: -2.3, elev: 0.3, second: 0.34 } as const;
/** How far the circle of a swing lies over when it comes from above or from below. */
export const ABOVE = 0.6, BELOW = 1.85;
const ahead = new THREE.Vector3(), over = new THREE.Vector3(), point = new THREE.Vector3(), going = new THREE.Vector3(), side = new THREE.Vector3(), above = new THREE.Vector3();
/** Arm and axe turn around the shoulder in one flat circle that ends straight ahead, `high` radians up. The edge leads all the way. */
function arc(angle: number, far: number, high: number, tips: number, share = 0): Blade {
  const tip = mix(tips, HIGH, share);
  ahead.set(0, Math.sin(high), Math.cos(high)); over.set(-Math.sin(tip), Math.cos(tip) * Math.cos(high), -Math.cos(tip) * Math.sin(high));
  const c = Math.cos(angle), s = Math.sin(angle);
  point.set(0, 0, 0).addScaledVector(ahead, c).addScaledVector(over, s); going.set(0, 0, 0).addScaledVector(ahead, s).addScaledVector(over, -c);
  const yaw = Math.atan2(point.x, point.z);
  side.set(Math.cos(yaw), 0, -Math.sin(yaw)); above.crossVectors(point, side);
  return { yaw, elev: Math.asin(clamp((point.y + 1) / 2) * 2 - 1), wrist: 0, roll: Math.atan2(going.dot(above), going.dot(side)), far, hands: { yaw: mix(0.5, WOUND.yaw, share), elev: mix(high - 0.1, WOUND.elev, share) }, second: { at: mix(0.2, WOUND.second, share), firm: 1 } };
}
const each = (a: Stance, b: Stance, t: number) => a.map((v, i) => mix(v ?? 0, b[i] ?? 0, t)) as Stance;

/** tip: how far the circle of the swing lies over when it lands: under a quarter turn it comes from above, over it from below. */
export interface Aim { tip: number; turn: number; high: number; far: number; lunge: { x: number; z: number } }
const head = new THREE.Vector3(), before = new THREE.Vector3(), best = new THREE.Vector3();
/** The blow that puts the edge of the axe closest to a place on a trunk. tip: which way it comes, see Aim. */
export function aimAt(at: { x: number; z: number }, target: THREE.Vector3, tip: number): Aim {
  const to = Math.atan2(target.x - at.x, target.z - at.z);
  let least = Infinity, aim: Aim = { tip, turn: to, high: 0, far: 1, lunge: { x: 0, z: 0 } };
  for (const turn of [to - 0.2, to, to + 0.2, to + 0.4]) for (let high = -1; high <= 0.8; high += 0.12) for (const far of [0.9, 1.1]) {
    onBlade(at, poseOf(DOWN, arc(0, far, high, tip), turn), AXE.head, head); onBlade(at, poseOf(DOWN, arc(0.06, far, high, tip), turn), AXE.head, before);
    head.addScaledVector(before.subVectors(head, before).normalize(), AXE.edge * 0.8);
    const miss = Math.hypot(target.x - head.x, (target.y - head.y) * 2.6, target.z - head.z) + Math.abs(turn - to) * 0.08;
    if (miss < least) { least = miss; aim = { tip, turn, high, far, lunge: { x: 0, z: 0 } }; best.copy(head); }
  }
  const x = target.x - best.x, z = target.z - best.z, most = Math.min(1, 0.7 / (Math.hypot(x, z) || 1));
  aim.lunge = { x: x * most, z: z * most };
  return aim;
}
/** up: 0 carries the axe at the side, 1 has it ready. lift: from 0, in the wood, to 1, ready again. */
export function ready(up: number, turn: number, now: number, from: Aim | null, lift: number): Pose {
  const angle = RAISED + Math.sin(now / 420) * 0.03;
  if (from && lift < 1) { const t = smooth(lift); return poseOf(each(DOWN, UP, out3(lift)), arc(angle * t, mix(from.far, WOUND.far, t), mix(from.high, 0, t), from.tip, t), turn + HIPS * t); }
  const t = smooth(up);
  return poseOf(each(CALM, UP, t), between(SHOULDERED, arc(angle, WOUND.far, 0, HIGH, 1), t), turn + HIPS * t);
}
export function swinging(t: number, aim: Aim, turn: number): Pose { const fast = t * (0.35 + 0.65 * t); return poseOf(each(UP, DOWN, smooth(t)), arc(RAISED * (1 - fast), mix(WOUND.far, aim.far, t), mix(0, aim.high, t), aim.tip, 1 - t), turn + HIPS * (1 - smooth(t))); }
/** Off a trunk that is too hard: thrown back and trembling, the body with it, and then lowered. t: from 0 to 1. up: how far it is up already for the next blow. */
export function flung(aim: Aim, t: number, turn: number, up = 0): Pose {
  const back = out3(clamp(t / 0.34)), lowers = smooth(clamp((t - 0.45) / 0.55)), rings = Math.sin(t * 95) * 0.11 * Math.exp(-t * 6);
  const u = smooth(up);
  return poseOf(each(each(each(DOWN, KNOCKED, back), CALM, lowers), UP, u), between(between(arc((RAISED + 0.15) * back + rings, mix(aim.far, WOUND.far, back), mix(aim.high, 0, back), aim.tip, back), SHOULDERED, lowers), arc(RAISED, WOUND.far, 0, HIGH, 1), u), turn + HIPS * u);
}
export const biting = (aim: Aim, t: number): Pose => poseOf(each(DOWN, [0.62, 0.2, 2.1, 0.9, 0, 0, 0.7, 0.6], out3(t)), arc(-0.03 * out3(t), aim.far, aim.high, aim.tip), aim.turn);

// Swings in a row at a stump, one flowing into the next. They all pass through the same place at the top, so nothing jumps between two of them.
/** height: 0 in the wood, 1 at the top. body: the same for the body, which goes ahead of the axe. */
const stroke = (aim: Aim, height: number, body: number, turn: number): Pose => poseOf(each(DOWN, UP, body), arc(RAISED * height, mix(aim.far, WOUND.far, height), mix(aim.high, 0, height), aim.tip, height), turn + HIPS * body);
/** Down into the wood, faster and faster. */
export const falling = (aim: Aim, t: number, turn: number) => stroke(aim, 1 - t * t, 1 - smooth(t), turn);
/** Out of the wood and up again, for the next one. */
export const rising = (aim: Aim, t: number, turn: number) => stroke(aim, smooth(t), smooth(clamp(t * 1.25)), turn);
/** Out of the wood and back to the side, after the last one. */
export function lowering(aim: Aim, t: number, turn: number): Pose { const k = smooth(t); return poseOf(each(DOWN, CALM, k), between(arc(0, aim.far, aim.high, aim.tip), SHOULDERED, k), turn); }
