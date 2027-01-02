// The three ways to fight that people choose from with their first level: what each begins with, and which basic patches suit it. Only data, the moment itself is in features/first-role.ts.
// It is no class: everyone learns both recipes whatever they pick, and what the Patchwork suggests later goes by what they wear.
import { itemInfo, type ItemId, type RecipeId, type Worn } from './items';

export const ROLE_IDS = ['protector', 'supporter', 'fighter'] as const;
export type Role = (typeof ROLE_IDS)[number];
export const isRole = (id: unknown): id is Role => ROLE_IDS.includes(id as Role);
export interface RoleInfo {
  readonly name: string;
  /** What you begin with. */
  readonly item: ItemId;
  /** What teaches it, or null where you have it already. */
  readonly recipe: RecipeId | null;
  /** What you do in a fight, with friends around and alone. */
  readonly does: string; readonly alone: string;
  /** Basic patches (PICKS in patch-ways.ts) that suit it and why, the best first. The first one that you don't have comes with the choice. */
  readonly fits: readonly { readonly patch: ItemId; readonly why: string }[];
}
export const ROLES: { readonly [R in Role]: RoleInfo } = {
  protector: {
    name: 'Protector', item: 'acorn_shield', recipe: 'acorn_shield', does: 'Take the hits, so your friends don’t have to.', alone: 'Take a lot of hits and stay standing.',
    fits: [{ patch: 'turtle', why: 'Your Finishers soften the next hits you take.' }, { patch: 'bluebell', why: 'You take less damage.' }, { patch: 'acorn_rattle', why: 'Enemies go for you, not your friends.' }, { patch: 'quilted_heart', why: 'You have more health.' }, { patch: 'gem_heart', why: 'You have much more health.' }],
  },
  supporter: {
    name: 'Supporter', item: 'bloom_staff', recipe: 'bloom_staff', does: 'Heal your friends, and hurt enemies from afar.', alone: 'Fight from afar, and heal friends when they join.',
    fits: [{ patch: 'life_patch', why: 'Your staff heals you, too.' }, { patch: 'quick_feather', why: 'You heal and hit faster.' }, { patch: 'puffcap', why: 'You reach friends further away.' }],
  },
  fighter: {
    name: 'Fighter', item: 'thorn_sword', recipe: null, does: 'Hit hard and beat enemies fast.', alone: 'Hit hard and beat enemies fast.',
    fits: [{ patch: 'lightning_patch', why: 'Every few hits strike and stun.' }, { patch: 'lucky_penny', why: 'Some of your hits are Critical Hits.' }, { patch: 'stag_beetle', why: 'You finish off weak enemies.' }, { patch: 'grumpy_stone', why: 'You hit slower, but much harder.' }],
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
