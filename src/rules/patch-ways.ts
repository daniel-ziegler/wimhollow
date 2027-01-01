// Where every patch comes from, in two parts. The basic ones simply come to everyone: with the needle, from the first puzzles after it, with the first levels and with the first pendant.
// The others belong to one of three kinds that the spirit in the Glowing Deeps teaches, one kind after the other: a short practice on an empty patchwork (client/ui/patch-practice.ts), and then she sews every patch of that kind for whoever brings what it is made of. A few she can't sew, and names the enemy that teaches it.
// Everything in `RESTING` is for after Alpha 1: nobody learns it, and whoever has one keeps it.
// On trial (`WAYS`). features/patch-teacher.ts runs it. tests/patch-ways.test.ts checks that every patch has one place in these lists.
import type { ImpKind } from './features/kinds';
import type { ItemId, RecipeId } from './items';
import { isTrick, TRICKS } from './patch-tricks';

type Patch = ItemId & RecipeId;
/** Worlds where patches come like this. Everywhere else patch-order.ts decides. */
export const WAYS = new WeakSet<object>();

/** What the first puzzles after the needle bring, whichever people solve, besides what those bring anyway. */
export const PUZZLE_PATCHES: readonly (readonly Patch[])[] = [['mosquito', 'puffcap'], ['lucky_penny', 'stag_beetle']];
/** What reaching a level brings. */
export const LEVEL_PATCHES: { readonly [level: number]: readonly Patch[] } = {
  2: ['fire_patch', 'lightning_patch', 'life_patch'],
  3: ['turtle'],
  4: ['shadow_patch', 'radiance_patch'],
  5: ['grasshopper', 'wind_patch'],
  7: ['quilted_heart'],
  9: ['gem_heart'],
};

/** Nobody can craft these two, so a level brings the patch itself. Elsewhere they are lucky finds (features/drops.ts). */
export const LEVEL_GIFTS: { readonly [level: number]: ItemId } = { 3: 'acorn_rattle', 5: 'bluebell' };

/** The kinds that she teaches, in this order. */
export const LESSONS = ['chain', 'strong', 'big'] as const;
export type Lesson = (typeof LESSONS)[number];
export const isLesson = (id: unknown): id is Lesson => LESSONS.includes(id as Lesson);
/** What each kind opens. Those of enemies (`TRICKS`) are all in the last. */
export const TAUGHT: { readonly [L in Lesson]: readonly Patch[] } = {
  chain: ['woodpecker', 'firecracker', 'echo_shell', 'glass_bead', 'bead_string', 'bead_corner', 'spirit_bolt', 'hedgehog', 'crow_feather', 'balm_leaf', 'slingshot'],
  strong: ['greater_fire', 'greater_lightning', 'greater_life', 'greater_wind', 'greater_shadow', 'greater_radiance'],
  big: ['spinning_top', 'domino', 'simmering_pot', 'hand_mirror', 'prize_pumpkin'],
};
/** What she gives along with the first kind, so that people can use at once what they have just practiced. With the second it is the strong patch of whichever element they use most. */
export const CHAIN_GIFT: { readonly [P in Patch]?: number } = { woodpecker: 1, firecracker: 1, echo_shell: 1, glass_bead: 2 };

/** Not in Alpha 1. */
export const RESTING: ReadonlySet<ItemId> = new Set<Patch>([
  'quick_feather', 'twin_cherry', 'bramble_thorn', 'red_kerchief', 'grumpy_stone', 'sun_button',
  'candle', 'storm_kite', 'seedling', 'wind_chime', 'black_cat', 'star_lantern', 'frog', 'bird_bath', 'garden_gnome', 'beehive',
  'sunflower', 'pinwheel', 'shy_snail', 'magpie_nest', 'hot_coal', 'fairy_ring',
  'full_moon', 'swallow', 'rain_barrel', 'blood_thistle', 'kettle_drum', 'hourglass', 'cuckoo_clock', 'daisy_chain',
  'raindrop', 'forked_twig', 'clothespin', 'honey_drop', 'tinderbox', 'night_owl',
  'knife_patch', 'claw_patch', 'sunbeam_patch', 'whirlwind_patch', 'bolt_patch', 'firefly', 'snowball', 'jam_jar', 'burdock',
]);

/** What she has for someone who knows this many kinds. */
export const taughtTo = (kinds: number): Patch[] => LESSONS.slice(0, kinds).flatMap(l => [...TAUGHT[l]]);
/** The enemy that teaches it instead of her, or undefined. */
export const teacherOf = (patch: ItemId): ImpKind | undefined => (isTrick(patch) ? (Object.keys(TRICKS) as ImpKind[]).find(kind => TRICKS[kind] === patch) : undefined);
