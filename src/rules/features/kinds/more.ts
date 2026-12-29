// What each kind does more of on each step of the ladder, on top of what a Grunt does, so that a fight with a higher one has more to it than bigger numbers.
// The honey of the Grumblehive (gluehive.ts) and the slams of the Totterstack (totter.ts) are with them. Every one of these attacks still shows where it lands before it does.
import { REMADE, type Loose } from './remade';
import { tierOf, type TierId } from './ranks';

const steps = (scrapper: number, veteran: number, elite: number, master: number, champion: number): Record<TierId, number> => ({ grunt: 0, scrapper, veteran, elite, master, champion });
export const MORE = {
  /** Slashes in a row. */
  imp: steps(0, 0, 1, 1, 2),
  cub: steps(0, 1, 1, 2, 2),
  /** Whirls in a row, as long as it misses. */
  thistlurk: steps(0, 1, 1, 2, 3),
  /** Runs before it is dizzy. */
  whirl: steps(0, 0, 1, 1, 1),
  /** Petals at once, the first one straight at someone and the others beside it. */
  petals: steps(0, 1, 2, 2, 4),
  /** Clouds: this one opens under whoever it goes for, a moment after its own. */
  clouds: steps(0, 0, 0, 1, 1),
  /** Leaps in a row, as long as it misses. */
  fleecer: steps(0, 1, 1, 2, 2),
  /** How often its blast bounces, and how many blasts come in a row. */
  bounces: steps(0, 0, 1, 1, 2),
  blasts: steps(0, 0, 1, 1, 2),
  /** Charges in a row, as long as it misses and runs into nothing. After the last one it slaps. */
  moletain: steps(0, 1, 1, 2, 2),
  /** Rocks in a row. */
  rocks: steps(0, 1, 1, 2, 2),
} satisfies Record<string, Loose<Record<TierId, number>>>;
export type MoreId = keyof typeof MORE;
/** The older versions are the same on every step. */
export const moreOf = (id: MoreId, rank: number) => (REMADE.on ? MORE[id][tierOf(rank)] : 0);
