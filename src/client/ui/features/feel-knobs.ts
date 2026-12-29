// The left side of ?test=feel: whatever is selected, a slider for each number that its animations and effects read. They come from client/tune.ts, and those of an element from pack/look.ts.
import { LOOK, ORIGINAL, type Element, type Paint } from '../../pack/look';
import { ELEMENTS } from '../../../rules/features/build';
import { wearOf, ITEMS, type ItemId } from '../../../rules/items';
import { keptHere } from '../pane';
import { knobsOf, type Knob } from '../../tune';
import { ownTrail } from '../../view/features/combat';
import { hasWake } from '../../pack/edge';
import { isWeapon } from '../../../rules/features/combat';
import { windKnobs } from '../../view/wind/looks';
import { picture } from '../pictures';

/** All numbers of an element's look that do something in the game, in the order they are shown. */
const PAINT: readonly (readonly [key: keyof Paint, name: string, min: number, max: number, only?: Element])[] = [
  ['size', 'Size', 0.1, 3], ['thick', 'Thickness', 0.2, 5], ['coreSize', 'Bright middle', 0, 4], ['light', 'Light around', 0, 2.5], ['opacity', 'Strength', 0.1, 1], ['last', 'How long it stays', 0.3, 3], ['speed', 'Speed', 0.1, 4],
  ['amount', 'How many pieces', 0, 3], ['slivers', 'Sparks', 0, 30], ['embers', 'Embers that float up', 0, 3], ['rough', 'How wild', 0, 3], ['grain', 'Fine detail', 0.3, 3], ['flicker', 'Flicker', 0, 1], ['rise', 'Rises', 0, 3], ['swirl', 'Swirls', 0, 3], ['tall', 'Height', 0.3, 3],
  ['slash', 'Size on a swing', 0.1, 3], ['jump', 'Zaps between enemies', 0.1, 3, 'lightning'], ['left', 'Mark on the ground', 0, 3],
];
/** Whose look an item without a pendant has. */
const ELEMENT_OF: { readonly [I in ItemId]?: Element } = ELEMENTS;
/** What fire has that no swing shows. */
const ELSEWHERE: readonly (keyof Paint)[] = ['slivers', 'flicker', 'swirl', 'left'], AWAY = 'Fire, only on enemies and the ground';
const paints = new Map<string, readonly Knob[]>();
function paintOf(item: ItemId): readonly Knob[] {
  const e = ELEMENT_OF[item], had = paints.get(item);
  if (had || !e) return had ?? [];
  const part = `${e[0]!.toUpperCase()}${e.slice(1)}, wherever it shows`;
  const own = PAINT.filter(([key, , , , only]) => typeof ORIGINAL[e][key] === 'number' && (!only || only === e)).map(([key, name, min, max]): Knob => ({
    item, part: e === 'fire' && ELSEWHERE.includes(key) ? AWAY : part, key, name, min, max, step: max > 10 ? 1 : 0.05, was: ORIGINAL[e][key] as number, get: () => LOOK[e][key] as number, set: value => { (LOOK[e] as unknown as Record<string, number>)[key] = value; } }));
  paints.set(item, own);
  return own;
}
const allOf = (item: ItemId): readonly Knob[] => [...knobsOf(item), ...paintOf(item)];
export const isMoved = (k: Omit<Knob, 'item'>) => Math.abs(k.get() - k.was) > 1e-6;
const round = (value: number) => `${Number(value.toFixed(3))}`;

/** What was moved, for the address: "moonsliver~Hit 1~wind~120" for each. */
export const movedText = (): string => (Object.keys(ITEMS) as ItemId[]).flatMap(item => allOf(item).filter(k => k.item === item && isMoved(k)).map(k => [item, k.part, k.key, round(k.get())].join('~'))).join(';');
/** Those sliders themselves. */
export const movedKnobs = (): Slider[] => (Object.keys(ITEMS) as ItemId[]).flatMap(item => allOf(item).filter(k => k.item === item && isMoved(k)));
/** The same in words, for people. */
export const movedWords = (): string[] => (Object.keys(ITEMS) as ItemId[]).flatMap(item => inWords(ITEMS[item].name, allOf(item).filter(k => k.item === item)));
/** "Silver Sword, Hit 1: Slowdown 40 (was 53)" for each that was moved. */
export const inWords = (whose: string, all: readonly Omit<Knob, 'item'>[]): string[] => all.filter(isMoved).map(k => `${[whose, k.part].filter(Boolean).join(', ')}${whose || k.part ? ': ' : ''}${k.name} ${round(k.get())} (was ${round(k.was)})`);
/** Whatever this version of the game doesn't know is left out, and nothing goes past the ends of its slider. */
export function readMoved(text: string | null) {
  for (const one of (text ?? '').split(';')) {
    const [item, part, key, value] = one.split('~'), much = Number(value);
    const knob = item && Object.hasOwn(ITEMS, item) ? allOf(item as ItemId).find(k => (k.part === part || (k.part === AWAY && part === 'Fire, wherever it shows')) && k.key === key) : undefined;
    if (knob && value && Number.isFinite(much)) knob.set(Math.min(knob.max, Math.max(knob.min, much)));
  }
}

export type Slider = Omit<Knob, 'item'>;
const MOVED = 'slider-moved';
/** Puts all of these back to the game's own value, wherever they stand on the page. */
export function putBack(all: readonly Slider[]) { for (const k of all) k.set(k.was); for (const one of document.querySelectorAll('.feel-knobs label, .feel-knobs button')) one.dispatchEvent(new Event(MOVED)); }
export const button = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
export function sliderLine(k: Slider, told: () => void) {
  const label = document.createElement('label'), head = document.createElement('span'), much = document.createElement('b'), input = document.createElement('input');
  const back = button('↺', () => { k.set(k.was); say(); told(); });
  back.className = 'back'; back.title = `Back to ${round(k.was)}, as in the game`; back.setAttribute('aria-label', `${k.name}: ${back.title}`);
  input.type = 'range'; input.min = `${k.min}`; input.max = `${k.max}`; input.step = 'any'; input.setAttribute('aria-label', k.name);
  label.style.setProperty('--was', `${(k.was - k.min) / (k.max - k.min)}`);
  const say = () => { much.textContent = round(k.get()); input.value = `${k.get()}`; label.classList.toggle('moved', isMoved(k)); };
  input.addEventListener('input', () => {
    const value = Number(input.value), step = Math.min(k.max, Math.max(k.min, Number((Math.round(value / k.step) * k.step).toFixed(6))));
    // It catches at the game's own value.
    k.set(Math.abs(value - k.was) < (k.max - k.min) * 0.012 ? k.was : step);
    much.textContent = round(k.get()); label.classList.toggle('moved', isMoved(k)); told();
  });
  // So that the arrow keys walk again afterwards.
  input.addEventListener('change', () => input.blur());
  // Something else moved it.
  label.addEventListener(MOVED, say);
  head.textContent = k.name; label.append(head, much, back, input); say();
  return label;
}
/** Folded groups of sliders under each other, and one button that puts all of them back. opened: which groups somebody opened or closed, by `name`. */
export function sliderGroups(all: readonly Slider[], name: string, opened: Map<string, boolean>, remember: () => void, changed: () => void, again: () => void): HTMLElement[] {
  const reset = button('All as in the game', () => { for (const k of all) k.set(k.was); again(); changed(); }), told = () => { reset.hidden = !all.some(isMoved); changed(); };
  const groups = [...new Set(all.map(k => k.part))].map((part, i) => {
    const fold = document.createElement('details'), title = document.createElement('summary'), key = `${name}~${part}`;
    title.textContent = part; fold.open = opened.get(key) ?? i === 0; fold.addEventListener('toggle', () => { opened.set(key, fold.open); remember(); });
    fold.append(title, ...all.filter(k => k.part === part).map(k => sliderLine(k, told)));
    return fold;
  });
  reset.hidden = !all.some(isMoved); reset.addEventListener(MOVED, () => { reset.hidden = !all.some(isMoved); });
  return [...groups, reset];
}

/** changed: after each move. */
export function feelKnobs(changed: () => void) {
  const element = document.createElement('div'); element.className = 'feel-knobs';
  const before = keptHere.read<{ shown: ItemId | null; opened: [string, boolean][] }>('feel-knobs');
  let items: readonly ItemId[] = [], shown: ItemId | null = before?.shown ?? null;
  const remember = () => keptHere.write('feel-knobs', { shown, opened: [...opened] });
  /** Parts that somebody opened or closed. The first one is open otherwise. */
  const opened = new Map<string, boolean>(before?.opened);
  let first: string | null = null;
  function draw() {
    const tabs = document.createElement('div'), title = document.createElement('strong'); tabs.className = 'picks';
    for (const item of items) { const b = button(picture(item, false, true), () => { shown = item; remember(); draw(); }); b.className = 'pick'; b.dataset.tip = item; b.setAttribute('aria-label', `Sliders of ${ITEMS[item].name}`); b.setAttribute('aria-pressed', String(item === shown)); tabs.append(b); }
    element.replaceChildren(tabs, title);
    if (!shown) return;
    const item = shown, burns = items.map(i => ELEMENTS[i]).find(e => e), own = isWeapon(item) && ownTrail(item, burns);
    // How the wind looks is the same for all weapons, and stands in the address by itself. What an element draws in its place has no use for its sliders, and only fire goes by those of the weapon's trail.
    const all = [...allOf(item).filter(k => !(own && k.part === 'Trail of the blade' && !hasWake(burns!))), ...(wearOf(item) === 'weapon' ? windKnobs(!own) : [])];
    if (first) all.sort((a, b) => Number(b.part === first) - Number(a.part === first));
    title.textContent = ITEMS[item].name;
    if (!all.length) { const none = document.createElement('p'); none.textContent = 'No sliders for this one yet.'; element.append(none); return; }
    element.append(...sliderGroups(all, shown, opened, remember, changed, draw));
  }
  return {
    element,
    /** What is worn now. Whatever was just put on is shown. */
    wears(now: readonly ItemId[]) {
      const fresh = now.find(item => !items.includes(item));
      if (!fresh && now.length === items.length) return;
      shown = items.length && fresh ? fresh : shown && now.includes(shown) ? shown : now[0] ?? null;
      items = now; remember(); draw();
    },
    /** The sliders of this one, if it is worn. */
    show(item: ItemId) { if (items.includes(item) && shown !== item) { shown = item; remember(); draw(); } },
    /** This part of the sliders stands first, so it is also open. */
    puts(part: string | null) { if (first !== part) { first = part; draw(); } },
    /** Other numbers are shown now. */
    again: draw,
    /** The part of the hit that is happening is lit. */
    hit(move: number) { for (const fold of element.querySelectorAll('details')) fold.classList.toggle('now', fold.firstElementChild!.textContent === `Hit ${move + 1}`); },
  };
}
