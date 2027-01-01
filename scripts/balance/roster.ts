// Who plays in the league (league.ts): for each stage of the game and each role three builds that people would really play there. The rows are in roster-boards.json, found by roster-make.ts.
// When the way through the game changes, such as when patches come, change STAGES, run "npm run balance:roster", and then the league again.
import type { Role } from '../../src/client/allies/roles';
import type { ItemId } from '../../src/rules/items';
import { FROM_LEVEL, patchesOf, PATCH_STEPS, type StepId } from '../../src/rules/patch-order';
import { pocketsAt } from '../../src/rules/patch-plan';
import type { Row } from '../../src/rules/features/build';
import type { Has } from './builds';

export const STAGE_IDS = ['first', 'energy', 'silver', 'late'] as const;
export type StageId = (typeof STAGE_IDS)[number];
/** danger: how dangerous strongholds are then (tier-spread.ts). until: the last step of the patches that is open. */
interface Stage { name: string; says: string; level: number; until: StepId; pendants: readonly (ItemId | '')[]; silver: boolean; danger: number }
export const STAGES: { readonly [S in StageId]: Stage } = {
  first: { name: 'Before the Wartlock', says: 'Level 3, wooden weapons, no pendant', level: 3, until: 'elements', pendants: [''], silver: false, danger: 0.2 },
  energy: { name: 'After the Wartlock', says: 'Level 5, wooden weapons, blue pendant', level: 5, until: 'chains', pendants: ['blue_pendant'], silver: false, danger: 0.35 },
  silver: { name: 'With silver weapons', says: 'Level 7, silver weapons, blue pendant', level: 7, until: 'benders', pendants: ['blue_pendant'], silver: true, danger: 0.5 },
  late: { name: 'At the end', says: 'Level 10, silver weapons, either pendant', level: 10, until: 'benders', pendants: ['blue_pendant', 'yellow_pendant'], silver: true, danger: 0.9 },
};
export const patchesAt = (id: StageId): ItemId[] => { const { level, until } = STAGES[id]; return PATCH_STEPS.slice(0, PATCH_STEPS.findIndex(s => s.id === until) + 1).flatMap(s => [...patchesOf(s.id)]).filter(p => level >= (FROM_LEVEL[p] ?? 1)); };
export const hasAt = (id: StageId, weapon: ItemId, pendant: ItemId | ''): Has => ({ pockets: pocketsAt(STAGES[id].level), patches: patchesAt(id), weapons: [weapon], pendant, boots: 'leather_boots' });

/** One way to play a role. must: the patches that make it what it is. The rest is what does best with them. */
export interface Idea { id: string; role: Role; name: string; weapon: ItemId; pendant: ItemId | ''; must: readonly ItemId[] }
const idea = (id: string, role: Role, name: string, weapon: ItemId, pendant: ItemId | '', ...must: ItemId[]): Idea => ({ id, role, name, weapon, pendant, must });
const B = 'blue_pendant', Y = 'yellow_pendant';
export const IDEAS: { readonly [S in StageId]: readonly Idea[] } = {
  first: [
    idea('wall', 'tank', 'Shield, much health', 'acorn_shield', '', 'quilted_heart', 'bluebell'), idea('loud', 'tank', 'Shield that draws anger', 'acorn_shield', '', 'acorn_rattle', 'ladybird'), idea('sip', 'tank', 'Shield that drinks health', 'acorn_shield', '', 'mosquito', 'quilted_heart'),
    idea('light', 'healer', 'Staff with Life', 'bloom_staff', '', 'life_patch'), idea('quick', 'healer', 'Quick staff', 'bloom_staff', '', 'quick_feather', 'bluebell'), idea('sickle', 'healer', 'Sickle with Life', 'harvest_sickle', '', 'life_patch'),
    idea('sword', 'damage', 'Sword with Fire', 'thorn_sword', '', 'fire_patch'), idea('great', 'damage', 'Greatsword', 'greatsword', '', 'mosquito'), idea('bow', 'damage', 'Bow with Lightning', 'willow_bow', '', 'lightning_patch'),
  ],
  energy: [
    idea('wall', 'tank', 'Shield, much health', 'acorn_shield', B, 'quilted_heart', 'bluebell'), idea('loud', 'tank', 'Shield that draws anger', 'acorn_shield', B, 'acorn_rattle', 'bramble_thorn'), idea('sip', 'tank', 'Shield that drinks health', 'acorn_shield', B, 'mosquito', 'quilted_heart'), idea('hold', 'tank', 'Shield that earns its armor', 'acorn_shield', B, 'turtle', 'burdock', 'quilted_heart', 'bluebell'),
    idea('light', 'healer', 'Staff with Life', 'bloom_staff', B, 'life_patch', 'quick_feather'), idea('chain', 'healer', 'Staff that casts Healing Light', 'bloom_staff', B, 'woodpecker', 'healing_patch'), idea('sickle', 'healer', 'Sickle with Life', 'harvest_sickle', B, 'life_patch', 'quick_feather'),
    idea('chain', 'damage', 'Sword that casts Fireballs', 'thorn_sword', B, 'woodpecker', 'fireball_patch'), idea('great', 'damage', 'Greatsword, big swings', 'greatsword', B, 'bramble_thorn', 'quick_feather'), idea('bow', 'damage', 'Bow with Lightning', 'willow_bow', B, 'lightning_patch', 'bramble_thorn'),
  ],
  silver: [
    idea('wall', 'tank', 'Shield, much health', 'silver_shield', B, 'quilted_heart', 'bluebell'), idea('loud', 'tank', 'Shield that draws anger', 'silver_shield', B, 'acorn_rattle', 'bramble_thorn'), idea('sip', 'tank', 'Shield that drinks health', 'silver_shield', B, 'mosquito', 'quilted_heart'), idea('hold', 'tank', 'Shield that earns its armor', 'silver_shield', B, 'turtle', 'burdock', 'quilted_heart', 'bluebell'),
    idea('light', 'healer', 'Staff with Life', 'bloom_staff', B, 'life_patch', 'quick_feather'), idea('wand', 'healer', 'Silver Wand with Life', 'cloud_staff', B, 'life_patch', 'quick_feather'), idea('sickle', 'healer', 'Sickle with Life', 'harvest_sickle', B, 'life_patch', 'quick_feather'),
    idea('moon', 'damage', 'Silver Sword, Full Moon', 'moonsliver', B, 'full_moon', 'bramble_thorn'), idea('hammer', 'damage', 'Silver Hammer, big swings', 'bellringer', B, 'bramble_thorn', 'quick_feather'), idea('bow', 'damage', 'Birch Bow with its ghost', 'ramhorn_bow', B, 'hand_mirror', 'fire_patch'),
  ],
  late: [
    idea('wall', 'tank', 'Shield, much health', 'silver_shield', B, 'gem_heart', 'gem_heart', 'bluebell'), idea('loud', 'tank', 'Shield that draws anger', 'silver_shield', Y, 'acorn_rattle', 'bramble_thorn'), idea('sip', 'tank', 'Shield that drinks health', 'silver_shield', Y, 'mosquito', 'gem_heart'), idea('hold', 'tank', 'Shield that earns its armor', 'silver_shield', Y, 'turtle', 'burdock', 'quilted_heart', 'bluebell'),
    idea('light', 'healer', 'Staff with Life', 'bloom_staff', Y, 'life_patch', 'quick_feather'), idea('wand', 'healer', 'Silver Wand and its ghost', 'cloud_staff', B, 'life_patch', 'hand_mirror'), idea('sickle', 'healer', 'Sickle with Life', 'harvest_sickle', Y, 'life_patch', 'twin_cherry'),
    idea('chain', 'damage', 'Silver Sword, chains', 'moonsliver', Y, 'woodpecker', 'fireball_patch', 'fire_patch'), idea('giant', 'damage', 'Giant Silver Hammer', 'bellringer', B, 'prize_pumpkin'), idea('bow', 'damage', 'Birch Bow with its ghost', 'ramhorn_bow', B, 'hand_mirror', 'fire_patch'),
  ],
};
/** What somebody could hold instead in a variation, in the same role and at the same stage. */
export const SWAPS: { readonly [R in Role]: { readonly wood: readonly ItemId[]; readonly silver: readonly ItemId[] } } = {
  tank: { wood: ['acorn_shield'], silver: ['silver_shield'] }, healer: { wood: ['bloom_staff', 'harvest_sickle'], silver: ['bloom_staff', 'cloud_staff', 'harvest_sickle'] },
  damage: { wood: ['thorn_sword', 'greatsword', 'acorn_maul', 'willow_bow'], silver: ['moonsliver', 'frostfang', 'bellringer', 'ramhorn_bow', 'edelweiss_spear', 'storm_staff'] },
};
/** proto: one of the three. try: one of a few boards for it, while the best is looked for. vary: a variation of one. check: one whose answer is known, to test the league itself. of: the idea it is from. */
export interface Build { key: string; stage: StageId; role: Role; of: string; kind: 'proto' | 'try' | 'vary' | 'check'; name: string; rows: Row[]; /** Its strength for somebody alone, by arena.ts, against the best of its role and stage. */ alone: number }
