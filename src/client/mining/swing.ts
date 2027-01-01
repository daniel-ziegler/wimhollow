// How a pickaxe moves: up over the shoulder, down in 80 milliseconds, a hold with its point in the rock, and up again. Off a rock that is too hard for it, it bounces.
import * as THREE from 'three';
import type { Blade, Pose } from '../game';
import { between, onBlade, SHOULDERED } from '../view/people';
import { poseOf, type Stance } from '../view/features/combat';
import { clamp, mix, out3, smooth } from '../../rules/numbers';
import { HEAD, POINT } from '../view/gear/picks';

const CALM: Stance = [0, 0, 0, 0, 0, 0, 0, 0];
/** Ready with the pickaxe up, strained further back, and bent over the rock. */
const UP: Stance = [-0.42, -0.16, -0.4, -0.55, 0, 0, 1, 0.3], STRAINED: Stance = [-0.75, -0.44, -1.4, -1, 0, 0, 1, 0.4], DOWN: Stance = [0.3, 0.38, 2.9, 1, 0, 0, 0.55, 0.5];
/** Knocked back by a rock that didn't give. */
const KNOCKED: Stance = [-0.6, -0.5, -1.9, -0.9, 0, 0, 1, 0.25];
/** Angles go from ahead over the top to behind, in radians. */
const RAISED = 2.05, FURTHEST = 2.85, TIP = 0.3;
const AHEAD = new THREE.Vector3(0, 0, 1), OVER = new THREE.Vector3(-Math.sin(TIP), Math.cos(TIP), 0);
const point = new THREE.Vector3(), going = new THREE.Vector3(), side = new THREE.Vector3(), above = new THREE.Vector3();
/** Arm and pickaxe turn around the shoulder in one flat circle, tipped sideways so that it passes the head. The point leads all the way. */
function arc(angle: number, far: number): Blade {
  const c = Math.cos(angle), s = Math.sin(angle), back = smooth(angle / RAISED);
  point.set(0, 0, 0).addScaledVector(AHEAD, c).addScaledVector(OVER, s); going.set(0, 0, 0).addScaledVector(AHEAD, s).addScaledVector(OVER, -c);
  const yaw = Math.atan2(point.x, point.z);
  side.set(Math.cos(yaw), 0, -Math.sin(yaw)); above.crossVectors(point, side);
  return { yaw, elev: Math.asin(clamp((point.y + 1) / 2) * 2 - 1), wrist: 0, roll: Math.atan2(going.dot(above), going.dot(side)), far, hands: { yaw: mix(0.5, -0.3, back), elev: mix(angle * 0.6 - 0.1, 0.35, back) }, second: { at: mix(0.2, 0.4, back), firm: 1 } };
}
const each = (a: Stance, b: Stance, t: number) => a.map((v, i) => mix(v ?? 0, b[i] ?? 0, t)) as unknown as Stance;

/** Where a blow ends: which way they face, how far down the arm goes, and how far they lean over to get there. */
export interface Aim { turn: number; angle: number; far: number; lunge: { x: number; z: number } }
const head = new THREE.Vector3(), before = new THREE.Vector3(), best = new THREE.Vector3();
/** The blow that puts the point of the pickaxe closest to a place on the rock. */
export function aimAt(at: { x: number; z: number }, target: THREE.Vector3): Aim {
  const to = Math.atan2(target.x - at.x, target.z - at.z);
  let least = Infinity, aim: Aim = { turn: to, angle: 0, far: 1.2, lunge: { x: 0, z: 0 } };
  for (const turn of [to - 0.15, to, to + 0.15, to + 0.3, to + 0.45]) for (let angle = -0.6; angle <= 0.95; angle += 0.155) for (const far of [1, 1.2, 1.4]) {
    onBlade(at, poseOf(DOWN, arc(angle, far), turn), HEAD, head); onBlade(at, poseOf(DOWN, arc(angle + 0.06, far), turn), HEAD, before);
    head.addScaledVector(before.subVectors(head, before).normalize(), POINT * 0.86);
    // Up and down counts most, because leaning over makes up for the rest.
    const miss = Math.hypot(target.x - head.x, (target.y - head.y) * 2.2, target.z - head.z) + Math.abs(turn - to) * 0.08;
    if (miss < least) { least = miss; aim = { turn, angle, far, lunge: { x: 0, z: 0 } }; best.copy(head); }
  }
  const x = target.x - best.x, z = target.z - best.z, most = Math.min(1, 0.42 / (Math.hypot(x, z) || 1));
  aim.lunge = { x: x * most, z: z * most };
  return aim;
}

/** What the arm does. up: 0 carries the pickaxe at the side, 1 has it raised. strain: how much further back. */
export interface Arm { up: number; strain: number }
export function raised({ up, strain }: Arm, turn: number, now: number, from: Aim | null, lift: number): Pose {
  const shake = Math.sin(now / 17) * 0.025 * strain * strain, angle = mix(RAISED, FURTHEST, strain) + shake + Math.sin(now / 420) * 0.03 * (1 - strain);
  if (from && lift < 1) {
    // Out of the rock the way it came: first pulled free, then up over the shoulder.
    const t = smooth(lift);
    return poseOf(each(DOWN, each(UP, STRAINED, strain), out3(lift)), arc(mix(from.angle, angle, t), mix(from.far, 1.15, t)), turn);
  }
  const t = smooth(up);
  return poseOf(each(CALM, each(UP, STRAINED, strain), t), between(SHOULDERED, arc(angle, 1.15), t), turn);
}
/** On the way down. t: from 0 to 1. strain: how far back it came from. */
export function falling(t: number, aim: Aim, strain: number, turn: number): Pose {
  const fast = t * (0.4 + 0.6 * t);
  return poseOf(each(each(UP, STRAINED, strain), DOWN, smooth(t)), arc(mix(mix(RAISED, FURTHEST, strain), aim.angle, fast), mix(1.15, aim.far, t)), turn);
}
/** Off a rock that is too hard: thrown back over the shoulder and trembling, the body with it, and then lowered. t: from 0 to 1. up: how far it is up already for the next blow. */
export function flung(aim: Aim, t: number, turn: number, up = 0): Pose {
  const back = out3(clamp(t / 0.34)), lowers = smooth(clamp((t - 0.45) / 0.55)), rings = Math.sin(t * 95) * 0.11 * Math.exp(-t * 6);
  const u = smooth(up);
  return poseOf(each(each(each(DOWN, KNOCKED, back), CALM, lowers), UP, u), between(between(arc(mix(aim.angle, RAISED + 0.3, back) + rings, mix(aim.far, 1.2, back)), SHOULDERED, lowers), arc(RAISED, 1.15), u), turn);
}
/** In the rock. It sinks in a little further while it is held there. */
export const biting = (aim: Aim, t: number): Pose => poseOf(each(DOWN, [0.34, 0.42, 3.3, 1, 0, 0, 0.55, 0.5], out3(t)), arc(aim.angle - 0.035 * out3(t), aim.far), aim.turn);

/** How far it is out of the wood or the rock again, from 0 to 1. Whoever strikes before it is all the way up gets it there just in time. */
export const liftsFor = (lifts: number, now: number, blow: { begun: number; had: number; from: number } | null): number =>
  lifts < 1 && blow && blow.from > blow.begun ? Math.max(lifts, clamp(blow.had + (1 - blow.had) * (now - blow.begun) / (blow.from - blow.begun))) : lifts;
/** Which way they turn while the tool goes to the back: all the way to where they look by the time it is there. */
export const turnsBack = (turn: number, facing: number, out: number): number => facing + Math.atan2(Math.sin(turn - facing), Math.cos(turn - facing)) * smooth(clamp(out * 2));
/** How far a tool is out after this picture: from the back to the hand before the first blow, and back again a little slower. */
export const takesOut = (out: number, busy: boolean, seconds: number): number => clamp(out + seconds / (busy ? 0.15 : -0.3));
