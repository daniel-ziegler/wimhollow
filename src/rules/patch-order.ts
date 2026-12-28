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
  { id: 'tricks', name: 'Each has a trick of its own', first: ['mosquito', 'puffcap'], others: ['lucky_penny', 'dragonfly', 'stag_beetle', 'pocket_watch', 'grasshopper', 'spinning_top', 'hand_mirror', 'quilted_heart', 'gem_heart', 'bluebell'] },
  { id: 'elements', name: 'Elements', first: ['fire_patch'], others: ['lightning_patch', 'life_patch'] },
  { id: 'friends', name: 'Stronger help for friends', first: ['helping_hand'], others: [] },
  { id: 'price', name: 'Strong, but with a price', first: ['grumpy_stone'], others: ['prize_pumpkin', 'quick_feather', 'bramble_thorn', 'twin_cherry', 'acorn_rattle'] },
  { id: 'energy', name: 'Energy', first: ['full_moon'], others: ['swallow', 'rain_barrel'] },
  { id: 'chains', name: 'Chains', first: ['woodpecker', 'firecracker'], next: ['glass_bead'], others: ['fireball_patch', 'healing_patch', 'bolt_patch', 'knife_patch', 'echo_shell', 'crow_feather', 'hedgehog', 'firefly', 'balm_leaf', 'queen_bee', 'bead_string', 'bead_corner', 'slingshot', 'domino', 'snowball', 'jam_jar', 'kettle_drum', 'blood_thistle'] },
  { id: 'neighbours', name: 'Neighbours', first: ['sunflower'], others: ['sun_button', 'shy_snail', 'hot_coal', 'pinwheel', 'fairy_ring', 'magpie_nest'] },
  { id: 'collections', name: 'Collections', first: ['candle'], others: ['storm_kite', 'seedling', 'rainbow_ribbon', 'frog', 'bird_bath', 'garden_gnome', 'beehive'] },
  { id: 'benders', name: 'Rule benders', first: ['wind_patch'], others: ['shadow_patch', 'radiance_patch', 'friendship_braid', 'raindrop', 'forked_twig', 'acorn_cup', 'honey_drop', 'tinderbox', 'night_owl'] },
] as const satisfies readonly PatchStep[];
export type StepId = (typeof PATCH_STEPS)[number]['id'];

const placeOf = new Map<ItemId, StepId>((PATCH_STEPS as readonly (PatchStep & { id: StepId })[]).flatMap(s => [...s.first, ...(s.next ?? []), ...s.others].map(item => [item, s.id] as const)));
/** The step a patch belongs to, or undefined if nobody has given it one. */
export const stepOfPatch = (item: ItemId): StepId | undefined => placeOf.get(item);
/** The patches of a step, those that explain it first. */
export const patchesOf = (id: StepId): readonly ItemId[] => { const step: PatchStep = PATCH_STEPS.find(s => s.id === id)!; return [...step.first, ...(step.next ?? []), ...step.others]; };

/** What a boss or a rock has to bring before one of these can be taught, besides its step. */
export const PATCH_PARTS: { readonly [P in ItemId]?: ItemId } = { life_patch: 'living_thread', healing_patch: 'living_thread', fireball_patch: 'ember', friendship_braid: 'ember', bolt_patch: 'storm_pearl', knife_patch: 'dawnsilver' };
