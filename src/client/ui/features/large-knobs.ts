// The large attacks of the Seamantis, in the section "Enemies" of ?test=feel: with them or as before, and their sliders. The rules are in rules/features/bosses/seamantis.ts.
import { BURST, DART, HEM, LARGE, WEAVE } from '../../../rules/features/bosses/seamantis';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Large attacks of the Seamantis';
const one = <T extends object>(of: T, id: string, key: keyof T & string, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key: `${id}.${key}`, name, min, max, step, was: Number(of[key]), get: () => Number(of[key]), set: value => { (of as Record<string, unknown>)[key] = value; } });
const KNOBS: readonly Slider[] = [
  one(LARGE, 'large', 'every', 'After so many other attacks comes a large one', 0, 6, 1), one(LARGE, 'large', 'rests', 'Rests between her other attacks (1: as before)', 0.3, 1.5, 0.05),
  one(BURST, 'burst', 'rays', 'Needles: how many at once', 4, 14, 1), one(BURST, 'burst', 'lands', 'Needles: first warning, in seconds', 0.5, 2, 0.05), one(BURST, 'burst', 'next', 'Needles: from one round to the next', 0.5, 2, 0.05),
  one(BURST, 'burst', 'times', 'Needles: rounds', 1, 5, 1), one(BURST, 'burst', 'more', 'Needles: more rounds below half her health', 0, 3, 1), one(BURST, 'burst', 'speed', 'Needles: how fast they fly', 5, 30, 1), one(BURST, 'burst', 'hurts', 'Needles: damage', 0, 60, 1),
  one(DART, 'dart', 'times', 'Dashes: how many in a row', 1, 8, 1), one(DART, 'dart', 'every', 'Dashes: from one snip to the next, in seconds', 0.65, 1.6, 0.05), one(DART, 'dart', 'warns', 'Dashes: how long before the snip the strip shows', 0.3, 1, 0.05), one(DART, 'dart', 'most', 'Dashes: how far at most, in tiles', 2, 9, 0.5), one(DART, 'dart', 'hurts', 'Dashes: damage', 0, 60, 1),
  one(HEM, 'hem', 'radius', 'Big circle: how far it goes, in tiles', 3, 8, 0.25), one(HEM, 'hem', 'lands', 'Big circle: warning, in seconds', 0.8, 3, 0.05), one(HEM, 'hem', 'hurts', 'Big circle: damage', 0, 60, 1),
  one(WEAVE, 'weave', 'apart', 'Woven bands: from one band to the next, in tiles', 2.4, 6, 0.1), one(WEAVE, 'weave', 'wide', 'Woven bands: half as wide as a band, in tiles', 0.4, 1.4, 0.05), one(WEAVE, 'weave', 'lands', 'Woven bands: first warning, in seconds', 0.6, 2.5, 0.05), one(WEAVE, 'weave', 'next', 'Woven bands: from one layer to the next', 0.6, 2.5, 0.05),
  one(WEAVE, 'weave', 'times', 'Woven bands: rounds', 1, 5, 1), one(WEAVE, 'weave', 'more', 'Woven bands: more rounds below half her health', 0, 3, 1), one(WEAVE, 'weave', 'hurts', 'Woven bands: damage', 0, 60, 1),
];
export const largeMoved = () => KNOBS.filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const largeWords = () => [...(LARGE.on === begun ? [] : [LARGE.on ? 'Seamantis: with her large attacks' : 'Seamantis: as in the game now']), ...inWords('', KNOBS)];
/** What an entry of fresh.ts begins with. */
export function largeFor(f: Fresh | null) { begun = LARGE.on = LARGE.first = f?.large !== undefined; LARGE.chases = LARGE.darts = f?.large === 'chases'; }
/** "new,first,burst.rays.10" for the address. */
export const largeText = () => [LARGE.on ? 'new' : 'before', ...(LARGE.first ? ['first'] : []), ...(LARGE.chases ? ['chases'] : []), ...(LARGE.darts ? ['darts'] : []), ...largeMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readLarge(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  LARGE.on = parts[0] === 'new'; LARGE.first = parts.includes('first'); LARGE.chases = parts.includes('chases'); LARGE.darts = parts.includes('darts');
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** The buttons that start one of her moves right away. */
export const LARGE_STARTS = [['Dashes and snips', 'dart'], ['Pounce', 'pounce'], ['Slashes', 'slash'], ['Woven bands', 'weave'], ['Needles', 'burst'], ['Big circle', 'hem'], ['Chase and swings', 'chase']] as const;
/** changed: after each move. It counts from her next attack. choices: what stands above the sliders. */
export function largeKnobs(changed: () => void, choices: HTMLElement) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(choices, ...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
