// Eating, in worlds with gear. What each food does is in rules/food.ts, and what works for someone right now in fed.ts. People can eat at any time, also in a fight.
// Buffs are saved, because the world starts anew whenever the game changes. Health that comes back isn't: one food does that at a time, and another kind takes its place.
import type { Adventure, Note } from '../adventure';
import { afterEating, buffsNow, canEat, eaterOf, FOODS, isBuffId, isFood, isNight, NIGHT_CRITS, type BuffId, type Buffs, type Eaten, type FoodId } from '../food';
import { isSpice, SPICE, type SpiceId } from '../spices';
import type { Player } from '../world';
import { FOR_NOW, type Build } from './build';
import { heal, healthOf, isDown, SAVES } from './combat';
import { spiceOn, useSpice } from './cooking';
import { far } from '../numbers';
import { KNACK } from '../professions';
import { hasKnack } from './skills';
import type { Feature } from './feature';
import { fedOf, setFed, setSpend, setSpices } from './fed';
import { ate } from './healing';
import { HEART_KINDS } from './health';

/** What works for someone. lasts and left in milliseconds. healing: the food whose health is coming back to them. now: they eat this right now. saved: something in their food just kept them on their feet. */
export interface FoodNews { who: number; eaten: { food: FoodId; left: number; lasts: number; does: Buffs; season?: SpiceId }[]; healing: { food: FoodId; left: number; lasts: number } | null; now?: FoodId; saved?: true; /** The spice in what they eat right now. */ season?: SpiceId }
interface Fed { eaten: Eaten[]; healing: { food: FoodId; next: number; left: number } | null }
const all = new WeakMap<Adventure, Map<string, Fed>>();
const noteOf = (key: string) => `food:${key}`;

/** What was saved, without anything that this version doesn't know. */
function saved(note: unknown): Eaten[] {
  return (Array.isArray(note) ? note : []).flatMap(({ food, until, lasts, does, season }): Eaten[] => {
    const buffs = Object.fromEntries(Object.entries(does ?? {}).filter(([id, power]) => isBuffId(id) && typeof power === 'number')) as Buffs;
    return isFood(food) && (Object.keys(buffs).length || isSpice(season)) ? [{ food, until: Number(until), lasts: Number(lasts), does: buffs, ...(isSpice(season) && { season }) }] : [];
  });
}
function fedIn(adventure: Adventure, player: Player): Fed {
  const here = all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!, key = adventure.key(player);
  return here.get(key) ?? here.set(key, { eaten: saved(adventure.recall(noteOf(key))), healing: null }).get(key)!;
}
function change(adventure: Adventure, player: Player, eaten: Eaten[]) {
  fedIn(adventure, player).eaten = eaten;
  adventure.remember(noteOf(adventure.key(player)), eaten.length ? eaten as unknown as Note : null);
}
function tell(adventure: Adventure, player: Player, more: Pick<FoodNews, 'now' | 'saved' | 'season'> = {}, to?: Player) {
  const { eaten, healing } = fedIn(adventure, player), { now } = adventure, heals = healing && FOODS[healing.food].heals!;
  adventure.news('food', { who: player.id, eaten: eaten.map(({ until, ...e }) => ({ ...e, left: until - now })), healing: healing && { food: healing.food, left: healing.next - now + (healing.left - 1) * heals!.each, lasts: heals!.each * heals!.times }, ...more } satisfies FoodNews as unknown as Note, to);
}

const eaterFor = (adventure: Adventure, player: Player) => eaterOf(hasKnack(adventure, player, 'long_glow'), hasKnack(adventure, player, 'big_appetite'));
/** A friend of someone with that knack gets what they eat, without its spice, if it is of use to them. */
function share(adventure: Adventure, friend: Player, food: FoodId) {
  const fed = fedIn(adventure, friend), { now } = adventure, { heals } = FOODS[food], by = eaterFor(adventure, friend);
  if (isDown(adventure, friend) || !canEat(fed.eaten, fed.healing?.food ?? null, food, now, undefined, by)) return;
  const eaten = afterEating(fed.eaten, food, now, undefined, by);
  if (heals) fed.healing = { food, next: now + heals.each, left: heals.times };
  if (eaten) change(adventure, friend, eaten);
  work(adventure, friend); tell(adventure, friend, { now: food });
}

function eat(adventure: Adventure, player: Player, food: FoodId) {
  const fed = fedIn(adventure, player), { now } = adventure, { heals } = FOODS[food], season = spiceOn(adventure, player, food) ?? undefined, by = eaterFor(adventure, player);
  if (isDown(adventure, player) || !canEat(fed.eaten, fed.healing?.food ?? null, food, now, season, by) || !adventure.bag(player)[food]) return;
  const eaten = afterEating(fed.eaten, food, now, season, by);
  if (!adventure.take(player, { [food]: 1 })) return;
  useSpice(adventure, player, food);
  if (heals) fed.healing = { food, next: now + heals.each, left: heals.times };
  // The same dish can be eaten again every few seconds. Only one that isn't working yet heals at once, so that it is no endless potion in a fight.
  if (season === 'dewberry' && !fed.eaten.some(e => e.food === food && e.until > now)) ate(adventure, player, heal(adventure, player, SPICE.juicy));
  if (eaten) change(adventure, player, eaten);
  work(adventure, player);
  tell(adventure, player, { now: food, ...(season && { season }) });
  if (hasKnack(adventure, player, 'shared_table')) for (const friend of adventure.players.values()) if (friend !== player && far(friend, player) <= KNACK.table) share(adventure, friend, food);
}

/** Works out what counts at this moment. */
function work(adventure: Adventure, player: Player) {
  const { eaten } = fedIn(adventure, player), { crits, rages, ...rest } = buffsNow(eaten, adventure.now), spices = eaten.flatMap(e => (e.season && e.until > adventure.now ? [e.season] : [])), { health, most } = healthOf(adventure, player);
  const next: Buffs = { ...rest, ...(crits && { crits: crits + (isNight(adventure.moment) ? NIGHT_CRITS : 0) }), ...(rages && health < most / 2 && { rages }) };
  setSpices(player, spices);
  if (spices.includes('cloudberry')) adventure.land.leaps.set(player, SPICE.airy); else adventure.land.leaps.delete(player);
  if (JSON.stringify(next) === JSON.stringify(fedOf(player))) return;
  setFed(player, next);
  if ((next.steady ?? 0) >= 2) adventure.land.sure.add(player); else adventure.land.sure.delete(player);
}
/** Only for trying things: nothing that they ate works any more. */
export function eatNothing(adventure: Adventure, player: Player) {
  fedIn(adventure, player).healing = null; change(adventure, player, []);
  work(adventure, player); tell(adventure, player);
}
/** It has done what it does, once for all. */
function useUp(adventure: Adventure, player: Player, buff: BuffId) {
  change(adventure, player, fedIn(adventure, player).eaten.flatMap(e => { const { [buff]: _, ...does } = e.does; return Object.keys(does).length || e.season ? [{ ...e, does }] : []; }));
  work(adventure, player);
}

SAVES.push((adventure, player) => {
  const { saves = 0 } = fedOf(player);
  if (saves) { useUp(adventure, player, 'saves'); tell(adventure, player, { saved: true }); }
  return saves;
});

/** One less of a buff that counts down. The last one uses it up. */
function countDown(adventure: Adventure, player: Player, buff: BuffId) {
  const left = (fedOf(player)[buff] ?? 0) - 1;
  if (left < 0) return;
  if (left) change(adventure, player, fedIn(adventure, player).eaten.map(e => (e.does[buff] ? { ...e, does: { ...e.does, [buff]: Math.min(e.does[buff]!, left) } } : e))); else useUp(adventure, player, buff);
  work(adventure, player); tell(adventure, player);
}
setSpend((adventure, player) => countDown(adventure, player, 'bounty'));

/** Builds with something from food in them, so that each is made only once. */
const lits = new WeakMap<Build, WeakMap<Buffs, Build>>();
FOR_NOW.push((_, player, build) => {
  const fed = fedOf(player), { hearts = 0, crits = 0, rages = 0, quick = 0, dash = 0 } = fed;
  if (!hearts && !crits && !rages && !quick && !dash) return build;
  const mine = lits.get(build) ?? lits.set(build, new WeakMap()).get(build)!, made = mine.get(fed);
  if (made) return made;
  const { weapon, boots } = build.slots;
  const next: Build = { ...build, health: build.health + hearts * HEART_KINDS[0].adds, slots: {
    ...build.slots,
    weapon: weapon && { ...weapon, ...(crits && { crits: (weapon.crits ?? 0) + crits }), stronger: weapon.stronger * (1 + rages), quicker: weapon.quicker * (1 + quick) },
    boots: boots && { ...boots, quicker: boots.quicker / (1 - dash) },
  } };
  mine.set(fed, next);
  return next;
});

export const food: Feature = {
  gear: true,
  joined(adventure, player) {
    work(adventure, player);
    tell(adventure, player);
    for (const other of adventure.players.values()) if (other !== player) tell(adventure, other, {}, player);
  },
  left(adventure, player) { adventure.land.sure.delete(player); adventure.land.leaps.delete(player); },
  step(adventure) {
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      const fed = fedIn(adventure, player), { healing } = fed;
      if (healing) {
        const { much, each } = FOODS[healing.food].heals!;
        if (isDown(adventure, player)) { fed.healing = null; tell(adventure, player); }
        else {
          for (; healing.left && healing.next <= now; healing.next += each, healing.left--) ate(adventure, player, heal(adventure, player, much));
          if (!healing.left) fed.healing = null;
        }
      }
      const over = fed.eaten.some(e => e.until <= now);
      if (over) change(adventure, player, fed.eaten.filter(e => e.until > now));
      if (over || fed.eaten.length || Object.keys(fedOf(player)).length) work(adventure, player);
    }
  },
  /** { eat } with the id of a food in their bag. { found: true }: the light has led them to a place that they hadn't found yet. */
  ask(adventure, player, { eat: item, found }) {
    if (isFood(item)) eat(adventure, player, item);
    else if (found === true) countDown(adventure, player, 'leads');
  },
};
