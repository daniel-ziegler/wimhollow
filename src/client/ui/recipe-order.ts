// The one order of recipes, for the bag and the workbench. It follows only from what a recipe makes and takes, never from the bag or from when people learned it.
// So every recipe keeps its place while people play, and a new one finds its own. Only a new material that isn't found right at the start needs a word here, in LATER.
import { isPatch } from '../../rules/patchwork';
import { WOOD_IDS, WOODS, FINDS as IN_TREES } from '../../rules/chopping';
import { FINDS as IN_ROCKS, isGem, ORES, type Ore } from '../../rules/mining';
import { isRecipeId, itemInfo, listItems, RECIPE_IDS, RECIPES, TOOL_SLOTS, TOOLS, toolSlotOf, wearOf, WEAR_SLOTS, type ItemId, type RecipeId } from '../../rules/items';
import { isSilk } from '../../rules/features/silk';
import { FIRST, LATE } from '../../rules/teaches';
import './recipe-order.css';

/** On a recipe that one of your goals asks for: the open circle that the goal has in its list. */
export const AIM = '<i class="goal" role="img" aria-label="One of your goals" title="One of your goals"></i>';

/** The headings, in their order. All patches are one kind at the very bottom, because Tobias asked for that. */
export const SHELVES = { weapon: 'Weapons', worn: 'Boots and pendants', tool: 'Tools', place: 'Things to place', rest: 'Other things', patch: 'Patches' } as const;
export type Shelf = keyof typeof SHELVES;
export function shelfOf(id: RecipeId): Shelf {
  const item = RECIPES[id].makes, { group, use } = itemInfo(item), wear = wearOf(item);
  if (wear) return wear === 'weapon' ? 'weapon' : 'worn';
  if (isPatch(item)) return 'patch';
  return (use || item === 'stone_wall') && group === 'tools' ? 'place' : group === 'tools' ? 'tool' : 'rest';
}

/** How far into the game people first get a material: 0 is the forest at the start, 1 the first tools and the Hollow, 2 an Amber Axe and the first bosses, 3 the mountain. */
const LATER: { [I in ItemId]?: number } = {
  glowcap: 1, brook_flax: 1, moon_moss: 1, wobble_stone: 1, whirl_feather: 1, bell_petal: 1, dewberry: 1, bellsquash: 1, moonmorel: 1,
  living_thread: 2, ember: 2, starlit_fruit: 2, grumble_honey: 1, pilfered_sausage: 1, starberry: 1, acorn_squash: 1, elderberry: 1, buckwheat: 1, glow_gem: 1,
  cloudberry: 3, edelweiss: 3, cloud_wool: 3, horn_chip: 3, iron_nugget: 3, storm_pearl: 3,
  whirl_eye: 1, mountain_heart: 3,
};
/** Some come from several kinds of tree or rock. The easiest one counts. */
const from = (item: ItemId, level: number) => { LATER[item] = Math.min(LATER[item] ?? Infinity, level); };
for (const wood of WOOD_IDS) for (const item of [WOODS[wood].wood, ...Object.values(IN_TREES[wood])]) from(item, WOODS[wood].tier);
const ROCKS: Record<Ore, number> = { stone: 1, amber: 1, dawnsilver: 3, rose_quartz: 4, nightglass: 5 };
for (const ore of Object.keys(ORES) as Ore[]) for (const item of Object.values(IN_ROCKS[ore])) from(item, ROCKS[ore]);
// Golden acorns lie around from the start, although some purple trees hold one too.
Object.assign(LATER, { amber: ROCKS.amber, dawnsilver: ROCKS.dawnsilver, rose_quartz: ROCKS.rose_quartz, nightglass: ROCKS.nightglass, golden_acorn: 0, clover: WOODS.oak.tier });

/** What it is made from that people craft too, such as the Wooden Sword for the Silver Sword. Branches, silk and gems don't count, because people mostly find those. */
const madeFrom = (id: RecipeId) => listItems(RECIPES[id].needs).map(([item]) => item).filter(isRecipeId).filter(from => from !== 'branch' && !isSilk(from) && !isGem(from));
export const stageOf = (id: RecipeId): number => Math.max(LATE.includes(id) ? 3 : 0, ...listItems(RECIPES[id].needs).map(([item]) => LATER[item] ?? (isRecipeId(item) && item !== 'branch' && !isSilk(item) ? stageOf(item) : 0)));
const rootOf = (id: RecipeId): RecipeId => { const [from] = madeFrom(id); return from ? rootOf(from) : id; };
const depthOf = (id: RecipeId): number => Math.max(0, ...madeFrom(id).map(from => depthOf(from) + 1));
const at = (list: readonly unknown[], what: unknown) => { const i = list.indexOf(what); return i < 0 ? list.length : i; };

/** What decides, one after the other. */
function keysOf(id: RecipeId): number[] {
  const item = RECIPES[id].makes, wear = wearOf(item), slot = toolSlotOf(item), root = rootOf(id);
  return [
    Object.keys(SHELVES).indexOf(shelfOf(id)),
    // Boots beside boots, and each axe after the one before it.
    wear ? WEAR_SLOTS.indexOf(wear) : at(TOOL_SLOTS, slot), slot ? at(TOOLS[slot], item) : 0,
    // Then what people can make sooner. Better weapons come in the order of those that they are made from.
    stageOf(id), at(FIRST, root), RECIPE_IDS.indexOf(root), depthOf(id), RECIPE_IDS.indexOf(id),
  ];
}
const keys = new Map(RECIPE_IDS.map(id => [id, keysOf(id)]));
const ORDER = [...RECIPE_IDS].sort((a, b) => { const x = keys.get(a)!, y = keys.get(b)!, i = x.findIndex((n, j) => n !== y[j]); return i < 0 ? 0 : x[i]! - y[i]!; });

/** These recipes in their order. */
export const inOrder = (recipes: Iterable<RecipeId>): RecipeId[] => { const some = new Set(recipes); return ORDER.filter(id => some.has(id)); };
/** The same with a small heading over each kind of thing. first: a few that go above the rest, under a heading of their own. last: some that go to the end of their kind, such as those still to learn. patches: draws that part by itself, with its search. */
export function onShelves(recipes: Iterable<RecipeId>, draw: (id: RecipeId) => string, first: { name: string; recipes: Iterable<RecipeId> } | null = null, last: Iterable<RecipeId> = [], patches?: (some: readonly RecipeId[]) => string): string {
  const part = (name: string, some: readonly RecipeId[]) => (some.length ? `<h3>${name}</h3>${some.map(draw).join('')}` : ''), all = [...inOrder(recipes), ...inOrder(last)];
  return (first ? part(first.name, inOrder(first.recipes)) : '') + (Object.keys(SHELVES) as Shelf[]).map(shelf => { const some = all.filter(id => shelfOf(id) === shelf); return shelf === 'patch' && patches ? patches(some) : part(SHELVES[shelf], some); }).join('');
}
