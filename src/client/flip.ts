// The one moment of timing while something fries: when each pan was put on, and when its cook flipped it. The screen writes the flip, and the drawing tosses what is in the pan.
import { FLIP } from '../rules/dishes';

export interface Flip { /** When its cooking began, by this browser's clock. */ at: number; /** When it was flipped, and whether that was right on time. */ flipped?: number; well?: boolean; /** So many times as fast as a beginner cooks. */ quick: number }
/** By the number of the station. */
export const flips = new Map<number, Flip>();
/** How far from the right moment this is, in milliseconds. Below 0 is early. */
export const offBeat = (flip: Flip, now: number) => now - flip.at - FLIP.at / flip.quick;
