// Which first weapon you took, and your friends theirs, as the rules last told this browser (rules/features/first-role.ts).
import type { RoleNews } from '../rules/features/first-role';
import { gearFor, ROLES, type Role } from '../rules/first-role';
import type { ItemId, RecipeId } from '../rules/items';
import { FIRST_ARMS } from '../rules/teaches';
import type { Game } from './game';

interface Mine { asks: boolean; roles: Record<number, Role> }
const all = new WeakMap<Game, Mine>();
const mineOf = (game: Game): Mine => all.get(game) ?? { asks: false, roles: {} };
export function hearRoles(game: Game, news: RoleNews) { if (!('came' in news)) all.set(game, { ...mineOf(game), ...news }); }
export const rolesNow = (game: Game) => mineOf(game).roles;
export const roleOf = (game: Game): Role | null => rolesNow(game)[game.you] ?? null;
/** Whether the choice shows you this recipe, so that it needs no card of its own. On the longer first trail it always does, a moment after you learn all three. */
export const shownByRole = (game: Game, recipe: RecipeId): boolean => game.intro && (FIRST_ARMS as readonly RecipeId[]).includes(recipe);
/** Whether you still have to take one. */
export const choosesRole = (game: Game) => mineOf(game).asks;
/** What you lean towards: what you wear says it, so that changing gear is all it takes to switch. Before you wear anything, what you took does. */
export function leanOf(game: Game): { role: Role; item: ItemId } | null {
  const worn = gearFor(game.worn), { weapon } = game.worn, role = roleOf(game);
  if (worn) return worn;
  return weapon ? (role ? { role: 'fighter', item: weapon } : null) : role && { role, item: ROLES[role].item };
}
