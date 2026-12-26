// The slots for what you wear, beside the pockets of the bag and left of the bar. bag.ts puts them there and hears the presses.
// And a small sign for the first boots and the Wartlock's pendant.
import type { GearNews } from '../../../rules/features/gear';
import { itemInfo, ITEMS, slotsOf, WEAR, type ItemId, type WearSlot, type Worn } from '../../../rules/items';
import { picture } from '../pictures';
import './gear.css';
import type { StartScreen } from './screen';

const line = (paths: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
/** What an empty slot is for. */
const ICONS: Record<WearSlot, string> = {
  weapon: line('<path d="M42 6 30 8 15 26l7 7L40 18Z"/><path d="m11 23 14 14M17 31 7 41"/>'),
  offhand: line('<path d="M24 5c6 4 11 5 16 5 0 16-4 27-16 33C12 37 8 26 8 10c5 0 10-1 16-5Z"/><path d="M24 14v20"/>'),
  boots: line('<path d="M13 6h15v19c0 4 13 4 13 12v4H11c2-10 2-24 2-35Z"/><path d="M12 14h16M11 36h30"/>'),
  pendant: line('<path d="M8 6c0 14 7 19 16 21 9-2 16-7 16-21"/><path d="m24 27 7 7-7 9-7-9Z"/>'),
};
/** Which slot an item is worn in, if any. */
export const slotFor = (item: ItemId): WearSlot | undefined => itemInfo(item).wear;

/** picked: an item that waits for a slot. Its own one lights up. press: what a press on a full slot does, for screen readers. */
export function gearSlots(worn: Worn, picked: ItemId | null, press = 'Press to take it off', withGear = false): string {
  return `<div class="gear" role="group" aria-label="What you wear">${slotsOf(withGear).map(slot => {
    const item = worn[slot], lit = picked !== null && slotFor(picked) === slot;
    return `<div><button type="button" class="slot ${lit ? 'open-to' : ''} ${item ? '' : 'bare'}" data-at="wear-${slot}" data-wear="${slot}" ${item ? `data-tip="${item}"` : ''} aria-label="${WEAR[slot]}: ${item ? `${ITEMS[item].name}. ${press}` : 'empty'}">${item ? picture(item) : ICONS[slot]}</button><span>${WEAR[slot]}</span></div>`;
  }).join('')}</div>`;
}

/** Milliseconds: how long the sign waits, because the workbench and the cards of the recipes that came with it go first, one after the other, and how long it stays. */
const WAITS = 1700, AFTER_CARD = 900, STAYS = 5000;
export const gear: StartScreen = app => {
  const sign = document.createElement('div');
  sign.id = 'found'; sign.hidden = true; sign.setAttribute('role', 'status');
  document.getElementById('hud')!.append(sign);
  let found: ItemId | null = null, at = 0, until = 0;
  return {
    welcome() { found = null; sign.hidden = true; },
    news(news) { const m = news as GearNews; if ('found' in m) { found = m.found; at = performance.now() + WAITS; } },
    frame(now) {
      if (!sign.hidden && now > until) sign.hidden = true;
      if (!found) return;
      if (document.body.classList.contains('at-garden')) at = now + WAITS;
      else if (document.querySelector(':is(#gift, #unlocked):not([hidden])')) at = now + AFTER_CARD;
      if (now < at) return;
      sign.innerHTML = `${picture(found)}<p><b>${ITEMS[found].name}</b>${itemInfo(found).dash ? 'Now you can dash!' : found === 'fire_pendant' ? `${matchMedia('(pointer: coarse)').matches ? 'The Fireball button' : app.game.gear ? 'Shift' : 'Right click or the comma key'} throws a fireball!` : ''}</p>`;
      sign.hidden = false; found = null; until = now + STAYS;
    },
  };
};
