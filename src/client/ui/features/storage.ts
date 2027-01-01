// The number over a pile that lies on the ground.
// An open chest is a window beside the bag: chest-window.ts has what it shows, and bag.ts moves things.
import { wimText } from '../../wim-lines';
import './storage.css';
import type { StorageNews } from '../../../rules/features/storage';
import { chestWindow } from './chest-window';
import { showFull } from '../full-sign';
import { overHeads } from '../over-heads';
import type { StartScreen } from './screen';

/** From how close you see how many lie in a pile, in tiles. */
const SEEN_FROM = 16;

export const storage: StartScreen = app => {
  const numbers = new Map<number, HTMLElement>();
  function countPiles() {
    const { things } = app.game.land, { x, z } = app.game.position;
    for (const { id, kind, state, x: px, z: pz } of things.values()) {
      if (kind !== 'loot' || Number(state.count) < 2 || numbers.has(id) || Math.hypot(px - x, pz - z) > SEEN_FROM) continue;
      const number = document.createElement('b');
      number.className = 'pile'; number.textContent = String(state.count);
      overHeads().prepend(number);
      numbers.set(id, number); app.pin(number, { x: px, y: 0.55, z: pz });
    }
    for (const [id, number] of numbers) {
      const pile = things.get(id);
      if (!pile || Math.hypot(pile.x - x, pile.z - z) > SEEN_FROM + 2) { app.pin(number, null); number.remove(); numbers.delete(id); }
    }
  }
  return {
    welcome() { for (const number of numbers.values()) { app.pin(number, null); number.remove(); } numbers.clear(); },
    news(news) { const it = news as StorageNews; if ('full' in it) showFull(app); else if ('left' in it) chestWindow.notes(`No room for the other ${it.left}`); else if ('says' in it) chestWindow.says(wimText(it.says)); else chestWindow.toggle(it.open); },
    frame: countPiles,
  };
};
