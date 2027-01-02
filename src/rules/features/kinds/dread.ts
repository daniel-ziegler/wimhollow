// What makes Elites scary, and everyone above them: more health, and one attack of each kind that is very hard to get away from, so that a group wants somebody who holds them and somebody who heals.
// Every one of these still shows before it comes, and whoever runs away gets away. The switch for all of them is `DREAD.on`, and TAMED takes single kinds back out of the game.
import { campAt } from '../../camps-land';
import type { WorldMap } from '../../map';
import type { ImpKind } from './index';
import { FORGET, isFrom, tierOf, type TierId } from './ranks';

/** The switch: whether the Elites of every kind are scary in the game. The camps (camp-grounds/) are tuned with it on, and without it most of them are far too easy. The combat lab sets its own for each thing to try (ui/features/dread-knobs.ts). */
export const DREAD = {
  on: true,
  /** What comes with them below an Elite: the quick hits of Veterans (NICKS) and the wider clouds of plain Bellstilts. In the game only those in a camp have it (`isLower`), so that Veterans where people begin stay as they were. */
  below: false,
};
/** Whether one below an Elite has its part of this. */
export const isLower = (map: WorldMap, { home }: { readonly home: { readonly x: number; readonly z: number } }): boolean => DREAD.on && (DREAD.below || inCampAt(map, home));
/** Whether this spot belongs to a camp, with the ground around it from where help comes. */
const inCampAt = (map: WorldMap, { x, z }: { readonly x: number; readonly z: number }) => campAt(map, x, z, 12) !== null;
/** Kinds that are left as they were, whatever the switch says. Put one here to take only that kind back. */
export const TAMED: ReadonlySet<ImpKind> = new Set<ImpKind>([]);
/** The ones that Tobias tried and liked by themselves. They are in the game from the Elite on, whether or not the rest is on. */
const LIKED: ReadonlySet<ImpKind> = new Set<ImpKind>(['bellstilt']);
/** Whether this one is as scary as described here. */
export const isDread = (kind: ImpKind, rank = 0): boolean => FEARED.has(kind) && !TAMED.has(kind) && (DREAD.on || (LIKED.has(kind) && isFrom('elite', rank)));
/** Whose numbers here are the final ones: Tobias tried them as they are, so what makes all enemies harder (harder.ts) isn't put on top of them. */
export const isFinal = (kind: ImpKind, rank = 0): boolean => LIKED.has(kind) && isDread(kind, rank) && isFrom('elite', rank);
/** So many times the health that its step on the ladder gives it (strength.ts makes big kinds gain less there, so an Elite of those had hardly three times a Grunt's). Those above gain less here, because they have more already. */
export const STURDY: { [K in TierId]?: number } = { elite: 3.2, master: 2.4, champion: 1.7 };
/** The same for the small ones, whom a group beat within three seconds, before they had shown what they do. */
export const STURDY_SMALL: { [K in TierId]?: number } = { elite: 6, master: 4.2, champion: 2.8 };
const SMALL: ReadonlySet<ImpKind> = new Set<ImpKind>(['imp', 'cub', 'thistlurk', 'netter', 'whirl']);
/** So many times as much harm by every blow, on top of what their step on the ladder gives. No blow gets over HEAVY by it. */
export const FIERCE: { [K in TierId]?: number } = { elite: 2, master: 1.9, champion: 1.8 };
/** What one blow of theirs takes at most, in place of MOST_BLOW: whoever is hit by what they could have walked away from is nearly gone. */
export const HEAVY = { most: 105 };
/** Whom all of this is about. */
export const FEARED: ReadonlySet<ImpKind> = new Set<ImpKind>(['bellstilt', 'imp', 'cub', 'thistlurk', 'hive', 'totter', 'whirl', 'fleecer', 'oompaw', 'moletain', 'netter']);
export const sturdyOf = (kind: ImpKind, rank: number): number => (isDread(kind, rank) ? kind === 'bellstilt' ? BLOOM.sturdy[tierOf(rank)] ?? 1 : (SMALL.has(kind) ? STURDY_SMALL : STURDY)[tierOf(rank)] ?? 1 : 1);
export const fierceOf = (kind: ImpKind, rank: number): number => (isDread(kind, rank) ? FIERCE[tierOf(rank)] ?? 1 : 1);
export const mostOf = (kind: ImpKind, rank: number): number | undefined => (isDread(kind, rank) && FIERCE[tierOf(rank)] ? HEAVY.most : undefined);
/** One that goes easy on people has the attack of an Elite all the same once this part of its harm is left. */
const SIGNS_FROM = 0.75;
/** Whether this one has the attack of an Elite. */
export const isScary = ({ kind, rank = 0, mild }: { readonly kind: ImpKind; readonly rank?: number; readonly mild?: number | undefined }) => (!mild || mild >= SIGNS_FROM) && isDread(kind, rank) && isFrom('elite', rank);
/** In the wild one person often meets an Elite alone, and nobody wins alone against a scary one (`npm run balance:lone`). So there they are as before: `mild` stands on that enemy, with the part of its harm that is left, and `health` is the part of its health. The same goes for strongholds, where even good groups of four won only about half of their fights with the scary ones. Only the camps (camp-grounds/) have those, and those that are meant for one or two people go easy on so few (`ease`). */
export const isWildMild = (kind: ImpKind, rank: number): boolean => !LIKED.has(kind) && isDread(kind, rank) && isFrom('elite', rank);
/** Whether one that comes into the world here is such a mild one. The lab has only scary ones. */
export const isMildAt = (map: WorldMap, kind: ImpKind, rank: number, at: { readonly x: number; readonly z: number }): boolean => !DREAD.below && isWildMild(kind, rank) && !inCampAt(map, at);
export const mildOf = (kind: ImpKind, rank: number): { health: number; harm: number } => ({ health: 1 / sturdyOf(kind, rank), harm: 1 / fierceOf(kind, rank) });
/** What an Elite of a small camp is for so few people, next to a mild one: so many times its health and its harm. It gets stronger step by step: four meet its big attack, with about four fifths of its harm, and only five the quick hits in between (NICKS) and all of its harm and health. When all of that came at four, four fighters without a tank or healer won 0 of 12 where three won 12. With the full strength right from the second person on, a pair took seven times as long as somebody alone, and a friend made it harder (`npm run balance:crowds`). */
export const FEW: { readonly [people: number]: { readonly health: number; readonly harm: number } } = { 1: { health: 1, harm: 1 }, 2: { health: 1.7, harm: 1 }, 3: { health: 2.5, harm: 1.3 }, 4: { health: 3.5, harm: 1.6 } };
/** Stands for a camp that goes easy on nobody. */
export const FULL = 5;
const partFor = (kind: ImpKind, rank: number, people: number): { health: number; harm: number } => {
  const few = FEW[people], mild = mildOf(kind, rank);
  return few ? { health: Math.min(1, mild.health * few.health), harm: Math.min(1, mild.harm * few.harm) } : { health: 1, harm: 1 };
};
/** Settles one that nobody has touched yet for so many people: mild for one, sturdier for two and three, with its big attack for four, and in full for FULL. Says whether anything changed. */
export function ease(imp: { readonly kind: ImpKind; readonly rank: number; lasts?: number; mild?: number; eased?: number }, people: number): boolean {
  const { kind, rank, eased = FULL } = imp, now = Math.min(FULL, Math.max(1, people));
  if (eased === now || !isWildMild(kind, rank)) return false;
  imp.lasts = (imp.lasts ?? 1) * partFor(kind, rank, now).health / partFor(kind, rank, eased).health;
  imp.eased = now;
  if (now < FULL) imp.mild = partFor(kind, rank, now).harm; else delete imp.mild;
  return true;
}
/** Call it after any change of what makes them last longer. */
export const dreadAnew = () => { for (const forget of FORGET) forget(); };
/** For the lab and for measuring: with everything that comes with them, wherever they are. */
export function useDread(on: boolean) { DREAD.below = on; if (DREAD.on !== on) { DREAD.on = on; dreadAnew(); } }

/** The Bellstilt. wide: how far its clouds spread, next to now. mends: what part of its whole health everyone else gets back every second in a cloud that is open, and `most` in one fight. It never mends itself or another Bellstilt.
 * `plain` is every one below an Elite. The petals are only an Elite's: speed in tiles a second (people walk 4.4 and a petal flies 4.1 otherwise), big: how large, blow: what it takes when it hits, and harm: so many times the poison. It leads whoever runs, until `locks` before it shoots. */
export const BLOOM = {
  plain: { wide: 1.2, mends: 0.03, most: 1 },
  elite: { wide: 1.45, mends: 0.09, most: 1.5,
    /** From one cloud to the next. A cloud opens after about one and a half seconds and stays for seven, so this leaves about a fifth of the time without one. She shoots nothing then either: that is the moment to go for her. */
    again: 9350 },
  /** Instead of STURDY. An Elite keeps away from people and mends the others, so her fight is the longest already. Those above her last as long as harder.ts would make them. */
  sturdy: { elite: 2.4, master: 2.75, champion: 2.85 } as { [K in TierId]?: number },
  petal: { speed: 10, big: 1.35, blow: 0, harm: 1.3, locks: 150 },
};
/** Whether a Bellstilt has neither a cloud nor another one ready, and catches her breath. */
export const breathes = ({ memory }: { readonly memory: Record<string, number> }, now: number): boolean => now >= (memory.quiet ?? Infinity) && now < (memory.next ?? 0);
/** The one thing that an Elite of each other kind does, and nobody below it. Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const SIGNS = {
  /** The thistle imp leaps after whoever backed away from its slashes, as it does at people who shoot at it (closers.ts), and again only after so long. */
  imp: { again: 3000 },
  /** The last slash of the cub tears far ahead of it: so many times as far and only so wide, shown this much longer, and it lunges along. That one is what hurts: it takes `hits` times as much, and for the last `lock` it doesn't turn any more. While it draws back for it, it goes on at `creeps` of its speed.
   * Its slashes before that, while it runs along, take only `quick` of the usual, and it draws back for each this much `longer`. */
  cub: { far: 1.9, arc: 0.4, shows: 420, lunge: 13, hits: 1.9, lock: 240, quick: 0.5, longer: 130, creeps: 0.35 },
  /** The Thistlurk whirls this much further, and straight back the same way. */
  thistlurk: { longer: 1.25 },
  /** The third slam of the Totterstack is a sweep all around it, so far next to a slam, after this long. */
  totter: { far: 1, wind: 800 },
  /** Each time the Whirligill hits somebody it gets faster and wider by this part, `most` times, spins on for `longer`, and goes for the next one. With the last of those hits it is out of breath. Without that end it found somebody to hit for as long as a group stood there, and took 7 of 10 hearts that four people lost in the Pandragon's Pantry. */
  whirl: { faster: 0.14, wider: 0.12, most: 4, longer: 900, hop: 380 },
  /** The Woolgather leaps at everyone within `far`, one after the other. */
  fleecer: { far: 8 },
  /** The Blarebell pulls everybody within `far` toward it while it breathes in for its burst of air, which it does from `from` on. */
  oompaw: { from: 5.5, far: 7, pull: 2.8 },
  /** The Grumpeak sends a row of stones at so many people at once. */
  moletain: { at: 3 },
  /** The Snare imp nets so many at once, always leaves one free to help, and has its next nets ready after this part of the usual time. It hurls its rocks at as many. Its nets are so many times as wide, fly to where people are going, and a second one follows to where they dodged. Both hit so many times as hard. */
  netter: { at: 3, again: 0.65, wide: 1.35, hits: 2.2 },
};

/** The small, quick hits between their big attacks, from Veterans on: hardly anybody gets out of the way of one, only a dash does. They take little each, and together so much that somebody has to heal. Armor counts.
 * harm: what one takes. every: how long from one to the next, in milliseconds. */
export interface Nick { harm: number; every: number }
export const NICKS = {
  /** So many times as much harm, for the lab. 0: none. */
  much: 1,
  by: { veteran: { harm: 5, every: 1500 }, elite: { harm: 12, every: 900 }, master: { harm: 14, every: 820 }, champion: { harm: 16, every: 740 } } as { [K in TierId]?: Nick },
  /** It draws back for so long, and then hits whoever was within `near` of its edge and has not got further than `slack` past that. */
  draws: 210, near: 1.35, slack: 0.8,
  /** Kinds that take only this part of it, because they are at people without a pause already. The Grumblehive has none: its honey is all that comes from it, and people can get out of the way of that. */
  less: { cub: 0.5, hive: 0 } as { [K in ImpKind]?: number },
  /** These shoot instead, at anyone it can see within `far` and not only at whom it goes for, and what they shoot finds them at so many tiles a second. */
  shoots: new Set<ImpKind>(['bellstilt', 'netter', 'oompaw']) as ReadonlySet<ImpKind>, far: 8, speed: 15,
};
export const nickOf = (kind: ImpKind, rank: number): Nick | null => (isDread(kind, rank) && NICKS.much > 0 && NICKS.less[kind] !== 0 && NICKS.by[tierOf(rank)]) || null;
