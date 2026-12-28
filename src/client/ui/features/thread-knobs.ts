// How much the thread of the Seamantis takes before it breaks, in the section "Enemies" of ?test=feel. The rules are in rules/features/bosses/seamantis.ts.
import { THREAD } from '../../../rules/features/bosses/seamantis';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Thread of the Seamantis';
const one = (key: 'strands' | 'holds' | 'every', name: string, min: number, max: number, step: number): Slider => ({ part: PART, key, name, min, max, step, was: THREAD[key], get: () => THREAD[key], set: value => { THREAD[key] = value; } });
const KNOBS: readonly Slider[] = [
  one('strands', 'Hits until it breaks', 1, 8, 1), one('holds', 'Lets go by itself after, in seconds', 3, 30, 1), one('every', 'Seconds between two hits of one person that count', 0, 1, 0.05),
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
/** changed: after each move. It counts from the next time she ties someone. */
export function threadKnobs(changed: () => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return { element };
}
