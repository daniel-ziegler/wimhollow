// One setting that makes every ordinary enemy harder, because they felt far too weak in a playtest. Tobias approved it in the combat lab.
// Higher steps of the ladder get more of everything. They last much longer, and attack sooner, wider, with less rest between, and at where people are running to. Bosses aren't in it.
// Tobias tried a first version and asked for double its health and a bit less damage. Those that are big already get less of the health, see EASES in strength.ts.

/** What each step has so many times as much of, from Grunt to Champion, when `much` is 1. See Power in ranks.ts for what each does. */
const TIMES = {
  health: [2.2, 2.3, 2.5, 2.7, 2.9, 3],
  damage: [1.1, 1.14, 1.18, 1.26, 1.35, 1.44],
  speed: [1.04, 1.06, 1.08, 1.12, 1.14, 1.16],
  rest: [0.9, 0.87, 0.82, 0.75, 0.7, 0.65],
  reach: [1.05, 1.08, 1.12, 1.16, 1.2, 1.24],
  haste: [1.06, 1.1, 1.15, 1.22, 1.27, 1.32],
} as const;
export type HarderKey = keyof typeof TIMES;
export const HARDER_KEYS = Object.keys(TIMES) as HarderKey[];
/** much: 1 is the game, 0 is how it was before, and more goes on in the same way.
 * leads: they aim this far ahead of someone who runs, in seconds, so that running on in a straight line isn't enough. It still stops turning before the blow, so a step to the side is.
 * least, quickest: however much it is, they rest at least this part as long, and wind up at most so many times as fast, or nobody could answer. */
export const HARDER = { much: 1, leads: [0.05, 0.1, 0.18, 0.26, 0.32, 0.36], least: 0.4, quickest: 1.6 };
/** So many times what an enemy on this step (0 to 5) has. */
export function harderBy(key: HarderKey, step: number): number {
  const times = 1 + (TIMES[key][step]! - 1) * HARDER.much;
  return key === 'rest' ? Math.max(HARDER.least, times) : times;
}
/** What to give as `lasts` to a small one that has the health of before. Big kinds get less on top, see EASES in strength.ts. */
export const eased = (step: number): number => 1 / harderBy('health', step);
/** How far ahead it aims because of this, in seconds. */
export const leadsBy = (step: number): number => Math.min(0.6, HARDER.leads[step]! * HARDER.much);
