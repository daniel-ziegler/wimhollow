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
  /** From this step of the ladder on, those of a kind with less than a whole share get nothing: alone, an Elite or a Master of them takes 11 to 37 seconds already. */
  enough: number;
  /** Below this step a kind gets nothing for whoever is alone. One combo kills a cub up to Veteran before it bites. With only 10% more health it bites, and hunting cubs costs someone alone twice the health. */
  spared: { [K in ImpKind]?: number };
  /** So much more for each further person who fights it, 0.4 for 40%, times the same share. It gets there with `by`, so nothing changes in the first areas. 0 is off: how many people play made no difference to camps so far, because Tobias wanted that. 0.6 is what the simulations recommend: four people then need 10 seconds for a late camp, not 5. */
  each: number;
} = {
  on: false, enough: TIER_IDS.indexOf('elite'), spared: { cub: TIER_IDS.indexOf('elite') }, each: 0,
  by: [[0.15, 1], [0.25, 1.2], [0.5, 1.35], [0.75, 1.4], [1, 1.5]],
  // In simulated fights with the gear of that part of the game, a Veteran imp, cub, Thistlurk or Snare imp is gone after 2 to 3 seconds, and these after 5 to 13. A Grumpeak takes 17 to 29 already.
  share: { hive: 0.5, totter: 0.5, whirl: 0.5, bellstilt: 0.5, fleecer: 0.5, oompaw: 0.5, moletain: 0 },
};
/** Where the lab's three choices are, by danger: areas of level 1 and 2, of 3 to 5, and of 6 and 7. */
export const PARTS = { early: 0, middle: 0.4, late: 0.9 } as const;
export type Part = keyof typeof PARTS;
export const isPart = (value: unknown): value is Part => typeof value === 'string' && Object.hasOwn(PARTS, value);

/** How far the extra health for more people has come at this danger, from 0 to 1. */
const arrived = (danger: number) => { const from = LASTING.by[0]![0], full = LASTING.by[1]![0]; return clamp((danger - from) / (full - from)); };
/** What an enemy's health is multiplied by when so many people fight it, on top of `lastsAt`. */
export const crowdLasts = (kind: ImpKind, danger: number, people: number): number => 1 + LASTING.each * Math.max(0, people - 1) * (LASTING.share[kind] ?? 1) * arrived(danger);
/** So many times its usual health an enemy of this kind and rank has where it is this dangerous, whether or not it is on. */
export function lastsAt(kind: ImpKind, danger: number, rank = 0): number {
  if (rank < (LASTING.spared[kind] ?? 0)) return 1;
  const { by, share } = LASTING, next = by.findIndex(([from]) => danger < from), last = by.at(-1)!;
  const times = next === 0 ? by[0]![1] : next < 0 ? last[1] : mix(by[next - 1]![1], by[next]![1], clamp((danger - by[next - 1]![0]) / (by[next]![0] - by[next - 1]![0])));
  return Math.round((1 + (times - 1) * ((share[kind] ?? 1) < 1 && rank >= LASTING.enough ? 0 : share[kind] ?? 1)) * 100) / 100;
}

/** Only for the combat lab: which part of the game whoever comes there is from. */
export const FROM: { part: Part } = { part: 'early' };
export const lastsHere = (kind: ImpKind, rank: number): number => lastsAt(kind, PARTS[FROM.part], rank);
