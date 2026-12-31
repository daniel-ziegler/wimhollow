// How enemies respond to being hit, as multiples of what each figure does by itself: 1 changes nothing. ?test=feel has a slider for each, for every kind at once or for one of them.
// A value that people like goes into OWN for that kind, or into EVERY, and is then the game's own. Both sides read it: the push and the times count on the server, the rest is only drawn.
import { IMP_KIND_IDS, type ImpKind } from './kinds';

export interface Reacts {
  /** How far it bends out of the way of a blow, and how much it lifts off the ground. */
  bend: number;
  squash: number;
  /** How much less a large one moves than a small one. 0: all move alike. */
  calm: number;
  /** The jerk and the trembling at the moment of a hit. */
  jerk: number;
  /** How long all of that takes. */
  lasts: number;
  /** How long it is white. */
  white: number;
  /** How far the whole body tips over, and how long until it stands again. */
  lean: number; sway: number;
  /** In tiles, on top of what a kind does by itself. */
  hop: number;
  /** How far it is pushed, how long it slides for that, and how long until it acts again. */
  push: number; slide: number; dazed: number;
  /** Dying: how far it flies, how high it jumps and turns, and how long it takes. */
  flies: number; fling: number; fall: number;
}
const SAME: Reacts = { bend: 1, squash: 1, calm: 1, jerk: 1, lasts: 1, white: 1, lean: 1, sway: 1, hop: 0, push: 1, slide: 1, dazed: 1, flies: 1, fling: 1, fall: 1 };
export const REACT_KEYS = Object.keys(SAME) as (keyof Reacts)[];

/** Tobias picked the first ones on 27 and 28 December 2026, and found on the 30th that enemies still bounce far too much, the large ones most of all. */
const EVERY: Partial<Reacts> = { bend: 0.4, squash: 0.25, jerk: 0.35, lasts: 0.75, white: 0.6, lean: 0.5 };
/** The small ones are gone so soon that nobody saw them die. */
const SEEN: Partial<Reacts> = { fall: 1.5 };
const OWN: { readonly [K in ImpKind]?: Partial<Reacts> } = { imp: SEEN, netter: SEEN, cub: SEEN, thistlurk: SEEN, whirl: SEEN, hive: SEEN };

export type Whose = ImpKind | 'all';
const values = Object.fromEntries((['all', ...IMP_KIND_IDS] as Whose[]).map(who => [who, { ...SAME, ...(who === 'all' ? EVERY : OWN[who]) }])) as Record<Whose, Reacts>;
/** Every kind's own times what is for all of them. A hop is added instead, because most have none. */
const mixed = (kind: ImpKind) => Object.fromEntries(REACT_KEYS.map(key => [key, key === 'hop' ? values.all.hop + values[kind].hop : values.all[key] * values[kind][key]])) as unknown as Reacts;
const now = Object.fromEntries(IMP_KIND_IDS.map(kind => [kind, mixed(kind)])) as Record<ImpKind, Reacts>;

export const reactsOf = (kind: ImpKind): Readonly<Reacts> => now[kind];
export const reactOf = (who: Whose, key: keyof Reacts) => values[who][key];
/** Only for a world that runs in one page. */
export function setReact(who: Whose, key: keyof Reacts, value: number) {
  values[who][key] = value;
  for (const kind of IMP_KIND_IDS) now[kind] = mixed(kind);
}
