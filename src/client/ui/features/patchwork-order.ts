// In which order a chain of patches goes off, as small numbers on the patches themselves. They are the numbers that the card of the gear has in its list (chain-text.ts), so both always say the same.
import { CHAIN, cellsOf, type Placed, type Working } from '../../../rules/patchwork';
import type { Chain } from '../chain-text';
import { SLOT_COLORS } from '../kinds';
import { LINE } from './patchwork-cloth';

const Q = 64;
const STARTS = { hits: ['#22897b', `${CHAIN.hits}th hit`], kills: ['#8a5a2b', 'Kill'], hurt: ['#6a54a8', 'Hurt'], breaks: ['#4f8a4a', 'Plate breaks'], crits: ['#b8862b', 'Critical hit'] } as const;
/** The color of a chain is that of the gear that starts it. What a fight starts has colors of its own. */
export const colorOfChain = ({ how, by }: Chain): string => (how ? STARTS[how][0] : by ? DEEP[by] : LINE);
/** Those of the gear, deep enough for white numbers. */
const DEEP: typeof SLOT_COLORS = { weapon: '#bf4736', offhand: '#7f5cb5', boots: '#3b78b8', pendant: '#c2517f' };

/** What stands on each patch: what it waits for if it starts a chain or stores for one, and its number in every chain with more than one step. */
export function ordersOf(pieces: readonly Placed[], { chains: links }: Working, chains: readonly Chain[]): string {
  const marks = new Map<number, [text: string, color: string][]>(), mark = (id: number, text: string, color: string) => { const has = marks.get(id); if (has) has.push([text, color]); else marks.set(id, [[text, color]]); };
  for (const chain of chains) {
    const color = colorOfChain(chain);
    if (chain.how) for (const id of chain.from) mark(id, STARTS[chain.how][1], color);
    if (chain.steps.length > 1) chain.steps.forEach((step, i) => { for (const id of step.from) mark(id, String(i + 1), color); });
  }
  for (const { from, does } of links) if (does === 'stores') mark(from, `${CHAIN.jar}rd time`, LINE);
  return [...marks].map(([id, all]) => {
    // At the upper left corner, one beside the other. Efficacy has the right one, and arrows the middles.
    const [x, y] = cellsOf(pieces[id]!).reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] < a[0]) ? c : a));
    let left = x * Q + 1;
    // Words lie across the edge, so that they don't cover the picture.
    const top = y * Q + (all.some(([text]) => text.length > 1) ? -7 : 0);
    return `<g class="order">${all.map(([text, color]) => {
      const wide = text.length > 1 ? text.length * 6.2 + 11 : 20, at = left;
      left += wide - 1;
      return `<rect x="${at.toFixed(1)}" y="${top}" width="${wide.toFixed(1)}" height="20" rx="10" fill="${color}" stroke="#fff6e0" stroke-width="2"/><text x="${(at + wide / 2).toFixed(1)}" y="${top + (text.length > 1 ? 14.2 : 15.2)}" font-size="${text.length > 1 ? 11.5 : 14.5}">${text}</text>`;
    }).join('')}</g>`;
  }).join('');
}
