// One hiding place as a finished shape. A file of its own, because the worker makes them too (../crop-worker.ts).
import type * as THREE from 'three';
import type { HideawayLook } from '../../../rules/hideaways';
import { join, put, trimmed } from '../shapes';
import { hollowLog } from './hollow-log';
import { OWN_LOOKS, settled } from './hideaway-shapes';

type Shape = THREE.BufferGeometry;
/** Toward the camera. */
const FRONT = 0.733, BIG = 1.35;

export const DRAWN = Object.fromEntries(OWN_LOOKS.map(look => [look, (open: boolean) => settled(look, open).map(s => put(s, [0, 0, 0], [0, FRONT, 0]))])) as Record<Exclude<HideawayLook, 'log'>, (open: boolean) => Shape[]>;
/** word: its look, and ' open' behind it once somebody has looked inside. */
export function hideaway(word: string): Shape {
  const [kind, state] = word.split(' '), open = state === 'open';
  return kind!.startsWith('log') ? hollowLog(Number(kind!.slice(3)), open) : trimmed(join(DRAWN[kind as keyof typeof DRAWN](open))).scale(BIG, BIG, BIG);
}
