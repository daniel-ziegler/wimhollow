// The step of an enemy on the card for pointing at it: one star for a Scrapper up to four for a Master, and for a Champion one big star with its level in it. Shown and never written, as everywhere in the game.
import { levelOfChampion } from '../../rules/features/kinds/ranks';

const INK = '#1d1830', GOLD = '#f2b63d';
const star = (wide: number, inner: number) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? wide * inner : wide; return `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`; }).join(' ');
const SMALL = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><polygon points="${star(9, 0.52)}" fill="${GOLD}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
export function rankStars(rank: number): string {
  const level = levelOfChampion(rank);
  if (!level) return SMALL.repeat(rank);
  // A longer number makes the star wider and not smaller.
  const half = 12 + 3 * (String(level).length - 1);
  return `<svg class="level" viewBox="${-half} -12 ${2 * half} 24" aria-hidden="true"><polygon points="${star(10.4, 0.67)}" transform="scale(${half / 12} 1)" fill="${GOLD}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><text y="4.1" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="11" fill="${INK}">${level}</text></svg>`;
}
