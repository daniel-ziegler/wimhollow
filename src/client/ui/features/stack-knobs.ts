// The section "Elements" of ?test=feel: every number of what elements do to enemies, as they stand in rules/elementals.ts. A new number there gets its slider here by itself.
import { ELEMENT_IDS, ELEMENTALS, FAN, STACKS, type Element } from '../../../rules/elementals';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

type Whose = 'all' | Element;
const WHOSE: readonly Whose[] = ['all', ...ELEMENT_IDS];
const nameOf = (who: Whose) => (who === 'all' ? 'All elements' : ELEMENTALS[who].name);
/** What each number is called, and the end of its slider if twice and a half as much isn't it. */
const WORDS: Readonly<Record<string, string | readonly [name: string, max: number, whole?: true]>> = {
  full: ['Stacks for a cash-out', 12, true], lasts: ['How long stacks stay', 15000], last: ['Stacks from the last blow of a combo', 5, true], cash: 'Strength of cash-outs', least: ['Stacks that go off when an enemy falls', 12, true], gap: 'Time between two cash-outs',
  'heals.once': 'Most health at once', 'heals.each': 'Most health each second',
  'fan.faster': ['Fanned flames: how much faster', 5], 'fan.more': ['Fanned flames: more damage', 1],
  'burns.part': 'Burns for this part of a hit', 'burns.ms': 'How long it burns', slows: ['Slower for each stack', 0.2], heals: 'Health from a hit, for each stack', remembers: 'Part of the damage it remembers', 'shines.part': 'Damage to others, for each stack', 'shines.reach': 'How far it shines',
  hits: 'Damage to the enemy', 'area.part': 'Damage around', 'area.reach': 'How far it reaches', 'jumps.part': 'Damage of each jump', 'jumps.reach': 'How far it jumps', 'jumps.many': ['How many jumps', 8, true], 'spreads.stacks': ['Stacks it spreads', 4, true], 'spreads.part': 'Strength of what it spreads', 'spreads.reach': 'How far it spreads',
  'whirls.reach': 'How far it pulls', 'whirls.ms': 'How long it pulls', 'whirls.stuns': 'How long it stuns', 'heals.part': 'Health for you', 'heals.friends': 'Health for friends', 'heals.reach': 'How far friends can be', 'recalls.reach': 'How far it goes to another enemy',
};
function slidersIn(part: string, start: string, all: object, before = ''): Slider[] {
  return Object.entries(all).flatMap(([key, value]): Slider[] => {
    const path = before + key, own = all as Record<string, number>;
    if (typeof value === 'object' && value) return slidersIn(part, start, value as object, `${path}.`);
    const words = WORDS[path];
    if (typeof value !== 'number' || !words) return [];
    const [name, max, whole] = typeof words === 'string' ? [words, value * 2.5] : words;
    return [{ part, key: `${start}.${path}`, name, min: whole ? 1 : 0, max, step: whole ? 1 : Number((max / 200).toPrecision(1)), was: value, get: () => own[key]!, set: now => { own[key] = now; } }];
  });
}
const ALL = Object.fromEntries(WHOSE.map(who => {
  if (who === 'all') return [who, [...slidersIn('Stacks and cash-outs', who, STACKS), ...slidersIn('Wind and Fire', who, { fan: FAN })]];
  const { stack, cashName, hold, cash } = ELEMENTALS[who];
  return [who, [...slidersIn(`${stack}: while stacks are on`, `${who}.hold`, hold), ...slidersIn(`${cashName}: the cash-out`, `${who}.cash`, cash)]];
})) as Record<Whose, Slider[]>;
const every = () => WHOSE.flatMap(who => ALL[who]);

/** What was moved, for the address: "all.full~4,fire.hold.burns.part~0.6". */
export const stackText = () => every().filter(isMoved).map(k => `${k.key}~${Number(k.get().toFixed(3))}`).join(',');
export const stackMoved = (): Slider[] => every().filter(isMoved);
export const stackWords = (): string[] => WHOSE.flatMap(who => inWords(nameOf(who), ALL[who]));
export function readStacks(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [key, much] = one.split('~'), value = Number(much), k = every().find(s => s.key === key);
    if (k && much && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. */
export function stackKnobs(changed: () => void) {
  const element = document.createElement('div'), before = keptHere.read<{ who: Whose; opened: [string, boolean][] }>('stack-knobs'), opened = new Map<string, boolean>(before?.opened);
  let who: Whose = before?.who ?? 'all';
  const remember = () => keptHere.write('stack-knobs', { who, opened: [...opened] });
  element.className = 'feel-knobs';
  function draw() {
    const picks = document.createElement('div'); picks.className = 'picks';
    for (const one of WHOSE) { const b = document.createElement('button'); b.type = 'button'; b.textContent = nameOf(one); b.setAttribute('aria-pressed', String(one === who)); b.addEventListener('click', () => { who = one; remember(); draw(); b.blur(); }); picks.append(b); }
    element.replaceChildren(picks, ...sliderGroups(ALL[who], `stacks-${who}`, opened, remember, changed, draw));
  }
  draw();
  return { element, /** The sliders of these are the ones to look at now. */ show(now: readonly Element[]) { if (now[0] && now[0] !== who) { who = now[0]; draw(); } } };
}
