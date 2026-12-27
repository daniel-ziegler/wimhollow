// How an axe goes into a trunk: from the side, back over the shoulder and round into the wood. And how the saw goes back and forth.
import * as THREE from 'three';
import type { Blade, Pose } from '../game';
import { CARRY, onBlade } from '../view/people';
import { poseOf, type Stance } from '../view/features/combat';
import { clamp, mix, out3, smooth } from '../../rules/numbers';

/** How far the head of an axe is from the hand, and its edge from the handle, in tiles. */
export const AXE = { head: 0.8, edge: 0.28 };
const CALM: Stance = [0, 0, 0, 0, 0, 0, 0, 0], UP: Stance = [-0.7, -0.08, 0.6, -0.5, 0, 0, 1, 0.35], DOWN: Stance = [0.55, 0.16, 1.9, 0.9, 0, 0, 0.7, 0.6];
/** Angles go from ahead around the side to behind, in radians. TIP is how far the circle lies over to the side when the axe lands, and HIGH when it is up. */
const RAISED = 2.05, TIP = 0.75, HIGH = 0.25;
const ahead = new THREE.Vector3(), over = new THREE.Vector3(), point = new THREE.Vector3(), going = new THREE.Vector3(), side = new THREE.Vector3(), above = new THREE.Vector3();
/** Arm and axe turn around the shoulder in one flat circle that ends straight ahead, `high` radians up. The edge leads all the way. */
function arc(angle: number, far: number, high: number, share = 0): Blade {
  const tip = mix(TIP, HIGH, share);
  ahead.set(0, Math.sin(high), Math.cos(high)); over.set(-Math.sin(tip), Math.cos(tip) * Math.cos(high), -Math.cos(tip) * Math.sin(high));
  const c = Math.cos(angle), s = Math.sin(angle);
  point.set(0, 0, 0).addScaledVector(ahead, c).addScaledVector(over, s); going.set(0, 0, 0).addScaledVector(ahead, s).addScaledVector(over, -c);
  const yaw = Math.atan2(point.x, point.z);
  side.set(Math.cos(yaw), 0, -Math.sin(yaw)); above.crossVectors(point, side);
  return { yaw, elev: Math.asin(clamp((point.y + 1) / 2) * 2 - 1), wrist: 0, roll: Math.atan2(going.dot(above), going.dot(side)), far };
}
const each = (a: Stance, b: Stance, t: number) => a.map((v, i) => mix(v ?? 0, b[i] ?? 0, t)) as Stance;
const blend = (a: Blade, b: Blade, t: number): Blade => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), loose: mix(a.loose ?? 0, b.loose ?? 0, t) });

export interface Aim { turn: number; high: number; far: number; lunge: { x: number; z: number } }
const head = new THREE.Vector3(), before = new THREE.Vector3(), best = new THREE.Vector3();
/** The blow that puts the edge of the axe closest to a place on a trunk. */
export function aimAt(at: { x: number; z: number }, target: THREE.Vector3): Aim {
  const to = Math.atan2(target.x - at.x, target.z - at.z);
  let least = Infinity, aim: Aim = { turn: to, high: 0, far: 1, lunge: { x: 0, z: 0 } };
  for (const turn of [to - 0.2, to, to + 0.2, to + 0.4]) for (let high = -1; high <= 0.8; high += 0.12) for (const far of [0.9, 1.1]) {
    onBlade(at, poseOf(DOWN, arc(0, far, high), turn), AXE.head, head); onBlade(at, poseOf(DOWN, arc(0.06, far, high), turn), AXE.head, before);
    head.addScaledVector(before.subVectors(head, before).normalize(), AXE.edge * 0.8);
    const miss = Math.hypot(target.x - head.x, (target.y - head.y) * 2.6, target.z - head.z) + Math.abs(turn - to) * 0.08;
    if (miss < least) { least = miss; aim = { turn, high, far, lunge: { x: 0, z: 0 } }; best.copy(head); }
  }
  const x = target.x - best.x, z = target.z - best.z, most = Math.min(1, 0.5 / (Math.hypot(x, z) || 1));
  aim.lunge = { x: x * most, z: z * most };
  return aim;
}
/** up: 0 carries the axe at the side, 1 has it ready. lift: from 0, in the wood, to 1, ready again. */
export function ready(up: number, turn: number, now: number, from: Aim | null, lift: number): Pose {
  const angle = RAISED + Math.sin(now / 420) * 0.03;
  if (from && lift < 1) { const t = smooth(lift); return poseOf(each(DOWN, UP, out3(lift)), arc(angle * t, mix(from.far, 1.05, t), mix(from.high, 0, t), t), turn); }
  const t = smooth(up);
  return poseOf(each(CALM, UP, t), blend(CARRY, arc(angle, 1.05, 0, 1), t), turn);
}
export function swinging(t: number, aim: Aim, turn: number): Pose { const fast = t * (0.35 + 0.65 * t); return poseOf(each(UP, DOWN, smooth(t)), arc(RAISED * (1 - fast), mix(1.05, aim.far, t), mix(0, aim.high, t), 1 - t), turn); }
export const biting = (aim: Aim, t: number): Pose => poseOf(each(DOWN, [0.62, 0.2, 2.1, 0.9, 0, 0, 0.7, 0.6], out3(t)), arc(-0.03 * out3(t), aim.far, aim.high), aim.turn);

/** With the saw against the trunk. at: from -1, pulled back, to 1, pushed all the way. */
export function sawing(at: number, turn: number, up: number, /** Which side of the trunk they stand on. The bow of the saw is always in front of it. */ side: 1 | -1): Pose {
  const t = smooth(up);
  return poseOf(each(CALM, [-0.12 + 0.3 * at, 0.2 + 0.08 * at, 2, 0.8, 0.4, 0.5 + 0.2 * at, 0.7, 0.5], t), blend(CARRY, { yaw: 0, elev: -0.1, wrist: 0, roll: side < 0 ? Math.PI : 0, far: 1.05 + 0.32 * at }, t), turn);
}
/** along: where the middle of the saw is from the hand. */
export const SAW = { along: 0.68 };
