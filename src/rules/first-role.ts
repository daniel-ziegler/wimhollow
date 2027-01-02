// What people choose with their first level: the sword, the shield or the staff, whose recipes they have since the third puzzle, and a first patch that goes with each. Only data, the moment itself is in features/first-role.ts.
// It is no class, and nobody is told its name: everyone learns both recipes whatever they try first, every patch works with all three, and what the Patchwork suggests later goes by what they wear.
import { itemInfo, type ItemId, type RecipeId, type Worn } from './items';
import { useWisp } from './patch-touch';

// The first patch of the staff. As the older Healing Light it needs energy, which nobody has before their first pendant. The server and every browser read this file, so both agree on it.
useWisp();

export const ROLE_IDS = ['protector', 'supporter', 'fighter'] as const;
export type Role = (typeof ROLE_IDS)[number];
export const isRole = (id: unknown): id is Role => ROLE_IDS.includes(id as Role);
export interface RoleInfo {
  /** What you begin with. */
  readonly item: ItemId;
  /** What teaches it, or null where you have it already. */
  readonly recipe: RecipeId | null;
  /** What it lets you do, in a few words, with friends around and alone. */
  readonly does: string; readonly alone: string;
  /** The patch that comes along, and what that does, in a few words. None of them is an element, and all of them work with all three. */
  readonly first: ItemId; readonly says: string;
  /** Patches that suit it and why, the best first. */
  readonly fits: readonly { readonly patch: ItemId; readonly why: string }[];
}
export const ROLES: { readonly [R in Role]: RoleInfo } = {
  protector: {
    item: 'acorn_shield', recipe: 'acorn_shield', does: 'Take a lot more hits', alone: 'Take a lot more hits', first: 'bluebell', says: 'You take less damage',
    fits: [{ patch: 'bluebell', why: 'You take less damage.' }, { patch: 'turtle', why: 'Your Finishers soften the next hits you take.' }, { patch: 'acorn_rattle', why: 'Enemies go for you, not your friends.' }, { patch: 'quilted_heart', why: 'You have more health.' }, { patch: 'gem_heart', why: 'You have much more health.' }],
  },
  supporter: {
    item: 'bloom_staff', recipe: 'bloom_staff', does: 'Heal friends from afar', alone: 'Fight from afar, and heal friends', first: 'healing_patch', says: 'Your Finisher heals whoever is hurt',
    fits: [{ patch: 'healing_patch', why: 'Your Finisher heals whoever is hurt most.' }, { patch: 'quick_feather', why: 'You heal and hit faster.' }, { patch: 'puffcap', why: 'You reach friends further away.' }],
  },
  fighter: {
    item: 'thorn_sword', recipe: null, does: 'Hit hard', alone: 'Hit hard', first: 'ladybird', says: 'You hit harder',
    fits: [{ patch: 'ladybird', why: 'You hit harder.' }, { patch: 'lucky_penny', why: 'Some of your hits are Critical Hits.' }, { patch: 'stag_beetle', why: 'You finish off weak enemies.' }, { patch: 'grumpy_stone', why: 'You hit slower, but much harder.' }],
  },
};
const HEALS: readonly ItemId[] = ['bloom_staff', 'cloud_staff', 'moonwood_lantern'];
/** Which role gear is for: a shield, in whichever slot, or a staff that heals. null for gear that only does damage. */
export function gearFor({ weapon, offhand }: Worn): { role: Role; item: ItemId } | null {
  const shield = [weapon, offhand].find(item => item && itemInfo(item).shield);
  return shield ? { role: 'protector', item: shield } : weapon && HEALS.includes(weapon) ? { role: 'supporter', item: weapon } : null;
}
/** The recipes whose first card is this choice. */
export const ROLE_RECIPES: readonly RecipeId[] = ROLE_IDS.flatMap(id => ROLES[id].recipe ?? []);
/** The level that brings the choice. */
export const ROLE_LEVEL = 2;
