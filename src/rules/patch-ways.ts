// Where every patch comes from, in two parts. The basic ones simply come to everyone: with the needle, from the first puzzles after it, with the first levels and with the first pendant.
// All others come from one teacher in the Glowing Deeps: whoever brings her what a patch is made of gets it sewn and knows it from then on. She has more for everyone who reaches a new area of the mountain. A few she can't sew, and names the enemy that teaches it.
// On trial (`WAYS`). features/patch-teacher.ts runs it. Every patch that can be learned has one place in these lists, which tests/patch-ways.test.ts checks.
import type { ImpKind } from './features/kinds';
import type { ItemId, RecipeId } from './items';
import { isTrick, TRICKS } from './patch-tricks';
import type { BiomeId } from './weapon-maps';

type Patch = ItemId & RecipeId;
/** Worlds where patches come like this. Everywhere else patch-order.ts decides. */
export const WAYS = new WeakSet<object>();

/** What the first puzzles after the needle bring, whichever people solve, besides what those bring anyway. */
export const PUZZLE_PATCHES: readonly (readonly Patch[])[] = [['mosquito', 'puffcap'], ['lucky_penny', 'stag_beetle']];
/** What reaching a level brings. */
export const LEVEL_PATCHES: { readonly [level: number]: readonly Patch[] } = {
  2: ['fire_patch', 'lightning_patch', 'life_patch'],
  3: ['grumpy_stone', 'turtle'],
  4: ['shadow_patch', 'radiance_patch'],
  // The first chain, with all three connectors. Whoever has no pendant by then gets them with it.
  5: ['woodpecker', 'firecracker', 'glass_bead', 'bead_string', 'bead_corner'],
};

/** What opens a part of the teacher's list: the first talk with her, or having been to an area of the mountain. */
export type Opens = 'first' | Extract<BiomeId, 'foot' | 'larch' | 'firs' | 'lake' | 'crystal' | 'peaks'>;
/** What she sews, by when she has it. Those of enemies (`TRICKS`) stand where people meet them. */
export const TAUGHT: { readonly [O in Opens]: readonly Patch[] } = {
  first: ['full_moon', 'spirit_bolt', 'hedgehog', 'snowball', 'jam_jar', 'sunflower', 'firefly', 'bramble_thorn', 'burdock', 'clothespin', 'whirlwind_patch', 'domino', 'rain_barrel', 'spinning_top'],
  foot: ['greater_fire', 'greater_life', 'candle', 'frog', 'garden_gnome', 'sun_button', 'balm_leaf', 'red_kerchief', 'kettle_drum'],
  larch: ['quick_feather', 'hourglass', 'cuckoo_clock', 'grasshopper', 'swallow', 'crow_feather', 'seedling', 'quilted_heart', 'beehive'],
  firs: ['storm_kite', 'black_cat', 'star_lantern', 'hot_coal', 'claw_patch', 'shy_snail', 'pinwheel', 'slingshot', 'prize_pumpkin'],
  lake: ['echo_shell', 'blood_thistle', 'sunbeam_patch', 'night_owl', 'bird_bath', 'wind_chime', 'simmering_pot'],
  crystal: ['knife_patch', 'greater_shadow', 'greater_radiance', 'wind_patch', 'twin_cherry', 'daisy_chain', 'forked_twig', 'honey_drop', 'hand_mirror'],
  peaks: ['bolt_patch', 'greater_lightning', 'greater_wind', 'tinderbox', 'fairy_ring', 'magpie_nest', 'raindrop', 'gem_heart'],
};
export const OPENS = Object.keys(TAUGHT) as Opens[];
/** What she has for someone who has talked to her and been to these areas. */
export const taughtTo = (been: ReadonlySet<BiomeId>): Patch[] => OPENS.filter(o => o === 'first' || been.has(o)).flatMap(o => [...TAUGHT[o]]);
/** The enemy that teaches it instead of her, or undefined. */
export const teacherOf = (patch: ItemId): ImpKind | undefined => (isTrick(patch) ? (Object.keys(TRICKS) as ImpKind[]).find(kind => TRICKS[kind] === patch) : undefined);
