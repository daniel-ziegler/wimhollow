// What a patch likes (rules/patch-places.ts), as a small badge on the patch and in words for its tooltip.
import { ITEMS, type ItemId } from '../../rules/items';
import { CLOTH, LIKED, LIKES, PLACES, type Like } from '../../rules/patch-places';
import { isMet, mostOf, pieceOf, type Board, type Liking, type Working } from '../../rules/patchwork';
import { row } from './rows';
import { symbolAt } from './stack-symbols';

const NAMES: Record<Like, string> = { bug: 'a Bug', plant: 'a Plant', heart: 'a Heart', element: 'an element patch', boots: 'your boots', cloth: 'other Cloth Hearts' };
const COLORS: Record<Like, string> = { bug: '#ffd84a', plant: '#8fd46a', heart: '#ff7f93', element: '#ff8a3c', boots: '#c98a52', cloth: '#ff7f93' };
/** In a square of 24, drawn with a dark line around. lines: what is drawn in that line alone. */
const SHAPES: Record<Exclude<Like, 'element' | 'cloth'>, { d: string; lines?: string }> = {
  bug: { d: 'M12 6.500C17.500 6.500 20 10.500 20 14.500C20 19.500 16.500 22 12 22C7.500 22 4 19.500 4 14.500C4 10.500 6.500 6.500 12 6.500ZM12 2A4 4 0 0 1 16 6.800H8A4 4 0 0 1 12 2Z', lines: 'M12 7V22M8 13V13.100M16 13V13.100M8.500 17.500V17.600M15.500 17.500V17.600' },
  plant: { d: 'M4 20C1 9 9 2 21 3C22 15 15 23 4 20Z', lines: 'M4 20L14 10' },
  heart: { d: 'M12 21.500C4 15.500 2 11.500 2 8C2 2.500 9 1.500 12 6C15 1.500 22 2.500 22 8C22 11.500 20 15.500 12 21.500Z' },
  boots: { d: 'M6 2H14V12C16 14 21.500 13.500 21.500 18V21.500H6Z', lines: 'M6 6.500H14' },
};
const LINE = '#4a3524';
/** What is liked, as a picture of this size with its upper left corner here. */
function picture(like: Like, x: number, y: number, size: number): string {
  if (like === 'element') return symbolAt('fire', COLORS.element, x, y, size);
  const { d, lines } = SHAPES[like === 'cloth' ? 'heart' : like];
  return `<g transform="translate(${x} ${y}) scale(${size / 24})" stroke="${LINE}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="${COLORS[like]}"/>${lines ? `<path d="${lines}" fill="none"/>` : ''}</g>`;
}
/** So that the patch itself stays in sight. */
const SMALL = 0.86;
/** The badge, with its lower right corner here: pale until the patch touches what it likes, then gold, with how many times as much the patch does, or how much more health a Cloth Heart gives. */
export function likeBadge(liking: Liking, right: number, foot: number, much: number): string {
  const { like, health } = liking, met = isMet(liking), text = !met ? '' : health ? `+${Math.round(health * much)}` : `×${Math.round(much * 10) / 10}`, wide = 24 + (met ? text.length * 9 + 4 : 0);
  return `<g class="likes ${met ? 'met' : ''}" transform="translate(${right - wide * SMALL} ${foot - 24 * SMALL}) scale(${SMALL})"><rect width="${wide}" height="24" rx="12" fill="${met ? '#ffc93d' : '#f4ecd8'}" stroke="${met ? LINE : '#a99b84'}" stroke-width="2.200"/><g ${met ? '' : 'opacity=".62"'}>${picture(like, 4, 4, 16)}</g>${met ? `<text x="22" y="17" style="text-anchor:start" font-size="14" font-weight="800" fill="#5a3410" stroke="none">${text}</text>` : ''}</g>`;
}
export const likeOf = (item: ItemId): Like | null => (PLACES.on === 'likes' ? LIKES[item] ?? null : null);
const CLOTHS = () => `each gives +${CLOTH.each} more health for every other one`;
/** For the tooltip of a patch that lies nowhere yet. */
export const likeLine = (item: ItemId): string => {
  const like = likeOf(item);
  if (like === 'cloth') return row('gains', 'Sewn together', CLOTHS()) + row('gains', `${CLOTH.from} or more together`, `in a fight, each also heals ${CLOTH.heals} a second`);
  return like ? row('gains', `Likes ${NAMES[like]}`, `${Math.round(LIKED.adds * 100)}% stronger while they touch`) : '';
};
/** What one more Cloth Heart would give, sewn to this one, or to the most that hang together. */
export function nextHeart({ pieces }: Board, does: Working, id: number | null = null): string {
  const groups = [...does.likes.values()].flatMap(l => (l.all ? [l.all] : [])), all = (id === null ? null : does.likes.get(id)?.all) ?? groups.reduce<readonly number[]>((a, b) => (b.length > a.length ? b : a), []), most = mostOf('cloth_heart');
  if (!all.length) return '';
  if (pieces.filter(p => p.item === 'cloth_heart').length >= most) return row('gains', 'All together', `${most} is the most that fit`);
  const own = pieceOf('cloth_heart')!.sewn!, more = ('spread' in own ? own.spread : 0) + CLOTH.each * all.length + all.reduce((n, o) => n + CLOTH.each * (does.much.get(o) ?? 1), 0), many = all.length + 1;
  return row('gains', id === null ? `Sewn to your ${all.length === 1 ? 'Cloth Heart' : all.length}` : 'One more beside it', `+${Math.round(more)} health${many === CLOTH.from ? `, and in a fight they heal ${many * CLOTH.heals} a second` : ''}`);
}
/** For one on the patchwork. */
export function likeHere(board: Board, id: number, does: Working): string {
  const { pieces } = board;
  const is = does.likes.get(id);
  if (!is) return '';
  // The short tooltip has only the first two lines, so what one more adds comes second.
  if (is.like === 'cloth') return row('gains', 'You', `+${does.healths.get(id) ?? 0} health`) + nextHeart(board, does, id) + (is.health ? row('gains', `${is.all!.length} sewn together`, `+${is.health} of it`) : row('gains', 'Sewn to another Cloth Heart', CLOTHS())) + (is.all!.length >= CLOTH.from ? row('gains', 'In a fight', `heals ${CLOTH.heals} a second`) : row('gains', `${CLOTH.from} or more together`, `in a fight, each also heals ${CLOTH.heals} a second`));
  return is.adds ? row('gains', `Touches ${is.by.map(o => ITEMS[pieces[o]!.item].name).join(' and ')}`, `${Math.round(is.adds * 100)}% stronger`) : likeLine(pieces[id]!.item);
}
