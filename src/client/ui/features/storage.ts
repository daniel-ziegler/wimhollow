// What is in a storage chest, next to what is in your bag. A plain panel, made to be restyled with the bag.
// And the number over a pile that lies on the ground.
import './storage.css';
import type { Thing } from '../../../rules/things';
import { RAID_AT, raidCount } from '../../../rules/features/waves';
import { raid } from '../../raid';
import type { StorageNews } from '../../../rules/features/storage';
import { contents } from '../../../rules/features/storage';
import { USE_REACH } from '../../../rules/config';
import { ITEMS, listItems, roomFor, SPACES, spacesUsed, type Items } from '../../../rules/items';
import type { StartScreen } from './screen';

/** From how close you see how many lie in a pile, in tiles. */
const SEEN_FROM = 16, SIGN_FROM = 7;
/** A raider's face, for how close the raid is. */
const IMP = '<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#1d1830" stroke-width="2" stroke-linejoin="round"><path d="M6 14 4 3l8 5M26 14l2-11-8 5" fill="#ffdf86"/><circle cx="16" cy="18" r="11.500" fill="#8a65a0"/><path d="m8.500 13 6 3M23.500 13l-6 3" fill="none"/><circle cx="11.500" cy="18.500" r="2.200" fill="#fff3c0"/><circle cx="20.500" cy="18.500" r="2.200" fill="#fff3c0"/><path d="M12 24q4 2.500 8 0" fill="none"/></svg>';
/** How close a chest is to bringing the raid: a raider's face, a bar and the number. */
function meter(count: number) {
  const e = document.createElement('div');
  e.className = `raid-meter ${count >= RAID_AT * 0.75 ? 'near' : ''}`;
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${count} of the ${RAID_AT} things that bring raiders`);
  e.innerHTML = `${IMP}<i><b style="width:${Math.min(100, count / RAID_AT * 100)}%"></b></i><strong>${count}/${RAID_AT}</strong>`;
  return e;
}

export const storage: StartScreen = app => {
  const panel = document.createElement('section');
  panel.id = 'storage'; panel.hidden = true; panel.setAttribute('aria-label', 'Storage chest');
  document.getElementById('hud')!.append(panel);
  let open: number | null = null;
  /** What a chest has for raiders, plants in planters nearby included. */
  const drawn = (at: Thing) => raidCount(app.game.land.things.values(), at);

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
      const row = document.createElement('p'), { name } = ITEMS[id], calls = (some: number) => way === 'put' && raid.watching && drawn(chest()!) + some >= RAID_AT, move = (some: number) => app.ask('storage', { chest: open, [way]: id, count: some });
      const one = button(`${word} 1`, `${word} 1 ${name}`, () => move(1)), every = button('All', `${word} all ${name}`, () => move(count));
      if (way === 'take') one.disabled = every.disabled = roomFor(app.game.bag, id, app.game.bar) <= 0;
      for (const [b, some] of [[one, 1], [every, count]] as const) if (calls(some)) { b.classList.add('calls'); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}, which brings the raid`); }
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
    const warning = document.createElement('div');
    warning.className = 'warning'; warning.hidden = !raid.watching;
    const bag = list(`In your bag: ${spacesUsed(app.game.bag, app.game.bar)} of ${SPACES} spaces full`, 'Your bag is empty.', app.game.bag, 'put', 'Put');
    warning.append(meter(drawn(at)), text('p', `With ${RAID_AT} things in it, a chest brings raiders. Plants in planters nearby count too.${bag.querySelector('.calls') ? ' A red button does that now.' : ''}`));
    panel.replaceChildren(top, warning, list('In the chest', 'Nothing yet.', contents(at), 'take', 'Take'), bag);
    panel.hidden = false;
  };
  /** Over a chest near you, unless its window is open. */
  const sign = document.createElement('div');
  sign.id = 'chest-sign'; sign.hidden = true; document.getElementById('hud')!.prepend(sign);
  let signed = '', watched = raid.watching;
  function showSign() {
    const { x, z } = app.game.position, far = (t: { x: number; z: number }) => Math.hypot(t.x - x, t.z - z);
    let near = null, least = SIGN_FROM;
    if (raid.watching && open === null) for (const t of app.game.land.things.values()) if (t.kind === 'storage_chest' && far(t) < least) { near = t; least = far(t); }
    const now = near ? `${near.id} ${drawn(near)}` : '';
    // Above the button that opens it.
    sign.classList.toggle('over', least < USE_REACH);
    if (now === signed) return;
    signed = now;
    if (near) sign.replaceChildren(meter(drawn(near)));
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
    welcome() { close(); for (const number of numbers.values()) { app.pin(number, null); number.remove(); } numbers.clear(); },
    news(news) { const { open: id } = news as StorageNews; if (open === id) close(); else { open = id; show(); } },
    changed() { if (open !== null) show(); },
    frame() {
      countPiles(); showSign();
      if (watched !== raid.watching) { watched = raid.watching; if (open !== null) show(); }
      const at = chest(), { x, z } = app.game.position;
      if (at && Math.hypot(at.x - x, at.z - z) > USE_REACH + 0.4) close();
    },
    key(code) { if (code !== 'Escape' || open === null) return false; close(); return true; },
  };
};
