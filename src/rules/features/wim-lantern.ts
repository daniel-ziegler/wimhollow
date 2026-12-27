// Whether Wim is awake, for what waits for that.
import type { Thing } from '../things';

/** Whether the garden of the first trail can be drawn in. On the longer first trail (INTRO_STEPS in guide-steps.ts) it still `waits` for a while once the lantern is lit. */
export const isLessonOpen = (things: Iterable<Thing>): boolean => { for (const t of things) if (t.kind === 'wim_lantern' && t.state.lit === true && t.state.waits !== true) return true; return false; };
