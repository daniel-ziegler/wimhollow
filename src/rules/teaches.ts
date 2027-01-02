// What each puzzle brings in a world with gear, and what people know without one. This is the one list of it, so that recipes are easy to move.
// A solved puzzle teaches the whole group one recipe: those of FIRST in their order, whichever puzzles people solve, and then any other at random. Patches come in the order of patch-order.ts.
// How one is picked is in features/teaching.ts. Which board stands at which place is in features/puzzle-places.ts.
import { CROP_IDS, CROPS } from './crops';
import type { ItemId, RecipeId } from './items';

/** The plain ones, which everyone knows from the start. */
export const KNOWN: readonly RecipeId[] = ['workbench', 'planter', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'pick_stone', 'axe_stone'];
/** A sword and a dash, a shield for whoever protects the others, and a staff for whoever heals them. */
export const FIRST: readonly RecipeId[] = ['thorn_sword', 'leather_boots', 'acorn_shield', 'bloom_staff'];
/** The first weapons. On the longer first trail its third puzzle teaches all of them together, and people make the one they like. Each takes only what everyone has by then, and each alone beats the Seamantis. does: what it is for, on the card of the new recipes. */
export const FIRST_ARMS = ['thorn_sword', 'bloom_staff', 'acorn_shield'] as const satisfies readonly RecipeId[];
export const ARMS_DO: { readonly [R in RecipeId]?: string } = { thorn_sword: 'Quick hits, up close', bloom_staff: 'Hurts from afar, and heals friends', acorn_shield: 'Takes hits, and bashes back' } satisfies Record<(typeof FIRST_ARMS)[number], string>;
/** Patches are of no use without a needle. So someone's first Needle brings them these two, the first step of patch-order.ts. On the longer first trail the Seamantis leaves the patch that goes with someone's weapon instead (`ROLES` in first-role.ts), and both of these wait until it is sewn on (`LEARNS` in features/guide-steps.ts). Puzzles and beaten enemies teach the others from the steps that are open for them. */
export const WITH_NEEDLE: readonly RecipeId[] = ['ladybird', 'cloth_heart'];
/** Energy begins with a pendant, and those come from bosses: the blue one from the Wartlock and the yellow one from the Bellwether. The white one comes last, with the first Heart of the mountain, which strong enemies there drop. Whatever is of no use without one (`needsPendant` in patchwork.ts) waits until the group knows either of them. */
export const PENDANTS: readonly RecipeId[] = ['blue_pendant', 'yellow_pendant', 'white_pendant', /* On trial (powers.ts). */ 'rush_pendant', 'gather_pendant', 'banner_pendant', 'giant_pendant', 'leap_pendant', 'vanish_pendant'];
/** Someone's first pendant brings them these two patches right away, whatever steps of patch-order.ts are open, so that people see what its energy is for. In a playtest nobody knew. Each works alone between any gear and the pendant, and the special part of each is dropped by a boss to everyone: the Ember by the Wartlock, who also guards the pendant, and the Living Thread by the Seamantis before it. */
export const WITH_PENDANT = ['fireball_patch', 'healing_patch'] as const satisfies readonly RecipeId[];
/** For planters with a frame, see planters.ts. */
const TRINKET_RECIPES: readonly RecipeId[] = ['reed_cloth', 'sun_catcher', 'moonlight', 'butterfly', 'falling_star', 'tortoise', 'scarecrow', 'giant_melon'];
/** Whatever can be cooked, whichever of them someone picks first. Gem fruit is no food. */
const FIRST_CROP: { readonly [I in ItemId]?: readonly RecipeId[] } = Object.fromEntries(CROP_IDS.filter(id => id !== 'gem').map(id => [CROPS[id].fruit, ['cooking_fire']]));
/** Whoever first has one of these teaches the group what is made of it: a pendant from what a boss drops, the Amber Axe from the first curl of bark, the Lily Pail from the first beeswax, a pickaxe and a sword from the first silver, and the last axe from the wood that the one before it cuts. Tobias wants each recipe to come at a moment of its own, when people can use it, so don't hang many on one part. Of some it takes more than one, see `manyOf`. The first sickle brings whetstones, and the first crop of any kind the cooking fire (`FIRST_CROP`), and the first spore the cover that it grows under. A storage chest brings raiders, so it comes with the first sword. The wand built chests before, so whoever has one knows them too. Patches made of such a part wait for their step too, see PATCH_PARTS in patch-order.ts. */
export const FROM_PARTS: { readonly [I in ItemId]?: readonly RecipeId[] } = { ...FIRST_CROP, pale_silk: ['blue_silk'], blue_silk: ['violet_silk'], violet_silk: ['golden_silk'], thorn_sword: ['storage_chest'], builders_wand: ['storage_chest'], ember: ['blue_pendant', 'canoe'], storm_pearl: ['yellow_pendant'], mountain_heart: ['white_pendant'], beeswax: ['pail_lily'], dawnsilver: ['pick_silver', 'moonsliver', 'mountain_frame'], oak_wood: ['axe_silver'], rose_quartz: ['pick_rose', 'sunstone'], golden_wood: ['axe_rose'], nightglass: ['pick_night', 'black_opal', 'star_sapphire'], moon_wood: ['axe_night'], bark_curl: ['axe_amber', 'forest_frame'], moon_moss: ['hollow_frame'], forest_frame: TRINKET_RECIPES, hollow_frame: TRINKET_RECIPES, mountain_frame: TRINKET_RECIPES, starlit_fruit: ['heirloom_seed', 'forest_arch', 'hollow_arch', 'mountain_arch'], harvest_sickle: ['whet_amber', 'whet_silver'], glowcap_seed: ['shade_cover'], moonmorel_seed: ['shade_cover'] };
/** So many of a part it takes at once: enough silk for one of the next kind. A single finer one, which bosses drop, teaches nothing by itself, so that the silks come in their order. */
const MANY: { readonly [I in ItemId]?: number } = { pale_silk: 4, blue_silk: 4, violet_silk: 4 };
/** How many of this teach what is made of it. */
export const manyOf = (part: ItemId): number => MANY[part] ?? 1;
/** This one waits until someone who has the part also knows the other recipe, which it is made from. */
export const AFTER: { readonly [R in RecipeId]?: RecipeId } = { pail_lily: 'pail' };
/** What people learn by doing something for the first time, each by themselves, and how the bag says it. When that is stands in features/teaching.ts. In worlds where people know it from the start (`KNOWN`), nothing changes. */
export const MOMENTS = {
  garden_plot: 'You learn it when you harvest your first plant that can be cooked.', planter_row: 'You learn it when you harvest your first plant that can be cooked.', long_planter: 'You learn it when you harvest your first plant that can be cooked.',
  pail: 'You learn it when you cook your first dish.',
  pick_amber: 'You learn it when you mine your first Amber.',
  rain_chain: 'You learn it when you put down your first garden plot.',
  golden_thread: 'You learn it at the highest level.',
  spirit_salt: 'You learn it when your cooking fire is upgraded for the first time.',
} as const satisfies { readonly [R in RecipeId]?: string };
/** Whoever knows the first also knows the others. Branches from light wood come with the axe that splits it, because Becca asked for that. A yard with a lantern is for the nights, which are dangerous from then on (features/night.ts). So no puzzle teaches the others by themselves. */
export const COMES_WITH: { readonly [R in RecipeId]?: readonly RecipeId[] } = { builders_wand: ['storage_chest', 'stone_wall', 'lantern'], axe_stone: ['branch'], blue_silk: ['pale_silk'] };
/** Only Ondalo teaches these, for a price (features/trader.ts). */
export const FROM_TRADER = ['spirit_lamp'] as const satisfies readonly RecipeId[];
/** Only the puzzle at the end of its map teaches this (weapon-maps.ts), so in a world without maps nothing does. */
export const FROM_MAPS: readonly RecipeId[] = ['rose_binding', 'ember_clogs', 'emberwood_crossbow', 'emberwood_greatbow', 'rush_pendant', 'gather_pendant', 'banner_pendant', 'giant_pendant', 'leap_pendant', 'vanish_pendant'];
/** The endgame weapons, which only the late bosses teach, each on someone's first win. No puzzle does. */
export const FROM_BOSSES: readonly RecipeId[] = ['nightglass_daggers', 'nightglass_halberd', 'moonwood_lantern', 'nightglass_shield'];
/** These come once the way to the mountain is open: they take something that only the mountain has, and the Clover Boots are too good to have before. */
export const LATE: readonly RecipeId[] = ['clover_boots', 'magpie_nest', 'queen_bee', 'gem_heart', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff', 'silver_shield'];

export interface Teaches { /** Always this one, whenever it is solved. */ recipe?: RecipeId; /** For each person, once: what opens a boss. */ gives?: ItemId }
/** What the longer first trail keeps for one of its steps or for the Seamantis, so no puzzle teaches it. */
export const INTRO_KEEPS: readonly RecipeId[] = ['workbench', 'axe_stone', 'planter', 'pick_stone', 'builders_wand', 'storage_chest', 'leather_boots', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'acorn_shield', 'bloom_staff'];
/** What the Seamantis gives each person there besides her own things and the patch for their weapon (features/first-role.ts). */
export const FROM_MANTIS = { gives: { amber: 2 } } as const;
/** The puzzles that bring something of their own. */
export const TEACHES: { readonly [puzzle: string]: Teaches } = {
  garden2: { gives: 'golden_thimble' },
  // It has the chest with the builder's wand.
  garden3: { recipe: 'builders_wand' },
  cairns1: { gives: 'waking_coal' },
  garden6: { gives: 'sky_bell' },
};
/** The same in a world with the longer first trail, where its three puzzles always bring what its next steps need. */
export const INTRO_TEACHES: typeof TEACHES = {
  ...TEACHES,
  garden16: { recipe: 'axe_stone' },
  garden2: { recipe: 'planter' },
  // The other two of FIRST_ARMS come with it (`LEARNS` in features/guide-steps.ts).
  garden3: { gives: 'golden_thimble', recipe: 'thorn_sword' },
};
