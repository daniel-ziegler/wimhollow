import { isItemId, itemInfo } from '../../rules/items';
import { thingInfo, useWord, type Thing } from '../../rules/things';

/** The Use button. It shows while you stand next to something that can be used. */
export class UseButton {
  private readonly button = document.createElement('button');
  private readonly label = document.createElement('span');
  constructor(use: () => void) {
    this.button.id = 'use'; this.button.type = 'button'; this.button.hidden = true;
    // The key that adventuring.ts listens for. style.css hides it where there is no keyboard.
    const key = document.createElement('kbd');
    key.textContent = 'E'; key.ariaHidden = 'true'; this.button.setAttribute('aria-keyshortcuts', 'E');
    this.button.append(key, this.label);
    this.button.addEventListener('click', () => { use(); this.button.blur(); });
    document.getElementById('hud')!.append(this.button);
  }
  /** text: what it does now, or null to hide it. */
  show(text: string | null) {
    this.button.hidden = text === null;
    if (text !== null && this.label.textContent !== text) this.label.textContent = text;
  }
}
/** What the button says for a thing. */
export function useText(thing: Thing): string {
  const { item, count } = thing.state, many = thing.kind === 'loot' && Number(count) > 1 ? `${count} × ` : '';
  return `${useWord(thing)}: ${many}${(isItemId(item) ? itemInfo(item) : thingInfo(thing.kind)).name}`;
}
