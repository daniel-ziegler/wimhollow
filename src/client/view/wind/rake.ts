// Three claws of shadow that tear through whoever stands there, one just after the other: a patch casts them (`claw` in rules/features/elements.ts). Dark strokes in the paint of all other air, each with a thin bright edge.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const DARK: Tint = [new THREE.Color(0x7b55d4), new THREE.Color(0x2c1a58)], EDGE: Tint = [new THREE.Color(0xe9d8ff), new THREE.Color(0xb48cf2)];
/** Milliseconds and tiles. runs: how long one claw takes. apart: between two of them, in time and in width. long: how far each tears. */
const RAKE = { runs: 130, fades: 340, late: 40, apart: 0.5, long: 3, high: 1.9, wide: 0.24 };
export const rakeLasts = RAKE.runs + RAKE.fades + 2 * RAKE.late;

/** Draws it for one picture. at: the enemy now. dir: the way it was cast. side: 1 or -1, from which side the claws come down. */
export function rake(air: Wind, at: { x: number; z: number }, dir: number, side: number, age: number) {
  const across = { x: Math.cos(dir) * side, z: -Math.sin(dir) * side };
  for (let i = 0; i < 3; i++) {
    const t = age - i * RAKE.late, off = (i - 1) * RAKE.apart, long = RAKE.long * (i === 1 ? 1 : 0.8);
    if (t <= 0) continue;
    const head = 1 - (1 - clamp(t / RAKE.runs)) ** 2, over = clamp((t - RAKE.runs) / RAKE.fades), tail = smooth(over) * 0.8;
    const stroke = (tint: Tint, wide: number, much: number, up: number) => {
      const points: RibbonPoint[] = [], parts = 16; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const u = mix(tail, head, k / parts), s = (u - 0.5) * long, bow = 0.28 * Math.sin(Math.PI * u);
        const p = new THREE.Vector3(at.x + across.x * s + Math.sin(dir) * (off + bow), mix(RAKE.high, 0.15, u) + up, at.z + across.z * s + Math.cos(dir) * (off + bow));
        if (k) gone += points[k - 1]!.p.distanceTo(p);
        points.push({ p, gone, age: 0.1 + 0.7 * over, wide: wide * Math.sin(Math.PI * clamp(0.06 + 0.88 * u)) ** 0.8 * (1 - 0.5 * over), nearer: 1.2 });
      }
      air.ribbon(points, much * (1 - over ** 2), i * 0.37, tint);
    };
    stroke(DARK, RAKE.wide, 1, 0); stroke(EDGE, RAKE.wide * 0.34, 1, 0.05);
  }
}
