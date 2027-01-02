// Someone's first weapon (rules/first-role.ts). At the step of the first trail where they make it, their workbench shows all three, and the one they take is crafted right there. Everyone in a group does so by themselves.
// They know all three recipes, and making any of them in whatever way ends the step. Until then the workbench shows the choice each time, so nobody can end up without a weapon.
// The Seamantis then leaves them the patch that goes with the weapon in their hands, and the first time they wear another of the three, its patch comes too.
import type { Adventure, Note } from '../adventure';
import { gearFor, isRole, ROLE_IDS, ROLES, roleWith, type Role } from '../first-role';
import type { ItemId, RecipeId } from '../items';
import { FIRST_ARMS, WITH_NEEDLE } from '../teaches';
import type { Player } from '../world';
import { craft } from './crafting';
import { hasMade, madeNote } from './did';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { ownStep } from './guide-steps';

/** asks: to one person, whether their workbench shows the choice. made: to one person, how crafting the one they took went, null when it didn't work. roles: to everyone, who took what, by the numbers of those who are here. came: to one person, the patch that came because they wear this for the first time. */
export type RoleNews = { asks: boolean } | { made: Role | null } | { roles: Record<number, Role> } | { came: Role };
/** Saved by each person's key: what they took. In worlds from before it can also be 'offered'. Never rename it. */
const note = (key: string) => `first-role:${key}`;
/** Saved by each person's key: whose patches they have had. It begins with what the Seamantis leaves them, so nothing comes to whoever beat her before there was such a patch. Never rename it. */
const patchNote = (key: string) => `first-role-patches:${key}`;
/** How often it looks at what people do, in milliseconds. */
const LOOKS = 500, looked = new WeakMap<Adventure, number>(), told = new WeakMap<Player, boolean>();
export const roleTaken = (adventure: Adventure, player: Player): Role | null => { const saved = adventure.recall(note(adventure.key(player))); return isRole(saved) ? saved : null; };
const patchesOf = (adventure: Adventure, player: Player): Role[] | null => { const saved: unknown = adventure.recall(patchNote(adventure.key(player))); return Array.isArray(saved) ? saved.filter(isRole) : null; };

/** Whether somebody is at the moment of their first weapon: they know all three and have made none. */
const asks = (adventure: Adventure, player: Player): boolean => adventure.intro && ownStep(adventure, player) === 'sword' && FIRST_ARMS.every(arm => adventure.hasLearned(player, arm) && !hasMade(adventure, player, arm) && !adventure.bag(player)[arm]);
function tell(adventure: Adventure, player: Player) {
  const now = asks(adventure, player);
  if ((told.get(player) ?? false) === now) return;
  told.set(player, now); adventure.news('firstRole', { asks: now }, player);
}
function tellRoles(adventure: Adventure, to?: Player) {
  const roles: Record<number, Role> = {};
  for (const player of adventure.players.values()) { const role = roleTaken(adventure, player); if (role) roles[player.id] = role; }
  adventure.news('firstRole', { roles } as unknown as Note, to);
}
/** Which of the three someone fights with: what they wear now, or else the last one that they made, or what they took. */
export function roleNow(adventure: Adventure, player: Player): Role {
  const worn = wornBy(adventure, player), made: unknown = adventure.recall(madeNote(adventure, player));
  return roleWith(worn.weapon) ?? gearFor(worn)?.role ?? roleWith(Array.isArray(made) ? made.findLast(id => roleWith(id as ItemId)) as ItemId : null) ?? roleTaken(adventure, player) ?? 'fighter';
}
/** The patch that the Seamantis leaves someone. Call it once for each person. */
export function firstPatchFor(adventure: Adventure, player: Player): Role {
  const role = roleNow(adventure, player);
  adventure.remember(patchNote(adventure.key(player)), [role]);
  return role;
}
/** The recipes of those that someone has had. Without any, as in a world from before or on a stage, the plain ones. */
export const firstPatches = (adventure: Adventure, player: Player): readonly RecipeId[] => patchesOf(adventure, player)?.map(id => ROLES[id].first) ?? WITH_NEEDLE.slice(0, 1);
/** Whoever fights with another of the three for the first time gets its patch too. */
function bringNext(adventure: Adventure, player: Player) {
  const had = patchesOf(adventure, player), worn = wornBy(adventure, player), next = had && adventure.bag(player).needle ? ROLE_IDS.find(id => !had.includes(id) && (worn.weapon === ROLES[id].item || worn.offhand === ROLES[id].item)) : undefined;
  if (!had || !next) return;
  adventure.remember(patchNote(adventure.key(player)), [...had, next]);
  const { first } = ROLES[next];
  // They picked it with a level or got it from a friend meanwhile.
  if (adventure.bag(player)[first] || adventure.hasLearned(player, first)) return;
  adventure.give(player, { [first]: 1 }); adventure.learnFor(player, first);
  adventure.news('firstRole', { came: next }, player);
}
export const firstRole: Feature = {
  gear: true,
  joined(adventure, player) { told.delete(player); tellRoles(adventure); tell(adventure, player); },
  step(adventure) {
    if (adventure.now - (looked.get(adventure) ?? 0) < LOOKS) return;
    looked.set(adventure, adventure.now);
    for (const player of adventure.players.values()) { tell(adventure, player); bringNext(adventure, player); }
  },
  /** { choose }: what they take, which is crafted at once, if they are at a workbench and have what it needs. */
  ask(adventure, player, { choose }) {
    if (!isRole(choose) || !asks(adventure, player)) return;
    const made = craft(adventure, player, ROLES[choose].item, 1);
    adventure.news('firstRole', { made: made ? choose : null }, player);
    if (!made) return;
    adventure.remember(note(adventure.key(player)), choose);
    tell(adventure, player); tellRoles(adventure);
  },
};
