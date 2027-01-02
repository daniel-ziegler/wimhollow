// Why someone lost their last heart, as far as Wim has something to say about it when it brings them back (`revive.…` in rules/wim-lines.ts). Which of those it says is up to the browser.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import type { Foe } from './combat';
import { BOSS_IDS } from './grudges';
import { levelOfFoe } from './tier-spread';
import type { Imp } from './imps';
import { COMBAT, foughtSince } from './in-combat';
import { levelOf } from './levels';

/** lost: food was still working for them, and is gone now. hungry: in a fight, and they ate nothing during it. boss, tough, many: what was after them. */
export const WHYS = ['lost', 'hungry', 'boss', 'tough', 'many'] as const;
export type Why = (typeof WHYS)[number];
/** So many levels above them is too strong, and so many enemies at once are a lot. */
const ABOVE = 2, MANY = 4;

const meals = new WeakMap<Player, { at: number; until: number }>();
/** They ate something, or a friend shared it with them. until: when it stops working. */
export const noteMeal = (adventure: Adventure, player: Player, lasts: number) => { meals.set(player, { at: adventure.now, until: adventure.now + lasts }); };
/** It works no longer, because they fell. */
export const forgetMeal = (player: Player) => { meals.delete(player); };

/** What took someone's last heart, for how people play (plays.ts): a kind of enemy, a boss, or `or`. What nobody struck, such as a falling rock, counts as the boss's while one fights beside them. */
export function whoFelled(player: Player, imps: ReadonlyMap<number, Imp>, foes: Iterable<Foe>, or: string, foe?: number): string {
  const imp = foe === undefined ? undefined : imps.get(foe);
  if (imp) return imp.kind;
  const boss = [...foes].find(({ mind, x, z }) => mind && (mind.id === foe || (foe === undefined && or === 'other' && mind.fights && far({ x, z }, player) < COMBAT.boss)))?.mind;
  return Object.entries(BOSS_IDS).find(([, id]) => id === (boss?.id ?? foe))?.[0] ?? or;
}

/** Asked at the very blow, because enemies let go of whoever lies on the ground. */
export function whyFell(adventure: Adventure, player: Player, imps: Iterable<Imp>, foes: Iterable<Foe>): Why[] {
  const since = foughtSince(adventure, player), meal = meals.get(player), whys: Why[] = [];
  if (adventure.gear && meal && meal.until > adventure.now) whys.push('lost');
  if (since === null) return whys;
  // What they ate just before counts as long as it works.
  if (adventure.gear && !(meal && (meal.at >= since || meal.until > adventure.now))) whys.push('hungry');
  const after = [...imps].filter(imp => imp.target === player.id && !imp.returning && imp.state !== 'dead' && imp.state !== 'sprout');
  if ([...foes].some(foe => foe.mind?.fights && far(foe, player) < COMBAT.boss)) whys.push('boss');
  else if (adventure.gear && after.some(imp => levelOfFoe(adventure.land, imp) >= levelOf(adventure, player) + ABOVE)) whys.push('tough');
  else if (after.length >= MANY) whys.push('many');
  return whys;
}
