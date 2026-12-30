// What makes Elites scary, and everyone above them: more health, and one attack of each kind that is very hard to get away from, so that a group wants somebody who blocks and somebody who heals.
// Every one of these still shows before it comes, and whoever runs away gets away. Off in the game until it was tried: only the combat lab turns it on (ui/features/dread-knobs.ts), and off, everything is as before.
import type { ImpKind } from './index';
import { FORGET, tierOf, type TierId } from './ranks';

export const DREAD = { on: false };
/** So many times the health that its step on the ladder gives it (strength.ts makes big kinds gain less there, so an Elite of those had hardly three times a Grunt's). Those above gain less here, because they have more already. */
export const STURDY: { [K in TierId]?: number } = { elite: 1.6, master: 1.35, champion: 1.15 };
/** Whom all of this is about. */
const FEARED: ReadonlySet<ImpKind> = new Set<ImpKind>(['bellstilt']);
export const isFeared = (kind: ImpKind) => FEARED.has(kind);
export const sturdyOf = (kind: ImpKind, rank: number): number => (DREAD.on && FEARED.has(kind) ? STURDY[tierOf(rank)] ?? 1 : 1);
/** Call it after any change of what makes them last longer. */
export const dreadAnew = () => { for (const forget of FORGET) forget(); };
export function useDread(on: boolean) { if (DREAD.on !== on) { DREAD.on = on; dreadAnew(); } }

/** The Bellstilt. wide: how far its clouds spread, next to now. mends: what part of its whole health everyone else gets back every second in a cloud that is open, and `most` in one fight. It never mends itself or another Bellstilt.
 * `plain` is every one below an Elite. The petals are only an Elite's: speed in tiles a second (people walk 4.4 and a petal flies 4.1 otherwise), big: how large, blow: what it takes when it hits, and harm: so many times the poison. It leads whoever runs, until `locks` before it shoots. A raised shield keeps the poison off. */
export const BLOOM = {
  plain: { wide: 1.2, mends: 0.03, most: 1 },
  elite: { wide: 1.45, mends: 0.09, most: 1.5, again: 5800 },
  petal: { speed: 9, big: 2.4, blow: 8, harm: 1.3, locks: 150 },
};
