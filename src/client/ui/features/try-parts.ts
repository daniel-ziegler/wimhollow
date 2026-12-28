// What the sides of the pages for trying things are made of: combat (feel-try.ts), and gathering and crafting (craft-try.ts). Change it here, and both have it.
import { ITEMS, type ItemId } from '../../../rules/items';
import { query } from '../../address';
import { frozeBefore } from '../../froze';
import { picture } from '../pictures';

export const button = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
export const row = (title: string, ...inside: HTMLElement[]) => { const part = document.createElement('div'), head = document.createElement('strong'), picks = document.createElement('div'); head.textContent = title; picks.className = 'picks'; picks.append(...inside); part.append(head, picks); return { part, head, picks }; };
/** What is in a section of the two sides (ui/sides.ts). */
export const inside = (...what: HTMLElement[]) => { const all = document.createElement('div'); all.append(...what); return all; };
/** An item as a small picture, with the game's own tooltip (ui/tip.ts). says: for whoever can't see it. */
export const pick = (item: ItemId, act: () => void, says: string = ITEMS[item].name) => { const b = button(picture(item, false, true), act); b.className = 'pick'; b.dataset.tip = item; b.setAttribute('aria-label', says); return b; };
/** In a row of those: nothing at all. */
export const none = (act: () => void) => { const b = button('<i>–</i>', act); b.className = 'pick'; b.title = 'None'; b.setAttribute('aria-label', b.title); return b; };

/** Everything that shows how things are now, brought up to date together. */
export function marking() {
  const marks: (() => void)[] = [];
  return {
    marks, mark: () => { for (const m of marks) m(); },
    pressed: <B extends HTMLElement>(b: B, is: () => boolean): B => { marks.push(() => b.setAttribute('aria-pressed', String(is()))); return b; },
    /** What is needed now and then: one line, until somebody opens it or something in it is on. */
    more: (name: string, ...what: HTMLElement[]) => {
      const all = document.createElement('details'), title = document.createElement('summary'), held = document.createElement('div');
      let was = false;
      all.className = 'more'; title.textContent = name; held.append(...what); all.append(title, held);
      marks.push(() => { const on = !!held.querySelector('[aria-pressed="true"]:not(.pick), .moved'); if (on && !was) all.open = true; was = on; });
      return all;
    },
  };
}

/** A slider that froze the page must not do it again right away. names: what holds sliders in the address. */
export function afterFreeze(names: readonly string[]): { froze: boolean; /** Puts them back after all. */ back: HTMLElement[]; says: string } {
  const link = frozeBefore() && names.some(name => query.has(name)) ? location.href : null;
  return { froze: link !== null, back: link === null ? [] : [button('Put my sliders back', () => { location.href = link; })], says: 'This page stopped answering last time, so your sliders are as in the game. “Put my sliders back” is above them.' };
}
