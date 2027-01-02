// Rose quartz makes a weapon that you have better: it is the same one with the same moves, but one more patch works on it (ROSE in patchwork.ts), and it is pink.
// A Rose Quartz Binding does it to the weapon that someone wears, and is used up. It is remembered for each person and weapon, so the item itself stays the same.
import type { Adventure } from '../adventure';
import { heldIn, isItemId, wearOf, type ItemId } from '../items';
import { wornIn, type Board } from '../patchwork';
import type { Player } from '../world';
import { wornBy } from './gear';
import type { Feature } from './feature';

/** Which weapons of someone are of rose quartz. Another set each time that it changes. */
export type Roses = ReadonlySet<ItemId>;
/** Everyone hears about everyone, because it shows. */
export type RoseNews = { who: number; roses: ItemId[]; /** This one has just become better. */ now?: ItemId };

/** Weapons that nothing better comes after: the silver ones, and those that never had a silver version. The crossbow was one of them once, and is of rose quartz by itself now, so a binding that somebody used on it counts no more. */
export const CAN_BE_ROSE = ['moonsliver', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'storm_staff', 'edelweiss_spear', 'silver_shield', 'harvest_sickle'] as const satisfies readonly ItemId[];
export const canBeRose = (item: ItemId | null): boolean => (CAN_BE_ROSE as readonly (ItemId | null)[]).includes(item);

const noteOf = (adventure: Adventure, player: Player) => `rose:${adventure.key(player)}`, known = new WeakMap<Player, Roses>(), NONE: Roses = new Set();
export function rosesOf(adventure: Adventure, player: Player): Roses {
  const has = known.get(player); if (has) return has;
  const saved = adventure.recall(noteOf(adventure, player)), roses = Array.isArray(saved) ? new Set(saved.filter((i): i is ItemId => isItemId(i) && canBeRose(i))) : NONE;
  known.set(player, roses);
  return roses;
}
const newsOf = (adventure: Adventure, player: Player): RoseNews => ({ who: player.id, roses: [...rosesOf(adventure, player)] });
export function setRose(adventure: Adventure, player: Player, item: ItemId, on: boolean, now?: ItemId) {
  const was = rosesOf(adventure, player); if (!canBeRose(item) || was.has(item) === on) return;
  const roses = new Set(was); if (on) roses.add(item); else roses.delete(item);
  known.set(player, roses); adventure.remember(noteOf(adventure, player), [...roses]);
  adventure.news('rose', { ...newsOf(adventure, player), ...(now && { now }) });
}
/** Uses up a binding on the weapon that they wear. Nothing happens, and the binding stays, if that can't get better. */
function bind(adventure: Adventure, player: Player) {
  const item = heldIn(wornBy(adventure, player), 'weapon');
  if (!item || !canBeRose(item) || rosesOf(adventure, player).has(item) || !adventure.take(player, { rose_binding: 1 })) return;
  setRose(adventure, player, item, true, item);
}
/** A board whose weapon says rightly whether it is of rose quartz, whatever a browser or an older weapon said. */
export function rosy(board: Board, roses: Roses): Board {
  if (board.pieces.every(p => !!p.rose === (wornIn(p.item) === 'weapon' && roses.has(p.item)))) return board;
  return { ...board, pieces: board.pieces.map(({ rose: _, ...p }) => (wornIn(p.item) === 'weapon' && roses.has(p.item) ? { ...p, rose: true as const } : p)) };
}

export const rose: Feature = {
  gear: true,
  joined(adventure, player) {
    for (const other of adventure.players.values()) if (other !== player && rosesOf(adventure, other).size) adventure.news('rose', newsOf(adventure, other), player);
    adventure.news('rose', newsOf(adventure, player));
  },
  /** { bind }: the weapon that they wear. With test tools { item, on }: this weapon is of rose quartz, or isn't any more. */
  ask(adventure, player, { bind: binds, item, on }) { if (binds === true) bind(adventure, player); else if (adventure.testing && isItemId(item) && wearOf(item) === 'weapon' && typeof on === 'boolean') setRose(adventure, player, item, on); },
};
