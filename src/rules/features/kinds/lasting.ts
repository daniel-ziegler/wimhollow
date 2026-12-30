// How much longer enemies last from the middle of the game on: more health, and nothing else about them changes. People's gear gets much stronger by then, and fights were over before anyone could show what they do.
// It goes by the danger of the home they come from (tier-spread.ts), which is the level of its area and how far a group has come. So the first areas of a new game stay as they are.
// Off until Tobias has tried it: `tougher` in client/fresh.ts. To bring it into the game, set `on` to true. Nothing of it is saved.
import type { ImpKind } from './index';
import { TIER_IDS } from './ranks';
import { clamp, mix } from '../../numbers';

export const LASTING: {
  on: boolean;
  /** So many times their health from this danger on, and evenly in between. An area of level 3 has about 0.25 when people get there, level 5 has 0.5, and level 7 has 0.9. */
  by: (readonly [danger: number, times: number])[];
  /** How much of what is added a kind gets, 1 where it isn't named. Those that last long anyway get less, because more health would only be more of the same. */
  share: { [K in ImpKind]?: number };
  /** How much of what is added each step of the ladder gets, from Grunt to Champion. It makes the steps further apart than ranks.ts does, only where more is added: Grunts at the start of a game stay as they are. Tobias wants people to feel more of a difference between ranks. */
  ranks: number[];
  /** How much of it those of a stronghold get (hunts.ts). Tobias likes how hard those are, and with all of it three people fall at the hardest ones. */
  strong: number;
  /** Below this step a kind gets nothing for whoever is alone. One combo kills a cub up to Veteran before it bites. With only 10% more health it bites, and hunting cubs costs someone alone twice the health. */
  spared: { [K in ImpKind]?: number };
} = {
  on: false, ranks: [0.7, 0.8, 1, 1.1, 1.25, 1.35], strong: 0.3, spared: { cub: TIER_IDS.indexOf('elite') },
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
  if (rank < (LASTING.spared[kind] ?? 0)) return 1;
  const { by, share } = LASTING, next = by.findIndex(([from]) => danger < from), last = by.at(-1)!;
  const times = next === 0 ? by[0]![1] : next < 0 ? last[1] : mix(by[next - 1]![1], by[next]![1], clamp((danger - by[next - 1]![0]) / (by[next]![0] - by[next - 1]![0])));
  return Math.round((1 + (times - 1) * (share[kind] ?? 1) * LASTING.ranks[Math.min(rank, LASTING.ranks.length - 1)]! * (strong ? LASTING.strong : 1)) * 100) / 100;
}

/** Only for the combat lab: which part of the game whoever comes there is from. */
export const FROM: { part: Part } = { part: 'early' };
export const lastsIn = (part: Part, kind: ImpKind, rank = 0): number => 1 + (lastsAt(kind, PARTS[part], rank) - 1) * (part === 'most' ? 1.5 : 1);
export const lastsHere = (kind: ImpKind, rank: number): number => lastsIn(FROM.part, kind, rank);
