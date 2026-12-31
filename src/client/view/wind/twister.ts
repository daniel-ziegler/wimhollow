// A whirlwind that stands around whoever a patch casts it on (`whirlwind` in rules/features/elements.ts): bands of air that wind upward and get wider toward the top. The wind of a dash runs outward along the ground instead (gale.ts), so people can tell the two apart.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import { TO_CAMERA } from './rake';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xeafaf6)];
/** Milliseconds and tiles. rises: how long a band is on its way up. fades: how long its tail takes to follow. turns: how far it winds around, in radians. low and top: how wide the whirlwind is at the ground and up there. */
const TWIST = { bands: 5, rises: 270, fades: 380, late: 28, turns: 8, low: 0.62, top: 1.25, high: 2.1, wide: 0.19 };
export const twisterLasts = TWIST.rises + TWIST.fades + (TWIST.bands - 1) * TWIST.late;

export interface TwisterOf { at: () => { x: number; z: number }; from: number; seed: number; /** 1 is for somebody as large as an imp. */ size: number }

/** Draws it for one picture. */
export function twister(air: Wind, { at, from, seed, size }: TwisterOf, tint: Tint, now: number) {
  const { x, z } = at(), side = seed < 0.5 ? 1 : -1, ground = aboveYou(x, z);
  for (let i = 0; i < TWIST.bands; i++) {
    const t = now - from - i * TWIST.late, own = (i * 0.618 + seed) % 1; if (t <= 0) continue;
    const head = 1 - (1 - clamp(t / TWIST.rises)) ** 1.6, tail = smooth(clamp((t - TWIST.rises * 0.45) / (TWIST.rises * 0.55 + TWIST.fades))); if (tail >= 0.99) continue;
    const over = clamp((t - TWIST.rises) / TWIST.fades), start = (i / TWIST.bands + seed) * Math.PI * 2, top = TWIST.high * (0.8 + 0.3 * own);
    const band = (paint: Tint, much: number, a: number, b: number, broad: number, young: number, nearer: number) => {
      const points: RibbonPoint[] = [], parts = 40; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const s = k / parts, u = mix(a, b, s), r = mix(TWIST.low, TWIST.top, u ** 1.3) * size * (1 + 0.15 * over), way = start + side * TWIST.turns * u;
        const p = new THREE.Vector3(x + Math.sin(way) * r, ground + (0.08 + top * u) * size, z + Math.cos(way) * r);
        if (k) gone += points[k - 1]!.p.distanceTo(p);
        // Thin where it passes in front, so that whoever stands inside can be seen.
        const front = clamp(Math.cos(way - TO_CAMERA)), body = Math.sin(Math.PI * clamp(0.05 + 0.9 * s)) ** 0.7;
        points.push({ p, gone, age: young + 0.35 * (1 - s) + 0.35 * over, wide: broad * size * body * (0.6 + 0.6 * u) * (1 - 0.6 * front) * (1 - 0.5 * over), nearer });
      }
      air.ribbon(points, much, own, paint);
    };
    const much = smooth(clamp(t / 60)) * (1 - over ** 2);
    band(tint, much * 0.9, tail, head, TWIST.wide, 0.05, 0); band(HEART, much, mix(tail, head, 0.45), mix(tail, head, 0.97), TWIST.wide * 0.25, -0.3, 0.05);
  }
}
