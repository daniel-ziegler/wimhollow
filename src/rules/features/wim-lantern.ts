// Whether Wim is awake, for what waits for that.
import type { Thing } from '../things';

/** Whether the garden of the first trail can be drawn in. On the longer first trail (INTRO_STEPS in guide-steps.ts) it always can, because it comes before the lantern. */
export const isLessonOpen = (things: Iterable<Thing>): boolean => { for (const t of things) if (t.kind === 'wim_lantern' && t.state.lit === true) return true; return false; };
