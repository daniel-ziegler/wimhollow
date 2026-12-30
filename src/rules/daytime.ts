// The time of day. It follows the real time, so everyone sees the same without a message or a save.
const MINUTE = 60_000;
/** One round of the world's day, in order. */
export const DAY = [['dawn', 2 * MINUTE], ['day', 8 * MINUTE], ['dusk', 2 * MINUTE], ['night', 6 * MINUTE]] as const;
export type Phase = (typeof DAY)[number][0];
export const PHASES = DAY.map(([phase]) => phase);
export const ROUND_MS = DAY.reduce((sum, [, ms]) => sum + ms, 0);
/** The number of the world's day at a moment. It begins at dawn. */
export const dayOf = (moment: number) => Math.floor(moment / ROUND_MS);
/** How long one phase takes to turn into the next: half of it before the change, and half after. */
export const TURNING_MS = 1.2 * MINUTE;

/** The phase at a moment, such as `adventure.now`, and how much of it has passed, in milliseconds. */
export function phaseAt(now: number): { phase: Phase; passed: number; lasts: number } {
  let passed = ((now % ROUND_MS) + ROUND_MS) % ROUND_MS;
  for (const [phase, lasts] of DAY) { if (passed < lasts) return { phase, passed, lasts }; passed -= lasts; }
  throw new Error('A day has no gaps');
}

/** How long a night is. It comes last in the round. */
const NIGHT = DAY[DAY.length - 1]![1];
/** How much night there was from the beginning of time until this moment, in milliseconds. */
const nightUntil = (now: number): number => { const round = Math.floor(now / ROUND_MS); return round * NIGHT + Math.max(0, now - round * ROUND_MS - (ROUND_MS - NIGHT)); };
/** How much of the time between two moments was night. */
export const nightIn = (from: number, to: number): number => nightUntil(to) - nightUntil(from);
/** When something will have grown this much that grows at one pace by day and at another at night. At least one of them is more than 0. */
export function afterBoth(from: number, much: number, day: number, night: number): number {
  const round = day * (ROUND_MS - NIGHT) + night * NIGHT, whole = Math.max(0, Math.floor(much / round) - 1);
  let at = from + whole * ROUND_MS, left = much - whole * round;
  for (;;) {
    if (left <= 0) return at;
    const passed = ((at % ROUND_MS) + ROUND_MS) % ROUND_MS, dark = passed >= ROUND_MS - NIGHT, lasts = (dark ? ROUND_MS : ROUND_MS - NIGHT) - passed, pace = dark ? night : day;
    if (left <= pace * lasts) return at + left / pace;
    left -= pace * lasts; at += lasts;
  }
}

/** When the next night begins, always after this moment. */
export function nextNight(now: number): number { const falls = Math.floor(now / ROUND_MS) * ROUND_MS + ROUND_MS - NIGHT; return falls > now ? falls : falls + ROUND_MS; }

/** The middle of a phase, for looking at it. */
export const middleOf = (phase: Phase): number => DAY.slice(0, PHASES.indexOf(phase)).reduce((sum, [, ms]) => sum + ms, 0) + DAY[PHASES.indexOf(phase)]![1] / 2;

/** What the light is like: mostly one phase, or on its way from one to the next. `mix` goes smoothly from 0 to 1. */
export function lightAt(now: number): { from: Phase; to: Phase; mix: number } {
  const { phase, passed, lasts } = phaseAt(now), half = TURNING_MS / 2, i = PHASES.indexOf(phase), beside = (by: number) => PHASES[(i + by + PHASES.length) % PHASES.length]!;
  const ease = (t: number) => t * t * (3 - 2 * t);
  if (passed < half) return { from: beside(-1), to: phase, mix: ease(0.5 + passed / TURNING_MS) };
  if (lasts - passed < half) return { from: phase, to: beside(1), mix: ease(0.5 - (lasts - passed) / TURNING_MS) };
  return { from: phase, to: phase, mix: 0 };
}
