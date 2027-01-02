// Workbenches: everyone gets one from the first chest and puts it where they like.
// At one you craft any known recipe, as many at once as the bag has enough for.
import type { Adventure } from '../adventure';
import { bestAxe } from '../chopping';
import { LEAVE_REACH, PLAYER_RADIUS, USE_SLACK } from '../config';
import { givesFor, isRecipeId, itemInfo, listItems, RECIPES, type Items, type Recipe, type RecipeId } from '../items';
import type { Land } from '../land';
import { tileAt } from '../map';
import { shinesOnHome } from '../spirit-lamp';
import { isPatch } from '../patchwork';
import { spotFor, type Spot } from '../spots';
import { farToUse, thingInfo, type Thing } from '../things';
import { arrivalOn } from '../waterfall';
import type { Player } from '../world';
import { hasPlaced, justMade, madeOnGround } from './bag';
import { CAIRNS_REACH } from './cairns';
import type { Feature } from './feature';
import { hasOwnReached } from './guide-steps';
import { madeFirst } from './levels';
import { gardensOn, hidden, keepOut } from './gathering';
import { NOT_CRAFTING } from './in-combat';
import { canSew, inFight } from './patchwork';
import { isSilk } from './silk';
import { chestsBy, stockOf, takeWith } from './storage';

/** What the workbench tells the browser: to open its screen, or how a craft went. made is null when it didn't work. */
export type CraftingNews = { open: number } | { made: RecipeId | null; count: number };

/** Whether someone has the tool that a recipe takes. It is never used up. */
export const hasTool = (items: Readonly<Items>, recipe: RecipeId) => !(RECIPES[recipe] as Recipe).tool || bestAxe(items) !== null;
/** How many of a recipe these items are enough for, with its tool. */
export const enoughFor = (items: Readonly<Items>, recipe: RecipeId) => !hasTool(items, recipe) ? 0 :
  Math.min(...listItems(RECIPES[recipe].needs).map(([item, wanted]) => Math.floor((items[item] ?? 0) / wanted)));
/** What it takes to make a recipe this many times. */
export const needsFor = (recipe: RecipeId, count: number): Items =>
  Object.fromEntries(listItems(RECIPES[recipe].needs).map(([item, wanted]) => [item, wanted * count]));

/** Until the first chest gave everyone a workbench, one stood this close to where people arrive. */
const START = 7.5, START_GONE = 'crafting:start-gone';
/** Where a workbench may stand if there is no room right where someone tapped: round about it, nearest first. Close together, so that the see-through one slides around what is in its way instead of hopping. */
const AROUND = Array.from({ length: 8 }, (_, ring) => Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8) * (ring + 1) / 10, Math.cos(i * Math.PI / 8) * (ring + 1) / 10] as const)).flat();
/** How much a spot near the last one counts against one near where someone points, and how far away the last one still does. Otherwise the see-through one would flicker while someone walks. */
const STAYS = { near: 0.35, far: 1.3 } as const;
/** Room round a workbench or what people cook with, beside other things, and where people arrive. */
const ROOM = { workbench: 0.7, cooking_fire: 0.75, lantern: 0.36, spirit_lamp: 0.42 } as const, THING_GAP = 1.1, LANTERN_GAP = 0.8, SPAWN_ROOM = 2;
/** The ground around the old ruin is heaped up to this far from its middle, and would cover the stones of a low fire. */
const HEAPED = 4.8;
export type Stand = keyof typeof ROOM;

/** A spot for a workbench, a cooking fire or a lamp near this one that is in nobody's way, or null. The browser asks too, to show where it would go, and says where it showed it last. */
export function benchSpot(land: Land, people: Iterable<Spot>, x: number, z: number, kind: Stand = 'workbench', last?: Spot | null): Spot | null {
  const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z), near = (a: Spot, b: Spot, gap: number) => far(a, b) < gap, around = { x, z };
  const things = [...land.things.values()].filter(t => near(t, around, 8) && !t.state.free), closed = keepOut({ land }).filter(c => near(c, around, c.radius + 3)), cairns = things.filter(t => t.kind === 'cairns'), ruins = kind === 'workbench' ? [] : things.filter(t => t.kind === 'ruin'), all = [...people], room = ROOM[kind], arrival = arrivalOn(land.map);
  const fits = (atX: number, atZ: number): Spot | null => {
    const spot = spotFor(land, all, kind, atX, atZ);
    if (!spot || !land.isFree(spot.x, spot.z, room) || near(spot, arrival, SPAWN_ROOM)) return null;
    if (kind === 'spirit_lamp' && shinesOnHome(land, spot)) return null;
    if (closed.some(c => near(c, spot, c.radius + room)) || cairns.some(c => near(c, spot, CAIRNS_REACH)) || ruins.some(r => near(r, spot, HEAPED))) return null;
    if (things.some(t => thingInfo(t.kind).grid === undefined && near(t, spot, kind === 'lantern' || kind === 'spirit_lamp' ? LANTERN_GAP : THING_GAP))) return null;
    // Under a treetop nobody would find it again.
    return hidden(land, spot.x, spot.z) ? null : spot;
  };
  const exact = fits(x, z), held = last && far(last, around) < STAYS.far ? last : null;
  if (exact) return exact;
  const cost = (spot: Spot) => far(spot, around) + (held ? far(spot, held) * STAYS.near : 0);
  let best = held && fits(held.x, held.z), least = best ? cost(best) : Infinity;
  for (const [dx, dz] of AROUND) {
    if (Math.hypot(dx, dz) >= least) break;
    const worth = cost({ x: x + dx, z: z + dz }), spot = worth < least ? fits(x + dx, z + dz) : null;
    if (spot) { best = spot; least = worth; }
  }
  return best;
}

/** Why nothing of this kind can go right here, in words for players. The most telling reason first. For whatever else people put down too, which has rules of its own but the same reasons. */
export function whyNotStand(land: Land, people: Iterable<Spot>, x: number, z: number, kind: Stand = 'workbench'): string {
  const near = (a: Spot, gap: number) => Math.hypot(a.x - x, a.z - z) < gap, things = [...land.things.values()], room = ROOM[kind], tile = tileAt(land.map, x, z);
  if (tile === undefined || tile === 'water' || !(land.beyond(x, z) || land.dry(x, z))) return 'too close to the water';
  if (kind === 'spirit_lamp' && shinesOnHome(land, { x, z })) return 'its light would reach a place where enemies always come back';
  if (near(arrivalOn(land.map), SPAWN_ROOM)) return 'this is where everyone arrives';
  if (gardensOn(land).some(g => near(g, g.radius + room)) || things.some(t => t.kind === 'cairns' && !t.state.free && near(t, CAIRNS_REACH))) return 'too close to a puzzle';
  if (things.some(t => t.kind === 'ruin' && near(t, HEAPED))) return 'too close to the ruin';
  const other = things.find(t => t.kind !== 'ruin' && !t.state.free && thingInfo(t.kind).grid === undefined && near(t, THING_GAP));
  if (other) return 'something already stands here';
  if (hidden(land, x, z)) return 'a treetop would hide it';
  for (const p of people) if (near(p, room + PLAYER_RADIUS)) return 'someone is standing here';
  if (keepOut({ land }).some(c => near(c, c.radius + room))) return 'the path has to stay free';
  return 'there isn’t enough room';
}

/** Puts one down near where someone pointed, out of their bag. way: how it is rotated, in eighths of a turn. */
export function putStand(adventure: Adventure, player: Player, kind: Stand, { x, z }: Spot, way = 0) {
  const spot = benchSpot(adventure.land, adventure.players.values(), x, z, kind);
  if (!spot) { adventure.say(player, `Your ${itemInfo(kind).name.toLowerCase()} can’t go here: ${whyNotStand(adventure.land, adventure.players.values(), x, z, kind)}`); return; }
  if (!adventure.take(player, { [kind]: 1 })) return;
  adventure.clearGround(spot.x, spot.z);
  adventure.add(kind, spot.x, spot.z, way ? { turn: way / 2 } : {});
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
/** Patches are sewn anywhere, by whoever has their Needle, because Tobias asked for that: trying one right when it is learned is the fun of it. So is the silk that they take. Away from a workbench only with what people carry, and not in a fight. */
export const sewnAnywhere = (gear: boolean, recipe: RecipeId, needle: boolean) => gear && (isSilk(RECIPES[recipe].makes) || (needle && isPatch(RECIPES[recipe].makes)));

const benchesOf = (adventure: Adventure, player: Player) =>
  adventure.thingsOf('workbench').filter(t => farToUse(t, player) <= LEAVE_REACH + USE_SLACK && adventure.land.reaches(player, t));
const atWorkbench = (adventure: Adventure, player: Player) => benchesOf(adventure, player).length > 0;

/** Takes what a craft needs: out of their inventory first, and the rest from chests by the workbench. All of it, or nothing and false. */
function pay(adventure: Adventure, player: Player, recipe: RecipeId, count: number, chests: readonly Thing[]): boolean {
  const bag = adventure.bag(player), needs = needsFor(recipe, count);
  if (count > enoughFor(stockOf(bag, chests), recipe)) return false;
  return takeWith(adventure, player, needs, chests);
}

/** Makes something at the workbench someone stands at. False when they can't, and then nothing is taken. */
export function craft(adventure: Adventure, player: Player, recipe: RecipeId, count: number): boolean {
  if (!adventure.hasLearned(player, recipe)) return false;
  // Everyone knows only the Golden Thread of their next level. The first stays learned, but another one would be wasted silk.
  if (recipe === 'golden_thread' && !adventure.recipesOf(player).includes(recipe)) return false;
  const hand = byHand(adventure.gear, recipe);
  if (!hand && !atWorkbench(adventure, player)) {
    if (!sewnAnywhere(adventure.gear, recipe, canSew(adventure, player))) { adventure.say(player, 'Walk back to a workbench to craft.'); return false; }
    if (inFight(adventure, player)) { adventure.say(player, NOT_CRAFTING); return false; }
  }
  const chests = [...new Set(hand ? [] : benchesOf(adventure, player).flatMap(bench => chestsBy(adventure.land, bench)))];
  if (!pay(adventure, player, recipe, count, chests)) return false;
  adventure.give(player, { [RECIPES[recipe].makes]: count * givesFor(recipe) });
  if (adventure.bag(player)[RECIPES[recipe].makes]) justMade(adventure, player, RECIPES[recipe].makes); else madeOnGround(adventure, player, RECIPES[recipe].makes);
  madeFirst(adventure, player, recipe);
  if (hand) {
    // Theirs is made, so the first puzzle doesn't bring another.
    const note = benchNote(adventure, player), firstOne = !adventure.recall(note);
    adventure.remember(note, true);
    // Only the first one is celebrated. Any other just goes into their hand.
    if (!atWorkbench(adventure, player)) adventure.news('bag', firstOne ? { got: recipe, made: true } : { made: true }, player);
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
    // On the longer first trail it comes with the first puzzle that they solve, whichever that is, and its recipe too: before that people gathered for one and walked away from the puzzle.
    for (const player of adventure.players.values()) {
      if (!(adventure.intro ? hasOwnReached(adventure, player, 'bench') || adventure.hasLearned(player, 'planter') || adventure.hasLearned(player, 'thorn_sword') : adventure.knows(adventure.gear ? 'thorn_sword' : 'workbench'))) continue;
      if (adventure.intro) adventure.learnFor(player, 'workbench');
      firstBench(adventure, player);
    }
  },
  useItem: {
    workbench: (adventure, player, at, way) => putStand(adventure, player, 'workbench', at, way),
    lantern: (adventure, player, at) => putStand(adventure, player, 'lantern', at),
    spirit_lamp: (adventure, player, at) => putStand(adventure, player, 'spirit_lamp', at),
  },
  use: { workbench: (adventure, player, bench) => adventure.news('crafting', { open: bench.id }, player) },
  ask(adventure, player, { make, count }) {
    if (!isRecipeId(make) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return;
    adventure.news('crafting', { made: craft(adventure, player, make, count) ? make : null, count }, player);
  },
};
