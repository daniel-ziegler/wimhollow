// The Tollstorm's harder fight, in the section "Enemies" of ?test=feel: with it or as before, and its sliders. The rules are in rules/features/bosses/bellwether.ts.
import { FIERCE, FLICK, GATHER, SEWN, SQUALL, useFierce } from '../../../rules/features/bosses/bellwether';
import { CHASE, GUARD, SWINGS } from '../../../rules/features/bosses/alike';
import { CROWD } from '../../../rules/features/toad';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

/** For all three bosses, in their harder fights. */
const ALL = 'All bosses: chasing, toughness and stuns';
const PART = 'The harder Tollstorm';
const one = <T extends object>(of: T, id: string, key: keyof T & string, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key: `${id}.${key}`, name, min, max, step, was: Number(of[key]), get: () => Number(of[key]), set: value => { (of as Record<string, unknown>)[key] = value; useFierce(FIERCE.on); } });
const KNOBS: readonly Slider[] = [
  one(FIERCE, 'fierce', 'size', 'How large its attacks are (1: as before)', 0.8, 1.6, 0.05), one(FIERCE, 'fierce', 'tempo', 'How long some of them take to land (1: as before)', 0.6, 1.2, 0.02), one(FIERCE, 'fierce', 'pace', 'How often it attacks, from its next fight on (1: as before)', 0.6, 2, 0.05), one(FIERCE, 'fierce', 'every', 'After so many attacks comes the storm', 1, 10, 1),
  one(FIERCE, 'fierce', 'hurts', 'How hard it hits (1: as before)', 0.5, 2.5, 0.05), one(FIERCE, 'fierce', 'last', 'How hard it hits below half of its health (1: as above it)', 0.3, 1.5, 0.02),
  one(FLICK, 'flick', 'every', 'Small bolts: seconds from one to the next', 0.4, 5, 0.1), one(FLICK, 'flick', 'lands', 'Small bolts: warning, in seconds', 0.35, 1.2, 0.05), one(FLICK, 'flick', 'hurts', 'Small bolts: damage', 0, 40, 1),
  one(SQUALL, 'squall', 'times', 'Storm: how many times it strikes', 2, 14, 1), one(SQUALL, 'squall', 'every', 'Storm: seconds from one strike to the next', 0.3, 1.5, 0.05), one(SQUALL, 'squall', 'lands', 'Storm: warning, in seconds', 0.5, 1.6, 0.05), one(SQUALL, 'squall', 'radius', 'Storm: how wide a strike is, in tiles', 1, 3.5, 0.1), one(SQUALL, 'squall', 'bolt', 'Storm: damage of a strike', 0, 50, 1),
  one(SQUALL, 'squall', 'clap', 'Thunder: how long you have, in seconds', 1, 4, 0.05), one(SQUALL, 'squall', 'reach', 'Thunder: how far it reaches, in tiles', 5, 14, 0.5), one(SQUALL, 'squall', 'hurts', 'Thunder: damage', 0, 100, 1),
  one(GATHER, 'gather', 'lasts', 'Pause: how long it is empty, in seconds', 2, 9, 0.2), one(GATHER, 'gather', 'more', 'Pause: how much more your blows do', 1, 2, 0.05),
  one(SEWN, 'sewn', 'health', 'Five patches each: how much more health it has (0: none)', 0, 2, 0.05), one(SEWN, 'sewn', 'hurts', 'Five patches: how much harder it hits you (0: no harder)', 0, 2, 0.05),
];
const GUARDS: readonly Slider[] = [{ ...one(GUARD, 'guard', 'stops', 'What part of every blow their toughness stops (0: as before)', 0, 0.6, 0.02), part: ALL }, { ...one(GUARD, 'guard', 'stunned', 'How long they are stunned, in seconds (3: as before)', 1, 10, 0.5), part: ALL },
  ...[one(CHASE, 'chase', 'speed', 'How fast they run after you (you walk at 4.4)', 3, 8, 0.1), one(CHASE, 'chase', 'lands', 'Swings: how long they draw back, in seconds', 0.25, 1.2, 0.05), one(CHASE, 'chase', 'lasts', 'Swings: seconds from one to the next', 0.5, 2.5, 0.05), one(CHASE, 'chase', 'arc', 'Swings: how wide', 0.3, 1.5, 0.05), one(FIERCE, 'fierce', 'deadly', 'Large attacks of the Tollstorm: how much harder they hit on top', 1, 2.5, 0.05), one(CROWD, 'crowd', 'deadly', 'Large attacks of the Wartlock: how much harder they hit on top', 1, 2.5, 0.05),
    ...([['wartlock', 'The Wartlock'], ['bellwether', 'The Tollstorm'], ['seamantis', 'The Seamantis']] as const).flatMap(([id, name]) => [one(SWINGS[id], `swings_${id}`, 'share', `${name}: how much of the time it chases, between large attacks`, 0, 0.8, 0.02), one(SWINGS[id], `swings_${id}`, 'hurts', `${name}: damage of a swing`, 0, 80, 1)])].map(k => ({ ...k, part: ALL }))];
export const fierceMoved = () => [...KNOBS, ...GUARDS].filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const fierceWords = () => [...(FIERCE.on === begun ? [] : [FIERCE.on ? 'Tollstorm: multiplayer' : 'Tollstorm: solo']), ...inWords('', [...KNOBS, ...GUARDS])];
/** What an entry of fresh.ts begins with. */
export function fierceFor(f: Fresh | null) { begun = f?.fierce === true; useFierce(begun); }
/** "new,squall.times.9" for the address. */
export const fierceText = () => [FIERCE.on ? 'new' : 'before', ...fierceMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readFierce(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = [...KNOBS, ...GUARDS].find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
  useFierce(parts[0] === 'new');
}
/** The buttons that start one of the new things right away. */
export const FIERCE_STARTS = [['Storm and thunder', 'squall'], ['Pause', 'gather'], ['Chase and swings', 'chase']] as const;
/** The armor and the stuns of all bosses, which count at once. */
export function guardKnobs(changed: () => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = ALL; inside.className = 'feel-knobs'; inside.append(...GUARDS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
/** changed: after each move. choices: what stands above the sliders. */
export function fierceKnobs(changed: () => void, choices: HTMLElement) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(choices, ...KNOBS.map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}
