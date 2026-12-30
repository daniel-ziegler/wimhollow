// The step of an enemy on the card for pointing at it: the same sign and colors as on the health bar over its head, and for a Champion the number of its level. The step itself is shown and never written, as everywhere in the game.
import { levelOfChampion, tierOf } from '../../rules/features/kinds/ranks';
import { colorsOf } from '../view/features/health-bar';
import { signOf } from '../view/features/rank-badges';

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
/** Hundred units are a tile. The box fits the widest crown and the longest horns. */
const INK = '#1d1830', LINE = 6, HALF = 40, TOP = 42, FOOT = 27;
export function rankSign(rank: number): string {
  const shapes = signOf(rank).map(({ points, color, bare }) => `<polygon points="${points.map(([x, y]) => `${(x * 100).toFixed(1)},${(-y * 100).toFixed(1)}`).join(' ')}" fill="${hex(color)}"${bare ? '' : ` stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round" paint-order="stroke"`}/>`);
  return shapes.length ? `<svg viewBox="${-HALF} ${-TOP} ${2 * HALF} ${TOP + FOOT}" aria-hidden="true">${shapes.join('')}</svg>` : '';
}
/** Puts the step on the card, or takes it off for whoever has none. */
export function dressCard(root: HTMLElement, sign: HTMLElement, level: HTMLElement, rank: number | null) {
  if (rank === null) delete root.dataset.tier; else root.dataset.tier = tierOf(rank);
  sign.innerHTML = rank ? rankSign(rank) : ''; level.textContent = rank && levelOfChampion(rank) ? String(levelOfChampion(rank)) : '';
  if (rank !== null) for (const [name, color] of Object.entries(colorsOf(rank))) if (typeof color === 'number') root.style.setProperty(`--${name}`, hex(color));
}
