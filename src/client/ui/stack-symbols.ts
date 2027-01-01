// One small symbol for each element, the ones on its patch: a flame, a bolt, leaves, wind, a moon and a sun. It fills up from below in clear stages, one for each stack there can be, and lights up once it is full.
// The stages are between equally high and equally large, so that none is only a thin stripe, nor lost in the tip of a flame.
import type { Element } from '../../rules/patchwork';

/** In a square of 24. wide: how thick a line is, for a symbol that is drawn with lines. */
interface Shape { d: string; wide?: number }
const SUN = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, r = i % 2 ? 7.1 : 11.2; return `${(12 + Math.sin(a) * r).toFixed(2)} ${(12 - Math.cos(a) * r).toFixed(2)}`; });
const SHAPES: Readonly<Record<Element, Shape>> = {
  fire: { d: 'M12.6 1C13.2 6 20.5 8.8 20.5 15A8.5 8 0 0 1 3.500 15C3.500 11.500 5.300 9.300 6.200 6.800C7.700 7.900 8.500 8.900 9 10.200C11.300 8 12.600 5 12.600 1Z' },
  lightning: { d: 'M15.500 .8L3.800 13.600H9.900L7.600 23.200L20.400 9.300H13.900Z' },
  life: { d: 'M12 18.500C4 19.500 .3 13 .6 6C7.500 6 12 10.500 12 18.500ZM12 18.500C11.800 9 16 2.800 23.400 2C24 10.500 20 18.300 12 18.500ZM10.500 16H13.500V23.500H10.500Z' },
  wind: { d: 'M2.500 9.400H13.600A3.300 3.300 0 1 0 10.300 6.100M2.500 15.200H18.200A3.200 3.200 0 1 1 15 18.400', wide: 4 },
  shadow: { d: 'M15.800 1A11 11 0 1 0 22.600 17.600A10.200 10.200 0 0 1 15.800 1Z' },
  radiance: { d: `M${SUN.join('L')}Z` },
};
/** The line around it all, and how thick that is. What is still empty is a dark tint of the color, so that a symbol with one stack has its color too. */
const INK = '#1d1830', LINE = 1.7, EMPTY = 34;

/** More stages than this can't be told apart. An element with more stacks shows a new one only every few of them. */
const STAGES = 10;
const levels = new Map<string, readonly number[]>();
/** How far down from the top each stage begins, from the first one on. */
function levelsOf(element: Element, most: number): readonly number[] {
  const key = `${element} ${most}`, had = levels.get(key); if (had) return had;
  const { d, wide } = SHAPES[element], fine = 4, size = 24 * fine, canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true })!, path = new Path2D(d);
  canvas.width = canvas.height = size; pen.scale(fine, fine);
  if (wide) { pen.lineWidth = wide; pen.lineCap = 'round'; pen.stroke(path); } else pen.fill(path);
  const seen = pen.getImageData(0, 0, size, size).data, rows = Array.from({ length: size }, (_, y) => { let sum = 0; for (let x = 0; x < size; x++) sum += seen[(y * size + x) * 4 + 3]!; return sum; }), all = rows.reduce((a, b) => a + b, 0), made: number[] = [];
  for (let y = size - 1, sum = 0; y >= 0 && made.length < most - 1; y--) { sum += rows[y]!; while (made.length < most - 1 && sum >= all * (made.length + 1) / most) made.push(y / fine); }
  // Halfway to stages of the same height.
  const top = rows.findIndex(n => n) / fine, foot = rows.findLastIndex(n => n) / fine;
  made.forEach((y, i) => { made[i] = (y + foot + (top - foot) * (i + 1) / most) / 2; });
  made.push(-2); levels.set(key, made);
  return made;
}

/** Only the shape, full and with its line, for beside a number. */
export function plainSymbol(element: Element, color: string): string {
  const { d, wide } = SHAPES[element], shape = (paint: string, around: number) => (wide ? `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${wide + 2 * around}"/>` : `<path d="${d}" fill="${paint}" stroke="${paint}" stroke-width="${2 * around}"/>`);
  return `<svg viewBox="-3 -3 30 30" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${shape(INK, 2.2)}${shape(color, 0)}</svg>`;
}

/** The same inside another drawing: so wide, with its upper left corner there. */
export function symbolAt(element: Element, color: string, x: number, y: number, size: number): string {
  const { d, wide } = SHAPES[element], shape = (paint: string, around: number) => (wide ? `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${wide + 2 * around}"/>` : `<path d="${d}" fill="${paint}" stroke="${paint}" stroke-width="${2 * around}"/>`);
  return `<g transform="translate(${x} ${y}) scale(${size / 24})" stroke-linejoin="round" stroke-linecap="round">${shape('#fff6e0', 4.6)}${shape(INK, 2.6)}${shape(color, 0)}</g>`;
}

let ids = 0;
/** color: of what is filled. light: of the rim that a full one gets. */
export function stackSymbol(element: Element, many: number, most: number, color: string, light: string): string {
  const { d, wide } = SHAPES[element], id = `stack${ids++}`, stages = Math.max(1, Math.min(most, most > 20 ? STAGES : most)), at = levelsOf(element, stages), step = many >= most ? stages : Math.max(1, Math.floor(many / most * stages)), full = many >= most, top = many > 0 ? at[Math.min(step, at.length) - 1]! : 26;
  /** The shape in one color, with a line of that color around it. */
  const shape = (paint: string, around = 0) => (wide ? `<path d="${d}" fill="none" style="stroke:${paint}" stroke-width="${wide + 2 * around}"/>` : `<path d="${d}" style="fill:${paint}${around ? `;stroke:${paint}` : ''}" stroke-width="${2 * around}"/>`);
  return `<svg viewBox="-4 -4 32 32" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><mask id="${id}">${shape('#fff')}</mask>${full ? shape(light, LINE + 1.5) : ''}${shape(INK, LINE)}${shape(`color-mix(in srgb, ${color} ${EMPTY}%, #2a2342)`)}<g mask="url(#${id})"><rect x="-2" y="${top}" width="28" height="30" fill="${color}"/></g></svg>`;
}
