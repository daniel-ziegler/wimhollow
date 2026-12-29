// The sliders for what each step of the ladder does, in the section "Enemies" of ?test=feel. The numbers are in rules/features/kinds/ranks.ts.
import { ABOVE, FORGET, powerIn, setPower, TIER_IDS, TIERS, type Power, type TierId } from '../../../rules/features/kinds/ranks';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

/** Health and speed have to stay above 0, because things are divided by them. */
const WORDS: Partial<Record<keyof Power, readonly [name: string, min: number, max: number]>> = {
  health: ['Health', 0.2, 8], damage: ['Damage', 0, 4], speed: ['Speed', 0.3, 2], rest: ['Rest after an attack', 0.1, 2], chase: ['How far it chases', 0.3, 4], size: ['Size', 0.6, 2], reach: ['How far attacks reach', 0.8, 1.5], haste: ['How fast it winds up', 0.7, 1.6],
  pushed: ['How far hits push it', 0, 3], dazed: ['How long hits stop it', 0.1, 2], spots: ['Attacks by itself from, in tiles', 0, 10], slips: ['Hits send it aside', 0, 1.5], leads: ['Aims ahead of you, in seconds', 0, 0.6], flanks: ['Circles while it waits', 0, 1.5],
};
const IDS = TIER_IDS, KEYS = Object.keys(WORDS) as (keyof Power)[];
const START = new Map(IDS.flatMap(id => KEYS.map(key => [`${id}.${key}`, powerIn(id, key)] as const)));
const above = { ...ABOVE }, aboveOf = (key: keyof typeof ABOVE, name: string): Slider => ({ part: 'Each level above Champion 1', key, name, min: 0, max: 1, step: 0.01, was: above[key], get: () => ABOVE[key], set: value => { ABOVE[key] = value; for (const forget of FORGET) forget(); } });
/** The same for every level: a Champion 5 has four times this on top. */
const HIGHER: readonly Slider[] = [aboveOf('health', 'More health (0.3: 30% of a Champion 1)'), aboveOf('damage', 'More damage')];
const slidersOf = (id: TierId): Slider[] => KEYS.map(key => { const [name, min, max] = WORDS[key]!; return { part: TIERS[id].name, key, name, min, max, step: key === 'reach' || key === 'haste' ? 0.01 : 0.05, was: START.get(`${id}.${key}`)!, get: () => powerIn(id, key), set: value => setPower(id, key, value) }; });

/** What was moved, for the address: "champion.health.4,elite.size.1.2,above.health.0.2". */
const all = () => [...IDS.map(id => [id, slidersOf(id)] as const), ['above', HIGHER] as const];
export const rankMoves = () => all().flatMap(([id, sliders]) => sliders.filter(k => Math.abs(k.get() - k.was) > 1e-6).map(k => `${id}.${k.key}.${Number(k.get().toFixed(3))}`)).join(',');
export const rankMoved = (): string[] => all().flatMap(([, sliders]) => inWords('', sliders));
export const rankKnobsMoved = (): Slider[] => all().flatMap(([, sliders]) => sliders).filter(isMoved);
export function readRankMoves(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [id, key, ...rest] = one.split('.'), value = Number(rest.join('.')), k = all().find(([own]) => own === id)?.[1].find(s => s.key === key);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. */
export function rankKnobs(changed: () => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div'), opened = new Map<string, boolean>(keptHere.read<[string, boolean][]>('rank-knobs'));
  let here: readonly TierId[] = [];
  title.textContent = 'What this step does'; inside.className = 'feel-knobs'; element.append(title, inside);
  const note = document.createElement('p'); note.textContent = '1 is the same as a Grunt. New enemies have it, and those that are there change too.';
  const draw = () => { inside.replaceChildren(note, ...sliderGroups(here.flatMap(id => [...slidersOf(id), ...(id === 'champion' ? HIGHER : [])]), 'rank', opened, () => keptHere.write('rank-knobs', [...opened]), changed, draw)); };
  return {
    element,
    /** Which are chosen now. */
    shows(ids: readonly TierId[]) { if (inside.childElementCount && ids.join() === here.join()) return; here = ids; draw(); },
  };
}
