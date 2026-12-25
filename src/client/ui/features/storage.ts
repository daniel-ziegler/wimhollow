// What is in a storage chest, next to what is in your bag. A plain panel, made to be restyled with the bag.
import './storage.css';
import type { StorageNews } from '../../../rules/features/storage';
import { contents } from '../../../rules/features/storage';
import { USE_REACH } from '../../../rules/config';
import { ITEMS, listItems, type Items } from '../../../rules/items';
import type { StartScreen } from './screen';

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
      row.append(text('span', `${count} × ${name}`), button(`${word} 1`, `${word} 1 ${name}`, () => move(1)), button('All', `${word} all ${name}`, () => move(count)));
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
    panel.replaceChildren(top, list('In the chest', 'Nothing yet.', contents(at), 'take', 'Take'), list('In your bag', 'Your bag is empty.', app.game.bag, 'put', 'Put'));
    panel.hidden = false;
  };
  return {
    welcome: close,
    news(news) { const { open: id } = news as StorageNews; if (open === id) close(); else { open = id; show(); } },
    changed() { if (open !== null) show(); },
    frame() {
      const at = chest(), { x, z } = app.game.position;
      if (at && Math.hypot(at.x - x, at.z - z) > USE_REACH + 0.4) close();
    },
    key(code) { if (code !== 'Escape' || open === null) return false; close(); return true; },
  };
};
