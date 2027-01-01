// The large attacks of the Seamantis, in the section "Enemies" of ?test=feel: with them or as before, and their sliders. The rules are in rules/features/bosses/seamantis.ts.
import { BURST, DART, HEM, LARGE, WEAVE } from '../../../rules/features/bosses/seamantis';
import { CLONES, DOLLS, FEAST, GREAT, LAST, SHADOWS, TWIN } from '../../../rules/features/bosses/last';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Large attacks of the Seamantis', FINAL = 'The Midnight Seamantis';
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
const last = <T extends object>(...args: Parameters<typeof one<T>>): Slider => ({ ...one(...args), part: FINAL });
/** The last fight's. Health counts from the next fight on. */
const LASTS: readonly Slider[] = [
  last(LAST, 'last', 'hurts', 'How hard she hits (1: as the usual one)', 0.5, 5, 0.1), last(LAST, 'last', 'alone', 'How much of that whoever is alone gets', 0.1, 1, 0.05), last(LAST, 'last', 'two', 'How much of that two people get', 0.1, 1, 0.05), last(LAST, 'last', 'three', 'How much of that three people get', 0.1, 1, 0.05), last(LAST, 'last', 'health', 'Health for each person', 1000, 30000, 500), last(LAST, 'last', 'stagger', 'How much she takes until she is stunned', 60, 800, 10),
  ...LAST.hastes.map((_, i): Slider => ({ part: FINAL, key: `last.haste${i + 1}`, name: `Stage ${i + 1}: how fast she is (1: as the usual one)`, min: 0.8, max: 2, step: 0.05, was: LAST.hastes[i]!, get: () => LAST.hastes[i]!, set: value => { LAST.hastes[i] = value; } })),
  last(LAST, 'last', 'between', 'Stage 3: runs at you and swings after so many attacks', 1, 6, 1), last(LAST, 'last', 'runs', 'Stage 3: for how many seconds she does', 0.5, 5, 0.1), last(SHADOWS, 'shadows', 'every', 'Shadows: seconds from one to the next', 1, 15, 0.5), last(SHADOWS, 'shadows', 'most', 'Shadows: how many at most', 1, 10, 1), last(SHADOWS, 'shadows', 'health', 'Shadows: health', 10, 200, 5), last(TWIN, 'twin', 'every', 'Stage 2: her shadow repeats one out of so many strikes', 1, 5, 1), last(TWIN, 'twin', 'after', 'Stage 2: how much later it repeats, in seconds', 0.4, 2, 0.05),
  last(GREAT, 'great', 'times', 'Great cut: how many', 1, 8, 1), last(GREAT, 'great', 'every', 'Great cut: from one to the next, in seconds', 0.4, 1.5, 0.05), last(GREAT, 'great', 'wide', 'Great cut: half as wide, in tiles', 0.5, 2.5, 0.1), last(DOLLS, 'dolls', 'health', 'Paper dolls: health of each', 10, 200, 5), last(DOLLS, 'dolls', 'lands', 'Paper dolls: seconds until they crush you', 2.5, 8, 0.1),
  last(FEAST, 'feast', 'health', 'Shadows that she drinks: health of each', 20, 1500, 20), last(FEAST, 'feast', 'crawls', 'Shadows that she drinks: seconds until they are there', 4, 20, 0.5), last(FEAST, 'feast', 'heals', 'Shadows that she drinks: how much of her health all of them give', 0.05, 0.6, 0.05),
];
const ALL_KNOBS = [...KNOBS, ...LASTS];
export const largeMoved = () => ALL_KNOBS.filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const largeWords = () => [...(LARGE.on === begun ? [] : [LARGE.on ? 'Seamantis: with her large attacks' : 'Seamantis: as in the game now']), ...inWords('', ALL_KNOBS)];
/** What an entry of fresh.ts begins with. */
export function largeFor(f: Fresh | null) { begun = LARGE.on = LARGE.first = f?.large !== undefined; LARGE.chases = LARGE.darts = f?.large === 'chases' || f?.large === 'last'; LAST.on = f?.large === 'last'; LAST.from = 1; CLONES.on = true; }
/** "new,first,burst.rays.10" for the address. */
export const largeText = () => [LARGE.on ? 'new' : 'before', ...(LARGE.first ? ['first'] : []), ...(LARGE.chases ? ['chases'] : []), ...(LARGE.darts ? ['darts'] : []), ...(LAST.on ? [`last${LAST.from}`] : []), ...(CLONES.on ? [] : ['oldshadows']), ...largeMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readLarge(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  LARGE.on = parts[0] === 'new'; LARGE.first = parts.includes('first'); LARGE.chases = parts.includes('chases'); LARGE.darts = parts.includes('darts');
  CLONES.on = !parts.includes('oldshadows');
  const stage = parts.find(p => /^last[123]$/.test(p)); LAST.on = stage !== undefined; LAST.from = stage ? Number(stage[4]) : 1;
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = ALL_KNOBS.find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** The buttons that start one of her moves right away. */
export const LARGE_STARTS = [['Dashes and snips', 'dart'], ['Pounce', 'pounce'], ['Slashes', 'slash'], ['Woven bands', 'weave'], ['Needles', 'burst'], ['Big circle', 'hem'], ['Chase and swings', 'chase']] as const;
/** Only in the last fight. */
export const LAST_STARTS = [['The tide', 'tides'], ['The clock', 'clock'], ['The great cut', 'great'], ['Paper dolls', 'dolls'], ['Shadows of you', 'shade'], ['Drinking shadows', 'feast']] as const;
/** changed: after each move. It counts from her next attack. choices: what stands above the sliders. */
export function largeKnobs(changed: () => void, choices: HTMLElement) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(choices, ...KNOBS.map(k => sliderLine(k, changed)));
  const more = document.createElement('p'); more.textContent = FINAL; inside.append(more, ...LASTS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
