// How much longer enemies last than the numbers in their own files say: more health, and nothing else about them changes. Fights were over before anyone could show what they do.
// Every kind that people meet before the Wartlock has at least `least`, from the first imps on. From the middle of the game on it goes by the danger of the home they come from (tier-spread.ts), which is the level of its area and how far a group has come.
// Tobias tried it in the lab and liked it. `on: false` takes all of it back. Nothing of it is saved.
import type { ImpKind } from './index';
import { sturdyOf } from './dread';
import { TIER_IDS } from './ranks';
import { clamp, mix } from '../../numbers';

export const LASTING: {
  on: boolean;
  /** At least so many times its health a kind has everywhere, so also early in the game, and `others` whoever isn't named. After a playtest with a group Tobias asked for 40% more, and 60% for the Grumblehive. It counts later too, or an enemy would get weaker further out. The mender has none, because people should be able to take it out first. The mountain's kinds come late, so they have none either, and strongholds are hard enough. */
  least: { others: number } & { [K in ImpKind]?: number };
  /** So many times their health from this danger on, and evenly in between. An area of level 3 has about 0.25 when people get there, level 5 has 0.5, and level 7 has 0.9. */
  by: (readonly [danger: number, times: number])[];
  /** How much of what is added a kind gets, 1 where it isn't named. Those that last long anyway get less, because more health would only be more of the same. */
  share: { [K in ImpKind]?: number };
  /** How much of what is added each step of the ladder gets, from Grunt to Champion. It makes the steps further apart than ranks.ts does, only where more than `least` is added. Tobias wants people to feel more of a difference between ranks. */
  ranks: number[];
  /** How much of it those of a stronghold get (hunts.ts). They are meant for groups already, and with all of it three people fall at the hardest ones. */
  strong: number;
  /** Below this step a kind gets nothing on top of `least`. */
  spared: { [K in ImpKind]?: number };
} = {
  on: true, least: { others: 1.4, hive: 1.6, mender: 1, fleecer: 1, oompaw: 1, moletain: 1 }, ranks: [0.7, 0.8, 1, 1.1, 1.25, 1.35], strong: 0.3, spared: { cub: TIER_IDS.indexOf('elite') },
  by: [[0.15, 1], [0.25, 1.4], [0.5, 1.65], [0.75, 1.9], [1, 2.15]],
  // In simulated fights with the gear of that part of the game, a Veteran imp, cub, Thistlurk or Snare imp is gone after 2 to 3 seconds, and these after 5 to 13. A Grumpeak takes 17 to 29 already.
  share: { hive: 0.3, totter: 0.3, whirl: 0.3, bellstilt: 0.3, fleecer: 0.3, oompaw: 0.3, moletain: 0, clockmane: 0.3, huffball: 0.3, geodeer: 0.3 },
};
/** Where the lab's choices are, by danger: areas of level 1 and 2, of 3 to 5, and of 6 and 7. `most` is the last one with half as much again on top, only to compare. */
export const PARTS = { early: 0, middle: 0.4, late: 0.9, most: 0.9 } as const;
export type Part = keyof typeof PARTS;
export const isPart = (value: unknown): value is Part => typeof value === 'string' && Object.hasOwn(PARTS, value);

/** So many times its usual health an enemy of this kind and rank has where it is this dangerous, whether or not it is on. strong: in a stronghold. */
export function lastsAt(kind: ImpKind, danger: number, rank = 0, strong = false): number {
  // An Elite whose own numbers in dread.ts give it more health already has the final ones there, so it never gets `least` on top.
  const least = strong || sturdyOf(kind, rank) > 1 ? 1 : LASTING.least[kind] ?? LASTING.least.others;
  if (rank < (LASTING.spared[kind] ?? 0)) return least;
  const { by, share } = LASTING, next = by.findIndex(([from]) => danger < from), last = by.at(-1)!;
  const times = next === 0 ? by[0]![1] : next < 0 ? last[1] : mix(by[next - 1]![1], by[next]![1], clamp((danger - by[next - 1]![0]) / (by[next]![0] - by[next - 1]![0])));
  return Math.max(least, Math.round((1 + (times - 1) * (share[kind] ?? 1) * LASTING.ranks[Math.min(rank, LASTING.ranks.length - 1)]! * (strong ? LASTING.strong : 1)) * 100) / 100);
}

/** Only for the combat lab: which part of the game whoever comes there is from. */
export const FROM: { part: Part; /** Without `least`: the scarier Elites (dread.ts) were measured before that came, and both together leave three people no chance. */ bare: boolean } = { part: 'early', bare: false };
export const lastsIn = (part: Part, kind: ImpKind, rank = 0): number => 1 + (lastsAt(kind, PARTS[part], rank) - 1) * (part === 'most' ? 1.5 : 1);
export const lastsHere = (kind: ImpKind, rank: number): number => (FROM.bare && FROM.part === 'early' ? 1 : lastsIn(FROM.part, kind, rank));
