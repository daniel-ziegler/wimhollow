// What each shield gives whoever wears it, and how it flies when it is thrown. What happens on its way is in shield-throw.ts. It is a file of its own because combat.ts asks it too.
import type { Adventure } from '../adventure';
import { isShield, shieldSlot, type ItemId, type Worn } from '../items';
import type { Player } from '../world';

/** What each shield gives whoever wears it, all the time. */
export interface Gives { health: number; /** See `lessBy`. */ armor: number; /** Added to the Grudge of all that it does, together with patches. It counts for what their other pieces do to enemies too, see `resent` in combat.ts. */ grudge: number }
/** The armor stands in for the blocking that shields had once: with it, groups win as often against the bosses as they did then (`npm run balance:allies`, FIERCE=1). */
export const SHIELDS = { acorn_shield: { health: 60, armor: 45, grudge: 1 }, silver_shield: { health: 100, armor: 100, grudge: 2.5 }, nightglass_shield: { health: 100, armor: 100, grudge: 1 } } satisfies { [I in ItemId]?: Gives };
const NOTHING: Readonly<Gives> = { health: 0, armor: 0, grudge: 0 };
export const givesOf = (item: ItemId): Readonly<Gives> => (SHIELDS as { [I in ItemId]?: Gives })[item] ?? SHIELDS.acorn_shield;
/** The Grudge that a piece has by itself, without any patch: 1 for anything but a shield. */
export const ownGrudge = (item: ItemId): number => 1 + (isShield(item) ? givesOf(item).grudge : 0);
export function givenBy(worn: Worn): Readonly<Gives> { const slot = shieldSlot(worn), item = slot && worn[slot]; return item ? givesOf(item) : NOTHING; }
/** What part of each hit armor takes off. Every point makes health last 1% longer against hits, so more of it is always worth the same and nobody ever becomes invulnerable. */
export const lessBy = (armor: number) => armor / (100 + armor);
/** The right click of a shield: it flies out, slows down more and more, turns and comes back. far and wide: in tiles. fast: in tiles a second as it leaves the hand. slows: how gradually it gets slower from there to its far end. With 2 it loses the same speed all the way and turns at once, with 3 it glides out the last piece of its way, and with much more it all but stands still there. gathers: how quickly it picks up speed again on its way back, in tiles a second for each second, and home: the most it gets to. back: this part of its damage on the way back. near: so close to the hand it is caught.
 * grudge: how many times the Grudge its damage makes, with what the shield has by itself (SHIELDS) and without patches. pulls: it takes everyone along on its way back, up to so many tiles in front of the hand, and 0 for one that doesn't. */
export interface Throw { far: number; wide: number; fast: number; slows: number; home: number; gathers: number; back: number; near: number; grudge: number; pulls: number }
/** Nobody strikes while theirs is away, so the glide at the far end has to stay short, and the way back is quick. */
export const THROWS = {
  silver_shield: { far: 7.5, wide: 0.95, fast: 34, slows: 2.6, home: 40, gathers: 220, back: 0.5, near: 0.55, grudge: 4, pulls: 1.3 },
  acorn_shield: { far: 4.2, wide: 0.45, fast: 29, slows: 3, home: 34, gathers: 220, back: 0.5, near: 0.55, grudge: 4, pulls: 0 },
} satisfies { [I in ItemId]?: Throw };
export type Thrown = keyof typeof THROWS;
/** What the throw of a shield makes with patches on it. own: the Grudge of the piece. */
export const throwGrudge = (item: Thrown, own: number): number => Math.max(0, Math.round((THROWS[item].grudge + own - ownGrudge(item)) * 1000) / 1000);
export const isThrown = (item: string | null | undefined): item is Thrown => !!item && item in THROWS;
/** How long it is on its way out, in milliseconds, and how far it is after so many of them. Browser and server both ask these. A throw that something solid stops early takes just as much less time. */
export const outTime = (own: Throw, far: number) => far * own.slows / own.fast * 1000;
export const outWay = (own: Throw, far: number, ms: number) => far * (1 - Math.max(0, 1 - ms / Math.max(1, outTime(own, far))) ** own.slows);
/** How far it has come back so many milliseconds after it turned. */
export function homeWay(own: Throw, ms: number) { const s = ms / 1000, full = own.home / own.gathers; return s < full ? own.gathers * s * s / 2 : own.home * (s - full / 2); }

/** Whoever has thrown theirs has nothing to strike with until it is back. */
const thrown = new WeakMap<Adventure, Set<string>>();
const thrownIn = (adventure: Adventure) => thrown.get(adventure) ?? thrown.set(adventure, new Set()).get(adventure)!;
export const isAway = (adventure: Adventure, player: Player): boolean => thrownIn(adventure).has(adventure.key(player));
export function setAway(adventure: Adventure, player: Player, away: boolean) { if (away) thrownIn(adventure).add(adventure.key(player)); else thrownIn(adventure).delete(adventure.key(player)); }
