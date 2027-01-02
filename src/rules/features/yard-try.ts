// The playground for gathering and crafting (/?test=craft): one of everything to gather, close together, with the stations beside it. Only for a world that runs in one page.
// Whatever is new shows up by itself: an ore in ORES, a crop in CROPS, a wild crop in WILD_CROPS, an item to pick up in BACK_AFTER_MS. For a new station, add a line to STATIONS.
import type { Adventure } from '../adventure';
import { RARE_WOODS, RARITIES as IN_TREES } from '../chopping';
import { onYard } from '../craft-yard';
import { giveOutfits } from './outfits';
import { HOMES, type HomeId } from '../planters';
import { CROP_IDS, cropOf, lovesShade, RIPE, WILD_KINDS } from '../crops';
import { isItemId, isOnTrial, isRecipeId, itemInfo, itemsOf, listItems, recipesOf, TOOLS, toolSlotOf, type ItemId, type Items, type RecipeId } from '../items';
import { ORES, type Ore } from '../mining';
import type { Thing, ThingKind } from '../things';
import type { Player } from '../world';
import { FROM, isCraft, KNACKS, type Craft, type KnackId } from '../professions';
import { beside } from '../station';
import { keepPicked, pickedBy, setLearned } from './skills';
import { DISH_IDS, EMPTY_BOOK } from '../dishes';
import { emptyBar, hasPlaced } from './bag';
import { hastenTrees, wish as fromTrees } from './chopping';
import { spawnFoe } from './combat';
import { alwaysBoost, giveBook, loseLadle, setSkill, skillOf, writeBook } from './cooking';
import { farming } from './farming';
import { begins } from './garden';
import { gardenerPace } from './ghost-gardener';
import { far } from '../numbers';
import { chestsBeside, ghostPace } from './ghost-cook';
import { putIn } from './storage';
import { BACK_AFTER_MS } from './gathering';
import { wish as fromRocks } from './mining';
import { setPulling } from './pulling';
import { hastenRequests } from './requests';
import { levelOf, readyAt } from './levels';
import { lay } from './patchwork';
import { NEW_BOARD, type Board } from '../patchwork';
import { FROM_MANTIS } from '../teaches';

/** What people use, and where it stands: so many tiles to the right of the middle, and so many up the screen. */
const STATIONS: readonly (readonly [kind: ThingKind, right: number, up: number, state?: { step: number }])[] = [['workbench', 0, 3.2], ['storage_chest', 2.4, 3], ['cooking_fire', -4, 2.2, { step: 4 }], ['trader', -6.2, 0.4]];
/** Kinds that change by themselves after a while, and so can be hurried. */
const GROWS: readonly ThingKind[] = ['planter', 'pickup', 'ore_rock', 'rare_tree', 'gem_plant', ...WILD_KINDS];

/** One rare tree of each kind, at the sides and at the back. */
const RARE_AT: readonly (readonly [right: number, up: number])[] = [[-14.5, 6], [-5, 13.5], [15, 9]];

/** How much faster than usual things grow, and come back. */
export const SPEEDS = [1, 10, 100] as const;
/** What the page can ask for. dishes: which the recipe book shows, almost: all but the Dewberry Compote. ready: one of READY below. foe: an enemy comes, for what a dish does in a fight. knows: only these recipes. find: this falls out of every rock and tree, and null is as usual. tool: this one, and none of the others of its kind. */
export type YardAsk = { /** What grows is pulled out of the ground, or taken at once. */ pulls: boolean } | { /** You have the recipe book, with its first dishes. */ book: true } | { outfits: true } | { back: true } | { again: true } | { empty: true } | { speed: number } | { knows: readonly string[] } | { find: string | null } | { tool: string } | { give: Items } | { dishes: 'all' | 'almost' | 'none' } | { ready: ReadyId } | { /** You are at this level of it, with nothing picked. */ craft: Craft; level: number } | { foe: true } | { /** A new shrine beside you, and you are at this level with the XP for the next (client/ui/level-up.ts). */ shrine: number };

/** The boards of the stages where people have their first level-up, and a later one (stages.ts). */
const SEWN: Record<'first' | 'later', Pick<Board, 'spaces' | 'pieces'>> = {
  first: { spaces: NEW_BOARD.spaces, pieces: [{ item: 'ladybird', x: 3, y: 2, turn: 0 }, { item: 'cloth_heart', x: 4, y: 2, turn: 0 }] },
  later: { spaces: [...NEW_BOARD.spaces, [3, 3], [4, 3], [1, 2]], pieces: [{ item: 'ladybird', x: 3, y: 2, turn: 0 }, { item: 'wind_patch', x: 4, y: 2, turn: 0 }, { item: 'fire_patch', x: 3, y: 3, turn: 2 }, { item: 'cloth_heart', x: 4, y: 3, turn: 0 }] },
};
/** What the first level teaches in the game. */
const FIRST_LEVEL: readonly RecipeId[] = FROM_MANTIS.recipes;
let shrines = 0;
/** The moment before a level-up, again and again. */
function putShrine(adventure: Adventure, player: Player, level: number) {
  for (const old of adventure.thingsOf('shrine')) adventure.remove(old);
  adventure.give(player, Object.fromEntries((['needle', 'thorn_sword', 'leather_boots', 'ladybird', 'cloth_heart', ...(level > 1 ? ['fire_patch', 'wind_patch'] as const : [])] as const).filter(item => !adventure.bag(player)[item]).map(item => [item, 1])));
  readyAt(adventure, player, level);
  const { spaces, pieces } = SEWN[level > 1 ? 'later' : 'first'];
  lay(adventure, player, { spaces, pieces: [{ item: 'thorn_sword', x: 2, y: 1, turn: 0 }, { item: 'leather_boots', x: 5, y: 2, turn: 0 }, ...pieces] });
  if (level === 1) for (const id of FIRST_LEVEL) adventure.forget(id);
  const { x, z } = onYard(4.4, -6.2);
  for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) adventure.clearGround(x + dx, z + dz);
  adventure.add('shrine', x, z, { name: `yard${++shrines}` });
  const at = adventure.land.nearestFree(onYard(4.5, -8.4).x, onYard(4.5, -8.4).z);
  adventure.moveTo(player, at.x, at.z);
}

/** Trials that begin ready to play, beside the station: your cooking level and picks, and what is in the chest there. */
interface Ready { /** Cooking without this. */ craft?: Craft; level: number; picks: readonly KnackId[]; chest?: Items; /** Every dish comes out delicious or better, so that nobody waits for luck. */ lucky?: true }
const READY = {
  ghost: { level: 10, picks: ['another_one', 'saved_spices', 'ghost_cook'], chest: { heartbeet: 45, starberry: 15, dewberry: 15, cloudberry: 12, glowcap: 12, bellsquash: 12, grumble_honey: 12, edelweiss: 12, spirit_salt: 40 } },
  exquisite: { level: 16, picks: ['slow_cooking', 'strong_spices', 'two_tricks', 'exquisite'], lucky: true },
  // Everything in the garden is planted by you and ripe.
  gardener: { craft: 'farming', level: 10, picks: ['cloud_pail', 'good_soil', 'ghost_gardener'], chest: { heartbeet: 3 } },
  harvest: { craft: 'farming', level: 16, picks: ['full_baskets', 'one_of_a_kind', 'giants', 'right_back'] },
} satisfies Record<string, Ready>;
export type ReadyId = keyof typeof READY;
/** A ghost cooks this fast here, so that nobody has to wait five minutes to see it. */
const GHOST_MS = 20_000, GARDENER_MS = 5000;
/** Puts a chest with these in it right beside a station. */
function fill(adventure: Adventure, fire: Thing, chest: Items) {
  for (const [across, ahead] of [[3, 0.3], [-3, 0.3], [2.2, 1.6], [-2.2, 1.6], [1.4, 1.9], [-1.4, 1.9]] as const) {
    const to = beside(fire, across, ahead), spot = adventure.spotFor('storage_chest', to.x, to.z);
    if (!spot) continue;
    const made = adventure.add('storage_chest', spot.x, spot.z);
    if (!chestsBeside(adventure, fire).includes(made)) { adventure.remove(made); continue; }
    for (const [item, many] of listItems(chest)) putIn(adventure, made, item, many);
    return;
  }
}
/** The plot beside the pond is full of ripe heartbeets, one of them huge, and all that grows there is theirs. chest: what is in the one for their ghost. */
function gardenReady(adventure: Adventure, player: Player, chest?: Items) {
  gardenerPace.waits = GARDENER_MS;
  const planters = [...adventure.thingsOf('planter')], plot = planters.filter(t => t.state.bed && !t.state.long), middle = { x: plot.reduce((sum, t) => sum + t.x, 0) / plot.length, z: plot.reduce((sum, t) => sum + t.z, 0) / plot.length };
  for (const one of planters) if (plot.includes(one) || cropOf(one)) adventure.change(one, { ...begins(adventure, player), ...(plot.includes(one) && { crop: 'heartbeet', giant: one === plot[0] ? 1 : 0 }), stage: RIPE, lit: 0 });
  if (chest && !adventure.thingsOf('storage_chest').some(t => far(t, middle) < 4)) for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2]] as const) {
    const spot = adventure.spotFor('storage_chest', middle.x + dx, middle.z + dz);
    if (!spot) continue;
    const made = adventure.add('storage_chest', spot.x, spot.z);
    for (const [item, many] of listItems(chest)) putIn(adventure, made, item, many);
    break;
  }
  const to = adventure.land.nearestFree(middle.x + 1, middle.z + 1.6);
  adventure.moveTo(player, to.x, to.z);
}
function getReady(adventure: Adventure, player: Player, id: ReadyId) {
  const { craft = 'cooking', level, picks, chest, lucky }: Ready = READY[id], fire = [...adventure.thingsOf('cooking_fire')][0];
  ghostPace.every = GHOST_MS; alwaysBoost(adventure, lucky === true);
  askYard(adventure, player, { craft, level }); keepPicked(adventure, player, picks); adventure.news('knacks', { picked: [...picks] }, player);
  if (craft === 'farming') { gardenReady(adventure, player, chest); return; }
  askYard(adventure, player, { dishes: 'almost' });
  if (!fire) return;
  if (chest) { for (const old of chestsBeside(adventure, fire)) adventure.remove(old); fill(adventure, fire, chest); }
  const goal = beside(fire, 0.2, 1.5), to = adventure.land.nearestFree(goal.x, goal.z);
  adventure.moveTo(player, to.x, to.z);
}

interface State { speed: number; at: number; told: boolean }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure) => { let s = states.get(adventure); if (!s) states.set(adventure, s = { speed: 1, at: adventure.now, told: false }); return s; };

const FINISHED = [
  { home: 'forest', arch: 1, left: 'butterfly', right: 'falling_star', crop: 'starberry', lit: 1 }, { home: 'forest', left: 'scarecrow', crop: 'dewberry' },
  { home: 'mountain', arch: 1, left: 'sun_catcher', right: 'giant_melon', crop: 'edelweiss', golden: 1 }, { home: 'hollow', arch: 1, left: 'moonlight', right: 'tortoise', crop: 'glowcap', cover: 1 },
] as const;

type Put = (kind: ThingKind, at: { x: number; z: number }, state?: Thing['state']) => Thing;
const putOn = (adventure: Adventure): Put => (kind, { x, z }, state = {}) => { for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz); return adventure.add(kind, x, z, state); };
/** What lies around, two of each, down the screen at the left, and a wild plant of each kind: whatever of it isn't there. Elsewhere what people can plant is gone for good once it is picked. */
function layWild(adventure: Adventure, put: Put) {
  const lay: Put = (kind, at, state) => [...adventure.thingsOf(kind)].find(t => Math.hypot(t.x - at.x, t.z - at.z) < 0.1) ?? put(kind, at, state);
  (Object.keys(BACK_AFTER_MS) as ItemId[]).filter(item => !isOnTrial(item)).forEach((item, i) => { for (const n of [0, 1]) lay('pickup', onYard(-6.7 + (i % 5) * 1.5 + n * 0.7, -1.6 - Math.floor(i / 5) * 1.9 - n * 0.3), { item }); });
  WILD_KINDS.forEach((kind, i) => lay(kind, onYard(-9.6 + (i % 5) * 1.5, -5.6 - Math.floor(i / 5) * 1.8)));
}

/** Puts everything in its place, in place of whatever is there. */
export function layYard(adventure: Adventure) {
  for (const thing of [...adventure.things.values()]) adventure.remove(thing);
  hastenTrees(adventure, Infinity);
  adventure.regrow([...adventure.land.felled]);
  const put = putOn(adventure);
  for (const [kind, right, up, state] of STATIONS) put(kind, onYard(right, up), state);
  // Two of each rock, the easy ones closest.
  (Object.keys(ORES) as Ore[]).forEach((ore, i) => { for (const row of [0, 1]) put('ore_rock', onYard((i < 3 ? 4 : 7.8) + row * 1.7, (i < 3 ? 0.2 : 2.1) + i % 3 * 1.9), { ore, shape: (i + row) % 3 }); });
  RARE_WOODS.forEach((wood, i) => put('rare_tree', onYard(...RARE_AT[i]!), { wood }));
  layWild(adventure, put);
  // Beside the pond: a plot to plant in, and a ripe one of every crop.
  const { x, z } = onYard(2.6, -3.4), bedX = Math.round(x), bedZ = Math.round(z);
  let bed = 0;
  ([[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]] as const).forEach(([dx, dz], turn) => { const made = put('planter', { x: bedX + dx, z: bedZ + dz }, { turn, bed }); if (!bed) { bed = made.id; adventure.change(made, { bed }); } });
  // Finished ones with a frame, an arch and trinkets.
  FINISHED.forEach((state, i) => put('planter', onYard([5.2, 6.7, 8.5, 10.3][i]!, -1.2), { stage: RIPE, ...state }));
  // Every crop, in three long planters: what loves the forest, what loves the Hollow, and the rest.
  const start = onYard(-2.6, -5.6), long = 6, own = (home: HomeId) => HOMES[home].loves.slice(0, long), rest = CROP_IDS.filter(crop => ![...own('forest'), ...own('hollow')].includes(crop));
  ([['forest', own('forest'), 'sun_catcher', 'butterfly'], ['hollow', own('hollow'), 'tortoise', 'moonlight'], ['mountain', rest, 'falling_star', 'giant_melon']] as const).forEach(([home, crops, left, right], row) => {
    let first = 0;
    for (let nth = 0; nth < long; nth++) {
      const crop = crops[nth], made = put('planter', { x: Math.floor(start.x) + 0.5 + nth, z: Math.floor(start.z) + 0.5 + row * 2.0 }, { long, nth, turn: 0, bed: first, home, arch: 1, left, right, ...(crop && { crop, stage: RIPE, cover: lovesShade(crop) ? 1 : 0 }) });
      if (!first) { first = made.id; adventure.change(made, { bed: first }); }
    }
  });
}

/** As if so much more time had gone by for whatever grows or comes back. */
export function hasten(adventure: Adventure, ms: number) {
  const { now } = adventure;
  for (const thing of [...adventure.things.values()]) {
    if (!GROWS.includes(thing.kind)) continue;
    const until = Number(thing.state.until), wet = Number(thing.state.wet);
    if (until > now || wet > now) adventure.change(thing, { ...(until > 0 && { until: until - ms }), ...(wet > 0 && { wet: wet - ms }) });
  }
  hastenTrees(adventure, ms);
  hastenRequests(adventure, ms);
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
  if (adventure.thingsOf('shrine').length && levelOf(adventure, player) === 2) for (const id of FIRST_LEVEL) if (!adventure.hasLearned(player, id)) adventure.learnFor(player, id);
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
  if ('back' in ask) { hasten(adventure, LONG); layWild(adventure, putOn(adventure)); }
  if ('book' in ask && giveBook(adventure, player)) adventure.news('cooking', { has: true }, player);
  if ('outfits' in ask) giveOutfits(adventure, player);
  if ('again' in ask) layYard(adventure);
  if ('empty' in ask) { alwaysBoost(adventure, false); adventure.take(player, adventure.bag(player)); emptyBar(adventure, player); }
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
  if ('dishes' in ask) { if (ask.dishes !== 'all') loseLadle(adventure); writeBook(adventure, { ...EMPTY_BOOK, made: ask.dishes === 'none' ? [] : DISH_IDS.filter(id => ask.dishes === 'all' || id !== 'dewberry_compote') }); }
  if ('ready' in ask && Object.hasOwn(READY, ask.ready)) getReady(adventure, player, ask.ready);
  if ('craft' in ask && isCraft(ask.craft)) { const { craft } = ask, from = FROM[craft][ask.level - 1]; if (from !== undefined) { keepPicked(adventure, player, pickedBy(adventure, player).filter(id => KNACKS[id].craft !== craft)); if (craft === 'cooking') setSkill(adventure, player, { learned: from, made: skillOf(adventure, player).made }); else setLearned(adventure, player, craft, from); } }
  if ('foe' in ask) [0, 1, 2, 3, 4, 5, 6, 7].some(i => spawnFoe(adventure, 'cub', player.x - Math.cos(i * 0.8) * 3, player.z + Math.sin(i * 0.8) * 3));
  if ('pulls' in ask) setPulling(adventure, ask.pulls === true);
  if ('shrine' in ask) putShrine(adventure, player, Math.min(9, Math.max(1, Math.floor(Number(ask.shrine)) || 1)));
  if ('tool' in ask && isItemId(ask.tool)) hold(adventure, player, ask.tool);
  if ('give' in ask) { const items = amounts(ask.give); if (listItems(items).length) adventure.give(player, items); }
}

/** Before anybody looks. The pail is full. */
export function prepareYard(adventure: Adventure, player: Player) {
  layYard(adventure);
  adventure.remember(`farming:water:${adventure.key(player)}`, 5);
  // Ondalo stands here too, and only talks to whoever has had a canoe.
  adventure.remember(`canoe:rode:${adventure.key(player)}`, true);
  farming.joined!(adventure, player);
}
