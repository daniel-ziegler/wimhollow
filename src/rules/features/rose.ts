// Rose quartz makes a weapon that you have better: it is the same one with the same moves, but one more patch works on it (ROSE in patchwork.ts), and it is pink.
// Only in the lab so far. It is remembered for each person and weapon, so the item itself stays the same.
import type { Adventure } from '../adventure';
import { isItemId, wearOf, type ItemId } from '../items';
import { wornIn, type Board } from '../patchwork';
import type { Player } from '../world';
import type { Feature } from './feature';

/** Which weapons of someone are of rose quartz. Another set each time that it changes. */
export type Roses = ReadonlySet<ItemId>;
/** Everyone hears about everyone, because it shows. */
export type RoseNews = { who: number; roses: ItemId[] };

/** Weapons that nothing better comes after: the silver ones, and those that never had a silver version. */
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
export function setRose(adventure: Adventure, player: Player, item: ItemId, on: boolean) {
  const was = rosesOf(adventure, player); if (!canBeRose(item) || was.has(item) === on) return;
  const roses = new Set(was); if (on) roses.add(item); else roses.delete(item);
  known.set(player, roses); adventure.remember(noteOf(adventure, player), [...roses]);
  adventure.news('rose', newsOf(adventure, player));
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
  /** Test tools: this weapon is of rose quartz, or isn't any more. */
  ask(adventure, player, { item, on }) { if (adventure.testing && isItemId(item) && wearOf(item) === 'weapon' && typeof on === 'boolean') setRose(adventure, player, item, on); },
};
