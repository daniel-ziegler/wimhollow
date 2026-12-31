// What every tree, rock, wild plant, hiding place and rare thing has in common: it teaches gathering, and the levels and knacks of a gatherer (rules/professions.ts) work for all of them alike: how much there is, and what people are in the middle of. All of it only where gathering is on trial (rules/gathers.ts). Elsewhere everything gives what it always gave.
import type { Adventure } from '../adventure';
import type { Grade } from '../chopping';
import { isGathering } from '../gathers';
import { isGathered, listItems, type ItemId, type Items } from '../items';
import { beatOf, chainAfter, flies, HIDES, KNACK, luckFrom, NO_FLOW, paceFrom, SURE, wideFrom, yieldFrom, type Flow, type KnackId } from '../professions';
import { plantsFrom } from '../plenty';
import type { Player } from '../world';
import { placeOf } from './area-mix';
import { heal, healthOf } from './combat';
import { fedOf } from './fed';
import { heartsFor } from './health';
import { inCombat } from './in-combat';
import { hasKnack, learnedOf, teachAll } from './skills';

const hasOf = (adventure: Adventure, player: Player) => (id: KnackId) => hasKnack(adventure, player, id);

/** last: when they last struck or gathered something. since: perfect blows in a row since the last one that brought a find. kinds: different kinds in a row. out: things gathered on this outing, which is saved. areas: how many of them in each area. owed: the parts of things that they haven't got yet. sure: how many sure finds at plants they had. It isn't saved. */
interface Doing { chain: number; since: number; run: number; last: number; kinds: string[]; out: number; areas: Map<string, number>; owed: Map<ItemId, number>; sure: number }
const all = new WeakMap<Adventure, Map<string, Doing>>(), outNote = (key: string) => `outing:${key}`;
function doingOf(adventure: Adventure, player: Player): Doing {
  const people = all.get(adventure) ?? new Map<string, Doing>(), key = adventure.key(player), doing = people.get(key) ?? { chain: 0, since: 0, run: 0, last: -Infinity, kinds: [], out: Number(adventure.recall(outNote(key))) || 0, areas: new Map(), owed: new Map(), sure: 0 };
  all.set(adventure, people); people.set(key, doing);
  if (adventure.now - doing.last > KNACK.run.within) doing.run = 0;
  if (adventure.now - doing.last > KNACK.chain.waits) doing.chain = doing.since = 0;
  return doing;
}
export function flowOf(adventure: Adventure, player: Player): Flow { if (!isGathering(adventure)) return NO_FLOW; const { chain, run, kinds, out } = doingOf(adventure, player); return { chain, run, kinds: kinds.length, out }; }
/** They came home. */
export function endOuting(adventure: Adventure, player: Player) {
  if (!isGathering(adventure)) return;
  const doing = doingOf(adventure, player); if (!doing.out) return;
  doing.out = 0; doing.areas.clear(); adventure.remember(outNote(adventure.key(player)), 0);
}
/** Only for trying: as if they had gathered so many things on this outing. */
export function setOuting(adventure: Adventure, player: Player, out: number) { doingOf(adventure, player).out = out; adventure.remember(outNote(adventure.key(player)), out); }
const areaOf = (adventure: Adventure, player: Player) => placeOf(adventure.land, player);
/** How many times as much something gives them, by their level and what they are in the middle of. */
function shareOf(adventure: Adventure, player: Player): number {
  const has = hasOf(adventure, player), { areas } = doingOf(adventure, player), { first, times, pack, stack, stacks } = KNACK.out;
  const full = has('full_pack') ? listItems(adventure.bag(player)).reduce((sum, [item, many]) => sum + (isGathered(item) ? Math.floor(many / pack) : 0), 0) : 0;
  return yieldFrom(learnedOf(adventure, player, 'gathering')) * (1 + Math.min(stacks, full) * stack) * (has('new_ground') && (areas.get(areaOf(adventure, player)) ?? 0) < first ? times : 1);
}
/** How many times as likely rare finds are for them right now, with what they ate. */
export const luckOf = (adventure: Adventure, player: Player) => (1 + (fedOf(player).luck ?? 0)) * (isGathering(adventure) ? luckFrom(learnedOf(adventure, player, 'gathering'), hasOf(adventure, player), flowOf(adventure, player)) : 1);
/** How many times as wide the gold part of their next blow is. */
export const wideOf = (adventure: Adventure, player: Player) => (!isGathering(adventure) ? 1 : wideFrom(learnedOf(adventure, player, 'gathering'), hasOf(adventure, player), flowOf(adventure, player)));
export const fliesNow = (adventure: Adventure, player: Player) => isGathering(adventure) && flies(hasOf(adventure, player), flowOf(adventure, player));
/** How fast they walk right now, next to someone who has learned nothing. */
export const paceOf = (adventure: Adventure, player: Player) => (!isGathering(adventure) || inCombat(adventure, player) ? 1 : paceFrom(learnedOf(adventure, player, 'gathering'), hasOf(adventure, player), flowOf(adventure, player)));

/**
 * What they get of something, by their level. Not by chance: what doesn't make a whole piece counts toward the next one, so half of 3 is 2, 1, 2, 1. Something always comes out.
 * times: for what is marked. Call it once for each thing.
 */
export function haulOf(adventure: Adventure, player: Player, items: Readonly<Items>, times = 1): Items {
  if (!isGathering(adventure)) return { ...items };
  const { owed } = doingOf(adventure, player), share = shareOf(adventure, player) * times, got: Items = {};
  for (const [item, many] of listItems(items)) {
    // The first half piece is rounded up, so that nobody begins with less than half.
    const sum = (owed.get(item) ?? 0.5) + many * share, whole = Math.floor(sum + 1e-6);
    owed.set(item, sum - whole); if (whole > 0) got[item] = whole;
  }
  const [first] = listItems(items);
  if (first && !listItems(got).length) { got[first[0]] = 1; owed.set(first[0], owed.get(first[0])! - 1); }
  return got;
}
/** What lies around one by one is never less than that. */
/** The same for a plant, which gives all of it at level 1 already and grows more slowly from there (rules/plenty.ts). */
export function plantsOf(adventure: Adventure, player: Player, items: Readonly<Items>, times = 1): Items {
  const learned = learnedOf(adventure, player, 'gathering');
  return haulOf(adventure, player, items, times * plantsFrom(learned) / yieldFrom(learned));
}
export const atLeast = (adventure: Adventure, player: Player, item: ItemId, many: number): Items => (!isGathering(adventure) || shareOf(adventure, player) <= 1 ? { [item]: many } : haulOf(adventure, player, { [item]: many }));

/** Something rare that is no luck. Without an item it is the next of `SURE`. */
export function bring(adventure: Adventure, player: Player, item: ItemId = SURE[doingOf(adventure, player).sure++ % SURE.length]!) {
  adventure.give(player, { [item]: 1 });
  adventure.news('bag', { got: item }, player);
}
/** A blow at a tree or rock, before what it brings is rolled. find: what a full chain brings there. Returns how many times as hard it hits. */
export function struck(adventure: Adventure, player: Player, blow: Grade, find: ItemId): number {
  if (!isGathering(adventure)) return 1;
  const doing = doingOf(adventure, player), has = hasOf(adventure, player);
  doing.chain = chainAfter(doing.chain, blow, has); doing.since = chainAfter(doing.since, blow, has); doing.last = adventure.now;
  if (doing.since >= KNACK.chain.finds) { doing.since = 0; if (has('full_chain')) bring(adventure, player, find); }
  return beatOf(doing.chain, blow, has);
}
/** What a wild plant hides, or null. */
export function hiddenIn(adventure: Adventure, player: Player): ItemId | null {
  if (!isGathering(adventure)) return null;
  const luck = luckOf(adventure, player), star = HIDES.starlit_fruit * luck, chance = adventure.random();
  return chance < star ? 'starlit_fruit' : chance < star + HIDES.heirloom_seed * luck ? 'heirloom_seed' : null;
}

/** One more is gathered. find: what it brings where a knack makes a find sure. */
export function found(adventure: Adventure, player: Player, kind: string, points: number, find?: ItemId) {
  if (!isGathering(adventure)) return;
  const doing = doingOf(adventure, player), has = hasOf(adventure, player);
  const area = areaOf(adventure, player), { heals, from, finds } = KNACK.out;
  doing.out++; doing.areas.set(area, (doing.areas.get(area) ?? 0) + 1); adventure.remember(outNote(adventure.key(player)), doing.out);
  if (doing.out % heals === 0 && has('trail_snack')) { const { most } = healthOf(adventure, player); heal(adventure, player, most / heartsFor(most).length); }
  if (doing.out > from && (doing.out - from) % finds === 0 && has('grand_tour')) bring(adventure, player, find);
  doing.run++; doing.last = adventure.now;
  doing.kinds = doing.kinds.includes(kind) ? [kind] : [...doing.kinds, kind];
  teachAll(adventure, player, 'gathering', [[kind, points]]);
  if (doing.run % KNACK.run.finds === 0 && has('wind_walker')) bring(adventure, player, find);
  if (doing.kinds.length >= KNACK.kinds) { doing.kinds = []; if (has('collector')) bring(adventure, player, find); }
}
