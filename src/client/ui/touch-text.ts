// What patches say on trial, where they help everything they touch (rules/patch-touch.ts): one short line for each kind of gear, in the words of GIFTS. On the board, lines of gear that a patch doesn't touch are pale, so people see what another place would bring.
import { ITEMS, type ItemId } from '../../rules/items';
import { ANYWHERE, CHAINED, GIFTS, TOUCH, type Gifts } from '../../rules/patch-touch';
import { wornIn, type Board, type Working } from '../../rules/patchwork';
import { startOf } from './chain-text';
import './touch-text.css';

const NAMES: Partial<Record<keyof Gifts, string>> = { wisp: 'Healing Wisp', weapon: 'Weapon', boots: 'Boots', pendant: 'Pendant' };
const line = (name: string, text: string, how: '' | 'costs' | 'waits' = '') => `<p class="touches ${how}"><b>${name}:</b> ${text}</p>`;
const listed = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');
/** What a patch does, wherever it lies. Null if this rule is off, or has no words of its own for it. */
export function touchLines(item: ItemId): string | null {
  const gifts = TOUCH.on && GIFTS[item];
  if (!TOUCH.on) return null;
  if (!gifts) { const says = CHAINED[item] ?? ANYWHERE[item]; return says ? `<p class="touches-all">${says}.</p>${CHAINED[item] && !/^Every|^Each hit/.test(says) ? line('Set off by', 'any gear it touches') : ''}` : null; }
  return `${(Object.entries(gifts) as [keyof Gifts, NonNullable<(typeof gifts)[keyof Gifts]>][]).map(([slot, { says, costs }]) => line(NAMES[slot]!, says, costs ? 'costs' : '')).join('')}${item === 'hot_coal' ? line('Patches', 'those that touch it stop working', 'costs') : ''}`;
}
/** The same for one on the board: what it does right there. */
export function touchHere(board: Board, id: number, does: Working, brief = false): string | null {
  const item = board.pieces[id]!.item, gifts = TOUCH.on && GIFTS[item], itemAt = (to: number) => board.pieces[to]!.item;
  if (!TOUCH.on || does.off.has(id)) return null;
  const touched = [...new Set(does.arrows.filter(a => a.from === id && a.state === 'on' && a.to !== null).map(a => a.to!))];
  if (gifts) {
    const slots = new Map(touched.map(to => [itemAt(to) === 'healing_patch' ? 'wisp' : wornIn(itemAt(to)), itemAt(to)]));
    return `${(Object.entries(gifts) as [keyof Gifts, NonNullable<(typeof gifts)[keyof Gifts]>][]).map(([slot, { says, costs }]) => { const on = slots.get(slot); return on ? line(ITEMS[on].name, says, costs ? 'costs' : '') : brief ? '' : line(NAMES[slot]!, says, 'waits'); }).join('')}${item === 'hot_coal' && !brief ? line('Patches', 'those that touch it stop working', 'costs') : ''}`;
  }
  if (!CHAINED[item]) return ANYWHERE[item] ? touchLines(item) : null;
  const links = does.chains.filter(l => l.from === id), by = links.flatMap(l => (l.back ? [itemAt(does.cores[l.back]!.placed)] : [])), before = does.chains.filter(l => l.next.includes(id) && !(l.does && by.length)).map(l => ITEMS[l.item].name), sets = [...new Set(links.flatMap(l => l.next))].map(to => ITEMS[itemAt(to)].name);
  const from = [...by.map(gear => `your ${startOf(gear)} (${ITEMS[gear].name})`), ...new Set(before)];
  return `<p class="touches-all">${CHAINED[item]}.</p>${from.length ? line('Set off by', listed(from)) : ''}${sets.length ? line('Sets off', listed([...new Set(sets)])) : ''}`;
}
/** What patches give boots or a pendant to do for the next combo, which no number of that piece shows. */
export const momentsAt = (board: Board, id: number, does: Working): string => {
  const slot = TOUCH.on && wornIn(board.pieces[id]!.item);
  return slot ? [...new Set(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => a.from))].map(from => { const { item } = board.pieces[from]!, gift = GIFTS[item]?.[slot]; return gift?.moment ? line(ITEMS[item].name, gift.says) : ''; }).join('') : '';
};
/** What all patches around a piece of gear do for it, each in one line. */
export function touchingGear(board: Board, id: number, does: Working): string | null {
  const slot = TOUCH.on && wornIn(board.pieces[id]!.item);
  if (!slot) return null;
  const by = [...new Set(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => a.from))].filter(from => !does.off.has(from));
  const rows = by.map(from => { const { item } = board.pieces[from]!, gift = GIFTS[item]?.[slot]; return gift ? line(ITEMS[item].name, gift.says, gift.costs ? 'costs' : '') : CHAINED[item] && does.chains.some(l => l.from === from && l.back === slot) ? line(ITEMS[item].name, `set off by your ${startOf(board.pieces[id]!.item)}`) : ''; });
  return [...new Set(rows)].join('');
}
