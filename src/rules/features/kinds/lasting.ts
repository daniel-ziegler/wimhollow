// How much longer enemies last from the middle of the game on: more health, and nothing else about them changes. People's gear gets much stronger by then, and fights were over before anyone could show what they do.
// It goes by the danger of the home they come from (tier-spread.ts), which is the level of its area and how far a group has come. So the first areas of a new game stay as they are.
// Off until Tobias has tried it: `tougher` in client/fresh.ts. To bring it into the game, set `on` to true. Nothing of it is saved.
import type { ImpKind } from './index';
import { clamp, mix } from '../../numbers';

export const LASTING: {
  on: boolean;
  /** So many times their health from this danger on, and evenly in between. An area of level 3 has about 0.25 when people get there, level 5 has 0.5, and level 7 has 0.9. */
  by: (readonly [danger: number, times: number])[];
  /** How much of what is added a kind gets, 1 where it isn't named. Those that last long anyway get less, because more health would only be more of the same. */
  share: { [K in ImpKind]?: number };
} = {
  on: false,
  by: [[0.15, 1], [0.25, 1.3], [0.5, 1.55], [0.75, 1.8], [1, 2]],
  // In simulated fights with the gear of that part of the game, a Veteran imp, cub, Thistlurk or Snare imp is gone after 2 to 3 seconds, and these after 5 to 13. A Grumpeak takes 17 to 29 already.
  share: { hive: 0.5, totter: 0.5, whirl: 0.5, bellstilt: 0.5, fleecer: 0.5, oompaw: 0.5, moletain: 0 },
};
/** Where the lab's three choices are, by danger: areas of level 1 and 2, of 3 to 5, and of 6 and 7. */
export const PARTS = { early: 0, middle: 0.4, late: 0.9 } as const;
export type Part = keyof typeof PARTS;
export const isPart = (value: unknown): value is Part => typeof value === 'string' && Object.hasOwn(PARTS, value);

/** So many times its usual health an enemy of this kind has where it is this dangerous, whether or not it is on. */
export function lastsAt(kind: ImpKind, danger: number): number {
  const { by, share } = LASTING, next = by.findIndex(([from]) => danger < from), last = by.at(-1)!;
  const times = next === 0 ? by[0]![1] : next < 0 ? last[1] : mix(by[next - 1]![1], by[next]![1], clamp((danger - by[next - 1]![0]) / (by[next]![0] - by[next - 1]![0])));
  return Math.round((1 + (times - 1) * (share[kind] ?? 1)) * 100) / 100;
}

/** Only for the combat lab: which part of the game whoever comes there is from. */
export const FROM: { part: Part } = { part: 'early' };
export const lastsHere = (kind: ImpKind): number => lastsAt(kind, PARTS[FROM.part]);
