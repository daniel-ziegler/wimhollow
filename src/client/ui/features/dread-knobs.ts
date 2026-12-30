// How scary Elites are, in the section "Enemies" of ?test=feel: with it or as before, and its sliders. The rules are in rules/features/kinds/dread.ts.
import { BLOOM, DREAD, dreadAnew, STURDY, useDread } from '../../../rules/features/kinds/dread';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Scarier Elites';
const one = <T extends object>(of: T, id: string, key: keyof T & string, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key: `${id}.${key}`, name, min, max, step, was: Number(of[key]), get: () => Number(of[key]), set: value => { (of as Record<string, unknown>)[key] = value; dreadAnew(); } });
const KNOBS: readonly Slider[] = [
  one(STURDY, 'sturdy', 'elite', 'Health of an Elite (1: as before), for the next ones', 1, 4, 0.1),
  one(BLOOM.elite, 'cloud', 'wide', 'Bellstilt Elite: how far the cloud spreads (1: as before)', 0.6, 2, 0.05), one(BLOOM.elite, 'cloud', 'mends', 'Bellstilt Elite: health the others get back each second in it', 0, 0.3, 0.01), one(BLOOM.elite, 'cloud', 'again', 'Bellstilt Elite: from one cloud to the next, in milliseconds', 3000, 12000, 100),
  one(BLOOM.petal, 'petal', 'speed', 'Bellstilt Elite: how fast petals fly (4.1: as before)', 4, 16, 0.5), one(BLOOM.petal, 'petal', 'big', 'Bellstilt Elite: how big petals are (1: as before)', 1, 3, 0.1), one(BLOOM.petal, 'petal', 'harm', 'Bellstilt Elite: how much their poison hurts (1: as before)', 0.5, 3, 0.1), one(BLOOM.petal, 'petal', 'blow', 'Bellstilt Elite: damage where one hits', 0, 40, 1),
  one(BLOOM.plain, 'plain', 'wide', 'Plain Bellstilt: how far the cloud spreads (1: as before)', 0.6, 2, 0.05), one(BLOOM.plain, 'plain', 'mends', 'Plain Bellstilt: health the others get back each second in it', 0, 0.3, 0.01),
];
export const dreadMoved = () => KNOBS.filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const dreadWords = () => [...(DREAD.on === begun ? [] : [DREAD.on ? 'Elites: scarier' : 'Elites: as in the game now']), ...inWords('', KNOBS)];
/** What an entry of fresh.ts begins with. */
export function dreadFor(f: Fresh | null) { begun = f?.dread === true; useDread(begun); }
/** "new,petal.speed.8" for the address. */
export const dreadText = () => [DREAD.on ? 'new' : 'before', ...dreadMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readDread(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  useDread(parts[0] === 'new');
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** changed: after each move. choices: what stands above the sliders. */
export function dreadKnobs(changed: () => void, choices: HTMLElement) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(choices, ...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
