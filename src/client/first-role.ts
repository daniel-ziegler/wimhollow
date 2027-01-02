// Which way to fight you picked with your first level, and your friends theirs, as the rules last told this browser (rules/features/first-role.ts).
import type { RoleNews } from '../rules/features/first-role';
import { ROLE_RECIPES, ROLES, type Role } from '../rules/first-role';
import type { ItemId, RecipeId } from '../rules/items';
import type { Game } from './game';

interface Mine { offer: Record<Role, ItemId | null> | null; roles: Record<number, Role> }
const all = new WeakMap<Game, Mine>();
const mineOf = (game: Game): Mine => all.get(game) ?? { offer: null, roles: {} };
export function hearRoles(game: Game, news: RoleNews) { all.set(game, 'offer' in news ? { ...mineOf(game), offer: news.offer } : { ...mineOf(game), roles: news.roles }); }
export const rolesNow = (game: Game) => mineOf(game).roles;
export const roleOf = (game: Game): Role | null => rolesNow(game)[game.you] ?? null;
/** Whether your choice has just shown you this recipe, so that it needs no card of its own: the patch that came along, and both first pieces while you still choose. */
export function shownByRole(game: Game, recipe: RecipeId): boolean { const role = roleOf(game), { offer } = mineOf(game); return role ? offer?.[role] === recipe : offer !== null && ROLE_RECIPES.includes(recipe); }
/** What each choice brings, while you still have to pick. */
export const offerOf = (game: Game) => (roleOf(game) ? null : mineOf(game).offer);
export const choosesRole = (game: Game) => offerOf(game) !== null;
/** What you lean towards: what you wear says it, so that changing gear is all it takes to switch. Until you have made the first piece of what you picked, your choice does. null for whoever never had the choice and only has a weapon for doing damage. */
export function leanOf(game: Game): { role: Role; item: ItemId } | null {
  const { weapon, offhand } = game.worn, role = roleOf(game);
  if (offhand && /shield/.test(offhand)) return { role: 'protector', item: offhand };
  if (weapon && HEALS.includes(weapon)) return { role: 'supporter', item: weapon };
  if (!role) return null;
  const { item } = ROLES[role];
  return role !== 'fighter' && !game.bag[item] ? { role, item } : { role: 'fighter', item: weapon ?? ROLES.fighter.item };
}
const HEALS: readonly ItemId[] = ['bloom_staff', 'cloud_staff', 'moonwood_lantern'];
