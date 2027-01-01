// The white line of a stab: a slim body of light that lies along the weapon as it is drawn, from its shaft through its point and on. It is worked out anew for every picture, so it never comes apart from the weapon, whichever way that points and wherever the camera is.
import * as THREE from 'three';
import { clamp, mix } from '../../../rules/numbers';
import type { Pose } from '../../game';
import { onBlade } from '../people';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xfbfdff)];
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Widest a little behind its front, like a blade of grass. */
const body = (s: number) => (s < 0.7 ? smooth(s / 0.7) ** 0.7 : 1 - ((s - 0.7) / 0.3) ** 1.7);

/** from, to: where on the weapon it begins and ends, in tiles from the hand, also past its point. wide: half of its width, in tiles. over: how far it has faded, from 0 to 1. */
export interface ThrustOf { at: { x: number; z: number; facing: number }; pose: Pose; from: number; to: number; wide: number; strong: number; over: number; seed: number; tint: Tint; /** With an element in the weapon its edge is that color and its middle the light side of it, instead of white. */ element?: boolean }

export function thrust(air: Wind, { at, pose, from, to, wide, strong, over, seed, tint, element }: ThrustOf) {
  if (over >= 1 || to - from < 0.05) return;
  // A short one is slim too, or it would look like a kite as it sets off.
  const slim = wide * clamp((to - from) / 1.3);
  const tail = onBlade(at, pose, from, new THREE.Vector3()), head = onBlade(at, pose, to, new THREE.Vector3()), long = to - from, left = 1 - over;
  const show = (first: number, last: number, much: number, paint: Tint, age: number) => {
    const points: RibbonPoint[] = [];
    for (let i = 0; i <= 20; i++) { const s = i / 20, u = mix(first, last, s); points.push({ p: tail.clone().lerp(head, u), gone: from + long * u, age, wide: slim * much * body(s) * (0.35 + 0.65 * left), nearer: slim * 1.3 + 0.2 }); }
    air.ribbon(points, strong * clamp(left * 1.6), seed, paint);
  };
  show(0, 1, 1, element ? [tint[0].clone().lerp(tint[1], 0.7), tint[1]] : tint, 0.05 + 0.6 * over);
  show(0.12, 0.97, 0.42, element ? [tint[0], tint[0]] : HEART, -0.5);
}
