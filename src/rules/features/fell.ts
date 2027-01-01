// Why someone lost their last heart, as far as Wim has something to say about it when it brings them back (`revive.…` in rules/wim-lines.ts). Which of those it says is up to the browser.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import type { Foe } from './combat';
import { levelOfFoe } from './tier-spread';
import type { Imp } from './imps';
import { COMBAT, foughtSince } from './in-combat';
import { levelOf } from './levels';

/** hungry: in a fight, and they ate nothing during it. boss, tough, many: what was after them. */
export const WHYS = ['hungry', 'boss', 'tough', 'many'] as const;
export type Why = (typeof WHYS)[number];
/** So many levels above them is too strong, and so many enemies at once are a lot. */
const ABOVE = 2, MANY = 4;

const meals = new WeakMap<Player, { at: number; until: number }>();
/** They ate something, or a friend shared it with them. until: when it stops working. */
export const noteMeal = (adventure: Adventure, player: Player, lasts: number) => { meals.set(player, { at: adventure.now, until: adventure.now + lasts }); };

/** Asked at the very blow, because enemies let go of whoever lies on the ground. */
export function whyFell(adventure: Adventure, player: Player, imps: Iterable<Imp>, foes: Iterable<Foe>): Why[] {
  const since = foughtSince(adventure, player), meal = meals.get(player), whys: Why[] = [];
  if (since === null) return whys;
  // What they ate just before counts as long as it works.
  if (adventure.gear && !(meal && (meal.at >= since || meal.until > adventure.now))) whys.push('hungry');
  const after = [...imps].filter(imp => imp.target === player.id && !imp.returning && imp.state !== 'dead' && imp.state !== 'sprout');
  if ([...foes].some(foe => foe.mind?.fights && far(foe, player) < COMBAT.boss)) whys.push('boss');
  else if (adventure.gear && after.some(imp => levelOfFoe(adventure.land, imp) >= levelOf(adventure, player) + ABOVE)) whys.push('tough');
  else if (after.length >= MANY) whys.push('many');
  return whys;
}
