// A slanted line of air that a blade drags off the ground and up, from low on the right to high on the left. It flies on, as wide all the way, and fades while it still moves. The Silver Sword's right click sends one (view/features/right-clicks-more.ts).
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xf4fdff)];
/** How long the blade drags it along before it lets go, and how long the line takes from its low end to its high one, in milliseconds. */
export const DRAGS = 60;
const DRAWN = 85;
/** Which way the camera looks. */
const EYE = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')), SEEN = new THREE.Vector3();
/** From anywhere to the camera, along the ground. */
const TO_CAMERA = new THREE.Vector2(Math.sin(0.733), Math.cos(0.733));
/** Heights in tiles: its low end stays just over the grass. */
const LOW = 0.1, FLAT = 0.5;
/** From which part of its way on it fades, and how long it still moves after its way is over, slower and slower, in milliseconds. */
const FADES = 0.5, DRIFTS = 170;

/** Where it left from, which way, and how far it flies. wide: to each side, in tiles. at: when the blade lets go of it. */
export interface ArcOf { x: number; z: number; dir: number; far: number; wide: number; at: number; seed: number; tint: Tint; /** The deeper colors of an element, around the rest. */ rim: Tint | null; /** Something stopped it, so it doesn't drift on. */ stopped?: boolean }

/** Draws it for one picture. Returns false once it is over. high: how far up its left end is, and lags: how far behind the low one, in tiles. */
export function flyingArc(air: Wind, { x, z, dir, far, wide, at, seed, tint, rim, stopped }: ArcOf, { from, speed }: { from: number; speed: number }, { thick: most, bends: bent, high: rises, lags: stays }: { thick: number; bends: number; high: number; lags: number }, now: number): boolean {
  const ms = now - at, goes = Math.max(0, far - from) / speed * 1000, rest = ms - goes, sin = Math.sin(dir), cos = Math.cos(dir);
  if (rest >= DRIFTS) return false;
  const begins = goes * FADES, over = clamp((ms - begins) / (goes + DRIFTS - begins)), late = clamp(rest / DRIFTS);
  const head = from + Math.min(goes, Math.max(0, ms)) / 1000 * speed + (stopped ? 0.15 : DRIFTS / 1000 * speed * 0.4) * late * (2 - late), shown = smooth(clamp((ms + DRAGS) / DRAWN)), left = (1 - over) ** 1.2;
  if (shown < 0.05) return true;
  const spot = (on: number, side: number, up: number) => { const px = x + sin * on + cos * side, pz = z + cos * on - sin * side; return new THREE.Vector3(px, aboveYou(px, pz) + up, pz); };
  // Flying to the left or down in the picture, its high end comes toward the camera, and height would make it look shorter there. So it lies flatter then, and is thinner the shorter it still looks.
  const nears = Math.max(0, TO_CAMERA.x * cos - TO_CAMERA.y * sin), high = mix(rises, Math.min(rises, FLAT), nears), lags = stays * (1 - nears);
  const long = SEEN.subVectors(spot(-lags, wide, high), spot(0, -wide, LOW)).projectOnPlane(EYE).length(), looks = clamp(long / (2.2 * wide)), thick = most * mix(0.35, 1, looks), bends = bent * looks;
  const line = (n: number, strong: number, paint: Tint, own: number, age: number, at: (q: number) => { p: THREE.Vector3; wide: number }) => {
    const points: RibbonPoint[] = []; let gone = 0;
    for (let i = 0; i <= n; i++) { const { p, wide } = at(i / n); if (i) gone += points[i - 1]!.p.distanceTo(p); points.push({ p, gone, age, wide }); }
    air.ribbon(points, strong * left, own, paint);
  };
  /** One slanted crescent, so far behind the front. It is thickest in the middle and runs out into points. */
  const crescent = (behind: number, span: number, broad: number, strong: number, paint: Tint, own: number, age: number) => line(26, strong, paint, own, age, q => {
    const u = (2 * q * shown - 1) * span, across = 2 * q - 1;
    return { p: spot(head - behind - bends * u * u - lags * (u + 1) / 2, u * wide, mix(LOW, high, (u + 1) / 2)), wide: broad * (1 - across * across) ** 0.8 * (1 - 0.6 * over) * shown };
  });
  crescent(0.42, 0.82, thick * 0.55, rim ? 0.85 : 0.5, rim ?? tint, seed + 0.4, 0.35 + 0.4 * over);
  if (rim) crescent(0.2, 1.05, thick * 1.35, 1, rim, seed + 0.7, 0.1 + 0.5 * over);
  crescent(0.12, 1, thick * (rim ? 0.8 : 1), 1, tint, seed, 0.1 + 0.5 * over);
  crescent(0, 0.96, thick * 0.16, 1, HEART, seed, -0.5);
  // Its low end draws a thin line over the grass.
  const drawn = Math.min(1.4, head - from);
  if (drawn > 0.2) line(10, 0.6, rim ?? tint, seed + 0.9, 0.2 + 0.5 * over, q => ({ p: spot(head - bends - drawn * (1 - q), -wide * 0.97, LOW), wide: thick * 0.22 * q }));
  return true;
}
