// What a patch likes (rules/patch-places.ts), as a small badge on the patch and in words for its tooltip. Only for the trial at /?test=likes.
import { ITEMS, type ItemId } from '../../rules/items';
import { LIKED, LIKES, PLACES, type Like } from '../../rules/patch-places';
import type { Board, Working } from '../../rules/patchwork';
import { row } from './rows';
import { symbolAt } from './stack-symbols';

const NAMES: Record<Like, string> = { bug: 'a Bug', plant: 'a Plant', heart: 'a Heart', element: 'an element patch', gear: 'your gear', boots: 'your boots', pendant: 'your pendant' };
const COLORS: Record<Like, string> = { bug: '#ffd84a', plant: '#8fd46a', heart: '#ff7f93', element: '#ff8a3c', gear: '#c9d3ea', boots: '#c98a52', pendant: '#6cc8ff' };
/** In a square of 24, drawn with a dark line around. lines: what is drawn in that line alone. */
const SHAPES: Record<Exclude<Like, 'element'>, { d: string; lines?: string }> = {
  bug: { d: 'M12 6.500C17.500 6.500 20 10.500 20 14.500C20 19.500 16.500 22 12 22C7.500 22 4 19.500 4 14.500C4 10.500 6.500 6.500 12 6.500ZM12 2A4 4 0 0 1 16 6.800H8A4 4 0 0 1 12 2Z', lines: 'M12 7V22M8 13V13.100M16 13V13.100M8.500 17.500V17.600M15.500 17.500V17.600' },
  plant: { d: 'M4 20C1 9 9 2 21 3C22 15 15 23 4 20Z', lines: 'M4 20L14 10' },
  heart: { d: 'M12 21.500C4 15.500 2 11.500 2 8C2 2.500 9 1.500 12 6C15 1.500 22 2.500 22 8C22 11.500 20 15.500 12 21.500Z' },
  gear: { d: 'M21.500 2.500L20.500 8L11 17.500L6.500 13L16 3.500ZM4.500 12L12 19.500L10 21.500L7.500 19.500L4.500 22.500L1.500 19.500L4.500 16.500L2.500 14Z' },
  boots: { d: 'M6 2H14V12C16 14 21.500 13.500 21.500 18V21.500H6Z', lines: 'M6 6.500H14' },
  pendant: { d: 'M12 6L19 13.500L12 22.500L5 13.500ZM12 1A2.800 2.800 0 1 1 11.900 1Z', lines: 'M5 13.500H19' },
};
const LINE = '#4a3524';
/** What is liked, as a picture of this size with its upper left corner here. */
function picture(like: Like, x: number, y: number, size: number): string {
  if (like === 'element') return symbolAt('fire', COLORS.element, x, y, size);
  const { d, lines } = SHAPES[like];
  return `<g transform="translate(${x} ${y}) scale(${size / 24})" stroke="${LINE}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="${COLORS[like]}"/>${lines ? `<path d="${lines}" fill="none"/>` : ''}</g>`;
}
/** So that the patch itself stays in sight. */
const SMALL = 0.86;
/** The badge, with its lower right corner here: pale until the patch touches what it likes, then gold, with how many times as much the patch does. */
export function likeBadge(like: Like, right: number, foot: number, much: number): string {
  const met = much > 1, text = met ? `×${Math.round(much * 10) / 10}` : '', wide = 24 + (met ? text.length * 9 + 4 : 0);
  return `<g class="likes ${met ? 'met' : ''}" transform="translate(${right - wide * SMALL} ${foot - 24 * SMALL}) scale(${SMALL})"><rect width="${wide}" height="24" rx="12" fill="${met ? '#ffc93d' : '#f4ecd8'}" stroke="${met ? LINE : '#a99b84'}" stroke-width="2.200"/><g ${met ? '' : 'opacity=".62"'}>${picture(like, 4, 4, 16)}</g>${met ? `<text x="23.500" y="17" font-size="14" font-weight="800" fill="#5a3410" stroke="none">${text}</text>` : ''}</g>`;
}
export const likeOf = (item: ItemId): Like | null => (PLACES.on === 'likes' ? LIKES[item] ?? null : null);
const times = (n: number) => (n === 2 ? 'twice' : `${n} times`);
/** For the tooltip of a patch that lies nowhere yet. */
export const likeLine = (item: ItemId): string => { const like = likeOf(item); return like ? row('gains', `Likes ${NAMES[like]}`, `works ${times(1 + LIKED.adds)} as well while they touch`) : ''; };
/** For one on the patchwork. */
export function likeHere({ pieces }: Board, id: number, does: Working): string {
  const is = does.likes.get(id);
  if (!is) return '';
  if (is.adds) return row('gains', `Touches ${is.by.map(o => ITEMS[pieces[o]!.item].name).join(' and ')}`, `works ${times(1 + is.adds)} as well`);
  return PLACES.on === 'likes' ? likeLine(pieces[id]!.item) : row('gains', 'Close to gear', `works better for every ${pieces[id] && does.arrows.some(a => a.from === id) ? 'other ' : ''}piece of gear that it touches`);
}
