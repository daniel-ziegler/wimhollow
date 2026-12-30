// Who holds a shield up, and what it stops. What else happens with it is in guard.ts. It is a file of its own because combat.ts asks it too.
import type { Adventure } from '../adventure';
import { isShield, shieldSlot, type ItemId, type Worn } from '../items';
import type { Player } from '../world';

/** Every number of holding up a shield, whichever it is. Its taunt is TAUNT in grudges.ts. */
export const GUARD = {
  /** A blow this soon after raising it is stopped whole: a clean block. Then that needs `wait` until it can happen again. In milliseconds. */
  clean: 1000, wait: 3000,
  /** A tap keeps it up this long, in milliseconds. Whoever holds on longer lowers it the moment they let go. */
  tap: 350,
  /** What part of a blow still hurts when it is only held up. */
  half: 0.5,
  /** How fast people walk and swing with it up, next to usual. */
  pace: 0.7, swings: 0.6,
  /** How far to each side of where someone looks it reaches, in radians. */
  arc: 1.3,
  /** A clean block throws back small enemies this close, in tiles, and hurts them a little. */
  reach: 1.6, damage: 4, push: 10.4,
  /** What part of the Wartlock's stun bar a clean block fills, however many people fight. */
  stagger: 0.2,
  /** For a shield that is the weapon. The first strike out of the block is so many times as fast, if the last swing was over this long before, in milliseconds. */
  out: 1.35, calm: 250,
  /** So long after a clean block, in milliseconds, the next strike is the last one of the combo. */
  answers: 1200,
  /** Raising it ends a strike. The next one can begin so long after the blow has landed, and no sooner than `least` after that strike began, or at once if the blow never landed. In milliseconds. */
  soon: 60, least: 260,
} as const;
/** What each shield gives whoever wears it, all the time and without holding it up. */
export interface Gives { health: number; /** See `lessBy`. */ armor: number; /** Added to the Grudge of all that it does, together with patches. What GRUDGE.shielded does for strikes comes on top. */ grudge: number }
export const SHIELDS = { acorn_shield: { health: 60, armor: 10, grudge: 0.2 }, silver_shield: { health: 100, armor: 25, grudge: 0.2 } } satisfies { [I in ItemId]?: Gives };
const NOTHING: Readonly<Gives> = { health: 0, armor: 0, grudge: 0 };
export const givesOf = (item: ItemId): Readonly<Gives> => (SHIELDS as { [I in ItemId]?: Gives })[item] ?? SHIELDS.acorn_shield;
/** The Grudge that a piece has by itself, without any patch: 1 for anything but a shield. */
export const ownGrudge = (item: ItemId): number => 1 + (isShield(item) ? givesOf(item).grudge : 0);
export function givenBy(worn: Worn): Readonly<Gives> { const slot = shieldSlot(worn), item = slot && worn[slot]; return item ? givesOf(item) : NOTHING; }
/** What part of each hit armor takes off. Every point makes health last 1% longer against hits, so more of it is always worth the same and nobody ever becomes invulnerable. */
export const lessBy = (armor: number) => armor / (100 + armor);
/** A shield that is thrown and comes back. far and wide: in tiles. fast: in tiles a second as it leaves the hand. From there it gets slower all the way, and stands still for a moment only where it turns. gathers: how quickly it picks up speed again on its way back, in tiles a second for each second, and home: the most it gets to. pull: how fast it comes, in tiles a second, once whoever threw it wants to block and pulls it back. back: this part of its damage on the way back. near: so close to the hand it is caught. */
export const THROW = { far: 5.5, wide: 0.5, fast: 30, home: 26, gathers: 120, pull: 50, back: 0.5, near: 0.55 };
/** How long it is on its way out, in milliseconds, and how far it is after so many of them. Browser and server both ask these. */
export const outTime = (far: number) => far * 2 / THROW.fast * 1000;
export const outWay = (far: number, ms: number) => { const left = far > 0 ? Math.max(0, 1 - ms / outTime(far)) : 0; return far * (1 - left * left); };
/** How far it has come back so many milliseconds after it turned. */
export function homeWay(ms: number) { const s = ms / 1000, full = THROW.home / THROW.gathers; return s < full ? THROW.gathers * s * s / 2 : THROW.home * (s - full / 2); }

/** When the next strike can begin after raising a shield ended one that began at 0. Both sides ask this. */
export const freeAfter = (contact: number, quick: number) => Math.max(contact / quick + GUARD.soon, GUARD.least);

/** What it does to a blow: `clean` stops it, `held` halves it. */
export type Stops = 'clean' | 'held' | null;
interface Shield { at: number; /** When the next clean block can happen. */ ready: number; up: boolean; /** Whether they hold its button. */ held: boolean; /** It was thrown, and nothing can be blocked until it is back. */ away: boolean }
const all = new WeakMap<Adventure, Map<string, Shield>>();
const of = (adventure: Adventure, player: Player): Shield => {
  const shields = all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!, key = adventure.key(player);
  return shields.get(key) ?? shields.set(key, { at: 0, ready: 0, up: false, held: false, away: false }).get(key)!;
};
export const isRaised = (adventure: Adventure, player: Player): boolean => adventure.gear && of(adventure, player).up;
export const raisedAt = (adventure: Adventure, player: Player): number => of(adventure, player).at;
/** They press its button or let go. Returns whether they weren't holding it yet. guard.ts then raises and lowers it. */
export function holdShield(adventure: Adventure, player: Player, held: boolean): boolean { const shield = of(adventure, player), fresh = held && !shield.held; shield.held = held; return fresh; }
/** Lowers it at once and forgets the button, for whoever falls, sleeps or puts it away. */
export function dropShield(adventure: Adventure, player: Player) { const shield = of(adventure, player); shield.up = shield.held = false; }
/** Up while its button is held, and down in a dash, after which it comes back by itself. Returns whether it has just gone up. */
export function moveShield(adventure: Adventure, player: Player): boolean {
  const shield = of(adventure, player), { now } = adventure;
  if (player.dash || shield.away) shield.up = false;
  else if (shield.held && !shield.up) { shield.up = true; shield.at = now; return true; }
  else if (!shield.held && now - shield.at >= GUARD.tap) shield.up = false;
  return false;
}
export const isAway = (adventure: Adventure, player: Player): boolean => of(adventure, player).away;
export function setAway(adventure: Adventure, player: Player, away: boolean) { const shield = of(adventure, player); shield.away = away; if (away) shield.up = false; }
/** A blow goes `dir`, and they look `looks`. quicker: from the board, for the wait between clean blocks. */
export function stops(adventure: Adventure, player: Player, looks: number, dir: number, quicker: number): Stops {
  const shield = of(adventure, player), { now } = adventure, off = looks - dir - Math.PI;
  if (!shield.up || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > GUARD.arc) return null;
  if (now - shield.at > GUARD.clean || now < shield.ready) return 'held';
  shield.ready = now + GUARD.wait / quicker;
  return 'clean';
}
/** How long until it can stop a whole blow again, in milliseconds, and making that sooner. */
export const cleanIn = (adventure: Adventure, player: Player): number => Math.max(0, of(adventure, player).ready - adventure.now);
export function cleanSooner(adventure: Adventure, player: Player, ms: number) { of(adventure, player).ready -= ms; }
