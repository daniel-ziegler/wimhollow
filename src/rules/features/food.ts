// Eating, in worlds with gear. What each food does is in rules/food.ts, and what works for someone right now in fed.ts. People can eat at any time, also in a fight.
// Buffs are saved, because the world starts anew whenever the game changes. Health that comes back isn't: one food does that at a time, and another kind takes its place.
import type { Adventure, Note } from '../adventure';
import { SEASONING, type Ingredient } from '../dishes';
import { afterEating, buffsNow, canEat, FOODS, isBuffId, isFood, isNight, NIGHT_CRITS, type BuffId, type Buffs, type Eaten, type FoodId } from '../food';
import type { Player } from '../world';
import { FOR_NOW, type Build } from './build';
import { heal, healthOf, isDown, SAVES } from './combat';
import { seasoningOn } from './cooking';
import type { Feature } from './feature';
import { fedOf, setFed } from './fed';
import { ate } from './healing';
import { HEART_KINDS } from './health';

/** What works for someone. lasts and left in milliseconds. healing: the food whose health is coming back to them. now: they eat this right now. saved: something in their food just kept them on their feet. */
export interface FoodNews { who: number; eaten: { food: FoodId; left: number; lasts: number; does: Buffs }[]; healing: { food: FoodId; left: number; lasts: number } | null; now?: FoodId; saved?: true; /** The spice in what they eat right now. */ season?: Ingredient; /** For how long they still glow from a glowcap used as a spice. */ glow?: number }
/** times and much: of all this healing, with what a spice adds. glows: until when a spice makes them glow. */
interface Fed { eaten: Eaten[]; healing: { food: FoodId; next: number; left: number; times: number; much: number } | null; glows: number }
const all = new WeakMap<Adventure, Map<string, Fed>>();
const noteOf = (key: string) => `food:${key}`;

/** What was saved, without anything that this version doesn't know. */
function saved(note: unknown): Eaten[] {
  return (Array.isArray(note) ? note : []).flatMap(({ food, until, lasts, does }): Eaten[] => {
    const buffs = Object.fromEntries(Object.entries(does ?? {}).filter(([id, power]) => isBuffId(id) && typeof power === 'number')) as Buffs;
    return isFood(food) && Object.keys(buffs).length ? [{ food, until: Number(until), lasts: Number(lasts), does: buffs }] : [];
  });
}
function fedIn(adventure: Adventure, player: Player): Fed {
  const here = all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!, key = adventure.key(player);
  return here.get(key) ?? here.set(key, { eaten: saved(adventure.recall(noteOf(key))), healing: null, glows: 0 }).get(key)!;
}
function change(adventure: Adventure, player: Player, eaten: Eaten[]) {
  fedIn(adventure, player).eaten = eaten;
  adventure.remember(noteOf(adventure.key(player)), eaten.length ? eaten as unknown as Note : null);
}
function tell(adventure: Adventure, player: Player, more: Pick<FoodNews, 'now' | 'saved' | 'season'> = {}, to?: Player) {
  const { eaten, healing, glows } = fedIn(adventure, player), { now } = adventure, heals = healing && FOODS[healing.food].heals!;
  adventure.news('food', { who: player.id, eaten: eaten.map(({ food, until, lasts, does }) => ({ food, left: until - now, lasts, does })), healing: healing && { food: healing.food, left: healing.next - now + (healing.left - 1) * heals!.each, lasts: heals!.each * healing.times }, ...(glows > now && { glow: glows - now }), ...more } satisfies FoodNews as unknown as Note, to);
}

function eat(adventure: Adventure, player: Player, food: FoodId) {
  const fed = fedIn(adventure, player), { now } = adventure, { heals } = FOODS[food];
  if (isDown(adventure, player) || !canEat(fed.eaten, fed.healing?.food ?? null, food, now) || !adventure.bag(player)[food]) return;
  if (!adventure.take(player, { [food]: 1 })) return;
  const season = seasoningOn(adventure, player, food), longer = season === 'bellsquash' ? SEASONING.hearty : 1, eaten = afterEating(fed.eaten, food, now, longer);
  if (heals) { const times = Math.round(heals.times * longer); fed.healing = { food, next: now + heals.each, left: times, times, much: heals.much + (season === 'starberry' ? SEASONING.sweet : 0) }; }
  // The same dish can be eaten again every few seconds. Only one that isn't working yet heals at once, so that it is no endless potion in a fight.
  if (season === 'dewberry' && !fed.eaten.some(e => e.food === food && e.until > now)) ate(adventure, player, heal(adventure, player, SEASONING.juicy));
  if (season === 'glowcap') fed.glows = now + FOODS[food].lasts;
  if (eaten) change(adventure, player, eaten);
  work(adventure, player);
  tell(adventure, player, { now: food, ...(season && { season }) });
}

/** Works out what counts at this moment. */
function work(adventure: Adventure, player: Player) {
  const { crits, rages, ...rest } = buffsNow(fedIn(adventure, player).eaten, adventure.now), { health, most } = healthOf(adventure, player);
  const next: Buffs = { ...rest, ...(crits && { crits: crits + (isNight(adventure.moment) ? NIGHT_CRITS : 0) }), ...(rages && health < most / 2 && { rages }) };
  if (JSON.stringify(next) === JSON.stringify(fedOf(player))) return;
  setFed(player, next);
  if ((next.steady ?? 0) >= 2) adventure.land.sure.add(player); else adventure.land.sure.delete(player);
}
/** It has done what it does, once for all. */
function useUp(adventure: Adventure, player: Player, buff: BuffId) {
  change(adventure, player, fedIn(adventure, player).eaten.flatMap(e => { const { [buff]: _, ...does } = e.does; return Object.keys(does).length ? [{ ...e, does }] : []; }));
  work(adventure, player);
}

SAVES.push((adventure, player) => {
  const { saves = 0 } = fedOf(player);
  if (saves) { useUp(adventure, player, 'saves'); tell(adventure, player, { saved: true }); }
  return saves;
});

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
  left(adventure, player) { adventure.land.sure.delete(player); },
  step(adventure) {
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      const fed = fedIn(adventure, player), { healing } = fed;
      if (healing) {
        const { much } = healing, { each } = FOODS[healing.food].heals!;
        if (isDown(adventure, player)) { fed.healing = null; tell(adventure, player); }
        else {
          for (; healing.left && healing.next <= now; healing.next += each, healing.left--) ate(adventure, player, heal(adventure, player, much));
          if (!healing.left) fed.healing = null;
        }
      }
      if (fed.eaten.some(e => e.until <= now)) change(adventure, player, fed.eaten.filter(e => e.until > now));
      if (fed.eaten.length || Object.keys(fedOf(player)).length) work(adventure, player);
    }
  },
  /** { eat } with the id of a food in their bag. { found: true }: the light has led them to a place that they hadn't found yet. */
  ask(adventure, player, { eat: item, found }) {
    if (isFood(item)) eat(adventure, player, item);
    else if (found === true) {
      const fed = fedIn(adventure, player), { leads } = fedOf(player);
      if (!leads) return;
      if (leads > 1) change(adventure, player, fed.eaten.map(e => (e.does.leads ? { ...e, does: { ...e.does, leads: Math.min(e.does.leads, leads - 1) } } : e))); else useUp(adventure, player, 'leads');
      work(adventure, player); tell(adventure, player);
    }
  },
};
