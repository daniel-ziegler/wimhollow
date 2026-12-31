// In which order patches come, so that the Patchwork starts out simple: one new idea at a time, each at its moment in the game, and only once people have fought with the one before it.
// This is the one list of it, so that a patch is easy to move. When a step opens is in features/patch-steps.ts, and features/teaching.ts teaches from the open ones.
// A new patch needs a place here. When in doubt, a later one.
import type { ItemId } from './items';

export interface PatchStep {
  /** Saved by this name, so never rename one. */
  id: string;
  name: string;
  /** Taught together and before the others of the step, because they explain its idea best. Two at most. */
  first: readonly ItemId[];
  /** Taught right after them, one at a time, because the others need it. */
  next?: readonly ItemId[];
  others: readonly ItemId[];
}
export const PATCH_STEPS = [
  { id: 'first', name: 'Your first patch', first: ['ladybird', 'cloth_heart'], others: [] },
  { id: 'tricks', name: 'Each has a trick of its own', first: ['mosquito', 'puffcap'], others: ['lucky_penny', 'dragonfly', 'stag_beetle', 'grasshopper', 'spinning_top', 'quilted_heart', 'acorn_rattle', 'bluebell', 'turtle', 'burdock'] },
  { id: 'elements', name: 'Elements', first: ['fire_patch'], others: ['lightning_patch', 'life_patch', 'shadow_patch', 'radiance_patch'] },
  { id: 'price', name: 'Strong, but with a price', first: ['grumpy_stone'], others: ['quick_feather', 'bramble_thorn', 'red_kerchief'] },
  { id: 'energy', name: 'Energy', first: ['full_moon'], others: ['swallow', 'rain_barrel', 'pocket_watch', 'hourglass', 'cuckoo_clock', 'clothespin'] },
  { id: 'chains', name: 'Chains', first: ['woodpecker', 'firecracker'], next: ['glass_bead'], others: ['spirit_bolt', 'fireball_patch', 'healing_patch', 'knife_patch', 'claw_patch', 'sunbeam_patch', 'whirlwind_patch', 'echo_shell', 'crow_feather', 'hedgehog', 'firefly', 'balm_leaf', 'queen_bee', 'daisy_chain', 'bead_string', 'bead_corner', 'slingshot', 'domino', 'snowball', 'jam_jar', 'kettle_drum', 'blood_thistle'] },
  { id: 'neighbours', name: 'Neighbours', first: ['sunflower'], others: ['greater_fire', 'greater_life', 'greater_lightning', 'greater_shadow', 'greater_radiance', 'sun_button', 'shy_snail', 'hot_coal', 'pinwheel', 'fairy_ring', 'magpie_nest', 'hand_mirror', 'twin_cherry'] },
  { id: 'collections', name: 'Collections', first: ['candle'], others: ['storm_kite', 'seedling', 'wind_chime', 'black_cat', 'star_lantern', 'frog', 'bird_bath', 'garden_gnome', 'beehive', 'bolt_patch'] },
  { id: 'benders', name: 'Rule benders', first: ['wind_patch'], others: ['greater_wind', 'raindrop', 'forked_twig', 'honey_drop', 'tinderbox', 'night_owl', 'clothesline', 'prize_pumpkin', 'gem_heart', 'simmering_pot'] },
] as const satisfies readonly PatchStep[];
export type StepId = (typeof PATCH_STEPS)[number]['id'];

const placeOf = new Map<ItemId, StepId>((PATCH_STEPS as readonly (PatchStep & { id: StepId })[]).flatMap(s => [...s.first, ...(s.next ?? []), ...s.others].map(item => [item, s.id] as const)));
/** The step a patch belongs to, or undefined if nobody has given it one. */
export const stepOfPatch = (item: ItemId): StepId | undefined => placeOf.get(item);
/** The patches of a step, those that explain it first. */
export const patchesOf = (id: StepId): readonly ItemId[] => { const step: PatchStep = PATCH_STEPS.find(s => s.id === id)!; return [...step.first, ...(step.next ?? []), ...step.others]; };

/** The strongest patches wait for these levels, even where their step is open: whatever takes Golden silk comes from level 8 on, so that levels 7 to 9 still bring something big. The weaker ones of their steps come before, to learn the idea with. */
export const FROM_LEVEL: { readonly [P in ItemId]?: number } = {
  // The Grumpy Stone alone opens the prices at level 3, which had no patch of its own. The others stay at level 4.
  quick_feather: 4, bramble_thorn: 4, red_kerchief: 4,
  storm_kite: 6, hot_coal: 6, black_cat: 6, star_lantern: 6, wind_chime: 7,
  hand_mirror: 7, twin_cherry: 7, bird_bath: 7, beehive: 7, wind_patch: 7, honey_drop: 7, night_owl: 7, clothesline: 7, forked_twig: 7, simmering_pot: 7, daisy_chain: 7,
  queen_bee: 8, fairy_ring: 8, magpie_nest: 8, tinderbox: 8, greater_lightning: 8, greater_shadow: 8, greater_radiance: 8, greater_wind: 8,
  raindrop: 9, prize_pumpkin: 9, gem_heart: 9,
};

/** What a boss or a rock has to bring before one of these can be taught, besides its step. */
export const PATCH_PARTS: { readonly [P in ItemId]?: ItemId } = { life_patch: 'living_thread', healing_patch: 'living_thread', fireball_patch: 'ember', greater_fire: 'ember', greater_lightning: 'storm_pearl', greater_life: 'living_thread', greater_wind: 'whirl_eye', greater_shadow: 'nightglass', greater_radiance: 'rose_quartz', bolt_patch: 'storm_pearl', knife_patch: 'dawnsilver', claw_patch: 'nightglass', sunbeam_patch: 'rose_quartz', whirlwind_patch: 'whirl_eye' };
