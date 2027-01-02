// Whether someone is in combat. This is the one place that decides it, for everything that waits for a fight to be over: health and energy that come back,
// changing the patchwork, building, going home, waystones, patches that work "in Combat", and what the browser holds back. Tobias asked for it to depend only on an enemy that
// is after you or after a friend close by. A weapon in hand, a swing at nothing, a tree or a rock never counts.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import type { Foe } from './combat';
import type { Imp } from './imps';

/** lasts: in milliseconds, how long it goes on after the last enemy let go, or after the last blow from one, so that nothing flickers.
 * friend: in tiles, how close a friend is whose enemies count for you too, which is about as far as you see. boss: this near a boss that fights, whoever it is after. */
export const COMBAT = { lasts: 4000, friend: 12, boss: 16 } as const;

/** Why nobody crafts a patch in the middle of a fight. */
export const NOT_CRAFTING = 'You can craft this as soon as the fight is over.';
/** Why the patchwork can't be changed. */
export const NOT_NOW = 'You can change your patchwork as soon as the fight is over.';

/** Why nobody builds, sets down furniture or puts up a workbench and the like, or takes any of it back. Tobias asked for it. Doors still open, and seeds can be planted. */
export const NOT_BUILDING = 'Not while fighting';

interface State { /** When the fight that they are in began, or their last one. */ since: Map<string, number>; /** By name, so that leaving and coming back is no way out. */ until: Map<string, number>; told: WeakMap<Player, boolean> }
const all = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => all.get(adventure) ?? all.set(adventure, { since: new Map(), until: new Map(), told: new WeakMap() }).get(adventure)!;

/** lasts: for something that has to wait less long after a fight, such as the patchwork. */
export const inCombat = (adventure: Adventure, player: Player, lasts: number = COMBAT.lasts): boolean => (all.get(adventure)?.until.get(adventure.key(player)) ?? 0) - COMBAT.lasts + lasts > adventure.now;
/** An enemy is after them, or its blow or poison just reached them, also one that has turned away since. */
export const threaten = (adventure: Adventure, player: Player) => {
  const { since, until } = stateOf(adventure), key = adventure.key(player);
  if (!inCombat(adventure, player)) since.set(key, adventure.now);
  until.set(key, adventure.now + COMBAT.lasts);
};
/** When the fight began that they are in. null without one. */
export const foughtSince = (adventure: Adventure, player: Player): number | null => (inCombat(adventure, player) ? stateOf(adventure).since.get(adventure.key(player)) ?? null : null);
/** It is over at once, for whoever wakes up somewhere else. */
export const endCombat = (adventure: Adventure, player: Player) => { stateOf(adventure).until.delete(adventure.key(player)); };

/** Looks for whom every enemy is after. Only combat.ts calls it, once each step. */
export function watch(adventure: Adventure, imps: Iterable<Imp>, foes: Iterable<Foe>) {
  const after = new Set<number>(), bosses: Foe[] = [], players = [...adventure.players.values()];
  for (const imp of imps) if (imp.target !== null && !imp.returning && imp.state !== 'dead' && imp.state !== 'sprout') after.add(imp.target);
  for (const foe of foes) if (foe.mind?.fights) { bosses.push(foe); if (foe.mind.target !== null) after.add(foe.mind.target); }
  const chased = players.filter(p => after.has(p.id));
  for (const player of players) if (chased.some(p => p === player || far(p, player) <= COMBAT.friend) || bosses.some(b => far(b, player) < COMBAT.boss)) threaten(adventure, player);
  const { told } = stateOf(adventure);
  for (const player of players) if (inCombat(adventure, player) !== (told.get(player) ?? false)) tellCombat(adventure, player);
}
/** Their browser goes by this and decides nothing itself. */
export function tellCombat(adventure: Adventure, player: Player) {
  const fights = inCombat(adventure, player);
  stateOf(adventure).told.set(player, fights);
  adventure.news('combat', { fights }, player);
}
