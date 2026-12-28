// Workbenches: everyone gets one from the first chest and puts it where they like.
// At one you craft any known recipe, as many at once as the bag has enough for.
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { isRecipeId, itemInfo, listItems, RECIPES, type Items, type RecipeId } from '../items';
import type { Land } from '../land';
import { spotFor, type Spot } from '../spots';
import { thingInfo } from '../things';
import { arrivalOn } from '../waterfall';
import type { Player } from '../world';
import { hasPlaced, justMade } from './bag';
import { CAIRNS_REACH } from './cairns';
import type { Feature } from './feature';
import { hasReached } from './guide-steps';
import { madeFirst } from './levels';
import { hidden, keepOut } from './gathering';

/** What the workbench tells the browser: to open its screen, or how a craft went. made is null when it didn't work. */
export type CraftingNews = { open: number } | { made: RecipeId | null; count: number };

/** How many of a recipe these items are enough for. */
export const enoughFor = (items: Readonly<Items>, recipe: RecipeId) =>
  Math.min(...listItems(RECIPES[recipe].needs).map(([item, wanted]) => Math.floor((items[item] ?? 0) / wanted)));
/** What it takes to make a recipe this many times. */
export const needsFor = (recipe: RecipeId, count: number): Items =>
  Object.fromEntries(listItems(RECIPES[recipe].needs).map(([item, wanted]) => [item, wanted * count]));

/** Until the first chest gave everyone a workbench, one stood this close to where people arrive. */
const START = 7.5, START_GONE = 'crafting:start-gone';
/** Where a workbench may stand if there is no room right where someone tapped: round about it, nearest first. */
const AROUND = [0, 0.4, 0.8].flatMap(far => (far ? Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4) * far, Math.cos(i * Math.PI / 4) * far] as const) : [[0, 0] as const]));
/** Room round a workbench or what people cook with, beside other things, and where people arrive. */
const ROOM = { workbench: 0.7, cooking_fire: 0.75, chopping_table: 1.05, lantern: 0.36 } as const, THING_GAP = 1.1, LANTERN_GAP = 0.8, SPAWN_ROOM = 2;
/** The ground around the old ruin is heaped up to this far from its middle, and would cover the stones of a low fire. */
const HEAPED = 4.8;
export type Stand = keyof typeof ROOM;

/** A spot for a workbench, a cooking fire, a chopping table or a lantern near this one that is in nobody's way, or null. The browser asks too, to show where it would go. */
export function benchSpot(land: Land, people: Iterable<Spot>, x: number, z: number, kind: Stand = 'workbench'): Spot | null {
  const near = (a: { x: number; z: number }, b: { x: number; z: number }, gap: number) => Math.hypot(a.x - b.x, a.z - b.z) < gap;
  const things = [...land.things.values()], closed = keepOut({ land }), cairns = things.filter(t => t.kind === 'cairns'), ruins = kind === 'workbench' ? [] : things.filter(t => t.kind === 'ruin'), all = [...people], room = ROOM[kind];
  for (const [dx, dz] of AROUND) {
    const spot = spotFor(land, all, kind, x + dx, z + dz);
    if (!spot || !land.isFree(spot.x, spot.z, room) || near(spot, arrivalOn(land.map), SPAWN_ROOM)) continue;
    if (closed.some(c => near(c, spot, c.radius + room)) || cairns.some(c => near(c, spot, CAIRNS_REACH)) || ruins.some(r => near(r, spot, HEAPED))) continue;
    if (things.some(t => thingInfo(t.kind).grid === undefined && near(t, spot, kind === 'lantern' ? LANTERN_GAP : THING_GAP))) continue;
    // Under a treetop nobody would find it again.
    if (hidden(land, spot.x, spot.z)) continue;
    return spot;
  }
  return null;
}

/** Puts one down near where someone pointed, out of their bag. */
export function putStand(adventure: Adventure, player: Player, kind: Stand, { x, z }: Spot) {
  const spot = benchSpot(adventure.land, adventure.players.values(), x, z, kind);
  if (!spot) { adventure.say(player, `There’s no good place for a ${itemInfo(kind).name.toLowerCase()} here.`); return; }
  if (!adventure.take(player, { [kind]: 1 })) return;
  adventure.clearGround(spot.x, spot.z);
  adventure.add(kind, spot.x, spot.z);
  hasPlaced(adventure, player, kind);
}

const benchNote = (adventure: Adventure, player: Player) => `crafting:bench:${adventure.key(player)}`;
/** Where someone tests one thing alone, no workbench comes up over it. */
export const noFirstBench = (adventure: Adventure, player: Player) => adventure.remember(benchNote(adventure, player), true);
/** Everyone gets one workbench of their own once the group knows how to make them, also those who come later. */
function firstBench(adventure: Adventure, player: Player) {
  const note = benchNote(adventure, player);
  if (adventure.recall(note)) return;
  adventure.remember(note, true);
  adventure.give(player, { workbench: 1 });
  adventure.news('bag', { got: 'workbench' }, player);
}

/** What can be made anywhere, straight from the bag: the workbench itself, in worlds where everyone knows it from the start. */
export const byHand = (gear: boolean, recipe: RecipeId) => gear && recipe === 'workbench';

const atWorkbench = (adventure: Adventure, player: Player) =>
  adventure.thingsOf('workbench').some(t => Math.hypot(t.x - player.x, t.z - player.z) <= USE_REACH + USE_SLACK);

function craft(adventure: Adventure, player: Player, recipe: RecipeId, count: number): boolean {
  if (!adventure.knows(recipe)) return false;
  const hand = byHand(adventure.gear, recipe);
  if (!hand && !atWorkbench(adventure, player)) { adventure.say(player, 'Walk back to a workbench to craft.'); return false; }
  if (count > enoughFor(adventure.bag(player), recipe) || !adventure.take(player, needsFor(recipe, count))) return false;
  adventure.give(player, { [RECIPES[recipe].makes]: count });
  if (adventure.bag(player)[RECIPES[recipe].makes]) justMade(adventure, player, RECIPES[recipe].makes);
  madeFirst(adventure, player, recipe);
  if (hand) {
    // Theirs is made, so the first puzzle doesn't bring another.
    adventure.remember(`crafting:bench:${adventure.key(player)}`, true);
    if (!atWorkbench(adventure, player)) adventure.news('bag', { got: recipe, made: true }, player);
  }
  return true;
}

export const crafting: Feature = {
  open(adventure) {
    if (!adventure.recall(START_GONE)) {
      const { spawn } = adventure.land.map;
      for (const bench of adventure.thingsOf('workbench')) if (Math.hypot(bench.x - spawn.x, bench.z - spawn.z) < START) adventure.remove(bench);
      adventure.remember(START_GONE, true);
    }
    // Whoever opened the first chest before it held a workbench gets theirs now.
    if (adventure.knows('builders_wand')) { adventure.learn('workbench'); if (!adventure.gear) adventure.learn('storage_chest'); }
  },
  step(adventure) {
    // With gear everyone knows the workbench from the start, and gets theirs along with the first thing to make at it.
    // On the longer first trail it comes with the first puzzle that they solve, whichever that is.
    if (adventure.intro ? hasReached(adventure, 'bench') || adventure.knows('planter') || adventure.knows('thorn_sword') : adventure.knows(adventure.gear ? 'thorn_sword' : 'workbench')) for (const player of adventure.players.values()) firstBench(adventure, player);
  },
  useItem: {
    workbench: (adventure, player, at) => putStand(adventure, player, 'workbench', at),
    lantern: (adventure, player, at) => putStand(adventure, player, 'lantern', at),
  },
  use: { workbench: (adventure, player, bench) => adventure.news('crafting', { open: bench.id }, player) },
  ask(adventure, player, { make, count }) {
    if (!isRecipeId(make) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return;
    adventure.news('crafting', { made: craft(adventure, player, make, count) ? make : null, count }, player);
  },
};
