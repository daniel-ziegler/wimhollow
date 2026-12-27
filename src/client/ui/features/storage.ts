// The sign over a storage chest near you, and the number over a pile that lies on the ground.
// An open chest is a window beside the bag: chest-window.ts has what it shows, and bag.ts moves things.
import './storage.css';
import { raid } from '../../raid';
import type { StorageNews } from '../../../rules/features/storage';
import { stored } from '../../../rules/features/storage';
import { USE_REACH } from '../../../rules/config';
import { raidMeter } from '../raid-meter';
import { chestWindow } from './chest-window';
import type { StartScreen } from './screen';

/** From how close you see how many lie in a pile, in tiles. */
const SEEN_FROM = 16, SIGN_FROM = 7;
export const storage: StartScreen = app => {
  /** Over a chest near you, unless its window is open. */
  const sign = document.createElement('div');
  sign.id = 'chest-sign'; sign.hidden = true; document.getElementById('hud')!.prepend(sign);
  let signed = '';
  function showSign() {
    const { x, z } = app.game.position, far = (t: { x: number; z: number }) => Math.hypot(t.x - x, t.z - z);
    let near = null, least = SIGN_FROM;
    if (raid.watching && chestWindow.on === null) for (const t of app.game.land.things.values()) if (t.kind === 'storage_chest' && far(t) < least) { near = t; least = far(t); }
    const now = near ? `${near.id} ${stored(near)}` : '';
    // Above the button that opens it.
    sign.classList.toggle('over', least < USE_REACH);
    if (now === signed) return;
    signed = now;
    if (near) sign.innerHTML = raidMeter(stored(near));
    app.pin(sign, near && { x: near.x, y: 1.25, z: near.z });
  }
  const numbers = new Map<number, HTMLElement>();
  function countPiles() {
    const { things } = app.game.land, { x, z } = app.game.position;
    for (const { id, kind, state, x: px, z: pz } of things.values()) {
      if (kind !== 'loot' || Number(state.count) < 2 || numbers.has(id) || Math.hypot(px - x, pz - z) > SEEN_FROM) continue;
      const number = document.createElement('b');
      number.className = 'pile'; number.textContent = String(state.count);
      document.getElementById('hud')!.prepend(number);
      numbers.set(id, number); app.pin(number, { x: px, y: 0.55, z: pz });
    }
    for (const [id, number] of numbers) {
      const pile = things.get(id);
      if (!pile || Math.hypot(pile.x - x, pile.z - z) > SEEN_FROM + 2) { app.pin(number, null); number.remove(); numbers.delete(id); }
    }
  }
  return {
    welcome() { for (const number of numbers.values()) { app.pin(number, null); number.remove(); } numbers.clear(); },
    news(news) { const it = news as StorageNews; if ('says' in it) chestWindow.says(it.says); else chestWindow.toggle(it.open); },
    frame() {
      countPiles(); showSign();
    },
  };
};
