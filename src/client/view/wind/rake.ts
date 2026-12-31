// Three claws of shadow that tear through whoever stands there, one just after the other: a patch casts them (`claw` in rules/features/elements.ts). Dark strokes in the paint of all other air, each with a thin bright edge.
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const DARK: Tint = [new THREE.Color(0x7b55d4), new THREE.Color(0x2c1a58)], EDGE: Tint = [new THREE.Color(0xfaf2ff), new THREE.Color(0xc9a6ff)];
/** Milliseconds and tiles. runs: how long one claw takes. apart: between two of them, in time and in width. long: how far each tears. */
const RAKE = { runs: 130, fades: 340, late: 40, apart: 0.5, long: 3, high: 1.9, wide: 0.28 };
export const rakeLasts = RAKE.runs + RAKE.fades + 2 * RAKE.late;

/** Which way it is from the ground to the camera, in radians. */
export const TO_CAMERA = THREE.MathUtils.degToRad(42);
/** From which side the claws come down, 1 or -1: always toward the camera. Away from it, falling and going away cancel each other out in the picture, and the claws look like flat smears. */
export const rakesFrom = (dir: number) => { const near = Math.sin(TO_CAMERA) * Math.cos(dir) - Math.cos(TO_CAMERA) * Math.sin(dir); return Math.abs(near) < 0.2 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(near); };

/** Draws it for one picture. at: the enemy now. dir: the way it was cast. side: 1 or -1, see `rakesFrom`. size: 1 is for somebody as large as an imp. */
export function rake(air: Wind, at: { x: number; z: number }, dir: number, side: number, age: number, size = 1) {
  const across = { x: Math.cos(dir) * side, z: -Math.sin(dir) * side };
  for (let i = 0; i < 3; i++) {
    const t = age - i * RAKE.late, off = (i - 1) * RAKE.apart * size, long = RAKE.long * size * (i === 1 ? 1 : 0.8);
    if (t <= 0) continue;
    const head = 1 - (1 - clamp(t / RAKE.runs)) ** 2, over = clamp((t - RAKE.runs) / RAKE.fades), tail = smooth(over) * 0.8;
    const stroke = (tint: Tint, wide: number, much: number, up: number) => {
      const points: RibbonPoint[] = [], parts = 16; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const u = mix(tail, head, k / parts), s = (u - 0.5) * long, bow = 0.28 * size * Math.sin(Math.PI * u);
        const p = new THREE.Vector3(at.x + across.x * s + Math.sin(dir) * (off + bow), mix(RAKE.high * size, 0.15, u) + up, at.z + across.z * s + Math.cos(dir) * (off + bow));
        if (k) gone += points[k - 1]!.p.distanceTo(p);
        points.push({ p, gone, age: 0.1 + 0.7 * over, wide: wide * size * Math.sin(Math.PI * clamp(0.06 + 0.88 * u)) ** 0.8 * (1 - 0.5 * over), nearer: 2.2 * size });
      }
      air.ribbon(points, much * (1 - over ** 2), i * 0.37, tint);
    };
    stroke(DARK, RAKE.wide, 1, 0); stroke(EDGE, RAKE.wide * 0.42, 1, 0.05);
  }
}
