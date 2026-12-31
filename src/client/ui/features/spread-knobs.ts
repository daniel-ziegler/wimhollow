// How often each tier comes, by how far out a home is and how late it is in the game, in the section "Enemies" of ?test=feel. The rules are in rules/features/tier-spread.ts.
import { chancesAt, dangerAt, ranksAt, SPREAD } from '../../../rules/features/tier-spread';
import { TIER_IDS, TIERS } from '../../../rules/features/kinds/ranks';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

/** What is being looked at. It changes nothing in the game. */
const look = { way: 300, late: 0.5 };
const PLACE: readonly Slider[] = [
  { part: 'How often', key: 'way', name: 'Tiles from the start', min: 0, max: 700, step: 10, was: 300, get: () => look.way, set: value => { look.way = value; } },
  { part: 'How often', key: 'late', name: 'How late in the game, 0 is new', min: 0, max: 1, step: 0.05, was: 0.5, get: () => look.late, set: value => { look.late = value; } },
];
const WORDS: Record<keyof typeof SPREAD, readonly [name: string, min: number, max: number, step: number]> = {
  near: ['Only Grunts up to here in a new game, in tiles', 0, 300, 10], far: ['Furthest from here on, in tiles', 200, 900, 10],
  out: ['How much distance counts', 0, 1, 0.02], late: ['How much progress counts', 0, 1, 0.02], both: ['Both together on top', 0, 1, 0.02],
  follows: ['Others in a home with a tier', 0, 1, 0.05], more: ['More of those where it is dangerous', 0, 1, 0.05],
};
const RULES: readonly Slider[] = (Object.keys(WORDS) as (keyof typeof SPREAD)[]).map(key => { const [name, min, max, step] = WORDS[key]; return { part: 'How often', key, name, min, max, step, was: SPREAD[key], get: () => SPREAD[key], set: value => { SPREAD[key] = value; } }; });

export const spreadMoved = () => RULES.filter(isMoved);
export const spreadWords = () => inWords('How often each tier comes', RULES);
export const spreadMoves = () => spreadMoved().map(k => `${k.key}.${Number(k.get().toFixed(3))}`).join(',');
export function readSpread(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [key, ...rest] = one.split('.'), value = Number(rest.join('.')), k = RULES.find(s => s.key === key);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. meet: brings a home of three from there. */
export function spreadKnobs(changed: () => void, meet: (ranks: number[]) => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), says = document.createElement('p'), inside = document.createElement('div'), bring = document.createElement('button');
  title.textContent = 'How often each tier comes'; inside.className = 'feel-knobs';
  const danger = () => dangerAt(look.way, look.late);
  const say = () => {
    const chances = chancesAt(danger()), all = [1 - chances.reduce((a, b) => a + b, 0), ...chances];
    says.textContent = `Whoever leads a home there: ${TIER_IDS.map((id, i) => `${Math.round((all[i] ?? 0) * 100)}% ${TIERS[id].name}`).join(', ')}.`;
  };
  bring.type = 'button'; bring.textContent = 'Meet a home from there';
  bring.addEventListener('click', () => { meet(ranksAt(danger(), 3, Math.random)); bring.blur(); });
  inside.append(...PLACE.map(k => sliderLine(k, say)), says, bring, ...RULES.map(k => sliderLine(k, () => { say(); changed(); })));
  element.append(title, inside); say();
  return { element };
}
