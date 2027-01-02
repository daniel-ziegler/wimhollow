// What the time of a picture went into, part by part, so that a slow one on someone's own computer says what held it up (speed-watch.ts).
// It only looks at the clock a few dozen times for each picture, which costs next to nothing.
import type { SlowPicture } from '../rules/speeds';

/** Shorter parts say nothing, in milliseconds. */
const LEAST_MS = 2, MOST = 4;
const spent = new Map<string, { ms: number }>();
let at = 0;
/** The longest parts of the picture before this one, and of everything that came in after it. */
export let before: SlowPicture['parts'] = [];

/** Call where something begins that the last `lap` doesn't lead up to. */
export function startLap() { at = performance.now(); }
/** Call where a part ends, which began at the last call of either. */
export function lap(part: string) { const now = performance.now(), known = spent.get(part); if (known) known.ms += now - at; else spent.set(part, { ms: now - at }); at = now; }
/** Call first in each picture. */
export function nextPicture() {
  const long: [string, number][] = [];
  for (const [part, one] of spent) { if (one.ms >= LEAST_MS) long.push([part, one.ms]); one.ms = 0; }
  before = long.sort((a, b) => b[1] - a[1]).slice(0, MOST).map(([part, ms]) => [part, Math.round(ms)]);
  startLap();
}
