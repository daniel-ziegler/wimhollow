// The slots for what you wear, beside the pockets of the bag and left of the bar. bag.ts puts them there and hears the presses.
// And a small sign for the first boots and the Wartlock's pendant.
import type { GearNews } from '../../../rules/features/gear';
import { bestTool, energyIn, heldIn, isQuiver, itemInfo, wearOf, ITEMS, lacksQuiver, slotsOf, takesBoth, TOOL_SLOTS, WEAR, WEAR_SLOTS, type Items, type ToolSlot, type ItemId, type WearSlot, type Worn } from '../../../rules/items';
import type { Game } from '../../game';
import { SLOT_ICONS } from '../kinds';
import { rightSign, slotSigns } from '../slot-waits';
import { overlay, picture } from '../pictures';
import { MORE_TIPS } from '../tip';
import './gear.css';
import type { StartScreen } from './screen';

const line = (paths: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
/** What an empty slot is for. */
const ICONS = Object.fromEntries(Object.entries(SLOT_ICONS).map(([slot, paths]) => [slot, line(paths)])) as Record<WearSlot, string>;
const FIST = line('<path d="M10 24v-7a3.6 3.6 0 0 1 7-1.5a3.6 3.6 0 0 1 7-1a3.6 3.6 0 0 1 7 1a3.6 3.6 0 0 1 7 2.5v12c0 7-5 11-11 11h-6c-7 0-11-5-11-11v-3a4 4 0 0 1 4-4h9.5a3.8 3.8 0 0 1 0 7.6H18"/><path d="M17 16v6.5M24 15v7.5M31 16v8"/>');
/** Which slot an item is worn in, if any. */
export const slotFor = (item: ItemId): WearSlot | undefined => wearOf(item);

/** What a right click brings back into an empty slot: the last thing in it that they still have. After a weapon for both hands that is the weapon, if the off-hand never held anything of its own. */
export function backIn({ worn, lastWorn, bag }: Game, slot: WearSlot): ItemId | null {
  if (heldIn(worn, slot)) return null;
  const item = lastWorn[slot] ?? heldIn(lastWorn, slot);
  return item && bag[item] && !Object.values(worn).includes(item) ? item : null;
}

/** picked: an item that waits for a slot. Its own one lights up. press: what a press on a full slot does, for screen readers.
 * back: what a right click brings back into an empty slot, which shows faintly there.
 * call: a sign over a slot.
 * abilities: with what each slot's ability is up to, for the slots beside the bar. Without a weapon that is your fist. */
export function gearSlots(worn: Worn, picked: ItemId | null, press = 'Press to take it off', withGear = false, abilities = false, back: (slot: WearSlot) => ItemId | null = () => null, call: { readonly [S in WearSlot]?: string } = {}): string {
  return `<div class="gear" role="group" aria-label="What you wear">${slotsOf(withGear).map(slot => {
    // A weapon for both hands takes the off-hand's slot too, which shows that and nothing of its own.
    const item = heldIn(worn, slot), taken = item !== null && !worn[slot], lit = picked !== null && slotFor(picked) === slot, fist = abilities && slot === 'weapon' && !item, wants = !item && slot === 'offhand' && lacksQuiver(worn), was = item || fist || wants ? null : back(slot);
    return `<div><button type="button" class="slot ${lit ? 'open-to' : ''} ${item || fist ? '' : 'bare'} ${taken ? 'taken' : ''} ${wants ? 'wants' : ''} ${was ? 'was' : ''}" data-at="wear-${slot}" data-wear="${slot}" ${item || fist || wants || was ? `data-tip="${taken ? `both-${item}` : item ?? (wants ? 'no-quiver' : was ? `was-${slot}` : 'fists')}"` : ''} aria-label="${WEAR[slot]}: ${taken ? `taken, because your ${ITEMS[item].name} needs both hands` : item ? `${ITEMS[item].name}. ${press}` : fist ? `Fists. ${press}` : wants ? 'empty. Your bow needs a quiver' : was ? `empty. A right click puts the ${ITEMS[was].name} back on` : 'empty'}">${item ? picture(item, false, true) : fist ? FIST : wants ? picture('wooden_quiver', false, true) : was ? picture(was, false, true) : ICONS[slot]}${abilities ? slotSigns(slot, (!item && !fist) || (item !== null && isQuiver(item))) : ''}${call[slot] ?? ''}</button><span>${WEAR[slot]}</span></div>${abilities && slot === 'weapon' ? rightSign(item) : ''}`;
  }).join('')}</div>`;
}

for (const [id, { name }] of Object.entries(ITEMS)) if (takesBoth(id as ItemId)) MORE_TIPS.set(`both-${id}`, () => `<div class="tip-text"><h2>Off-hand</h2><p>Your ${name} needs both hands, so nothing else fits here. Its special move uses this slot.</p></div>`);
for (const slot of WEAR_SLOTS) MORE_TIPS.set(`was-${slot}`, () => `<div class="tip-text"><h2>${WEAR[slot]}</h2><p>Nothing is in this slot right now.</p></div>`);
MORE_TIPS.set('no-quiver', () => `<div class="tip-text"><h2>Quiver</h2><p>Your bow only shoots with a quiver in this slot. You can craft one at a workbench.</p></div>`);
const TOOL_ICONS: Record<ToolSlot, string> = {
  axe: line('<path d="M13 43 31 11"/><path d="M25 8c8-4 16 0 18 11-7-3-13-2-18 2Z"/>'),
  pick: line('<path d="M24 11v33"/><path d="M5 20c9-12 29-12 38 0"/>'),
  pail: line('<path d="M9 19h30l-4 24H13Z"/><path d="M10 19c2-17 26-17 28 0"/>'),
  wand: line('<path d="M10 42 29 21"/><path d="m34 5 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>'),
};
const TOOL_NAMES: Record<ToolSlot, string> = { axe: 'Axe', pick: 'Pickaxe', pail: 'Pail', wand: 'Builder’s Wand' }, NO_TOOL: Record<ToolSlot, string> = { axe: 'Craft one at a workbench, and you can cut trees.', pick: 'Craft one at a workbench, and you can break rocks.', pail: 'Craft one at a workbench, and you can water plants.', wand: 'Craft one at a workbench, and you can build walls, floors and chests.' };
for (const slot of TOOL_SLOTS) MORE_TIPS.set(`no-${slot}`, () => `<div class="tip-text"><h2>${TOOL_NAMES[slot]}</h2><p>${NO_TOOL[slot]}</p></div>`);
/** The small slots for tools, left of what you wear. Each shows the best one you have. They work by themselves, only the wand is taken in hand: `building` says that it is, and `call` is a sign over it. */
export const toolSlots = (bag: Readonly<Items>, building: boolean, call: string): string => `<div class="kit" role="group" aria-label="Your tools">${TOOL_SLOTS.map(slot => {
  const item = bestTool(bag, slot);
  const wand = item !== null && slot === 'wand';
  return `<button type="button" class="slot ${item ? '' : 'bare'} ${wand && building ? 'on' : ''} ${wand && call ? 'calls' : ''}" ${wand ? `aria-pressed="${building}"` : ''} data-at="tool-${slot}" data-tool="${slot}" ${wand && building ? '' : `data-tip="${item ?? `no-${slot}`}"`} aria-label="${TOOL_NAMES[slot]}: ${item ? ITEMS[item].name : 'none yet'}">${item ? `${picture(item)}${overlay(item)}` : TOOL_ICONS[slot]}${wand ? `<kbd>B</kbd>${call}` : ''}</button>`;
}).join('')}</div>`;

/** Milliseconds: how long the sign waits, because the workbench and the cards of the recipes that came with it go first, one after the other, and how long it stays. */
const WAITS = 1700, AFTER_CARD = 900, STAYS = 5000, LONGEST = 12_000;
export const gear: StartScreen = app => {
  const sign = document.createElement('div');
  sign.id = 'found'; sign.hidden = true; sign.setAttribute('role', 'status');
  document.getElementById('hud')!.append(sign);
  let found: ItemId | null = null, shown: ItemId | null = null, at = 0, until = 0, since = 0;
  return {
    welcome() { found = null; sign.hidden = true; },
    news(news) { const m = news as GearNews; if ('found' in m) { found = m.found; since = performance.now(); at = since + WAITS; } },
    frame(now) {
      if (!sign.hidden && now > until) sign.hidden = true;
      // The choice of an outfit covers it, so it comes again after that.
      const covered = document.querySelector('#reward:not([hidden])') !== null;
      if (covered && !sign.hidden) { sign.hidden = true; found = shown; }
      if (!found) return;
      if (covered || document.body.classList.contains('at-garden')) at = now + WAITS;
      else if (document.querySelector(':is(#gift, #unlocked):not([hidden])')) at = now + AFTER_CARD;
      // After a boss, its words and a page of the recipe book stand in the same place first.
      else if (now < since + LONGEST && document.querySelector('#notice:not([hidden]), #page-found.on')) at = now + 300;
      if (now < at) return;
      sign.innerHTML = `${picture(found)}<p><b>${ITEMS[found].name}</b>${itemInfo(found).dash ? 'Now you can dash!' : isQuiver(found) ? 'Bows need a quiver in the off-hand now. Here is yours!' : energyIn(found) ? `Spirit energy! ${matchMedia('(pointer: coarse)').matches ? 'It powers the round buttons of your weapon and your pendant.' : 'It powers right click and Shift.'}` : found === 'fire_pendant' ? `${matchMedia('(pointer: coarse)').matches ? 'The Fireball button' : app.game.gear ? 'Shift' : 'Right click or the comma key'} throws a fireball!` : ''}</p>`;
      sign.hidden = false; shown = found; found = null; until = now + STAYS;
    },
  };
};
