// The elements as shapes: a flame, a bolt, two leaves, a gust, a moon and a sun. An element patch has no square cloth of its own, it is that shape, cut out and sewn on. The pictures that lie on top are the same lines (scripts/items/elements.mjs).
import type { Element } from '../../rules/patchwork';

/** In a field of 256. line: what is drawn as a thick line there, and how thick. */
interface Cut { readonly d?: string; readonly line?: readonly [d: string, wide: number] }
const CUTS: Readonly<Record<Element, Cut>> = {
  fire: { d: 'M138 12C146 58 214 88 214 162C214 212 178 244 128 244S42 212 42 160C42 124 62 102 72 72C88 82 98 94 102 110C124 84 136 52 138 12Z' },
  lightning: { d: 'M116 126L38 158L62 172L22 222L98 178L80 164L132 142ZM150 118L214 142L200 156L240 196L172 170L186 156L142 138ZM160 8L62 134H112L84 250L206 104H148L192 8Z' },
  life: { d: 'M130 168C60 172 18 128 18 54C94 54 132 98 130 168ZM132 142C128 76 164 26 238 18C246 92 204 142 132 142Z', line: ['M128 240C124 206 124 176 132 142', 30] },
  wind: { line: ['M22 104H150C190 104 196 48 156 44C136 42 126 56 128 70M22 152H196C240 152 240 98 206 100M58 200H140C172 200 174 240 146 242', 42] },
  shadow: { d: 'M170 16C98 4 26 56 26 132S92 248 160 238C196 232 220 212 232 184C194 198 152 184 136 146C118 102 130 50 170 16ZM200 52l9 23 23 9-23 9-9 23-9-23-23-9 23-9Z' },
  radiance: { d: `M${Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 84 : 120; return `${(128 + Math.sin(a) * r).toFixed(1)} ${(128 - Math.cos(a) * r).toFixed(1)}`; }).join('L')}Z` },
};
/** Where one of its signs lies, and how large its picture is there. */
export interface Sign { readonly x: number; readonly y: number; readonly size: number }
/** The signs of a patch on these squares, from the back to the front: one for a lesser one. A greater one has three that are sewn together, so it reaches over both of its squares. */
export function signsOn(cells: readonly (readonly [x: number, y: number])[], q: number): Sign[] {
  const mid = (at: number, size: number): Sign => { const [a, b] = [cells[0]!, cells.at(-1)!]; return { x: (a[0] + 0.5 + (b[0] - a[0]) * at) * q, y: (a[1] + 0.5 + (b[1] - a[1]) * at) * q, size: size * q }; };
  return cells.length === 1 ? [mid(0, 0.82)] : [mid(-0.04, 0.68), mid(1.04, 0.68), mid(0.5, 0.86)];
}
/** All of them in one color, and so much larger on all sides. */
export const cutOut = (element: Element, signs: readonly Sign[], more: number, color: string) => signs.map(({ x, y, size }) => {
  const k = size / 256, { d, line } = CUTS[element], out = 2 * more / k;
  return `<g transform="translate(${(x - size / 2).toFixed(1)} ${(y - size / 2).toFixed(1)}) scale(${k.toFixed(4)})" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round">${d ? `<path d="${d}" fill="${color}" stroke-width="${out.toFixed(1)}"/>` : ''}${line ? `<path d="${line[0]}" stroke-width="${(line[1] + out).toFixed(1)}"/>` : ''}</g>`;
}).join('');
