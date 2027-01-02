// How fast the ring at the end of a dash goes out. By itself, without the drawing (flying-slash.ts), so that the fight can ask it in tests too.
import { clamp } from '../../rules/numbers';

/** How long it goes out, in milliseconds, and how far from the player it begins. */
export const RING_GOES = { runs: 300, from: 0.35 };
/** How long the ring takes to get so far, in milliseconds. Turned around from `radius` in flying-slash.ts, and never longer than feels like one with the landing. */
export const ringComes = (to: number, far: number): number => Math.min(180, RING_GOES.runs * (1 - (1 - clamp((to - RING_GOES.from) / Math.max(0.1, far - RING_GOES.from))) ** (1 / 2.2)));
