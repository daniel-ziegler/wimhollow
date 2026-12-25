import { isItemId, itemInfo } from '../../rules/items';
import { thingInfo, useWord, type Thing } from '../../rules/things';

/** The Use button. It shows while you stand next to something that can be used. */
export class UseButton {
  private readonly button = document.createElement('button');
  constructor(use: () => void) {
    this.button.id = 'use'; this.button.type = 'button'; this.button.hidden = true;
    this.button.addEventListener('click', () => { use(); this.button.blur(); });
    document.getElementById('hud')!.append(this.button);
  }
  show(thing: Thing | null) {
    const item = thing?.state.item, text = thing ? `${useWord(thing)}: ${(isItemId(item) ? itemInfo(item) : thingInfo(thing.kind)).name}` : '';
    this.button.hidden = !thing;
    if (thing && this.button.textContent !== text) this.button.textContent = text;
  }
}
