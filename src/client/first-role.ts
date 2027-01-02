// Which way to fight you picked with your first level, and your friends theirs, as the rules last told this browser (rules/features/first-role.ts).
import type { RoleNews } from '../rules/features/first-role';
import { gearFor, ROLE_RECIPES, ROLES, type Role } from '../rules/first-role';
import type { ItemId, RecipeId } from '../rules/items';
import type { Game } from './game';

interface Mine { offer: Record<Role, ItemId | null> | null; roles: Record<number, Role>; began: readonly number[] }
const all = new WeakMap<Game, Mine>();
const mineOf = (game: Game): Mine => all.get(game) ?? { offer: null, roles: {}, began: [] };
export function hearRoles(game: Game, news: RoleNews) { all.set(game, 'offer' in news ? { ...mineOf(game), offer: news.offer } : { ...mineOf(game), roles: news.roles, began: news.began }); }
export const rolesNow = (game: Game) => mineOf(game).roles;
export const roleOf = (game: Game): Role | null => rolesNow(game)[game.you] ?? null;
/** Whether your choice has just shown you this recipe, so that it needs no card of its own: the patch that came along, and both first pieces while you still choose. */
export function shownByRole(game: Game, recipe: RecipeId): boolean { const role = roleOf(game), { offer } = mineOf(game); return role ? offer?.[role] === recipe : offer !== null && ROLE_RECIPES.includes(recipe); }
/** What each choice brings, while you still have to pick. */
export const offerOf = (game: Game) => (roleOf(game) ? null : mineOf(game).offer);
export const choosesRole = (game: Game) => offerOf(game) !== null;
/** Whether you have worn gear for what you picked. */
export const hasBegun = (game: Game) => mineOf(game).began.includes(game.you);
/** What you lean towards: what you wear says it, so that changing gear is all it takes to switch. Until you have worn the first piece of what you picked, your choice does. null for whoever never had the choice and only has a weapon for doing damage. */
export function leanOf(game: Game): { role: Role; item: ItemId } | null {
  const worn = gearFor(game.worn), role = roleOf(game);
  if (worn || !role) return worn;
  return role !== 'fighter' && !hasBegun(game) ? { role, item: ROLES[role].item } : { role: 'fighter', item: game.worn.weapon ?? ROLES.fighter.item };
}
