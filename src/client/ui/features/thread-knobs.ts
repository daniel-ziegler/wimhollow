// How much the thread of the Seamantis takes before it breaks, and how hard her triple slice is to dodge, in the section "Enemies" of ?test=feel. The rules are in rules/features/bosses/seamantis.ts.
import { SLASH, THREAD, THROW } from '../../../rules/features/bosses/seamantis';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Thread and triple slice of the Seamantis';
const one = (key: 'strands' | 'holds' | 'every', name: string, min: number, max: number, step: number): Slider => ({ part: PART, key, name, min, max, step, was: THREAD[key], get: () => THREAD[key], set: value => { THREAD[key] = value; } });
const slice = (key: 'first' | 'second' | 'third' | 'still' | 'step' | 'ahead', name: string, min: number, max: number, step: number): Slider => ({ part: PART, key, name, min, max, step, was: SLASH[key], get: () => SLASH[key], set: value => { SLASH[key] = value; } });
const thrown = (key: keyof typeof THROW, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key, name, min, max, step, was: THROW[key], get: () => THROW[key], set: value => { THROW[key] = value; } });
const KNOBS: readonly Slider[] = [
  thrown('throws', 'Warning before she throws, in seconds', 0.4, 2, 0.05), thrown('speed', 'How fast her needle flies', 5, 80, 1), thrown('wide', 'How wide it catches, to each side', 0.2, 1.2, 0.05),
  one('strands', 'Hits until it breaks', 1, 8, 1), one('holds', 'Lets go by itself after, in seconds', 3, 30, 1), one('every', 'Seconds between two hits of one person that count', 0, 1, 0.05),
  slice('first', 'Warning before the 1st slice, in seconds', 0.4, 1.4, 0.05), slice('second', 'From the 1st to the 2nd slice', 0.3, 1, 0.05), slice('third', 'From the 2nd to the 3rd slice', 0.3, 1.2, 0.05),
  slice('still', 'Stops turning this long before each', 0.1, 0.5, 0.05), slice('step', 'Steps after you, in tiles', 0, 2, 0.1), slice('ahead', 'Danger area begins this far in front of her', 0, 2, 0.1),
];

export const threadMoved = () => KNOBS.filter(isMoved);
export const threadWords = () => inWords('', KNOBS);
export const threadMoves = () => threadMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`).join(',');
export function readThread(text: string | null) {
  for (const part of (text ?? '').split(',')) {
    const [key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === key);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** changed: after each move. It counts from her next attack. */
export function threadKnobs(changed: () => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return { element };
}
