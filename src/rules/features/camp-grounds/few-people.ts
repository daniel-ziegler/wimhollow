// The camps that are too hard for one or two people, when only so many are in the world, and a few that were for three or four. Everything that a camp does stays: its rule, its leader and whatever it is about.
// Only how many come and how fast changes, and here are all of those numbers. On top of them comes what kinds/for-few.ts takes off each enemy.
// Simulated players who play about as well as most people should win roughly half of these fights:
// PLAY=1 PLACE=world SKILL=average PEOPLE=1,2 RUNS=12 ONLY=court npm run balance:crowds. Twelve fights swing by three or so.
// The Frozen Five needs nothing here: with rests between its fights (PAUSE=0.9) somebody alone wins about half already, and the Three Glowing Stones want the same rests.
import type { GameIsle } from '../../isles-land';

export interface Few {
  /** So much of each group comes, rounded up. The first of a group always does, and the last ones of its list stay away. */
  readonly part: number;
  /** They are one rank lower. */
  readonly milder?: true;
  /** Those of a wave come one after another, so many milliseconds apart, and not all at once. */
  readonly apart?: number;
  /** What a camp does by the clock takes so many times as long: flowers that grow back, a brother who gets up again, drums that wake others. Enemies also hold the puffball so much less. */
  readonly slower?: number;
}
export const FEW_PEOPLE: { readonly [I in GameIsle]?: { readonly 1?: Few; readonly 2?: Few; readonly 3?: Few; readonly 4?: Few; /** For three or more of whom nobody has a shield and nobody heals. Its Elites are as for two people then. */ readonly none?: Few } } = {
  court: { 1: { part: 0.5, milder: true, apart: 4000 }, 2: { part: 0.5, milder: true, apart: 4000 }, 3: { part: 0.6, apart: 4000 } },
  puffball: { 1: { part: 0.5, milder: true, apart: 4000, slower: 1.5 }, 2: { part: 0.5, milder: true, apart: 4000, slower: 1.5 }, 3: { part: 1, apart: 4000, slower: 1.3 }, 4: { part: 1, apart: 4000, slower: 1.3 }, none: { part: 0.5, milder: true, apart: 4000, slower: 1.5 } },
  town: { 1: { part: 0.5, milder: true, apart: 4000, slower: 1.5 }, 2: { part: 0.4, milder: true, apart: 4000, slower: 1.5 }, none: { part: 1 } },
  beds: { 1: { part: 0.5, slower: 1.5 }, 2: { part: 0.5, slower: 1.5 } },
  shields: { 1: { part: 0.3, milder: true, apart: 4000 }, 2: { part: 0.5, milder: true, apart: 4000 } },
  terraces: { 1: { part: 0.6, apart: 4000 } },
  lamps: { 1: { part: 0.6, milder: true } },
  band: { 1: { part: 1, milder: true } },
  flock: { 1: { part: 0.6 } },
  watch: { 1: { part: 0.6 } },
  ring: { 2: { part: 1, milder: true } },
  brothers: { 1: { part: 0.5, milder: true, apart: 4000, slower: 2 } },
  twins: { 1: { part: 0.5, milder: true, apart: 4000, slower: 2 } },
};
