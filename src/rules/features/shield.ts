// Who holds a shield up, and what it stops. What else happens with it is in guard.ts. It is a file of its own because combat.ts asks it too.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

/** Every number of the Acorn Shield. Its taunt is TAUNT in grudges.ts. */
export const GUARD = {
  /** Health while it is worn. */
  health: 40,
  /** A blow this soon after raising it is stopped whole: a clean block. Then that needs `wait` until it can happen again. In milliseconds. */
  clean: 1000, wait: 3000,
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
} as const;

/** What it does to a blow: `clean` stops it, `held` halves it. */
export type Stops = 'clean' | 'held' | null;
interface Shield { at: number; /** When the next clean block can happen. */ ready: number; up: boolean }
const all = new WeakMap<Adventure, Map<string, Shield>>();
const of = (adventure: Adventure, player: Player): Shield => {
  const shields = all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!, key = adventure.key(player);
  return shields.get(key) ?? shields.set(key, { at: 0, ready: 0, up: false }).get(key)!;
};
export const isRaised = (adventure: Adventure, player: Player): boolean => adventure.gear && of(adventure, player).up;
export const raisedAt = (adventure: Adventure, player: Player): number => of(adventure, player).at;
/** Raises it or lowers it. guard.ts tells everyone, and lowers it when they dash, are knocked out or put it away. */
export function setRaised(adventure: Adventure, player: Player, up: boolean) { const shield = of(adventure, player); shield.up = up; if (up) shield.at = adventure.now; }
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
