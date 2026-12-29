// The silk that every patch is sewn with (rules/features/silk.ts): a hank of soft thread, twisted once and tied in the middle. Each of the four has its own color, and the better ones hold more thread and a little light.
import type { Shape } from '../items';
import { put } from '../shapes';
import { soft, tube, type Tones } from '../soft';
import { ball, glint, join, TAU } from './pieces';
import * as THREE from 'three';

/** One round of thread: long and narrow, crossing itself in the middle. */
const round = (tall: number, wide: number, off: number, thick: number, tones: Tones) => soft(tube(Array.from({ length: 41 }, (_, i) => {
  const a = i / 40 * TAU;
  return [Math.sin(2 * a) * wide, 0.27 + Math.cos(a) * tall, Math.sin(a) * 0.045 + off] as const;
}), () => thick, 44, 9), tones);
function hank(rounds: number, light: Tones, dark: Tones, tie: Tones, lit: number): Shape {
  const threads = Array.from({ length: rounds }, (_, i) => { const t = rounds < 2 ? 0 : i / (rounds - 1); return round(0.25 - 0.045 * t, 0.125 - 0.06 * t, (i % 2 ? 1 : -1) * 0.02 * t, 0.026, i % 2 ? dark : light); });
  const knot = [0.245, 0.27, 0.295].map(y => put(soft(new THREE.TorusGeometry(0.055, 0.016, 8, 22), tie), [0, y, 0], [Math.PI / 2, 0, 0]));
  const sparks = Array.from({ length: lit }, (_, i) => put(soft(ball(10, 8), [light[1], light[2], 0xffffff]), [[0.15, 0.46, 0.05], [-0.16, 0.12, 0.05], [-0.13, 0.5, 0.03]][i] as [number, number, number], [0, 0, 0], 0.02));
  return { solid: join([...threads, ...knot, glint([-0.075, 0.42, 0.075], [0.022, 0.009, 0.007], [0, 0, 0.7])]), ...(lit && { glow: join(sparks) }) };
}
export const paleSilk = () => hank(3, [0xa9a0b8, 0xe4deea, 0xffffff], [0x9890ac, 0xd2cade, 0xf6f2fa], [0x8a7a68, 0xc4b096, 0xeadcc4], 0);
export const blueSilk = () => hank(4, [0x2c62a8, 0x5aa6e6, 0xb8e4ff], [0x24508e, 0x4488ca, 0x92ccf6], [0xa8a0b8, 0xe4deea, 0xffffff], 0);
export const violetSilk = () => hank(5, [0x5c348e, 0xa06ad8, 0xe0c0ff], [0x4a2878, 0x8450bc, 0xc49cf0], [0x2c62a8, 0x5aa6e6, 0xb8e4ff], 2);
export const goldenSilk = () => hank(6, [0xb06a14, 0xf6b832, 0xfff0a8], [0x94540e, 0xd8921e, 0xffd66e], [0x5c348e, 0xa06ad8, 0xe0c0ff], 3);
