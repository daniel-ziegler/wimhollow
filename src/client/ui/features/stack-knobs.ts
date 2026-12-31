// The section "Elements" of ?test=feel: every number of what elements do to enemies, as they stand in rules/elementals.ts. A new number there needs only its name here.
import { LOOSE } from '../../pack/look';
import { SHOWS } from '../../pack/worn';
import { ELEMENTALS, MIXES } from '../../../rules/elementals';
import { CHAIN } from '../../../rules/patchwork';
import { ELEMENT_IDS, type Element } from '../../../rules/patchwork';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

/** What each number is called, and the end of its slider if two and a half times as much isn't it. */
const WORDS: Readonly<Record<string, string | readonly [name: string, max: number, whole?: true]>> = {
  most: ['Most stacks', 12, true], lasts: 'How long stacks stay',
  'burns.rate': 'Burns for, each stack a second', 'slows.part': ['Slows walking and attacks, each stack', 0.15],
  'bursts.part': 'Damage of the burst, each stack', 'bursts.stuns': 'How long it stuns', 'bursts.rests': 'Time before it can stun again', 'bursts.staggers': ['Fills a boss’s stagger bar by', 0.5], 'bursts.jumps': ['Jumps to others', 6], 'bursts.jumped': ['Damage of a jump', 1], 'bursts.reach': 'How far it jumps',
  'heals.part': 'Health from a hit, each stack', 'heals.friends': ['Part of it for friends', 1], 'heals.reach': 'How far friends can be',
  'shines.part': 'Damage around, each stack', 'shines.reach': 'How far it shines',
  'marks.part': ['More Shadow damage, each stack', 0.03], 'marks.each': ['Stacks from each hit', 20, true], 'marks.fades': ['How many fade in a second', 100, true], 'marks.from': ['Stacks until the clone comes', 100, true], 'marks.copies': ['Damage of the clone', 1],
};
/** flat: only the numbers that stand in it directly. */
function slidersIn(part: string, start: string, all: object, before = '', flat = false): Slider[] {
  return Object.entries(all).flatMap(([key, value]): Slider[] => {
    const path = before + key, own = all as Record<string, number>;
    if (typeof value === 'object' && value) return flat ? [] : slidersIn(part, start, value as object, `${path}.`);
    const words = WORDS[path];
    if (typeof value !== 'number' || !words) return [];
    const [name, max, whole] = typeof words === 'string' ? [words, value * 2.5] : [words[0], Math.max(words[1], words[2] ? value * 2 : 0), words[2]];
    return [{ part, key: `${start}.${path}`, name, min: whole ? 1 : 0, max, step: whole ? 1 : Number((max / 200).toPrecision(1)), was: value, get: () => own[key]!, set: now => { own[key] = now; } }];
  });
}
/** How an element looks, which only this browser knows about. */
const looks = (e: Element): Slider[] => ([['shows', 'How much of the body it takes', SHOWS], ['loose', 'Small pieces it throws', LOOSE]] as const).map(([key, name, all]) => ({ part: 'How it looks', key: `${e}.${key}`, name, min: 0, max: 1.5, step: 0.05, was: all[e], get: () => all[e], set: now => { all[e] = now; } }));
const OF = Object.fromEntries(ELEMENT_IDS.map(e => [e, [
  ...slidersIn(`${ELEMENTALS[e].stack}, its stacks`, e, ELEMENTALS[e], '', true), ...looks(e),
  ...slidersIn('What they do', e, ELEMENTALS[e].hold),
  ...MIXES.filter(m => m.by === e || m.on === e).flatMap(m => [...slidersIn(`${m.name}: ${ELEMENTALS[m.by].name} on ${ELEMENTALS[m.on].name}`, `${m.name}.more`, m.more), ...slidersIn(`${m.name}: ${ELEMENTALS[m.by].name} on ${ELEMENTALS[m.on].name}`, `${m.name}.plus`, m.plus)]),
]])) as Record<Element, Slider[]>;
/** The Woodpecker stands with Shadow, because quick weapons are what both are tuned for. */
OF.shadow.push(...([['hits', 'Every how many hits', 1, 12, 1], ['apart', 'Shortest time between two, ms', 0, 4000, 100]] as const).map(([key, name, min, max, step]): Slider => ({ part: 'Woodpecker', key: `woodpecker.${key}`, name, min, max, step, was: CHAIN[key], get: () => CHAIN[key], set: now => { CHAIN[key] = now; } })));
/** A mix stands under both of its elements. */
const every = () => [...new Map(ELEMENT_IDS.flatMap(e => OF[e]).map(k => [k.key, k])).values()];

/** What was moved, for the address: "fire.burns.rate~3". */
export const stackText = () => [...every().filter(isMoved).map(k => `${k.key}~${Number(k.get().toFixed(3))}`)].join(',');
export const stackMoved = (): Slider[] => every().filter(isMoved);
export const stackWords = (): string[] => inWords('', every());
export function readStacks(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [key, much] = one.split('~'), value = Number(much), k = every().find(s => s.key === key);
    if (k && much && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. */
export function stackKnobs(changed: () => void) {
  const element = document.createElement('div'), before = keptHere.read<{ who: Element; opened: [string, boolean][] }>('stack-knobs'), opened = new Map<string, boolean>(before?.opened);
  let who: Element = before?.who ?? 'fire';
  const remember = () => keptHere.write('stack-knobs', { who, opened: [...opened] });
  element.className = 'feel-knobs';
  function draw() {
    const line = (...all: [name: string, on: boolean, act: () => void][]) => { const picks = document.createElement('div'); picks.className = 'picks'; for (const [name, on, act] of all) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => { act(); remember(); draw(); changed(); b.blur(); }); picks.append(b); } return picks; };
    element.replaceChildren(line(...ELEMENT_IDS.map(e => [ELEMENTALS[e].name, e === who, () => { who = e; }] as [string, boolean, () => void])),
      ...sliderGroups(OF[who], `stacks-${who}`, opened, remember, changed, draw));
  }
  draw();
  return { element, /** The sliders of these are the ones to look at now. */ show(now: readonly Element[]) { if (now[0] && now[0] !== who) { who = now[0]; draw(); } } };
}
