// Three ways to fight, and a first patch (rules/first-role.ts). It comes once for each person, as they come to their first new level, and everyone in a group gets their own.
// They know all three recipes since the third puzzle (`FIRST_ARMS` in rules/teaches.ts). What they choose brings its patch, in place of one that they could have picked with that level. Nothing is closed by it.
import type { Adventure, Note } from '../adventure';
import { gearFor, isRole, ROLE_IDS, ROLE_LEVEL, ROLES, type Role } from '../first-role';
import type { ItemId } from '../items';
import type { Player } from '../world';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { levelOf } from './levels';
import { bringFor, bringsPatches } from './patch-picks';

/** offer: to one person, what each choice brings. roles: to everyone, who picked what, and who of them has worn such gear since, by the numbers of those who are here. */
export type RoleNews = { offer: Record<Role, ItemId | null> } | { roles: Record<number, Role>; began: number[] };
/** Saved by each person's key: 'offered' until they have picked, and then what. Never rename it. */
const note = (key: string) => `first-role:${key}`, OFFERED = 'offered';
/** Saved once somebody has worn gear for the role they picked. From then on only what they wear counts. */
const begun = (adventure: Adventure, player: Player) => `first-role-worn:${adventure.key(player)}`;
/** How often it looks at what people wear, in milliseconds. */
const LOOKS = 500, looked = new WeakMap<Adventure, number>();
/** The level that each person had a moment ago. Whoever joins further on, as in a stage, isn't asked. */
const before = new WeakMap<Player, number>();
const savedOf = (adventure: Adventure, player: Player) => adventure.recall(note(adventure.key(player)));

function tellOffer(adventure: Adventure, player: Player) {
  if (savedOf(adventure, player) !== OFFERED) return;
  adventure.news('firstRole', { offer: Object.fromEntries(ROLE_IDS.map(id => [id, bringsPatches(adventure, player) ? ROLES[id].first : null])) } as unknown as Note, player);
}
function tellRoles(adventure: Adventure, to?: Player) {
  const roles: Record<number, Role> = {}, began: number[] = [];
  for (const player of adventure.players.values()) { const role = savedOf(adventure, player); if (isRole(role)) roles[player.id] = role; if (adventure.recall(begun(adventure, player))) began.push(player.id); }
  adventure.news('firstRole', { roles, began } as unknown as Note, to);
}
/** Whether somebody has yet to choose, now or with their first level. Their first patch to pick waits for it, so that the choice comes before anything that hangs on it. */
export const willChoose = (adventure: Adventure, player: Player) => { const saved = savedOf(adventure, player); return saved === OFFERED || (saved === undefined && (levelOf(adventure, player) < ROLE_LEVEL || (before.get(player) ?? ROLE_LEVEL) < ROLE_LEVEL)); };
function offerRole(adventure: Adventure, player: Player) {
  if (savedOf(adventure, player) !== undefined || levelOf(adventure, player) !== ROLE_LEVEL) return;
  adventure.remember(note(adventure.key(player)), OFFERED);
  tellOffer(adventure, player);
}
export const firstRole: Feature = {
  gear: true,
  joined(adventure, player) { tellRoles(adventure); tellOffer(adventure, player); },
  step(adventure) {
    // Only on the longer first trail, whose third puzzle teaches all three.
    if (adventure.intro) for (const player of adventure.players.values()) { const level = levelOf(adventure, player), was = before.get(player) ?? level; before.set(player, level); if (was < ROLE_LEVEL && level >= ROLE_LEVEL) offerRole(adventure, player); }
    if (adventure.now - (looked.get(adventure) ?? 0) < LOOKS) return;
    looked.set(adventure, adventure.now);
    for (const player of adventure.players.values()) {
      const role = savedOf(adventure, player);
      if (!isRole(role) || adventure.recall(begun(adventure, player)) || gearFor(wornBy(adventure, player))?.role !== role) continue;
      adventure.remember(begun(adventure, player), true); tellRoles(adventure);
    }
  },
  /** { choose }: what they picked. Only once, because it brings a patch. */
  ask(adventure, player, { choose }) {
    if (!isRole(choose) || savedOf(adventure, player) !== OFFERED) return;
    adventure.remember(note(adventure.key(player)), choose);
    bringFor(adventure, player, ROLES[choose].first);
    tellRoles(adventure);
  },
};
