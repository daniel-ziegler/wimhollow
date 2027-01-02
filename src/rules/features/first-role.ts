// The first choice of how to fight: a protector, a supporter or a fighter (rules/first-role.ts). It comes once for each person, with the level that teaches the shield and the staff (`keepUp` in guide.ts), and everyone in a group gets their own.
// Picking one brings its first patch, in place of one that they could have picked with that level. Nothing is closed by it: both recipes are theirs anyway.
import type { Adventure, Note } from '../adventure';
import { isRole, ROLE_IDS, ROLE_LEVEL, ROLES, type Role } from '../first-role';
import type { ItemId } from '../items';
import type { Player } from '../world';
import type { Feature } from './feature';
import { levelOf } from './levels';
import { bringFor, canBring } from './patch-picks';

/** offer: to one person, what each choice brings. roles: to everyone, who picked what, by the numbers of those who are here. */
export type RoleNews = { offer: Record<Role, ItemId | null> } | { roles: Record<number, Role> };
/** Saved by each person's key: 'offered' until they have picked, and then what. Never rename it. */
const note = (key: string) => `first-role:${key}`, OFFERED = 'offered';
const savedOf = (adventure: Adventure, player: Player) => adventure.recall(note(adventure.key(player)));
const patchFor = (adventure: Adventure, player: Player, role: Role): ItemId | null => ROLES[role].fits.find(({ patch }) => canBring(adventure, player, patch))?.patch ?? null;

function tellOffer(adventure: Adventure, player: Player) {
  if (savedOf(adventure, player) !== OFFERED) return;
  adventure.news('firstRole', { offer: Object.fromEntries(ROLE_IDS.map(id => [id, patchFor(adventure, player, id)])) } as unknown as Note, player);
}
function tellRoles(adventure: Adventure, to?: Player) {
  const roles: Record<number, Role> = {};
  for (const player of adventure.players.values()) { const role = savedOf(adventure, player); if (isRole(role)) roles[player.id] = role; }
  adventure.news('firstRole', { roles } as unknown as Note, to);
}
/** Call this when someone has just learned the shield and the staff. Whoever is further already, as in a stage, isn't asked any more. */
export function offerRole(adventure: Adventure, player: Player) {
  if (savedOf(adventure, player) !== undefined || levelOf(adventure, player) !== ROLE_LEVEL) return;
  adventure.remember(note(adventure.key(player)), OFFERED);
  tellOffer(adventure, player);
}
export const firstRole: Feature = {
  gear: true,
  joined(adventure, player) { tellRoles(adventure); tellOffer(adventure, player); },
  /** { choose }: what they picked. Only once, because it brings a patch. */
  ask(adventure, player, { choose }) {
    if (!isRole(choose) || savedOf(adventure, player) !== OFFERED) return;
    const patch = patchFor(adventure, player, choose);
    adventure.remember(note(adventure.key(player)), choose);
    if (patch) bringFor(adventure, player, patch);
    tellRoles(adventure);
  },
};
