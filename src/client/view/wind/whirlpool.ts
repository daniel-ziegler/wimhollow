// What the hole of a Shadow bolt pulls in (features/magic-bolts.ts): long arms of dark air that run over the ground in a bend and vanish in its middle. They begin as far out as it pulls.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const DARK: Tint = [new THREE.Color(0x4a2270), new THREE.Color(0x24103c)], EDGE: Tint = [new THREE.Color(0xc77df2), new THREE.Color(0x8a46c8)];
/** run: how long an arm is on its way in, in milliseconds. long: how much of the way it covers. bends: how far around it goes, in radians. */
const POOL = { arms: 7, run: 700, long: 0.75, bends: 2.9, wide: 0.24 };

export interface WhirlpoolOf { x: number; z: number; from: number; ends: number; /** How far it pulls, in tiles. */ far: number; seed: number; quiet: boolean }

/** Draws it for one picture. */
export function whirlpool(air: Wind, { x, z, from, ends, far, seed }: WhirlpoolOf, now: number) {
  const ground = aboveYou(x, z), much = smooth(clamp((now - from) / 120)) * smooth(clamp((ends - now) / 180));
  for (let i = 0; i < POOL.arms; i++) {
    // Each sets off again once it is in, a little further around and not as far out as the one before.
    const on = (now - from) / POOL.run + i * 0.618 % 1, round = Math.floor(on), own = (i * 0.618 + round * 0.37 + seed) % 1, head = (on - round) * (1 + POOL.long), a = clamp(head - POOL.long), b = clamp(head);
    if (b - a < 0.03) continue;
    const start = (i / POOL.arms + seed + round * 0.13) * Math.PI * 2, out = far * (0.72 + 0.28 * own);
    const arm = (paint: Tint, strong: number, broad: number, nearer: number) => {
      const points: RibbonPoint[] = [], parts = 26; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const s = k / parts, u = mix(a, b, s), r = out * (1 - u) ** 0.85 + 0.12, way = start + POOL.bends * u ** 1.3, p = new THREE.Vector3(x + Math.sin(way) * r, ground + 0.1, z + Math.cos(way) * r);
        if (k) gone += points[k - 1]!.p.distanceTo(p);
        points.push({ p, gone, age: 0.3 * (1 - s), wide: broad * Math.min(1, 2.2 * s) * Math.min(1, 5 * (1 - s)) * (0.45 + 0.55 * s), nearer });
      }
      air.ribbon(points, strong * much, own, paint);
    };
    arm(DARK, 1, POOL.wide, 0); arm(EDGE, 0.9, POOL.wide * 0.3, 0.05);
  }
}
