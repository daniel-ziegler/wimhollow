// What every tree, rock, wild plant, hiding place and rare thing has in common: it teaches gathering, and the levels and knacks of a gatherer (rules/professions.ts) work for all of them alike: how much there is, how likely rare finds are, and what people are in the middle of.
import type { Adventure } from '../adventure';
import type { Grade } from '../chopping';
import { listItems, type ItemId, type Items } from '../items';
import { armsFrom, hiddenFrom, KNACK, landed, luckFrom, NO_FLOW, paceFrom, pickedShare, plantsFrom, stacksFrom, wideFrom, yieldFrom, type Flow, type KnackId } from '../professions';
import type { Player } from '../world';
import { fedOf } from './fed';
import { inCombat } from './in-combat';
import { hasKnack, learnedOf, teach } from './skills';

const learned = (adventure: Adventure, player: Player) => learnedOf(adventure, player, 'gathering');
const hasOf = (adventure: Adventure, player: Player) => (id: KnackId) => hasKnack(adventure, player, id);
/** last: when they last struck something. kind: what they gathered last. owed: the parts of things that they haven't got yet. It isn't saved. */
interface Doing { flow: Flow; last: number; kind: string | null; owed: Map<ItemId, number> }
const all = new WeakMap<Adventure, Map<string, Doing>>();
function doingOf(adventure: Adventure, player: Player): Doing {
  const people = all.get(adventure) ?? new Map<string, Doing>(), key = adventure.key(player), doing = people.get(key) ?? { flow: NO_FLOW, last: -Infinity, kind: null, owed: new Map<ItemId, number>() };
  all.set(adventure, people); people.set(key, doing);
  if (adventure.now - doing.last > KNACK.chain.waits && (doing.flow.chain || doing.flow.beat)) doing.flow = { ...NO_FLOW, net: doing.flow.net };
  return doing;
}
export const flowOf = (adventure: Adventure, player: Player): Flow => doingOf(adventure, player).flow;
/** How many times as likely rare finds are for them right now, with what they ate. */
export const luckOf = (adventure: Adventure, player: Player) => (1 + (fedOf(player).luck ?? 0)) * luckFrom(learned(adventure, player), hasOf(adventure, player), flowOf(adventure, player));
/** How many times as wide the part of their blows is that counts as perfect. */
export const wideOf = (adventure: Adventure, player: Player) => wideFrom(learned(adventure, player));
/** How fast they walk right now, next to someone who has learned nothing. */
export const paceOf = (adventure: Adventure, player: Player) => (inCombat(adventure, player) ? 1 : paceFrom(hasOf(adventure, player)));
/** How many times as many gathered things fit in one of their stacks. */
export const growsOf = (adventure: Adventure, player: Player) => stacksFrom(learned(adventure, player), hasOf(adventure, player));
/** How many times as hard they hit trees and rocks. */
export const armsOf = (adventure: Adventure, player: Player) => armsFrom(hasOf(adventure, player));

/** What they get of something for their level. from: a tree or rock gives a beginner half and more with each level, a wild plant all of it and as much more with each level, what is in a hiding place grows with their luck, and what just lies there never changes. */
type From = 'work' | 'plant' | 'hidden' | 'ground';
/**
 * Not by chance: what doesn't make a whole piece counts toward the next one, so half of 3 is 2, 1, 2, 1. Something always comes out.
 * kind: what they gather, for whoever gets more from the same again, or null for what doesn't count as gathering. Call it once for each thing, before `found`.
 */
export function haulOf(adventure: Adventure, player: Player, items: Readonly<Items>, from: From, kind: string | null): Items {
  if (!adventure.gear) return { ...items };
  const doing = doingOf(adventure, player), { owed } = doing, points = learned(adventure, player), got: Items = {};
  const share = (from === 'work' ? yieldFrom(points) : from === 'plant' ? plantsFrom(points) : from === 'hidden' ? hiddenFrom(points) : 1) * pickedShare(hasOf(adventure, player), kind !== null && kind === doing.kind);
  for (const [item, many] of listItems(items)) {
    // The first half piece is rounded up, so that nobody begins with less than half.
    const sum = (owed.get(item) ?? 0.5) + many * share, whole = Math.floor(sum + 1e-6);
    owed.set(item, sum - whole); if (whole > 0) got[item] = whole;
  }
  const [first] = listItems(items);
  if (first && !listItems(got).length) { got[first[0]] = 1; owed.set(first[0], owed.get(first[0])! - 1); }
  return got;
}

/** A blow at a tree or rock, before what it brings is rolled. Says what it counts as, and whether it sets off a Shockwave. */
export function struck(adventure: Adventure, player: Player, blow: Grade): { blow: Grade; saved: boolean; wave: boolean } {
  const doing = doingOf(adventure, player), { flow, ...is } = landed(doing.flow, blow, hasOf(adventure, player));
  doing.flow = flow; doing.last = adventure.now;
  return is;
}
/** perfect: the share of the blows behind a find that were perfect. How many times as likely the very rarest find gets. */
export const eyeOf = (adventure: Adventure, player: Player, perfect: number) => (perfect > 0 && hasKnack(adventure, player, 'golden_eye') ? 1 + (KNACK.eye - 1) * perfect : 1);
/** Whether this find comes one rarity higher. Chance is only asked for whoever has the knack. */
export const isBetter = (adventure: Adventure, player: Player) => hasKnack(adventure, player, 'one_better') && adventure.random() < KNACK.better;
/** How many of a rare find they get. */
export const manyOfFind = (adventure: Adventure, player: Player) => (hasKnack(adventure, player, 'two_for_one') && adventure.random() < KNACK.double ? 2 : 1);

/** One more is gathered. */
export function found(adventure: Adventure, player: Player, kind: string, points: number) { if (!adventure.gear) return; doingOf(adventure, player).kind = kind; teach(adventure, player, 'gathering', kind, points); }
