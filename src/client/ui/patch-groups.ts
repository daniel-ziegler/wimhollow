// How the list beside the patchwork is sorted: under small headings that say what a patch is for, and a row of buttons that leaves only what helps a tank, a healer or somebody who deals damage.
// All of it follows from the rules, so a new patch finds its place by itself. tests/patch-groups.test.ts notices one that has none.
import { TOUCH } from '../../rules/patch-touch';
import { isWeapon } from '../../rules/features/combat';
import { staffOf } from '../../rules/features/healing';
import { isShield, wearOf, type ItemId } from '../../rules/items';
import { elementOf, pieceOf, TAG_IDS, type Change, type Tag } from '../../rules/patchwork';
import './patch-groups.css';

/** The headings, in their order. */
export const GROUPS = { damage: 'Damage', element: 'Elements', speed: 'Speed and range', health: 'Defense', chain: 'Chains that use Energy', energy: 'Pendant and Energy', helps: 'Helps other patches', gear: 'Gear' } as const;
export type Group = keyof typeof GROUPS;
export const ROLES = { damage: ['Damage', 'What deals more damage, and what helps everyone'], tank: ['Tank', 'What keeps you standing and draws enemies to you, and what helps everyone'], healer: ['Healer', 'What heals and protects friends or makes healing stronger, and what helps everyone'] } as const;
export type Role = keyof typeof ROLES;
const ALL = Object.keys(ROLES) as Role[];

const FULL = Object.fromEntries(TAG_IDS.map(tag => [tag, 4])) as Record<Tag, number>;
/** What a patch changes with enough of everything around it. */
function changeOf(item: ItemId): Change {
  const { change, sewn } = pieceOf(item)!;
  return change?.({ empty: 4, charms: 4, seen: 4, tags: FULL }) ?? (!sewn ? {} : 'pull' in sewn ? sewn.pull : 'push' in sewn ? sewn.push : 'area' in sewn ? sewn.change : {});
}
const momentOf = (item: ItemId) => { const { sewn } = pieceOf(item)!; return sewn && 'moment' in sewn ? sewn.moment : null; };

/** Null for a patch that does something new, which then needs a word here. */
export function groupOf(item: ItemId): Group | null {
  const piece = pieceOf(item);
  if (!piece) return null;
  if (wearOf(item)) return 'gear';
  if (piece.gifts) { if (piece.gifts.wisp) return 'helps'; if (!piece.gifts.weapon) return 'health'; const main = piece.gifts.weapon?.change ?? {}; return piece.points || main.quicker || main.bigger ? 'speed' : main.steals || main.plates || main.grudge ? 'health' : 'damage'; }
  const { turns, bends, chain, conducts, health, grows, guards, clings, raises, passes, copies, joins, rooms } = piece, is = changeOf(item), moment = momentOf(item);
  if (chain) return 'chain';
  if (turns || bends || raises) return 'element';
  if (health || grows || guards || clings || is.plates || is.dares || is.grudge || is.steals || is.mends || moment === 'mends') return 'health';
  if (conducts || is.holds || is.drums || is.drinks || is.brims || is.bleeds) return 'energy';
  if (passes || copies || joins || rooms || is.efficacy) return 'helps';
  if (moment === 'stronger' || (is.stronger ?? 0) > 0 || is.twice || is.crits || is.finishes || is.finales || is.opens || is.mirrors || is.giant || is.simmers) return 'damage';
  return moment === 'sooner' || (piece.sewn && 'hurries' in piece.sewn) || (is.quicker ?? 0) > 0 || (is.bigger ?? 0) > 0 || is.hastens || is.ticks ? 'speed' : null;
}

/** Who it is for. What nearly every build can use is for all of them, so that no button hides something useful. */
export function rolesOf(item: ItemId): readonly Role[] {
  const piece = pieceOf(item)!, { bends, chain } = piece, turns = elementOf(item);
  if (piece.gifts?.wisp) return ['healer'];
  switch (groupOf(item)) {
    case 'gear': return !isWeapon(item) && !isShield(item) ? ALL : isShield(item) ? ['tank'] : staffOf(item) ? ['healer'] : ['damage'];
    case 'element': return turns === 'life' ? ALL : bends?.on === 'life' ? ['healer'] : turns || bends?.on ? ['damage'] : ALL;
    // Damage and healing grow together, except where only a hit counts.
    case 'damage': { const is = changeOf(item); return is.crits || is.finishes || is.opens ? ['damage'] : ['damage', 'healer']; }
    case 'speed': return ['damage', 'healer'];
    case 'health': return momentOf(item) ? ['tank', 'healer'] : changeOf(item).steals ? ['tank', 'damage'] : ['tank'];
    case 'chain': return chain!.starts === 'hurt' || chain!.spell === 'heals' ? ['tank', 'healer'] : chain!.does === 'casts' || chain!.does === 'bursts' || chain!.does === 'echoes' ? ['damage'] : ALL;
    default: return ALL;
  }
}

const ORDER = Object.keys(GROUPS) as Group[];
/** The list in its order, in parts with a heading each. For a tank and a healer, health comes first. Inside a part everything keeps its order, so nothing moves while people play. */
export function inGroups<T extends { item: ItemId }>(all: readonly T[], role: Role | null = null): { name: string; some: T[] }[] {
  const some = role ? all.filter(({ item }) => rolesOf(item).includes(role)) : all, order: readonly Group[] = role && role !== 'damage' ? ['health', ...ORDER.filter(g => g !== 'health')] : ORDER;
  return order.map(group => ({ name: group === 'chain' && TOUCH.on ? 'Goes off by itself' : group === 'helps' && TOUCH.on ? 'For whoever you heal' : GROUPS[group], some: some.filter(({ item }) => (groupOf(item) ?? 'helps') === group) })).filter(part => part.some.length);
}
/** With fewer kinds of patches than this, headings and buttons would only be in the way. */
export const MANY = 8;
export const ROLE_ROW = `<div class="roles" role="group" aria-label="Show patches for" hidden>${ALL.map(role => `<button type="button" data-role="${role}" aria-pressed="false" title="${ROLES[role][1]}">${ROLES[role][0]}</button>`).join('')}</div>`;
