// What the Wartlock does to three or more people, in the section "Enemies" of ?test=feel: with it or as before, and its sliders. The rules are in rules/features/toad.ts.
import { CROWD, GREAT, HUNT, LOB } from '../../../rules/features/toad';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'The Wartlock against three or more';
const one = <T extends object>(of: T, id: string, key: keyof T & string, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key: `${id}.${key}`, name, min, max, step, was: Number(of[key]), get: () => Number(of[key]), set: value => { (of as Record<string, unknown>)[key] = value; } });
const KNOBS: readonly Slider[] = [
  one(CROWD, 'crowd', 'from', 'Only for so many people', 1, 4, 1), one(CROWD, 'crowd', 'every', 'After so many other attacks comes one of these', 0, 6, 1), one(CROWD, 'crowd', 'pause', 'Rests between attacks (1: as before)', 0.3, 1.5, 0.05), one(CROWD, 'crowd', 'harm', 'How much its blows hurt (1: as before)', 0.5, 2.5, 0.05), one(CROWD, 'crowd', 'health', 'How much health it has (1: as before)', 0.4, 2, 0.05), one(CROWD, 'crowd', 'stuns', 'How long until it is stunned (1: as before)', 0.5, 4, 0.1),
  one(LOB, 'lob', 'throws', 'Fire for everyone: the circles follow for, in seconds', 0.5, 3, 0.05), one(LOB, 'lob', 'radius', 'Fire for everyone: how wide a circle is, in tiles', 1, 4, 0.1), one(LOB, 'lob', 'times', 'Fire for everyone: how often in a row', 1, 5, 1), one(LOB, 'lob', 'alone', 'Fire for everyone: by itself below half its health, every so many seconds', 1, 20, 0.5), one(LOB, 'lob', 'burns', 'Fire for everyone: how long the ground burns', 0, 8, 0.5), one(LOB, 'lob', 'damage', 'Fire for everyone: damage', 0, 60, 1),
  one(GREAT, 'great', 'lands', 'Great fire: how long you have, in seconds', 3, 12, 0.25), one(GREAT, 'great', 'needs', 'Great fire: how much of its health puts it out', 0.02, 0.25, 0.01), one(GREAT, 'great', 'radius', 'Great fire: how far it reaches, in tiles', 4, 12, 0.5), one(GREAT, 'great', 'waits', 'Great fire: seconds until the next', 8, 60, 1), one(GREAT, 'great', 'damage', 'Great fire: damage', 0, 120, 1),
  one(HUNT, 'hunt', 'aims', 'Rush at the healer: warning, in seconds', 0.5, 3, 0.05), one(HUNT, 'hunt', 'speed', 'Rush at the healer: how fast', 6, 25, 0.5), one(HUNT, 'hunt', 'damage', 'Rush at the healer: damage', 0, 60, 1),
];
export const crowdMoved = () => KNOBS.filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const crowdWords = () => [...(CROWD.on === begun ? [] : [CROWD.on ? 'Wartlock: multiplayer' : 'Wartlock: solo']), ...inWords('', KNOBS)];
/** What an entry of fresh.ts begins with. */
export function crowdFor(f: Fresh | null) { begun = CROWD.on = f?.crowd === true; }
/** "new,lob.times.3" for the address. */
export const crowdTextOf = () => [CROWD.on ? 'new' : 'before', ...crowdMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readCrowd(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  CROWD.on = parts[0] === 'new';
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** The buttons that start one of the three right away. */
export const STARTS = [['Fire for everyone', 'lob'], ['Great fire', 'great'], ['Rush at the healer', 'hunt'], ['Chase and swings', 'chase']] as const;
/** changed: after each move. It counts from its next attack. choices: what stands above the sliders. */
export function crowdKnobs(changed: () => void, choices: HTMLElement) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(choices, ...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
