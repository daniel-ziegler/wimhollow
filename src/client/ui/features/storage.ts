// What is in a storage chest, next to what is in your bag. A plain panel, made to be restyled with the bag.
// And the number over a pile that lies on the ground.
import './storage.css';
import type { StorageNews } from '../../../rules/features/storage';
import { contents } from '../../../rules/features/storage';
import { USE_REACH } from '../../../rules/config';
import { ITEMS, listItems, roomFor, SPACES, spacesUsed, type Items } from '../../../rules/items';
import type { StartScreen } from './screen';

/** From how close you see how many lie in a pile, in tiles. */
const SEEN_FROM = 16;

export const storage: StartScreen = app => {
  const panel = document.createElement('section');
  panel.id = 'storage'; panel.hidden = true; panel.setAttribute('aria-label', 'Storage chest');
  document.getElementById('hud')!.append(panel);
  let open: number | null = null;

  const button = (text: string, label: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.setAttribute('aria-label', label);
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  const text = (tag: string, words: string) => { const e = document.createElement(tag); e.textContent = words; return e; };
  const list = (title: string, empty: string, items: Items, way: 'put' | 'take', word: string) => {
    const box = document.createElement('div'), all = listItems(items);
    box.append(text('h3', title), ...(all.length ? all.map(([id, count]) => {
      const row = document.createElement('p'), { name } = ITEMS[id], move = (some: number) => app.ask('storage', { chest: open, [way]: id, count: some });
      const one = button(`${word} 1`, `${word} 1 ${name}`, () => move(1)), every = button('All', `${word} all ${name}`, () => move(count));
      if (way === 'take') one.disabled = every.disabled = roomFor(app.game.bag, id, app.game.bar) <= 0;
      row.append(text('span', `${count} × ${name}`), one, every);
      return row;
    }) : [text('p', empty)]));
    return box;
  };
  const chest = () => (open === null ? undefined : app.game.land.things.get(open));
  const close = () => { open = null; panel.hidden = true; };
  const show = () => {
    const at = chest();
    if (!at) { close(); return; }
    const top = document.createElement('header');
    top.append(text('h2', 'Storage chest'), button('Close', 'Close the chest', close));
    panel.replaceChildren(top, list('In the chest', 'Nothing yet.', contents(at), 'take', 'Take'), list(`In your bag: ${spacesUsed(app.game.bag, app.game.bar)} of ${SPACES} spaces full`, 'Your bag is empty.', app.game.bag, 'put', 'Put'));
    panel.hidden = false;
  };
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
    welcome() { close(); for (const number of numbers.values()) { app.pin(number, null); number.remove(); } numbers.clear(); },
    news(news) { const { open: id } = news as StorageNews; if (open === id) close(); else { open = id; show(); } },
    changed() { if (open !== null) show(); },
    frame() {
      countPiles();
      const at = chest(), { x, z } = app.game.position;
      if (at && Math.hypot(at.x - x, at.z - z) > USE_REACH + 0.4) close();
    },
    key(code) { if (code !== 'Escape' || open === null) return false; close(); return true; },
  };
};
