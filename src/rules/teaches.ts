// What each puzzle brings in a world with gear, and what people know without one. This is the one list of it, so that recipes are easy to move.
// A solved puzzle teaches the whole group one recipe: those of FIRST in their order, whichever puzzles people solve, and then any other at random.
// How one is picked is in features/teaching.ts. Which board stands at which place is in features/puzzle-places.ts.
import type { ItemId, RecipeId } from './items';

/** The plain ones, which everyone knows from the start. */
export const KNOWN: readonly RecipeId[] = ['workbench', 'planter', 'pail', 'garden_plot', 'pick_stone', 'axe_stone'];
/** A sword and a dash, then a shield for whoever protects the others, and a staff for whoever heals them. */
export const FIRST: readonly RecipeId[] = ['thorn_sword', 'leather_boots', 'acorn_shield', 'bloom_staff'];
/** Patches are of no use without a needle. So the first Needle that anyone in the group gets brings these, and puzzles teach patches only after that. */
export const WITH_NEEDLE: readonly RecipeId[] = ['bramble_thorn', 'cloth_heart'];
/** Whoever first has one of these teaches the group what is made of it: a pendant from what a boss drops, a pickaxe from the first amber, a pickaxe, a sword and throwing knives from the first silver, and each better axe from the wood that the one before it cuts. The first crop brings the cooking fire, and the first star berry the table to chop it on. A storage chest brings raiders, so it comes with the first sword. The wand built chests before, so whoever has one knows them too. */
export const FROM_PARTS: { readonly [I in ItemId]?: readonly RecipeId[] } = { thorn_sword: ['storage_chest'], builders_wand: ['storage_chest'], living_thread: ['life_pendant'], ember: ['fire_pendant', 'canoe'], storm_pearl: ['lightning_pendant'], amber: ['pick_amber'], dawnsilver: ['pick_silver', 'moonsliver', 'silver_knives'], birch_wood: ['axe_amber'], oak_wood: ['axe_silver'], starberry: ['cooking_fire', 'chopping_table'], dewberry: ['cooking_fire'], bellsquash: ['cooking_fire'], moonmorel: ['cooking_fire'], cloudberry: ['cooking_fire'] };
/** Whoever knows the first also knows the others. No bow shoots without a quiver, and a yard with a lantern is for the nights, which are dangerous from then on (features/night.ts). So no puzzle teaches the others by themselves. */
export const COMES_WITH: { readonly [R in RecipeId]?: readonly RecipeId[] } = { willow_bow: ['wooden_quiver'], thorn_sword: ['stone_wall', 'lantern'] };
/** Newer patches, while Tobias tries them and picks which stay. They are only in the world with the longer first trail: two of them that work together come at its end (LEARNS in features/guide-steps.ts), and its other puzzles teach the rest. Whatever needs the newer gear (rules/spirit.ts) has no recipe yet. */
export const ON_TRIAL: readonly RecipeId[] = ['fire_patch', 'lightning_patch', 'life_patch', 'woodpecker', 'crow_feather', 'hedgehog', 'slingshot', 'firecracker', 'snowball', 'jam_jar', 'echo_shell', 'domino', 'mosquito', 'stag_beetle', 'lucky_penny', 'dragonfly', 'pocket_watch', 'spinning_top', 'grasshopper', 'hand_mirror', 'prize_pumpkin', 'sun_button', 'sunflower', 'frog', 'pinwheel', 'fairy_ring', 'garden_gnome', 'bird_bath', 'candle', 'storm_kite', 'seedling', 'rainbow_ribbon'];
/** These come once the way to the mountain is open: they take something that only the mountain has, and the Clover Boots are too good to have before. */
export const LATE: readonly RecipeId[] = ['clover_boots', 'magpie_nest', 'queen_bee', 'gem_heart', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff'];

export interface Teaches { /** Always this one, whenever it is solved. */ recipe?: RecipeId; /** For each person, once: what opens a boss. */ gives?: ItemId }
/** What the longer first trail keeps for one of its steps or for the Seamantis, so no puzzle teaches it. */
export const INTRO_KEEPS: readonly RecipeId[] = ['axe_stone', 'planter', 'pick_stone', 'builders_wand', 'storage_chest', 'leather_boots', 'pail', 'garden_plot', 'acorn_shield', 'bloom_staff'];
/** What the Seamantis teaches there, for the two other roles. She also drops the part of them that nobody has by then, enough for both. */
export const FROM_MANTIS = { recipes: ['acorn_shield', 'bloom_staff'], gives: { amber: 2, bramble_thorn: 1 } } as const;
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
