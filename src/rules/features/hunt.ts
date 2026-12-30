// The hunt of a gatherer: one tree, rock, wild plant or hiding place far off is marked for whoever has the knack Marked or Long trail (rules/professions.ts). Only they see it. It isn't saved.
import type { Adventure } from '../adventure';
import { bestAxe, cuts, isCut, isHeld, rareTreesOf, treesOf } from '../chopping';
import { wildCrop, WILD_KINDS } from '../crops';
import type { ItemId } from '../items';
import { bestPick, breaks, isOre } from '../mining';
import { far } from '../numbers';
import { KNACK } from '../professions';
import type { Player } from '../world';
import { bring } from './found';
import { isSought } from './gathering';
import { hasKnack } from './skills';

export interface Mark { x: number; z: number; /** What stands there. */ of: 'tree' | 'rock' | 'plant' | 'cache' }
interface Target extends Mark { id: number }
/** To one person. */
export interface MarkNews { mark: Mark | null }
/** The tiles that someone can walk to, looked for a little in each step. */
interface Search { from: { x: number; z: number }; seen: Set<number>; open: number[]; at: number }
interface Hunt { target: Target | null; until: number; next: number; /** How many they took. */ taken: number; search: Search | null }
const hunts = new WeakMap<Adventure, Map<string, Hunt>>();
/** How many tiles it looks at in each step. */
const EACH = 800, ROW = 4096;
const keyOf = (x: number, z: number) => Math.floor(x) * ROW + Math.floor(z);
const huntOf = (adventure: Adventure, player: Player): Hunt => { const all = hunts.get(adventure) ?? new Map<string, Hunt>(), key = adventure.key(player), hunt = all.get(key) ?? { target: null, until: 0, next: 0, taken: 0, search: null }; hunts.set(adventure, all); all.set(key, hunt); return hunt; };

const isThere = (adventure: Adventure, { id, of }: Target) => { if (of === 'tree') return !isCut(adventure.land, id); const thing = adventure.things.get(id); return !!thing && !thing.state.gone && !thing.state.open; };
function* targets(adventure: Adventure, player: Player): Generator<Target> {
  const { land } = adventure, bag = adventure.bag(player), axe = bestAxe(bag);
  if (axe) for (const tree of [...rareTreesOf(land), ...treesOf(land).values()]) if (!isCut(land, tree.id) && cuts(axe, tree.wood) && !isHeld(land, tree)) yield { id: tree.id, x: tree.x, z: tree.z, of: 'tree' };
  const pick = bestPick(bag);
  if (pick) for (const { id, x, z, state } of adventure.thingsOf('ore_rock')) if (!state.gone && isOre(state.ore) && breaks(pick, state.ore)) yield { id, x, z, of: 'rock' };
  for (const kind of WILD_KINDS) for (const thing of adventure.thingsOf(kind)) if (wildCrop(thing) && !thing.state.gone) yield { id: thing.id, x: thing.x, z: thing.z, of: 'plant' };
  for (const thing of adventure.thingsOf('pickup')) if (isSought(thing) && !thing.state.gone) yield { id: thing.id, x: thing.x, z: thing.z, of: 'plant' };
  for (const { id, x, z, state } of adventure.thingsOf('hideaway')) if (!state.open) yield { id, x, z, of: 'cache' };
}
/** Goes on with the search. Returns true once it has all there is. */
function goOn(adventure: Adventure, search: Search): boolean {
  const { land } = adventure, { from, seen, open } = search;
  for (let n = 0; n < EACH && search.at < open.length; n++) {
    const tile = open[search.at++]!, x = Math.floor(tile / ROW), z = tile % ROW;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = x + dx, b = z + dz, key = a * ROW + b;
      if (a < 0 || b < 0 || seen.has(key) || Math.hypot(a - from.x, b - from.z) > KNACK.mark.far + 2 || !land.canWalk(a + 0.5, b + 0.5)) continue;
      seen.add(key); open.push(key);
    }
  }
  return search.at >= open.length;
}
function choose(adventure: Adventure, player: Player, { from, seen }: Search): Target | null {
  const reached = ({ x, z }: Target) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => seen.has(keyOf(x + a * 1.4, z + b * 1.4)))), one = <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(adventure.random() * list.length))]!;
  // Closer ones only where nothing is far enough, such as on a small island.
  const able = [...targets(adventure, player)].filter(t => far(t, from) <= KNACK.mark.far && reached(t)), distant = able.filter(t => far(t, from) >= KNACK.mark.near), all = distant.length ? distant : able.filter(t => far(t, from) > KNACK.mark.near / 3);
  if (!all.length) return null;
  const of = one([...new Set(all.map(t => t.of))]);
  return one(all.filter(t => t.of === of));
}
const tell = (adventure: Adventure, player: Player, target: Target | null) => adventure.news('knacks', { mark: target && { x: target.x, z: target.z, of: target.of } }, player);
export const tellMark = (adventure: Adventure, player: Player) => tell(adventure, player, huntOf(adventure, player).target);

/** How many times as much this one gives them. */
export const timesOf = (adventure: Adventure, player: Player, of: Mark['of'], id: number) => { const { target } = huntOf(adventure, player); return target?.id === id && (target.of === 'tree') === (of === 'tree') && hasKnack(adventure, player, 'marked') ? KNACK.mark.gives : 1; };
/** They took it. find: what the long trail brings there. */
export function hunted(adventure: Adventure, player: Player, of: Mark['of'], id: number, find?: ItemId) {
  const hunt = huntOf(adventure, player), trail = hasKnack(adventure, player, 'long_trail');
  if (hunt.target?.id !== id || (hunt.target.of === 'tree') !== (of === 'tree')) return;
  hunt.target = null; hunt.next = trail ? 0 : adventure.now + KNACK.mark.again;
  if (trail && ++hunt.taken % KNACK.mark.finds === 0) bring(adventure, player, find);
  tell(adventure, player, null);
}
export function stepHunt(adventure: Adventure, player: Player) {
  const hunt = huntOf(adventure, player), { now } = adventure;
  if (!hasKnack(adventure, player, 'marked') && !hasKnack(adventure, player, 'long_trail')) { if (hunt.target) { hunt.target = null; tell(adventure, player, null); } hunt.search = null; return; }
  // Somebody else took it, or nobody came for it.
  if (hunt.target && (now > hunt.until || !isThere(adventure, hunt.target))) { hunt.target = null; hunt.next = 0; tell(adventure, player, null); }
  if (hunt.target || now < hunt.next) return;
  const search = hunt.search ??= { from: { x: player.x, z: player.z }, seen: new Set([keyOf(player.x, player.z)]), open: [keyOf(player.x, player.z)], at: 0 };
  if (!goOn(adventure, search)) return;
  hunt.search = null; hunt.target = choose(adventure, player, search);
  if (!hunt.target) { hunt.next = now + 10_000; return; }
  hunt.until = now + KNACK.mark.stays; tell(adventure, player, hunt.target);
}
