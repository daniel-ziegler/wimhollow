// Where every patch comes from, in two parts. The basic ones everyone picks for themselves: one at a time to work toward, and each new level and each solved puzzle brings the one they picked (features/patch-picks.ts). Only the first two come with the needle, and two with the first pendant.
// The others belong to one of three kinds that the spirit in the Glowing Deeps teaches, one kind after the other: a short practice on an empty patchwork (client/ui/patch-practice.ts), and then she sews every patch of that kind for whoever brings what it is made of. A few she can't sew, and names the enemy that teaches it.
// Everything in `RESTING` is for after Alpha 1: nobody learns it, and whoever has one keeps it.
// `PATCH_WAYS` turns it on in normal worlds. features/patch-teacher.ts runs the spirit's part. tests/patch-ways.test.ts checks that every patch has one place in these lists.
import type { ImpKind } from './features/kinds';
import type { ItemId, RecipeId } from './items';
import { isTrick, TRICKS } from './patch-tricks';

type Patch = ItemId & RecipeId;
/** Worlds where patches come like this. Everywhere else patch-order.ts decides. */
export const WAYS = new WeakSet<object>();

/** One switch for all of it in normal worlds. `off` goes back to patches by chance: nobody loses one that they have or know. */
export const PATCH_WAYS = { on: true };

/** The basic patches, in the three rows that people pick from. They choose one to work toward, and the next level or puzzle brings it, ready to sew on, with its recipe. from: the level at which it can be picked, so that there are only six to choose from at the start. */
export interface Pick { readonly patch: ItemId; readonly from: number }
export const PICKS: readonly { readonly name: string; readonly of: readonly Pick[] }[] = [
  { name: 'Hit harder', of: [{ patch: 'lucky_penny', from: 1 }, { patch: 'quick_feather', from: 1 }, { patch: 'stag_beetle', from: 2 }, { patch: 'grumpy_stone', from: 3 }, /* It lives off empty pockets, and nobody has one before. */ { patch: 'shy_snail', from: 4 }, { patch: 'puffcap', from: 4 }, { patch: 'grasshopper', from: 5 }] },
  { name: 'Elements', of: [{ patch: 'fire_patch', from: 1 }, { patch: 'lightning_patch', from: 1 }, { patch: 'life_patch', from: 2 }, { patch: 'shadow_patch', from: 3 }, { patch: 'radiance_patch', from: 4 }, { patch: 'wind_patch', from: 5 }] },
  { name: 'Stay alive', of: [{ patch: 'mosquito', from: 1 }, { patch: 'bluebell', from: 1 }, { patch: 'turtle', from: 2 }, { patch: 'acorn_rattle', from: 3 }, { patch: 'quilted_heart', from: 8 }, { patch: 'gem_heart', from: 13 }] },
];
export const PICKED: readonly Pick[] = PICKS.flatMap(row => row.of);
export const pickOf = (item: unknown): Pick | undefined => PICKED.find(p => p.patch === item);

/** The kinds that she teaches, in this order. */
export const LESSONS = ['chain', 'strong', 'big'] as const;
export type Lesson = (typeof LESSONS)[number];
export const isLesson = (id: unknown): id is Lesson => LESSONS.includes(id as Lesson);
/** What each kind opens. Those of enemies (`TRICKS`) are all in the last. */
export const TAUGHT: { readonly [L in Lesson]: readonly Patch[] } = {
  chain: ['woodpecker', 'firecracker', 'echo_shell', 'glass_bead', 'bead_string', 'bead_corner', 'spirit_bolt', 'hedgehog', 'crow_feather', 'balm_leaf', 'slingshot', 'queen_bee'],
  strong: ['greater_fire', 'greater_lightning', 'greater_life', 'greater_wind', 'greater_shadow', 'greater_radiance'],
  big: ['spinning_top', 'domino', 'simmering_pot', 'hand_mirror', 'prize_pumpkin'],
};
/** What she gives along with the first kind, so that people can use at once what they have just practiced. With the second it is the strong patch of whichever element they use most. */
export const CHAIN_GIFT: { readonly [P in Patch]?: number } = { woodpecker: 1, firecracker: 1, echo_shell: 1, glass_bead: 2 };

/** Not in Alpha 1. */
export const RESTING: ReadonlySet<ItemId> = new Set<Patch>([
  'twin_cherry', 'bramble_thorn', 'red_kerchief', 'sun_button',
  'candle', 'storm_kite', 'seedling', 'wind_chime', 'black_cat', 'star_lantern', 'frog', 'bird_bath', 'garden_gnome', 'beehive',
  'sunflower', 'pinwheel', 'magpie_nest', 'hot_coal', 'fairy_ring',
  'full_moon', 'swallow', 'rain_barrel', 'blood_thistle', 'kettle_drum', 'hourglass', 'cuckoo_clock', 'daisy_chain',
  'raindrop', 'forked_twig', 'clothespin', 'honey_drop', 'tinderbox', 'night_owl',
  'knife_patch', 'claw_patch', 'sunbeam_patch', 'whirlwind_patch', 'bolt_patch', 'firefly', 'snowball', 'jam_jar', 'burdock',
]);

/** What she has for someone who knows this many kinds. */
export const taughtTo = (kinds: number): Patch[] => LESSONS.slice(0, kinds).flatMap(l => [...TAUGHT[l]]);
/** The enemy that teaches it instead of her, or undefined. */
export const teacherOf = (patch: ItemId): ImpKind | undefined => (isTrick(patch) ? (Object.keys(TRICKS) as ImpKind[]).find(kind => TRICKS[kind] === patch) : undefined);
