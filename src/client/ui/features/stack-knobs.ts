// The section "Elements" of ?test=feel: every number of what elements do to enemies, as they stand in rules/elementals.ts, and the switch between the two ways of shadow. A new number there needs only its name here.
import { ELEMENTALS, MIXES, setShadow, SHADOWS, shadowWay, type ShadowWay } from '../../../rules/elementals';
import { ELEMENT_IDS, type Element } from '../../../rules/patchwork';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

/** What each number is called, and the end of its slider if two and a half times as much isn't it. */
const WORDS: Readonly<Record<string, string | readonly [name: string, max: number, whole?: true]>> = {
  most: ['Most stacks', 12, true], lasts: 'How long stacks stay',
  'burns.part': 'Burns for, each stack', 'slows.part': ['Slows, each stack', 0.15],
  'shocks.often': 'How often it shocks, each stack', 'shocks.part': 'Damage of a shock', 'shocks.stuns': 'How long it stuns', 'shocks.jumps': ['Jumps to others', 6], 'shocks.reach': 'How far it jumps',
  'heals.part': 'Health from a hit, each stack', 'heals.friends': ['Part of it for friends', 1], 'heals.reach': 'How far friends can be',
  'shines.part': 'Damage around, each stack', 'shines.reach': 'How far it shines',
  'ties.part': 'Damage it shares, each stack', 'ties.reach': 'How long a thread can be', 'ties.grows': 'How fast the bond grows', 'ties.most': 'How strong it gets',
  'deepens.part': 'More damage, each stack', 'deepens.hits': ['Hits in a row until the most', 30, true],
};
/** flat: only the numbers that stand in it directly. */
function slidersIn(part: string, start: string, all: object, before = '', flat = false): Slider[] {
  return Object.entries(all).flatMap(([key, value]): Slider[] => {
    const path = before + key, own = all as Record<string, number>;
    if (typeof value === 'object' && value) return flat ? [] : slidersIn(part, start, value as object, `${path}.`);
    const words = WORDS[path];
    if (typeof value !== 'number' || !words) return [];
    const [name, max, whole] = typeof words === 'string' ? [words, value * 2.5] : words;
    return [{ part, key: `${start}.${path}`, name, min: whole ? 1 : 0, max, step: whole ? 1 : Number((max / 200).toPrecision(1)), was: value, get: () => own[key]!, set: now => { own[key] = now; } }];
  });
}
/** Shadow has its two ways. Each keeps its own sliders. */
const OF = Object.fromEntries(ELEMENT_IDS.map(e => [e, [
  ...slidersIn(`${ELEMENTALS[e].stack}, its stacks`, e, ELEMENTALS[e], '', true),
  ...(e === 'shadow' ? (Object.keys(SHADOWS) as ShadowWay[]).flatMap(way => slidersIn(SHADOWS[way].name, e, SHADOWS[way].hold)) : slidersIn('What they do', e, ELEMENTALS[e].hold)),
  ...MIXES.filter(m => m.by === e || m.on === e).flatMap(m => [...slidersIn(`${m.name}: ${ELEMENTALS[m.by].name} on ${ELEMENTALS[m.on].name}`, `${m.name}.more`, m.more), ...slidersIn(`${m.name}: ${ELEMENTALS[m.by].name} on ${ELEMENTALS[m.on].name}`, `${m.name}.plus`, m.plus)]),
]])) as Record<Element, Slider[]>;
/** A mix stands under both of its elements. */
const every = () => [...new Map(ELEMENT_IDS.flatMap(e => OF[e]).map(k => [k.key, k])).values()];

/** What was moved, for the address: "hunt,fire.burns.part~0.1". */
export const stackText = () => [...(shadowWay() === 'threads' ? [] : [shadowWay()]), ...every().filter(isMoved).map(k => `${k.key}~${Number(k.get().toFixed(3))}`)].join(',');
export const stackMoved = (): Slider[] => every().filter(isMoved);
export const stackWords = (): string[] => [...(shadowWay() === 'threads' ? [] : [`Shadow: ${SHADOWS[shadowWay()].name}`]), ...inWords('', every())];
export function readStacks(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    if (Object.hasOwn(SHADOWS, one)) { setShadow(one as ShadowWay); continue; }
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
    const ways = Object.keys(SHADOWS) as ShadowWay[], hidden = ways.filter(way => way !== shadowWay()).map(way => SHADOWS[way].name);
    element.replaceChildren(line(...ELEMENT_IDS.map(e => [ELEMENTALS[e].name, e === who, () => { who = e; }] as [string, boolean, () => void])),
      ...(who === 'shadow' ? [line(...ways.map(way => [SHADOWS[way].name, way === shadowWay(), () => setShadow(way)] as [string, boolean, () => void]))] : []),
      ...sliderGroups(OF[who].filter(k => !hidden.includes(k.part)), `stacks-${who}`, opened, remember, changed, draw));
  }
  draw();
  return { element, /** The sliders of these are the ones to look at now. */ show(now: readonly Element[]) { if (now[0] && now[0] !== who) { who = now[0]; draw(); } } };
}
