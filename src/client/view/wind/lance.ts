// A thrust that goes on by itself as light: a slim body with a bright heart and two strands that wind around it. Where it ends, it opens into thin strands that bend apart and curl up. The Silver Sword's last stab sends one (view/features/tiers.ts).
import * as THREE from 'three';
import { clamp, mix } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const smooth = (t: number) => t * t * (3 - 2 * t);
const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xfbfdff)];
const FULL = Math.PI * 2;

/** from, far: how far from x, z its head is when it sets off at `at`, and when it ends at `ends`. */
export interface LanceOf { x: number; z: number; dir: number; from: number; far: number; at: number; ends: number; /** Half of its width, in tiles. */ wide: number; seed: number; tint: Tint; /** Made of Radiance: a star at its point, and straight rays where it ends instead of strands that curl up. */ star?: boolean }
/** long: how long it is, in tiles. twist: how far its strands wind away from it. opens: how far they bend apart at the end, in tiles. fades: how long that takes, in milliseconds. */
export interface LanceLook { long: number; high: number; strong: number; twist: number; strands: number; opens: number; fades: number }

/** Draws it for one picture. */
export function lance(air: Wind, { x, z, dir, from, far, at, ends, wide, seed, tint, star = false }: LanceOf, { long, high, strong, twist, strands, opens, fades }: LanceLook, now: number) {
  const q = clamp((now - at) / Math.max(1, ends - at)), over = clamp((now - ends) / fades), sin = Math.sin(dir), cos = Math.cos(dir);
  /** A place so far ahead, so far to the side and so far up. */
  const place = (on: number, aside: number, up: number) => { const px = x + sin * on + cos * aside, pz = z + cos * on - sin * aside; return new THREE.Vector3(px, aboveYou(px, pz) + Math.max(0.06, high + up), pz); };
  const show = (parts: number, own: number, paint: Tint, much: number, point: (s: number) => { p: THREE.Vector3; age: number; wide: number }) => {
    const points: RibbonPoint[] = []; let gone = 0;
    for (let i = 0; i <= parts; i++) { const next = point(i / parts); if (i) gone += points[i - 1]!.p.distanceTo(next.p); points.push({ ...next, gone }); }
    air.ribbon(points, much, own, paint, star);
  };
  const head = mix(from, far, q) + 0.25 * (1 - (1 - over) ** 2), closes = clamp(over / 0.45), tail = mix(Math.max(from - 0.35, head - long), head, smooth(closes));
  if (closes < 1) {
    // Widest shortly behind its point, like a blade of grass.
    const body = (s: number) => (s < 0.66 ? smooth(s / 0.66) ** 0.8 : 1 - ((s - 0.66) / 0.34) ** 1.4), left = 1 - closes;
    show(24, seed, tint, strong, s => ({ p: place(mix(tail, head, s), 0, 0), age: 0.05 + 0.4 * (1 - s) + 0.5 * closes, wide: wide * body(s) * (0.4 + 0.6 * left) }));
    for (const k of [0, 1]) show(18, seed + 0.37 * (k + 1), tint, strong * 0.9, s => {
      const way = k * Math.PI + s * 5.5 - now * 0.022 + seed * 6, out = twist * (1 - s) ** 0.7 * clamp(s * 5);
      return { p: place(mix(tail, head - 0.1, s), Math.cos(way) * out, Math.sin(way) * out), age: 0.1, wide: 0.05 * Math.sin(Math.PI * clamp(0.05 + 0.9 * s)) * left };
    });
    show(18, seed, HEART, strong, s => ({ p: place(mix(mix(tail, head, 0.35), head - 0.04, s), 0, 0), age: -0.5, wide: wide * 0.34 * body(s) * left }));
  }
  if (star) {
    // It flares up as it sets off and once more where it ends.
    const on = head - 0.12, size = (0.62 + 0.1 * Math.sin(now * 0.045) + 0.9 * Math.exp(-(((now - ends) / 70) ** 2))) * smooth(clamp((now - at) / 60)) * (1 - smooth(clamp(over / 0.6)));
    if (size > 0.02) for (const [ahead, aside, up] of [[1.25, 0, 0], [-0.7, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -0.75]] as const) for (const [paint, part, wider, own] of [[tint, 1, 0.17, -0.25], [HEART, 0.72, 0.09, -0.5]] as const)
      show(8, seed + part, paint, 1, s => ({ p: place(on + ahead * size * part * s, aside * size * part * s, up * size * part * s), age: own, wide: wider * size * 1.3 * (1 - s) ** 1.6 }));
  }
  if (over <= 0 || over >= 1) return;
  if (star) {
    for (let k = 0; k < strands * 2; k++) {
      const own = (k * 0.618 + seed) % 1, way = ((k + 0.4 * own) / (strands * 2) - 0.5) * 2.5, reach = opens * (k % 2 ? 0.75 : 1.15) * (0.85 + 0.3 * own), goes = 1 - (1 - clamp(over * 1.5)) ** 2.5, last = smooth(clamp((over - 0.2) / 0.8)); if (last >= goes) continue;
      show(10, own, tint, strong * clamp((1 - over) * 3), s => { const u = mix(last, goes, s) * reach; return { p: place(far + 0.1 + Math.cos(way) * u, Math.sin(way) * u, 0.1 * over), age: 0, wide: 0.1 * Math.sin(Math.PI * clamp(0.04 + 0.94 * s)) * (1 - 0.6 * over) }; });
    }
    return;
  }
  for (let k = 0; k < strands; k++) {
    const own = (k * 0.618 + seed) % 1, way = (k + 0.5 * own) / strands * FULL + seed, reach = 0.8 + 0.4 * own, first = 1 - (1 - clamp(over * (1.15 + 0.3 * own))) ** 2.4, last = smooth(clamp((over - 0.15) / 0.85)), turn = own < 0.5 ? 1 : -1;
    if (last >= first) continue;
    // Straight on at first, then further and further out, and rolled up at the tip.
    show(20, own, tint, strong * clamp((1 - over) * 3), s => {
      const u = mix(last, first, s), rolls = clamp((u - 0.62) / 0.38), spin = rolls * 4.6 * turn, curl = 0.2 * opens * rolls, out = opens * reach * u ** 1.9 - curl * (1 - Math.cos(spin)) * 0.8, on = far - 0.55 + 1.35 * opens * reach * (u - 0.38 * u * u) + curl * Math.sin(spin) * turn;
      return { p: place(on, Math.cos(way) * out, Math.sin(way) * out * 0.7 + 0.12 * over), age: 0.3 * over - 0.3, wide: 0.085 * Math.sin(Math.PI * clamp(0.05 + 0.92 * s)) ** 0.8 * (1 - 0.6 * over) };
    });
  }
}
