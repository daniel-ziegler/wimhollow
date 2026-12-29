import { isItemId, isLoose, itemInfo } from '../../rules/items';
import { thingInfo, useWord, type Thing, type ThingKind } from '../../rules/things';

/** What E would do, in one word, and what to. Only screen readers hear the name, because the button is right over the thing.
 * loose: something small to take, which has no button once you have taken anything before. The faint white line is enough then.
 * optional: nobody needs it to get on, so its button only shows now and then, see hints.ts. */
export interface Use { word: string; name: string; optional?: boolean; loose?: boolean }
/** Things like that. Everything else shows its button each time. */
const OPTIONAL: readonly ThingKind[] = ['test_lamp'];

/** A button over something in the world, with a tip that points down at it. Its look is .over in style.css. */
/** early: whether it already works when it is pressed, not when it is let go, for what goes on while people hold it. */
export function overButton(use: () => void, early?: () => boolean): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'over'; button.hidden = true;
  let done = false;
  button.addEventListener('pointerdown', e => { done = e.button === 0 && (early?.() ?? false); if (done) use(); });
  button.addEventListener('contextmenu', e => { if (done) e.preventDefault(); });
  button.addEventListener('click', e => { button.blur(); if (!done || e.detail === 0) use(); done = false; });
  // Under everything else on the screen.
  document.getElementById('hud')!.prepend(button);
  return button;
}
export function label(button: HTMLButtonElement, { word, name }: Use) {
  const text = `${word}: ${name}`;
  if (button.ariaLabel === text) return;
  // The key that adventuring.ts listens for. style.css hides it where there is no keyboard.
  button.innerHTML = '<kbd aria-hidden="true">E</kbd>'; button.append(word);
  button.ariaLabel = text; button.setAttribute('aria-keyshortcuts', 'E');
}

/** What the button says for a thing. */
export function useOf(thing: Thing): Use {
  const { item, count } = thing.state, many = thing.kind === 'loot' && Number(count) > 1 ? `${count} × ` : '';
  return { word: useWord(thing) ?? '', name: `${many}${(isItemId(item) ? itemInfo(item) : thingInfo(thing.kind)).name}`, optional: OPTIONAL.includes(thing.kind), loose: (thing.kind === 'pickup' || thing.kind === 'loot') && isItemId(item) && isLoose(item) };
}
