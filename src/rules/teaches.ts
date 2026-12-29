// What each puzzle brings in a world with gear, and what people know without one. This is the one list of it, so that recipes are easy to move.
// A solved puzzle teaches the whole group one recipe: those of FIRST in their order, whichever puzzles people solve, and then any other at random. Patches come in the order of patch-order.ts.
// How one is picked is in features/teaching.ts. Which board stands at which place is in features/puzzle-places.ts.
import { CROP_IDS, CROPS } from './crops';
import type { ItemId, RecipeId } from './items';

/** The plain ones, which everyone knows from the start. */
export const KNOWN: readonly RecipeId[] = ['workbench', 'planter', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'pick_stone', 'axe_stone'];
/** A sword and a dash, a shield for whoever protects the others, and a staff for whoever heals them. */
export const FIRST: readonly RecipeId[] = ['thorn_sword', 'leather_boots', 'acorn_shield', 'bloom_staff'];
/** The very first patch: more damage and nothing else, whichever way it lies beside a weapon. Keep it that plain. */
export const FIRST_PATCH = 'ladybird' satisfies RecipeId;
/** Patches are of no use without a needle. So someone's first Needle brings them these two, the first step of patch-order.ts. Puzzles and beaten enemies teach the others from the steps that are open for them. */
export const WITH_NEEDLE: readonly RecipeId[] = [FIRST_PATCH, 'cloth_heart'];
/** Energy begins with a pendant, and those come from bosses: the blue one from the Wartlock and the yellow one from the Bellwether. Whatever is of no use without one (`needsPendant` in patchwork.ts) waits until the group knows either of them. */
export const PENDANTS: readonly RecipeId[] = ['blue_pendant', 'yellow_pendant'];
/** For planters with a frame, see planters.ts. */
const TRINKET_RECIPES: readonly RecipeId[] = ['reed_cloth', 'sun_catcher', 'moonlight', 'butterfly', 'falling_star', 'tortoise', 'scarecrow', 'giant_melon'];
/** Whatever can be cooked, whichever of them someone picks first. Gem fruit is no food. */
const FIRST_CROP: { readonly [I in ItemId]?: readonly RecipeId[] } = Object.fromEntries(CROP_IDS.filter(id => id !== 'gem').map(id => [CROPS[id].fruit, ['cooking_fire']]));
/** Whoever first has one of these teaches the group what is made of it: a pendant from what a boss drops, a pickaxe, the Lily Pail and the Rain Chain from the first amber, a pickaxe and a sword from the first silver, and each better axe from the wood that the one before it cuts. The first sickle brings whetstones, and the first crop of any kind the cooking fire (`FIRST_CROP`), and the first spore the cover that it grows under. A storage chest brings raiders, so it comes with the first sword. The wand built chests before, so whoever has one knows them too. Patches made of such a part wait for their step too, see PATCH_PARTS in patch-order.ts. */
export const FROM_PARTS: { readonly [I in ItemId]?: readonly RecipeId[] } = { ...FIRST_CROP, pale_silk: ['blue_silk'], blue_silk: ['blue_silk', 'violet_silk'], violet_silk: ['violet_silk', 'golden_silk'], thorn_sword: ['storage_chest'], builders_wand: ['storage_chest'], ember: ['blue_pendant', 'canoe'], storm_pearl: ['yellow_pendant'], amber: ['pick_amber', 'pail_lily', 'rain_chain'], dawnsilver: ['pick_silver', 'moonsliver', 'mountain_frame'], birch_wood: ['axe_amber'], oak_wood: ['axe_silver'], bark_curl: ['forest_frame'], moon_moss: ['hollow_frame'], forest_frame: TRINKET_RECIPES, hollow_frame: TRINKET_RECIPES, mountain_frame: TRINKET_RECIPES, starlit_fruit: ['forest_arch', 'hollow_arch', 'mountain_arch'], harvest_sickle: ['whet_amber', 'whet_silver'], glowcap_seed: ['shade_cover'], moonmorel_seed: ['shade_cover'] };
/** Whoever knows the first also knows the others. Branches from light wood come with the first recipe after the first tree. A yard with a lantern is for the nights, which are dangerous from then on (features/night.ts). So no puzzle teaches the others by themselves. */
export const COMES_WITH: { readonly [R in RecipeId]?: readonly RecipeId[] } = { thorn_sword: ['stone_wall', 'lantern'], pick_stone: ['branch'] };
/** Only Ondalo teaches these, for a price (features/trader.ts). */
export const FROM_TRADER = ['spirit_lamp'] as const satisfies readonly RecipeId[];
/** These come once the way to the mountain is open: they take something that only the mountain has, and the Clover Boots are too good to have before. */
export const LATE: readonly RecipeId[] = ['clover_boots', 'magpie_nest', 'queen_bee', 'gem_heart', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff', 'silver_shield'];

export interface Teaches { /** Always this one, whenever it is solved. */ recipe?: RecipeId; /** For each person, once: what opens a boss. */ gives?: ItemId }
/** What the longer first trail keeps for one of its steps or for the Seamantis, so no puzzle teaches it. */
export const INTRO_KEEPS: readonly RecipeId[] = ['axe_stone', 'planter', 'pick_stone', 'builders_wand', 'storage_chest', 'leather_boots', 'pail', 'garden_plot', 'planter_row', 'long_planter', 'acorn_shield', 'bloom_staff'];
/** What the Seamantis teaches there, for the two other roles. She also drops the amber that the shield takes, which nobody has by then. */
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
