// The section "Enemy settings" of ?test=feel: what shows where a blow lands, and how enemies respond to it, for all kinds or for one.
// The numbers are in rules/features/reacts.ts and view/features/hit-looks.ts.
import { plainOf, IMP_KIND_IDS, type ImpKind } from '../../../rules/features/kinds';
import { REACT_KEYS, reactOf, setReact, type Reacts, type Whose } from '../../../rules/features/reacts';
import { HIT_NAMES, hitKnobs, hitLook, type HitLook } from '../../view/features/hit-looks';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

const WORDS: Record<keyof Reacts, readonly [part: string, name: string, max: number]> = {
  bend: ['Hit animation', 'Bends back', 4], squash: ['Hit animation', 'Squash', 3], calm: ['Hit animation', 'Large ones move less', 3], jerk: ['Hit animation', 'Jerk and shake', 4], hop: ['Hit animation', 'Hop, in tiles', 1], lasts: ['Hit animation', 'How long it takes', 4],
  white: ['White flash', 'How long', 5],
  lean: ['Tips over with the blow', 'How far', 4], sway: ['Tips over with the blow', 'How long until it stands', 4],
  push: ['Knockback', 'How far', 5], slide: ['Knockback', 'How long it slides', 3], dazed: ['Knockback', 'How long until it acts again', 4],
  flies: ['Death', 'How far it flies', 5], fling: ['Death', 'Jump and spin', 4], fall: ['Death', 'How long it takes', 4],
};
const WHOSE: readonly Whose[] = ['all', ...IMP_KIND_IDS];
const START = new Map(WHOSE.flatMap(who => REACT_KEYS.map(key => [`${who}.${key}`, reactOf(who, key)] as const)));
const slidersOf = (who: Whose): Slider[] => (Object.keys(WORDS) as (keyof Reacts)[]).map(key => { const [part, name, max] = WORDS[key]; return { part, key, name, min: 0, max, step: 0.05, was: START.get(`${who}.${key}`)!, get: () => reactOf(who, key), set: value => setReact(who, key, value) }; });

/** What was moved, for the address: "all.bend.1.5,cub.push.2". */
export const reactText = () => WHOSE.flatMap(who => slidersOf(who).filter(k => Math.abs(k.get() - k.was) > 1e-6).map(k => `${who}.${k.key}.${Number(k.get().toFixed(3))}`)).join(',');
/** Those sliders themselves. */
export const reactMoved = (): Slider[] => WHOSE.flatMap(slidersOf).filter(isMoved);
export const reactWords = (): string[] => WHOSE.flatMap(who => inWords(who === 'all' ? 'All enemies' : plainOf(who).one.replace(/^./, c => c.toUpperCase()), slidersOf(who)));
export function readReacts(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [who, key, ...rest] = one.split('.'), value = Number(rest.join('.')), k = WHOSE.includes(who as Whose) ? slidersOf(who as Whose).find(s => s.key === key) : undefined;
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. */
export function reactKnobs(changed: () => void) {
  const element = document.createElement('div'), before = keptHere.read<{ who: Whose; opened: [string, boolean][] }>('react-knobs');
  let who: Whose = before?.who ?? 'all', here: readonly ImpKind[] = [];
  const opened = new Map<string, boolean>(before?.opened), remember = () => keptHere.write('react-knobs', { who, opened: [...opened] });
  element.className = 'feel-knobs';
  const pick = (name: string, on: boolean, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => { act(); remember(); draw(); changed(); b.blur(); }); return b; };
  const titled = (title: string, ...all: HTMLElement[]) => { const head = document.createElement('strong'), picks = document.createElement('div'); head.textContent = title; picks.className = 'picks'; picks.append(...all); return [head, picks]; };
  // The game has the one that was picked, so the rest is folded.
  const others = () => { const all = document.createElement('details'), title = document.createElement('summary'), held = document.createElement('div'); held.className = 'picks'; title.textContent = 'Other hit effects'; all.open = opened.get('others') ?? hitLook.now !== 'splinters'; all.addEventListener('toggle', () => { opened.set('others', all.open); remember(); }); held.append(...(Object.keys(HIT_NAMES) as HitLook[]).map(look => pick(HIT_NAMES[look], look === hitLook.now, () => { hitLook.now = look; }))); all.append(title, held); return all; };
  function draw() {
    element.replaceChildren(
      ...titled('Whose', pick('All enemies', who === 'all', () => { who = 'all'; }), ...here.map(kind => pick(plainOf(kind).one.replace(/^./, c => c.toUpperCase()), who === kind, () => { who = kind; }))),
      ...sliderGroups(slidersOf(who), 'react', opened, remember, changed, draw),
      ...sliderGroups(hitKnobs(), 'hit', opened, remember, changed, draw),
      others());
  }
  return {
    element,
    /** Which kinds are there now. */
    meets(kinds: readonly ImpKind[]) {
      const now = IMP_KIND_IDS.filter(kind => kinds.includes(kind));
      if (element.childElementCount && now.length === here.length && now.every((kind, i) => kind === here[i])) return;
      here = now;
      if (who !== 'all' && now.length && !now.includes(who)) who = 'all';
      draw();
    },
  };
}
