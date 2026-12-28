// The playground for gathering and crafting (/?test=craft): one of everything to gather, close together, with the stations beside it. Only for a world that runs in one page.
// Whatever is new shows up by itself: an ore in ORES, a crop in CROPS, a wild crop in WILD_CROPS, an item to pick up in BACK_AFTER_MS. For a new station, add a line to STATIONS.
import type { Adventure } from '../adventure';
import { RARITIES as IN_TREES } from '../chopping';
import { onYard } from '../craft-yard';
import { CROP_IDS, RIPE, WILD_KINDS } from '../crops';
import { isItemId, isRecipeId, itemInfo, itemsOf, listItems, recipesOf, TOOLS, toolSlotOf, type ItemId, type Items } from '../items';
import { ORES, type Ore } from '../mining';
import type { ThingKind } from '../things';
import type { Player } from '../world';
import { DISH_IDS, EMPTY_BOOK } from '../dishes';
import { emptyBar, hasPlaced } from './bag';
import { drainPlayer, healthOf } from './combat';
import { hastenTrees, wish as fromTrees } from './chopping';
import { FINE_IDS, FIRST_KITCHEN, LEVELS, SPICE_IDS, TRACKS, type Kitchen } from '../buffs';
import { endBuffs } from './buffs';
import { writeBook, writeKitchen, writeSkill } from './cooking';
import { wearAtOnce } from './quick-gear';
import { farming } from './farming';
import { BACK_AFTER_MS } from './gathering';
import { wish as fromRocks } from './mining';

/** What people use, and where it stands: so many tiles to the right of the middle, and so many up the screen. */
const STATIONS: readonly (readonly [kind: ThingKind, right: number, up: number])[] = [['workbench', 0, 3.2], ['storage_chest', 2.4, 3], ['cooking_fire', -2.6, 2.2], ['chopping_table', -4.4, 0.4]];
/** Kinds that change by themselves after a while, and so can be hurried. */
const GROWS: readonly ThingKind[] = ['planter', 'pickup', 'ore_rock', 'gem_plant', ...WILD_KINDS];

/** How much faster than usual things grow, and come back. */
export const SPEEDS = [1, 10, 100] as const;
/** What the page can ask for. dishes: which the recipe book shows. knows: only these recipes. find: this falls out of every rock and tree, and null is as usual. tool: this one, and none of the others of its kind. */
export type YardAsk = { back: true } | { again: true } | { empty: true } | { speed: number } | { knows: readonly string[] } | { find: string | null } | { tool: string } | { give: Items } | { dishes: 'all' | 'none' }
  /** The kitchen that stands there, somebody's cooking level, everything that seasons a dish, no more buffs, and half of the health gone, to see something heal. */
  | { kitchen: Kitchen } | { level: number } | { season: true } | { hungry: true } | { hurt: true };

interface State { speed: number; at: number; told: boolean }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { speed: 1, at: adventure.now, told: false }); return s; };

/** Puts everything in its place, in place of whatever is there. */
export function layYard(adventure: Adventure) {
  for (const thing of [...adventure.things.values()]) adventure.remove(thing);
  hastenTrees(adventure, Infinity);
  adventure.regrow([...adventure.land.felled]);
  const put = (kind: ThingKind, { x, z }: { x: number; z: number }, state = {}) => { for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz); return adventure.add(kind, x, z, state); };
  for (const [kind, right, up] of STATIONS) put(kind, onYard(right, up));
  // Two of each rock, the easy ones closest.
  (Object.keys(ORES) as Ore[]).forEach((ore, i) => { for (const row of [0, 1]) put('ore_rock', onYard(4 + row * 1.7, 0.2 + i * 1.9), { ore, shape: (i + row) % 3 }); });
  // What lies around, two of each, down the screen at the left.
  (Object.keys(BACK_AFTER_MS) as ItemId[]).forEach((item, i) => { for (const n of [0, 1]) put('pickup', onYard(-6.7 + (i % 5) * 1.5 + n * 0.7, -1.6 - Math.floor(i / 5) * 1.9 - n * 0.3), { item }); });
  WILD_KINDS.forEach((kind, i) => put(kind, onYard(-9.6 + (i % 5) * 1.5, -5.6 - Math.floor(i / 5) * 1.8)));
  // Beside the pond: a plot to plant in, and a ripe one of every crop.
  const { x, z } = onYard(2.6, -3.4), bedX = Math.round(x), bedZ = Math.round(z);
  let bed = 0;
  ([[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]] as const).forEach(([dx, dz], turn) => { const made = put('planter', { x: bedX + dx, z: bedZ + dz }, { turn, bed }); if (!bed) { bed = made.id; adventure.change(made, { bed }); } });
  CROP_IDS.forEach((crop, i) => put('planter', onYard(-2 + (i % 5) * 1.5, -6.2 - Math.floor(i / 5) * 1.8), { crop, stage: RIPE }));
}

/** As if so much more time had gone by for whatever grows or comes back. */
function hasten(adventure: Adventure, ms: number) {
  const { now } = adventure;
  for (const thing of [...adventure.things.values()]) {
    if (!GROWS.includes(thing.kind)) continue;
    const until = Number(thing.state.until), wet = Number(thing.state.wet);
    if (until > now || wet > now) adventure.change(thing, { ...(until > 0 && { until: until - ms }), ...(wet > 0 && { wet: wet - ms }) });
  }
  hastenTrees(adventure, ms);
}
/** Longer than anything takes. */
const LONG = 48 * 3600_000;

/** Call it once for each step. */
export function keepYard(adventure: Adventure, player: Player) {
  const state = stateOf(adventure), gone = adventure.now - state.at;
  if (gone < 500) return;
  state.at = adventure.now;
  // Nobody needs to be told here how to plant a seed or place a workbench.
  if (!state.told) { state.told = true; for (const item of itemsOf(adventure.gear)) if (itemInfo(item).use) hasPlaced(adventure, player, item); }
  if (state.speed > 1) hasten(adventure, gone * (state.speed - 1));
}

/** Only the best tool of a kind is ever used, so the others go. */
function hold(adventure: Adventure, player: Player, item: ItemId) {
  const slot = toolSlotOf(item), bag = adventure.bag(player);
  if (!slot) return;
  adventure.take(player, Object.fromEntries((TOOLS[slot] as readonly ItemId[]).filter(other => other !== item && bag[other]).map(other => [other, bag[other]])));
  if (!bag[item]) adventure.give(player, { [item]: 1 });
}
const amounts = (value: unknown): Items => Object.fromEntries(Object.entries(value ?? {}).filter((e): e is [ItemId, number] => isItemId(e[0]) && Number.isInteger(e[1]) && e[1] > 0 && e[1] < 1000));

export function askYard(adventure: Adventure, player: Player, ask: YardAsk) {
  if ('back' in ask) hasten(adventure, LONG);
  if ('again' in ask) layYard(adventure);
  if ('empty' in ask) { adventure.take(player, adventure.bag(player)); emptyBar(adventure, player); }
  if ('speed' in ask) stateOf(adventure).speed = Math.min(1000, Math.max(1, Number(ask.speed) || 1));
  if ('find' in ask) {
    // Rocks have only two kinds of finds, so they give the nearest.
    const find = IN_TREES.find(r => r === ask.find) ?? null;
    fromTrees.find = find; fromRocks.find = find === null || find === 'uncommon' ? null : find === 'epic' ? 'epic' : 'rare';
  }
  if ('knows' in ask) {
    const known = ask.knows.filter(isRecipeId), all = recipesOf(adventure.gear);
    // Learned anew, so that every screen hears of it.
    for (const id of all) adventure.forget(id);
    for (const id of known) if (all.includes(id)) adventure.learn(id);
  }
  if ('dishes' in ask) writeBook(adventure, ask.dishes === 'all' ? { ...EMPTY_BOOK, made: [...DISH_IDS] } : EMPTY_BOOK);
  if ('kitchen' in ask) writeKitchen(adventure, { station: Math.min(TRACKS.station.length - 1, Math.max(0, Number(ask.kitchen.station) || 0)), tools: Math.min(TRACKS.tools.length - 1, Math.max(0, Number(ask.kitchen.tools) || 0)) });
  if ('level' in ask) writeSkill(adventure, player, LEVELS[Math.min(LEVELS.length, Math.max(1, Number(ask.level) || 1)) - 1]!);
  if ('season' in ask) adventure.give(player, Object.fromEntries([...SPICE_IDS, ...FINE_IDS].map(item => [item, 5])));
  if ('hungry' in ask) endBuffs(adventure, player);
  if ('hurt' in ask) drainPlayer(adventure, player, Math.floor(healthOf(adventure, player).health / 2));
  if ('tool' in ask && isItemId(ask.tool)) hold(adventure, player, ask.tool);
  if ('give' in ask) { const items = amounts(ask.give); if (listItems(items).length) adventure.give(player, items); }
}

/** Whoever fights there has a sword, boots and a pendant on. */
export function armYard(adventure: Adventure, player: Player) {
  for (const item of ['moonsliver', 'leather_boots', 'yellow_pendant'] as const) { if (!adventure.bag(player)[item]) adventure.give(player, { [item]: 1 }); wearAtOnce(adventure, player, item); }
}
/** Before anybody looks. The pail is full. */
export function prepareYard(adventure: Adventure, player: Player) {
  layYard(adventure);
  // A little way in, so that spices can be tried at once.
  writeKitchen(adventure, { ...FIRST_KITCHEN, station: 1 }); writeSkill(adventure, player, LEVELS[1]);
  adventure.remember(`farming:water:${adventure.key(player)}`, 5);
  farming.joined!(adventure, player);
}
