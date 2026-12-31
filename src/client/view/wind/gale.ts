// Wind that breaks loose around someone and whirls outward: a few broad strokes of air that set off at their feet, bend around them and lie down along the edge of what it reaches. The boots' ring for wind (view/features/buckle.ts).
// Every stroke has its own length, breadth and moment, so that it looks painted and not like a ring drawn with a compass.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const FULL = Math.PI * 2, HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xeafaf6)];

export interface GaleOf { x: number; z: number; far: number; at: number; seed: number; tint: Tint; /** Of the bright line in each broad stroke. White without it. */ heart?: Tint }
/** runs: how long a stroke is on its way, in milliseconds. fades: how long its tail takes to follow. strokes: how many broad ones, and there are as many thin ones between them. turns: how far they bend around, in radians. wide: half of the breadth of a broad one, in tiles. */
export interface GaleLook { runs: number; fades: number; strokes: number; turns: number; wide: number; strong: number }
/** The longest that any part of it can be seen. */
export const galeLasts = ({ runs, fades }: GaleLook) => (runs + fades) * 1.45;

/** Draws it for one picture. */
export function gale(air: Wind, { x, z, far, at, seed, tint, heart = HEART }: GaleOf, { runs, fades, strokes, turns, wide, strong }: GaleLook, now: number) {
  const many = Math.max(1, Math.round(strokes)), side = seed < 0.5 ? 1 : -1;
  for (let i = 0; i < many * 2; i++) {
    const thin = i % 2 === 1, own = (i * 0.618 + seed) % 1, other = (i * 0.414 + seed * 3) % 1, late = (thin ? 0.14 : 0) + 0.16 * other, t = (now - at) / runs - late;
    if (t <= 0) continue;
    const head = 1 - (1 - clamp(t)) ** 2, tail = smooth(clamp((t * runs - runs * 0.55) / (runs * 0.45 + fades))); if (tail >= 0.995) continue;
    const from = (i / (many * 2) + 0.05 * (own - 0.5)) * FULL + seed * FULL, bends = turns * (0.8 + 0.45 * own), out = far * (thin ? mix(0.62, 0.86, other) : mix(0.92, 1, other)), high = thin ? mix(0.35, 0.75, own) : mix(0.12, 0.34, own), over = clamp((t - 0.75) / 0.9);
    const show = (paint: Tint, much: number, a: number, b: number, broad: number, first: number, up: number) => {
      const points: RibbonPoint[] = [], parts = 26; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const s = k / parts, u = mix(a, b, s), r = mix(0.28, out, 1 - (1 - u) ** 2.1), way = from + side * bends * u ** 0.85, px = x + Math.sin(way) * r, pz = z + Math.cos(way) * r;
        // It lifts off in the middle of its way and settles again.
        const p = new THREE.Vector3(px, aboveYou(px, pz) + Math.max(0.07, high * (0.35 + 1.1 * Math.sin(Math.PI * Math.min(1, u * 0.9))) + up), pz);
        if (k) gone += points[k - 1]!.p.distanceTo(p);
        // Broadest behind its head, and long and thin toward its tail.
        const body = s < 0.7 ? (s / 0.7) ** 1.25 : 1 - ((s - 0.7) / 0.3) ** 1.9;
        points.push({ p, gone, age: first + 0.45 * (1 - s) + 0.35 * over, wide: broad * body * (0.45 + 0.55 * Math.min(1, r / far * 1.3)) * (1 - 0.55 * over) });
      }
      air.ribbon(points, much, own + first, paint);
    };
    const much = strong * smooth(clamp(t * 7)) * (thin ? 0.75 : 1);
    show(tint, much * 0.85, tail, head, wide * (thin ? 0.38 : 0.8 + 0.4 * other), 0.05, 0);
    if (!thin) show(heart, much, mix(tail, head, 0.5), mix(tail, head, 0.97), wide * 0.2, -0.3, 0.05);
  }
}
