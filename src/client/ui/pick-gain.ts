// What a patch would do at its best place beside a main hand with nothing else on it, in a few words: "+49% damage with your Wooden Sword". So people can choose one before they have it.
import { boardWith, type Row } from '../../rules/features/build';
import { ITEMS, type ItemId } from '../../rules/items';
import { cellsOf, FIELD, inField, keyOf, pieceOf } from '../../rules/patchwork';
import { strengthFrom, type Strength } from './strength';

const known = new Map<string, string>();
export function gainOf(weapon: ItemId, patch: ItemId): string {
  const id = `${weapon} ${patch}`, had = known.get(id);
  if (had !== undefined) return had;
  const sits: Row = [weapon, 3, 3, 0], mine = new Set(cellsOf({ item: weapon, x: 3, y: 3, turn: 0 }).map(c => keyOf(...c))), plain = strengthFrom(boardWith([sits])), best: Strength = { ...plain };
  for (let at = 0; at < FIELD * FIELD * 4; at++) {
    const row: Row = [patch, at % FIELD, Math.floor(at / FIELD) % FIELD, Math.floor(at / FIELD / FIELD)], cells = cellsOf({ item: patch, x: row[1], y: row[2], turn: row[3] });
    if ((row[3] && pieceOf(patch)!.cells.length === 1 && !pieceOf(patch)!.arrows.length) || !cells.every(c => inField(c) && !mine.has(keyOf(...c)))) continue;
    const now = strengthFrom(boardWith([sits, row]));
    for (const key of ['damage', 'takes', 'heals'] as const) best[key] = Math.max(best[key], now[key]);
  }
  const more = Math.round((best.damage / plain.damage - 1) * 100), takes = Math.round(best.takes - plain.takes), heals = Math.round((best.heals - plain.heals) * 10) / 10;
  const text = more > 0 ? `+${more}% damage with your ${ITEMS[weapon].name}` : heals > 0 ? `+${heals} healing a second with your ${ITEMS[weapon].name}` : takes > 0 ? `+${takes} toughness` : '';
  known.set(id, text);
  return text;
}
