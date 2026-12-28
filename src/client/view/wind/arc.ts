// An arc of air that leaves a blade and flies on, as wide all the way. The Silver Sword's right click sends one (view/features/right-clicks-more.ts).
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xf4fdff)];
/** In tiles, and how long it takes to go at its end, in milliseconds. */
const HIGH = 0.6, FADES = 190;

/** Where it left from, which way, and how far it flies. wide: to each side, in tiles. */
export interface ArcOf { x: number; z: number; dir: number; far: number; wide: number; at: number; seed: number; tint: Tint; /** The deeper colors of an element, around the rest. */ rim: Tint | null }

/** Draws it for one picture. Returns false once it is over. */
export function flyingArc(air: Wind, { x, z, dir, far, wide, at, seed, tint, rim }: ArcOf, { from, speed }: { from: number; speed: number }, { thick, bends }: { thick: number; bends: number }, now: number): boolean {
  const ms = now - at, goes = Math.max(0, far - from) / speed * 1000, over = clamp((ms - goes) / FADES), sin = Math.sin(dir), cos = Math.cos(dir);
  if (over >= 1) return false;
  const head = from + Math.min(ms, goes) / 1000 * speed + 0.45 * over * (2 - over), opens = 0.55 + 0.45 * clamp(ms / 50);
  /** One crescent, so far behind the front. It is thickest in the middle and runs out into points. */
  const crescent = (behind: number, span: number, broad: number, strong: number, paint: Tint, own: number, age: number) => {
    const points: RibbonPoint[] = []; let gone = 0;
    for (let i = 0; i <= 26; i++) {
      const u = i / 13 - 1, side = u * wide * span * opens, on = head - behind - bends * u * u * span, px = x + sin * on + cos * side, pz = z + cos * on - sin * side, p = new THREE.Vector3(px, aboveYou(px, pz) + HIGH, pz);
      if (i) gone += points[i - 1]!.p.distanceTo(p);
      points.push({ p, gone, age, wide: broad * (1 - u * u) ** 0.8 * (1 - 0.75 * over) });
    }
    air.ribbon(points, strong * (1 - over), own, paint);
  };
  crescent(0.42, 0.82, thick * 0.55, rim ? 0.85 : 0.5, rim ?? tint, seed + 0.4, 0.45 + 0.4 * over);
  if (rim) crescent(0.2, 1.05, thick * 1.35, 1, rim, seed + 0.7, 0.1 + 0.6 * over);
  crescent(0.12, 1, thick * (rim ? 0.8 : 1), 1, tint, seed, 0.1 + 0.6 * over);
  crescent(0, 0.96, thick * 0.16, 1, HEART, seed, -0.5);
  return true;
}
