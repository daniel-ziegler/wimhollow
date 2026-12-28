// What each puzzle brings in a world with gear, and what people know without one. This is the one list of it, so that recipes are easy to move.
// A solved puzzle teaches the whole group one recipe: those of FIRST in their order, whichever puzzles people solve, and then any other at random.
// How one is picked is in features/teaching.ts. Which board stands at which place is in features/puzzle-places.ts.
import type { ItemId, RecipeId } from './items';

/** The plain ones, which everyone knows from the start. */
export const KNOWN: readonly RecipeId[] = ['workbench', 'planter', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'pick_stone', 'axe_stone'];
/** A sword and a dash, a shield for whoever protects the others, and a staff for whoever heals them. The two elements come right after the first Needle, because so much else is about elements. */
export const FIRST: readonly RecipeId[] = ['thorn_sword', 'leather_boots', 'acorn_shield', 'bloom_staff', 'lightning_patch', 'wind_patch'];
/** The very first patch: more damage and nothing else, whichever way it lies beside a weapon. Keep it that plain. */
export const FIRST_PATCH = 'ladybird' satisfies RecipeId;
/** Patches are of no use without a needle. So the first Needle that anyone in the group gets brings these, and puzzles teach patches only after that. */
export const WITH_NEEDLE: readonly RecipeId[] = [FIRST_PATCH, 'fire_patch', 'cloth_heart'];
/** Energy begins with a pendant, and those come from bosses: the blue one from the Wartlock and the yellow one from the Bellwether. Whatever is of no use without one (`needsPendant` in patchwork.ts) waits until the group knows either of them. These come right then: connectors, and two patches that make a first chain. */
export const PENDANTS: readonly RecipeId[] = ['blue_pendant', 'yellow_pendant'];
export const WITH_PENDANT: readonly RecipeId[] = ['glass_bead', 'bead_string', 'bead_corner', 'woodpecker', 'firecracker'];
/** For planters with a frame, see planters.ts. */
const TRINKET_RECIPES: readonly RecipeId[] = ['reed_cloth', 'sun_catcher', 'moonlight', 'butterfly', 'falling_star', 'tortoise', 'scarecrow', 'giant_melon'];
/** Whoever first has one of these teaches the group what is made of it: a spell from what a boss drops, and from the Seamantis also the element that heals, a pickaxe, the Lily Pail and the Rain Chain from the first amber, a pickaxe, a sword and throwing knives from the first silver, whetstones from the first sickle, and each better axe from the wood that the one before it cuts. The first crop or star berry brings the cooking fire, and the first spore the cover that it grows under. A storage chest brings raiders, so it comes with the first sword. The wand built chests before, so whoever has one knows them too. */
export const FROM_PARTS: { readonly [I in ItemId]?: readonly RecipeId[] } = { thorn_sword: ['storage_chest'], builders_wand: ['storage_chest'], living_thread: ['life_patch', 'healing_patch'], ember: ['blue_pendant', 'fireball_patch', 'friendship_braid', 'canoe'], storm_pearl: ['yellow_pendant', 'bolt_patch'], amber: ['pick_amber', 'pail_lily', 'rain_chain'], dawnsilver: ['pick_silver', 'moonsliver', 'knife_patch', 'mountain_frame'], birch_wood: ['axe_amber'], oak_wood: ['axe_silver'], bark_curl: ['forest_frame'], moon_moss: ['hollow_frame'], forest_frame: TRINKET_RECIPES, hollow_frame: TRINKET_RECIPES, mountain_frame: TRINKET_RECIPES, starlit_fruit: ['forest_arch', 'hollow_arch', 'mountain_arch'], starberry: ['cooking_fire'], dewberry: ['cooking_fire'], harvest_sickle: ['whet_amber', 'whet_silver'], bellsquash: ['cooking_fire'], moonmorel: ['cooking_fire'], cloudberry: ['cooking_fire'], glowcap_seed: ['shade_cover'], moonmorel_seed: ['shade_cover'], moon_truffle_seed: ['shade_cover'], rose_truffle_seed: ['shade_cover'] };
/** Whoever knows the first also knows the others. Branches from light wood come with the first recipe after the first tree. A yard with a lantern is for the nights, which are dangerous from then on (features/night.ts). So no puzzle teaches the others by themselves. */
export const COMES_WITH: { readonly [R in RecipeId]?: readonly RecipeId[] } = { thorn_sword: ['stone_wall', 'lantern'], pick_stone: ['branch'] };
/** These come once the way to the mountain is open: they take something that only the mountain has, and the Clover Boots are too good to have before. */
export const LATE: readonly RecipeId[] = ['clover_boots', 'magpie_nest', 'queen_bee', 'gem_heart', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff', 'silver_shield'];

export interface Teaches { /** Always this one, whenever it is solved. */ recipe?: RecipeId; /** For each person, once: what opens a boss. */ gives?: ItemId }
/** What the longer first trail keeps for one of its steps or for the Seamantis, so no puzzle teaches it. */
export const INTRO_KEEPS: readonly RecipeId[] = ['axe_stone', 'planter', 'pick_stone', 'builders_wand', 'storage_chest', 'leather_boots', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'acorn_shield', 'bloom_staff'];
/** What the Seamantis teaches there, for the two other roles. She also drops the part of them that nobody has by then, enough for both. */
export const FROM_MANTIS = { recipes: ['acorn_shield', 'bloom_staff'], gives: { amber: 2, [FIRST_PATCH]: 1 } } as const;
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
  garden3: { gives: 'golden_thimble', recipe: 'thorn_sword' },
};
