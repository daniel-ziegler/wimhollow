// The slots for what you wear, beside the pockets of the bag and left of the bar. bag.ts puts them there and hears the presses.
// What the first boots and the Wartlock's pendant are good for is said by moments.ts.
import type { GearNews } from '../../../rules/features/gear';
import { POWER_INFO } from '../../../rules/powers';
import { bestTool, energyIn, heldIn, isQuiver, itemInfo, powerIn, wearOf, ITEMS, lacksQuiver, slotsOf, takesBoth, TOOL_SLOTS, WEAR, WEAR_SLOTS, type Items, type ToolSlot, type ItemId, type WearSlot, type Worn } from '../../../rules/items';
import type { Game } from '../../game';
import { SLOT_ICONS } from '../kinds';
import { onPicks, picksNow, rowsNow } from '../../patch-picks';
import { moments } from '../moments';
import { gainsAhead } from '../pick-gain';
import { rightSign, slotSigns } from '../slot-waits';
import { overlay, picture } from '../pictures';
import { MORE_TIPS } from '../tip';
import { effectLines, type Does } from '../effect';
import { itemEffects } from '../item-effects';
import './gear.css';
import type { StartScreen } from './screen';
import { hands } from '../../hands';

const line = (paths: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
/** What an empty slot is for. */
const ICONS = Object.fromEntries(Object.entries(SLOT_ICONS).map(([slot, paths]) => [slot, line(paths)])) as Record<WearSlot, string>;
export const FIST = line('<path d="M10 24v-7a3.6 3.6 0 0 1 7-1.5a3.6 3.6 0 0 1 7-1a3.6 3.6 0 0 1 7 1a3.6 3.6 0 0 1 7 2.5v12c0 7-5 11-11 11h-6c-7 0-11-5-11-11v-3a4 4 0 0 1 4-4h9.5a3.8 3.8 0 0 1 0 7.6H18"/><path d="M17 16v6.5M24 15v7.5M31 16v8"/>');
/** Which slot an item is worn in, if any. */
export const slotFor = (item: ItemId): WearSlot | undefined => wearOf(item);

/** What a right click brings back into an empty slot: the last thing in it that they still have. After a weapon for both hands that is the weapon, if the off-hand never held anything of its own. */
export function backIn({ worn, lastWorn, bag }: Game, slot: WearSlot): ItemId | null {
  if (heldIn(worn, slot)) return null;
  const item = lastWorn[slot] ?? heldIn(lastWorn, slot);
  return item && bag[item] && !Object.values(worn).includes(item) ? item : null;
}

/** picked: an item that waits for a slot. Its own one lights up. press: what a press on a full slot does, for screen readers, for all of them or for each.
 * back: what a right click brings back into an empty slot, which shows faintly there.
 * call: a sign over a slot.
 * abilities: with what each slot's ability is up to, for the slots beside the bar. Without a weapon that is your fist. */
export function gearSlots(worn: Worn, press: string | ((slot: WearSlot) => string) = 'Press to take it off', withGear = false, abilities = false, back: (slot: WearSlot) => ItemId | null = () => null, call: { readonly [S in WearSlot]?: string } = {}): string {
  return `<div class="gear ${slotsOf(withGear).includes('offhand') ? 'four' : ''}" role="group" aria-label="What you wear">${slotsOf(withGear).map(slot => {
    // A weapon for both hands takes the off-hand's slot too, which shows that and nothing of its own.
    const item = heldIn(worn, slot), taken = item !== null && !worn[slot], fist = abilities && slot === 'weapon' && !item, wants = !item && slot === 'offhand' && lacksQuiver(worn), does = typeof press === 'string' ? press : press(slot), was = item || fist || wants ? null : back(slot);
    return `<div class="for-${slot}"><button type="button" class="slot ${item || fist ? '' : 'bare'} ${taken ? 'taken' : ''} ${wants ? 'wants' : ''} ${was ? 'was' : ''}" data-at="wear-${slot}" data-wear="${slot}" ${item || fist || wants || was ? `data-tip="${taken ? `both-${item}` : item ?? (wants ? 'no-quiver' : was ? `was-${slot}` : 'fists')}"` : ''} aria-label="${WEAR[slot]}: ${taken ? `taken, because your ${ITEMS[item].name} needs both hands` : item ? `${ITEMS[item].name}. ${does}` : fist ? `Fists. ${does}` : wants ? 'empty. Your bow needs a quiver' : was ? `empty. A right click puts the ${ITEMS[was].name} back on` : 'empty'}">${item ? picture(item, false, true) : fist ? FIST : wants ? picture('wooden_quiver', false, true) : was ? picture(was, false, true) : ICONS[slot]}${abilities ? slotSigns(slot, (!item && !fist) || (item !== null && isQuiver(item))) : ''}${call[slot] ?? ''}</button><span>${WEAR[slot]}</span></div>${abilities && slot === 'weapon' ? rightSign(item) : ''}`;
  }).join('')}</div>`;
}

const say = (use: Extract<Does, { k: 'use' }>['use']) => effectLines([{ does: { k: 'use', use } }]);
for (const [id, { name }] of Object.entries(ITEMS)) if (takesBoth(id as ItemId)) MORE_TIPS.set(`both-${id}`, () => `<div class="tip-text"><h2>Off-hand</h2><p class="kind"><span>${name}</span></p>${say('both')}</div>`);
for (const slot of WEAR_SLOTS) MORE_TIPS.set(`was-${slot}`, () => `<div class="tip-text"><h2>${WEAR[slot]}</h2>${say('empty')}</div>`);
MORE_TIPS.set('no-quiver', () => `<div class="tip-text"><h2>Quiver</h2>${say('quiver')}${say('bench')}</div>`);
const TOOL_ICONS: Record<ToolSlot, string> = {
  axe: line('<path d="M13 43 31 11"/><path d="M25 8c8-4 16 0 18 11-7-3-13-2-18 2Z"/>'),
  pick: line('<path d="M24 11v33"/><path d="M5 20c9-12 29-12 38 0"/>'),
  pail: line('<path d="M9 19h30l-4 24H13Z"/><path d="M10 19c2-17 26-17 28 0"/>'),
  wand: line('<path d="M10 42 29 21"/><path d="m34 5 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>'),
};
const TOOL_NAMES: Record<ToolSlot, string> = { axe: 'Axe', pick: 'Pickaxe', pail: 'Pail', wand: 'Builder’s Wand' }, NO_TOOL: Record<ToolSlot, ItemId> = { axe: 'axe_stone', pick: 'pick_stone', pail: 'pail', wand: 'builders_wand' };
for (const slot of TOOL_SLOTS) MORE_TIPS.set(`no-${slot}`, () => `<div class="tip-text"><h2>${TOOL_NAMES[slot]}</h2>${effectLines(itemEffects(NO_TOOL[slot]).slice(0, 1))}${say('bench')}</div>`);
/** The small slots for tools, left of what you wear. Each shows the best one you have. They work by themselves, only the wand is taken in hand: `building` says that it is, and `call` is a sign over it. */
export const toolSlots = (bag: Readonly<Items>, building: boolean, call: string): string => `<div class="kit" role="group" aria-label="Your tools">${TOOL_SLOTS.map(slot => {
  const item = bestTool(bag, slot);
  const wand = item !== null && slot === 'wand';
  return `<button type="button" class="slot ${item ? '' : 'bare'} ${wand && building ? 'on' : ''} ${wand && call ? 'calls' : ''}" ${wand ? `aria-pressed="${building}"` : ''} data-at="tool-${slot}" data-tool="${slot}" ${wand && building ? '' : `data-tip="${item ?? `no-${slot}`}"`} aria-label="${TOOL_NAMES[slot]}: ${item ? ITEMS[item].name : 'none yet'}">${item ? `${picture(item)}${overlay(item)}` : TOOL_ICONS[slot]}${wand ? `<kbd>B</kbd>${call}` : ''}</button>`;
}).join('')}</div>`;

const PLACES: Record<ToolSlot, [where: string, word: string]> = { axe: ['at a tree', 'Chop'], pick: ['at a rock', 'Mine'], pail: ['by water or a planter', 'Fill or Water'], wand: ['', ''] };
/** What a click on a tool says: people want to take it in hand, but it is used by itself. */
export function toolSays(bag: Readonly<Items>, slot: ToolSlot): string {
  const item = bestTool(bag, slot), [where, word] = PLACES[slot];
  if (!item) return `You don’t have ${slot === 'axe' ? 'an axe' : `a ${TOOL_NAMES[slot]}`.replace(/Pick|Pail/, w => w.toLowerCase())} yet.`;
  return `Your ${ITEMS[item].name} is always ready. Stand ${where} and ${hands.touch ? `tap ${word}` : 'press E'}.`;
}

/** The same places on the Inventory page, while nothing is in them. */
export const bareSlot = (slot: WearSlot) => `<div class="pocket none bare" data-wear="${slot}" aria-label="${WEAR[slot]}: empty">${ICONS[slot]}</div>`;
export const bareTool = (slot: ToolSlot) => `<div class="pocket none bare" data-tip="no-${slot}" aria-label="${TOOL_NAMES[slot]}: none yet">${TOOL_ICONS[slot]}</div>`;

/** What someone was given to wear, said by moments.ts together with whatever came with it. */
const saysOf = (item: ItemId, withGear: boolean): string => itemInfo(item).dash ? 'Now you can dash!' : isQuiver(item) ? 'Bows need a quiver in the off-hand now. Here is yours!' : powerIn(item) ? `${hands.touch ? 'Its round button' : 'Shift'}: ${POWER_INFO[powerIn(item)!].says}.` : energyIn(item) ? `Spirit energy! ${hands.touch ? 'It powers the round buttons of your weapon and your pendant.' : 'It powers right click and Shift.'}` : item === 'fire_pendant' ? `${hands.touch ? 'The Fireball button' : withGear ? 'Shift' : 'Right click or the comma key'} throws a fireball!` : '';
export const gear: StartScreen = ({ game }) => {
  /** The weapon and the offered patches that were last worked out ahead for the patchwork's card. */
  let asked = '';
  const readies = () => {
    const { weapon } = game.worn, news = picksNow(game);
    if (!weapon || !news) return;
    const offers = [...new Set([...(news.pick ? [news.pick] : []), ...rowsNow(game).flatMap(row => row.of.map(({ patch }) => patch))])], wants = [weapon, ...offers].join(' ');
    if (wants === asked) return;
    asked = wants; gainsAhead(weapon, offers, () => asked !== wants);
  };
  onPicks(readies);
  return { news(news) { const m = news as GearNews; if ('found' in m) moments.got(m.found, saysOf(m.found, game.gear)); if ('worn' in m) readies(); } };
};
