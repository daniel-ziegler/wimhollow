// Eating, in worlds with gear. What each food does is in rules/food.ts, and what works for someone right now in fed.ts. People can eat at any time, also in a fight, but it takes a while (EATS) and they hold the button all that time.
// Letting go, a swing, a dash, the shield, another button, a net or losing the last heart ends it, and then the food isn't used up. An ordinary hit doesn't.
// Buffs are saved, because the world starts anew whenever the game changes. Health that comes back isn't: one food does that at a time, and another kind takes its place.
import type { Adventure, Note } from '../adventure';
import { afterEating, afterShare, buffsNow, CALM_HEALS, canEat, EATS, foodWith, isBuffId, isEdible, isFood, isNight, isShared, NIGHT_CRITS, SAVES_AGAIN, SHARES, type BuffId, type Buffs, type Eaten, type FoodId, type Healing } from '../food';
import { itemInfo } from '../items';
import { far } from '../numbers';
import { isSeason, isTrick, SPICE, spicesIn, type Season } from '../spices';
import type { Player } from '../world';
import { FOR_NOW, type Build } from './build';
import { FELL, freeAt, heal, healthOf, isDown, restsSlowly, SAVES } from './combat';
import { spiceOn, useSpice } from './seasoned';
import type { Feature } from './feature';
import { fedOf, fromHome, setFed, setSpend, setSpices, setStops, stopEating } from './fed';
import { forgetMeal, noteMeal } from './fell';
import { ate } from './healing';
import { HEART_KINDS } from './health';
import { inCombat } from './in-combat';

/** What works for someone. lasts and left in milliseconds. healing: the food whose health is coming back to them. now: they eat this right now. saved: something in their food just kept them on their feet. */
export interface FoodNews { who: number; eaten: { food: FoodId; left: number; lasts: number; does: Buffs; season?: Season }[]; healing: { food: FoodId; left: number; lasts: number } | null; now?: FoodId; /** They begin to eat this, and hold it for EATS.takes. */ bites?: FoodId; /** They stopped before it was eaten. */ stops?: true; /** Which of their bites this is about, as their browser counts them. */ nth?: number; saved?: true; /** They fell, and lost all that worked. */ lost?: true; /** The spices on what they eat right now. */ season?: Season }
interface Fed { eaten: Eaten[]; healing: { food: FoodId; next: number; left: number; heals: Healing } | null }
const all = new WeakMap<Adventure, Map<string, Fed>>();
const noteOf = (key: string) => `food:${key}`, toldNote = (key: string) => `food-heals:${key}`;
/** With this part of their health or less, resting takes so long that it is worth telling them what heals faster. */
const LOW = 0.6;
/** Whether someone rests and is hurt that much, where resting is slow. Whoever was told before there was a tip about it isn't told again. */
export function needsHealing(adventure: Adventure, player: Player): boolean {
  const { health, most } = healthOf(adventure, player);
  return health <= most * LOW && !isDown(adventure, player) && !inCombat(adventure, player) && restsSlowly(adventure, player) && !adventure.recall(toldNote(adventure.key(player)));
}

/** What was saved, without anything that this version doesn't know. */
function saved(note: unknown): Eaten[] {
  return (Array.isArray(note) ? note : []).flatMap(({ food, until, lasts, does, season }): Eaten[] => {
    const buffs = Object.fromEntries(Object.entries(does ?? {}).filter(([id, power]) => isBuffId(id) && typeof power === 'number')) as Buffs;
    return isFood(food) && (Object.keys(buffs).length || isSeason(season)) ? [{ food, until: Number(until), lasts: Number(lasts), does: buffs, ...(isSeason(season) && { season }) }] : [];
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
function tell(adventure: Adventure, player: Player, more: Pick<FoodNews, 'now' | 'bites' | 'stops' | 'nth' | 'saved' | 'lost' | 'season'> = {}, to?: Player) {
  const { eaten, healing } = fedIn(adventure, player), { now } = adventure, heals = healing?.heals;
  adventure.news('food', { who: player.id, eaten: eaten.map(({ until, ...e }) => ({ ...e, left: until - now })), healing: healing && { food: healing.food, left: healing.next - now + (healing.left - 1) * heals!.each, lasts: heals!.each * heals!.times }, ...more } satisfies FoodNews as unknown as Note, to);
}

/** Who holds something to their mouth. since, by the adventure's clock. free: when their last swing before that ends, so a later one shows. */
interface Bite { food: FoodId; nth: number; since: number; free: number }
const bites = new WeakMap<Adventure, Map<Player, Bite>>();
const bitesIn = (adventure: Adventure) => bites.get(adventure) ?? bites.set(adventure, new Map()).get(adventure)!;
/** Their last steps arrive a little late, so they are held back only after so many milliseconds. SPARE: rounding. */
const LATE = 400, SPARE = 0.02;
setStops((adventure, player) => { const mine = bitesIn(adventure).get(player); if (mine) { bitesIn(adventure).delete(player); player.stride = 1; tell(adventure, player, { stops: true, nth: mine.nth }); } });
/** After a stew has kept someone on their feet, no other one helps them for SAVES_AGAIN, so that a batch of them is no row of lives. Returns how long that still is, in milliseconds, or 0 for other food. */
const savedNote = (adventure: Adventure, player: Player) => `food-saved:${adventure.key(player)}`;
const restsFor = (adventure: Adventure, player: Player, food: FoodId) => (foodWith(food).does?.saves ? Math.max(0, (Number(adventure.recall(savedNote(adventure, player))) || 0) - adventure.now) : 0);
const mayEat = (adventure: Adventure, player: Player, food: FoodId): boolean => { const { eaten, healing } = fedIn(adventure, player); return !isDown(adventure, player) && !restsFor(adventure, player, food) && canEat(eaten, healing?.food ?? null, food, adventure.now, spiceOn(adventure, player, food) ?? undefined) && !!adventure.bag(player)[food]; };
function bite(adventure: Adventure, player: Player, food: FoodId, nth: number) {
  stopEating(adventure, player);
  const rests = Math.ceil(restsFor(adventure, player, food) / 60_000);
  if (rests) adventure.say(player, `A stew has just saved you. The next one helps in ${rests} ${rests === 1 ? 'minute' : 'minutes'}.`);
  if (!mayEat(adventure, player, food)) { tell(adventure, player, { stops: true, nth }); return; }
  bitesIn(adventure).set(player, { food, nth, since: adventure.now, free: freeAt(adventure, player) });
  tell(adventure, player, { bites: food, nth });
}
function chew(adventure: Adventure, player: Player) {
  const mine = bitesIn(adventure).get(player);
  if (!mine) return;
  const { now } = adventure;
  if (isDown(adventure, player) || player.dash || adventure.land.nets.has(player) || freeAt(adventure, player) > mine.free) { stopEating(adventure, player); return; }
  if (now - mine.since > LATE) player.stride = Math.min(player.stride, EATS.pace + SPARE);
  if (now - mine.since < EATS.takes) return;
  bitesIn(adventure).delete(player); player.stride = 1;
  if (!eat(adventure, player, mine.food)) tell(adventure, player, { stops: true, nth: mine.nth });
}
/** Eats it at once, and returns whether they did. Only the pages for trying things call it from outside. */
export function eat(adventure: Adventure, player: Player, food: FoodId): boolean {
  if (!mayEat(adventure, player, food)) return false;
  const fed = fedIn(adventure, player), { now } = adventure, season = spiceOn(adventure, player, food) ?? undefined, { heals } = foodWith(food, season);
  const eaten = afterEating(fed.eaten, food, now, season);
  if (!adventure.take(player, { [food]: 1 })) return false;
  useSpice(adventure, player, food);
  if (heals) fed.healing = { food, next: now + heals.each, left: heals.times, heals };
  // Only one that isn't working yet heals at once, so that it is no endless potion in a fight.
  if (spicesIn(season).includes('dewberry') && !fed.eaten.some(e => e.food === food && e.until > now)) ate(adventure, player, heal(adventure, player, SPICE.juicy));
  noteMeal(adventure, player, foodWith(food, season).lasts);
  if (eaten) change(adventure, player, eaten);
  work(adventure, player);
  tell(adventure, player, { now: food, ...(season && { season }) });
  if (isShared(food)) for (const friend of adventure.players.values()) if (friend !== player && far(friend, player) <= SHARES && !isDown(adventure, friend)) share(adventure, player, friend, food, season);
  return true;
}
/** Some of a dish that is made for sharing. It costs nothing more, and friends keep whatever they ate themselves. */
function share(adventure: Adventure, from: Player, friend: Player, food: FoodId, season?: Season) {
  const eaten = afterShare(fedIn(adventure, friend).eaten, food, adventure.now, season);
  if (!eaten) return;
  noteMeal(adventure, friend, foodWith(food, season).lasts);
  change(adventure, friend, eaten);
  work(adventure, friend); tell(adventure, friend);
  adventure.say(friend, `${from.name} shares a ${itemInfo(food).name} with you.`);
}

/** Something else than food changed what counts for them. */
export const feelAgain = (adventure: Adventure, player: Player) => work(adventure, player);
/** Works out what counts at this moment. */
function work(adventure: Adventure, player: Player) {
  const { eaten } = fedIn(adventure, player), { crits, rages, ...rest } = buffsNow(eaten, adventure.now), spices = eaten.flatMap(e => (e.until > adventure.now ? spicesIn(e.season).filter(isTrick) : [])), { health, most } = healthOf(adventure, player);
  const next: { [B in BuffId]?: number } = { ...rest, ...(crits && { crits: crits + (isNight(adventure.moment) ? NIGHT_CRITS : 0) }), ...(rages && health < most / 2 && { rages }) };
  for (const [buff, power] of Object.entries(fromHome(player).buffs) as [BuffId, number][]) next[buff] = (next[buff] ?? 0) + power;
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
  if (saves) {
    if (fedIn(adventure, player).eaten.some(e => e.does.saves)) adventure.remember(savedNote(adventure, player), adventure.now + SAVES_AGAIN);
    useUp(adventure, player, 'saves'); tell(adventure, player, { saved: true });
  }
  return saves;
});

// Falling takes all of it, which Tobias asked for. What people have from their house and their gear stays.
FELL.push((adventure, player) => {
  const fed = fedIn(adventure, player);
  forgetMeal(player);
  if (!fed.eaten.length && !fed.healing) return;
  fed.healing = null; change(adventure, player, []);
  work(adventure, player); tell(adventure, player, { lost: true });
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
  const fed = fedOf(player), { hearts = 0, crits = 0, rages = 0, quick = 0, strikes = 0, dash = 0 } = fed;
  if (!hearts && !crits && !rages && !strikes && !quick && !dash) return build;
  const mine = lits.get(build) ?? lits.set(build, new WeakMap()).get(build)!, made = mine.get(fed);
  if (made) return made;
  const { weapon, boots } = build.slots;
  const next: Build = { ...build, health: build.health + hearts * HEART_KINDS[0].adds, slots: {
    ...build.slots,
    weapon: weapon && { ...weapon, ...(crits && { crits: (weapon.crits ?? 0) + crits }), stronger: weapon.stronger * (1 + rages + strikes), quicker: weapon.quicker * (1 + quick) },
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
  left(adventure, player) { bitesIn(adventure).delete(player); adventure.land.sure.delete(player); adventure.land.leaps.delete(player); },
  step(adventure) {
    const { now } = adventure;
    for (const player of adventure.players.values()) {
      chew(adventure, player);
      const fed = fedIn(adventure, player), { healing } = fed;
      if (healing) {
        const { much, each } = healing.heals;
        if (isDown(adventure, player)) { fed.healing = null; tell(adventure, player); }
        else {
          for (; healing.left && healing.next <= now; healing.next += each, healing.left--) ate(adventure, player, heal(adventure, player, inCombat(adventure, player) ? much : much * CALM_HEALS));
          if (!healing.left) fed.healing = null;
        }
      }
      const over = fed.eaten.some(e => e.until <= now);
      if (over) change(adventure, player, fed.eaten.filter(e => e.until > now));
      if (over || fed.eaten.length || Object.keys(fedOf(player)).length) work(adventure, player);
    }
  },
  /** { eat } with the id of a food in their bag: they begin to eat it, and hold on until it is eaten. { stop: true }: they let go. { found: true }: the light has led them to a place that they hadn't found yet. */
  ask(adventure, player, { eat: item, nth, stop, found }) {
    if (stop === true) stopEating(adventure, player);
    else if (isEdible(item)) bite(adventure, player, item, typeof nth === 'number' && Number.isSafeInteger(nth) ? nth : 0);
    else if (found === true) countDown(adventure, player, 'leads');
  },
};
