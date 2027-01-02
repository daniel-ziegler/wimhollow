// What each shield gives whoever wears it, and how it flies when it is thrown. What happens on its way is in shield-throw.ts. It is a file of its own because combat.ts asks it too.
import type { Adventure } from '../adventure';
import { isShield, shieldSlot, type ItemId, type Worn } from '../items';
import type { Player } from '../world';

/** What each shield gives whoever wears it, all the time. */
export interface Gives { health: number; /** See `lessBy`. */ armor: number; /** Added to the Grudge of all that it does, together with patches. It counts for what their other pieces do to enemies too, see `resent` in combat.ts. */ grudge: number }
/** The armor stands in for the blocking that shields had once: with it, groups win as often against the bosses as they did then (`npm run balance:allies`, FIERCE=1). */
export const SHIELDS = { acorn_shield: { health: 60, armor: 45, grudge: 1 }, silver_shield: { health: 100, armor: 100, grudge: 1 }, nightglass_shield: { health: 100, armor: 100, grudge: 1 } } satisfies { [I in ItemId]?: Gives };
const NOTHING: Readonly<Gives> = { health: 0, armor: 0, grudge: 0 };
export const givesOf = (item: ItemId): Readonly<Gives> => (SHIELDS as { [I in ItemId]?: Gives })[item] ?? SHIELDS.acorn_shield;
/** The Grudge that a piece has by itself, without any patch: 1 for anything but a shield. */
export const ownGrudge = (item: ItemId): number => 1 + (isShield(item) ? givesOf(item).grudge : 0);
export function givenBy(worn: Worn): Readonly<Gives> { const slot = shieldSlot(worn), item = slot && worn[slot]; return item ? givesOf(item) : NOTHING; }
/** What part of each hit armor takes off. Every point makes health last 1% longer against hits, so more of it is always worth the same and nobody ever becomes invulnerable. */
export const lessBy = (armor: number) => armor / (100 + armor);
/** The right click of a shield: it flies out, turns and comes back. far and wide: in tiles. fast: in tiles a second as it leaves the hand. From there it gets slower all the way to its far end. hangs: how long it hangs in the air there before it comes back, in milliseconds, and drifts: how many tiles it still creeps on meanwhile, slower and slower, so that it never looks stuck. gathers: how quickly it picks up speed again on its way back, in tiles a second for each second, and home: the most it gets to. back: this part of its damage on the way back. near: so close to the hand it is caught.
 * grudge: how many times the Grudge its damage makes, with what the shield has by itself (SHIELDS) and without patches. pulls: it takes everyone along on its way back, up to so many tiles in front of the hand, and 0 for one that doesn't. */
export interface Throw { far: number; wide: number; fast: number; hangs: number; drifts: number; home: number; gathers: number; back: number; near: number; grudge: number; pulls: number }
/** Nobody strikes while theirs is away, so both ways are quick, and the moment at the far end makes a whole throw only 0.1 seconds longer than one without it was. */
export const THROWS = {
  silver_shield: { far: 7.5, wide: 0.95, fast: 48, hangs: 400, drifts: 0.6, home: 40, gathers: 220, back: 0.5, near: 0.55, grudge: 4, pulls: 1.3 },
  acorn_shield: { far: 4.2, wide: 0.45, fast: 38, hangs: 300, drifts: 0.4, home: 34, gathers: 220, back: 0.5, near: 0.55, grudge: 4, pulls: 0 },
} satisfies { [I in ItemId]?: Throw };
export type Thrown = keyof typeof THROWS;
/** What the throw of a shield makes with patches on it. own: the Grudge of the piece. */
export const throwGrudge = (item: Thrown, own: number): number => Math.max(0, Math.round((THROWS[item].grudge + own - ownGrudge(item)) * 1000) / 1000);
export const isThrown = (item: string | null | undefined): item is Thrown => !!item && item in THROWS;
/** Its way out in two parts that go over into each other without a jerk: it flies and slows down, for `flies` ms, and then hangs there for `hangs` ms while it creeps over the last `drift` tiles, from the speed `slow`. A throw that something solid stops early hangs for less, down to not at all right in front of a wall, so that nobody waits for a shield that went nowhere. */
function outParts(own: Throw, far: number) {
  const full = Math.min(1, far / Math.max(0.1, own.far / 2)), hangs = own.hangs * full, drift = hangs > 0 ? Math.min(own.drifts, far * 0.3) * Math.min(1, hangs / 200) : 0, slow = hangs > 0 ? Math.min(own.fast, drift * 2 / hangs * 1000) : 0;
  return { flies: (far - drift) * 2 / (own.fast + slow) * 1000, hangs, drift, slow };
}
/** How long it is on its way out, with its moment at the far end, in milliseconds, and how far it is after so many of them. Browser and server both ask these. */
export const outTime = (own: Throw, far: number) => { const { flies, hangs } = outParts(own, far); return flies + hangs; };
export function outWay(own: Throw, far: number, ms: number) {
  const { flies, hangs, drift, slow } = outParts(own, far);
  if (ms < flies) return (own.fast - (own.fast - slow) * ms / flies / 2) * ms / 1000;
  const left = hangs > 0 ? Math.max(0, 1 - (ms - flies) / hangs) : 0; return far - drift * left * left;
}
/** How far it has come back so many milliseconds after it turned. */
export function homeWay(own: Throw, ms: number) { const s = ms / 1000, full = own.home / own.gathers; return s < full ? own.gathers * s * s / 2 : own.home * (s - full / 2); }

/** Whoever has thrown theirs has nothing to strike with until it is back. */
const thrown = new WeakMap<Adventure, Set<string>>();
const thrownIn = (adventure: Adventure) => thrown.get(adventure) ?? thrown.set(adventure, new Set()).get(adventure)!;
export const isAway = (adventure: Adventure, player: Player): boolean => thrownIn(adventure).has(adventure.key(player));
export function setAway(adventure: Adventure, player: Player, away: boolean) { if (away) thrownIn(adventure).add(adventure.key(player)); else thrownIn(adventure).delete(adventure.key(player)); }
