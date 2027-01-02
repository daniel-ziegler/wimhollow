// What a patch would do at its best place beside a main hand with nothing else on it, in a few words: "+49% damage with your Wooden Sword". So people can choose one before they have it.
// The card works out all that it offers in the picture that opens the window, so `gainsAhead` does it before, in quiet moments.
import { boardWith, type Row } from '../../rules/features/build';
import { ITEMS, type ItemId } from '../../rules/items';
import { cellsOf, FIELD, inField, keyOf, pieceOf } from '../../rules/patchwork';
import { finished, gently } from '../view/ahead';
import { strengthFrom, type Strength } from './strength';

const known = new Map<string, string>();
const idOf = (weapon: ItemId, patch: ItemId) => `${weapon} ${patch}`;
export const gainOf = (weapon: ItemId, patch: ItemId): string => known.get(idOf(weapon, patch)) ?? finished(gaining(weapon, patch));
/** Works these out before anyone asks, one place on the board at a time. It ends early when `over` says that they are no longer wanted. */
export function gainsAhead(weapon: ItemId, patches: readonly ItemId[], over: () => boolean) {
  const left = patches.filter(patch => !known.has(idOf(weapon, patch)));
  if (left.length) gently((function* () { for (const patch of left) if (!known.has(idOf(weapon, patch))) yield* gaining(weapon, patch); })(), () => {}, over);
}
function* gaining(weapon: ItemId, patch: ItemId): Generator<void, string> {
  const sits: Row = [weapon, 3, 3, 0], mine = new Set(cellsOf({ item: weapon, x: 3, y: 3, turn: 0 }).map(c => keyOf(...c))), plain = strengthFrom(boardWith([sits])), best: Strength = { ...plain };
  for (let at = 0; at < FIELD * FIELD * 4; at++) {
    const row: Row = [patch, at % FIELD, Math.floor(at / FIELD) % FIELD, Math.floor(at / FIELD / FIELD)], cells = cellsOf({ item: patch, x: row[1], y: row[2], turn: row[3] });
    if ((row[3] && pieceOf(patch)!.cells.length === 1 && !pieceOf(patch)!.arrows.length) || !cells.every(c => inField(c) && !mine.has(keyOf(...c)))) continue;
    const now = strengthFrom(boardWith([sits, row]));
    for (const key of ['damage', 'takes', 'heals'] as const) best[key] = Math.max(best[key], now[key]);
    yield;
  }
  const more = Math.round((best.damage / plain.damage - 1) * 100), takes = Math.round(best.takes - plain.takes), heals = Math.round((best.heals - plain.heals) * 10) / 10;
  const text = more > 0 ? `About +${more}% damage with your ${ITEMS[weapon].name}.` : heals > 0 ? `About +${heals} healing a second with your ${ITEMS[weapon].name}.` : takes > 0 ? `You can take about ${takes} more damage before you fall.` : '';
  known.set(idOf(weapon, patch), text);
  return text;
}
