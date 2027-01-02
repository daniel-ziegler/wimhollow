// The first weapon that someone makes: a sword, a staff or a shield, and the first patch that goes with each. Only data, the moment itself is in features/first-role.ts.
// It is no class, and nobody is told its name: everyone learns all three recipes, every patch works with all three, and what the Patchwork suggests later goes by what they wear.
import { itemInfo, type ItemId, type RecipeId, type Worn } from './items';
import { useWisp } from './patch-touch';
import type { FIRST_ARMS } from './teaches';

// The first patch of the staff. As the older Healing Light it needs energy, which nobody has before their first pendant. The server and every browser read this file, so both agree on it.
useWisp();

export const ROLE_IDS = ['protector', 'supporter', 'fighter'] as const;
export type Role = (typeof ROLE_IDS)[number];
export const isRole = (id: unknown): id is Role => ROLE_IDS.includes(id as Role);
export interface RoleInfo {
  /** What you begin with. What it is for stands in `ARMS_DO` in teaches.ts. */
  readonly item: (typeof FIRST_ARMS)[number];
  /** The patch that comes with it. None of them is an element, and all of them work with all three. */
  readonly first: ItemId & RecipeId;
  /** Patches that suit it and why, the best first. */
  readonly fits: readonly { readonly patch: ItemId; readonly why: string }[];
}
export const ROLES: { readonly [R in Role]: RoleInfo } = {
  protector: {
    item: 'acorn_shield', first: 'turtle',
    fits: [{ patch: 'turtle', why: 'Your Finishers soften the next hits you take.' }, { patch: 'bluebell', why: 'You take less damage.' }, { patch: 'acorn_rattle', why: 'Enemies go for you, not your friends.' }, { patch: 'quilted_heart', why: 'You have more health.' }, { patch: 'gem_heart', why: 'You have much more health.' }],
  },
  supporter: {
    item: 'bloom_staff', first: 'healing_patch',
    fits: [{ patch: 'healing_patch', why: 'Your Finisher heals whoever is hurt most.' }, { patch: 'quick_feather', why: 'You heal and hit faster.' }, { patch: 'puffcap', why: 'You reach friends further away.' }],
  },
  fighter: {
    item: 'thorn_sword', first: 'quick_feather',
    fits: [{ patch: 'quick_feather', why: 'You hit faster.' }, { patch: 'ladybird', why: 'You hit harder.' }, { patch: 'lucky_penny', why: 'Some of your hits are Critical Hits.' }, { patch: 'stag_beetle', why: 'You finish off weak enemies.' }, { patch: 'grumpy_stone', why: 'You hit slower, but much harder.' }],
  },
};
/** Whose first weapon this is. */
export const roleWith = (item: ItemId | RecipeId | null | undefined): Role | null => ROLE_IDS.find(id => ROLES[id].item === item) ?? null;
const HEALS: readonly ItemId[] = ['bloom_staff', 'cloud_staff', 'moonwood_lantern'];
/** Which role gear is for: a shield, in whichever slot, or a staff that heals. null for gear that only does damage. */
export function gearFor({ weapon, offhand }: Worn): { role: Role; item: ItemId } | null {
  const shield = [weapon, offhand].find(item => item && itemInfo(item).shield);
  return shield ? { role: 'protector', item: shield } : weapon && HEALS.includes(weapon) ? { role: 'supporter', item: weapon } : null;
}
