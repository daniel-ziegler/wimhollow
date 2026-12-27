// What the time of a picture went into, part by part, so that a slow one on someone's own computer says what held it up (speed-watch.ts).
// It only looks at the clock a few dozen times for each picture, which costs next to nothing.
import type { SlowPicture } from '../rules/speeds';

/** Shorter parts say nothing, in milliseconds. */
const LEAST_MS = 2, MOST = 4;
const spent = new Map<string, number>();
let at = 0;
/** The longest parts of the picture before this one, and of everything that came in after it. */
export let before: SlowPicture['parts'] = [];

/** Call where something begins that the last `lap` doesn't lead up to. */
export function startLap() { at = performance.now(); }
/** Call where a part ends, which began at the last call of either. */
export function lap(part: string) { const now = performance.now(); spent.set(part, (spent.get(part) ?? 0) + now - at); at = now; }
/** Call first in each picture. */
export function nextPicture() {
  before = [...spent].filter(([, ms]) => ms >= LEAST_MS).sort((a, b) => b[1] - a[1]).slice(0, MOST).map(([part, ms]) => [part, Math.round(ms)]);
  spent.clear(); startLap();
}
