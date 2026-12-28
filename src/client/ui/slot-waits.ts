// In worlds with gear: what each slot left of the bar says about its ability, and how long until it is ready again.
// features/abilities.ts works that out for each picture, and gearSlots() in features/gear.ts puts slotSigns() into the slots.
import { linesOf, plainOf } from './effect';
import { rightEffects } from './item-effects';
import { itemInfo, type ItemId, type WearSlot } from '../../rules/items';
import { rightOf } from '../../rules/clicks';
import { SPIRIT } from '../../rules/spirit';
import { picture } from './pictures';
import { rightArt } from './right-art';
import { rightKnown } from './right-known';
import './slot-waits.css';

const mouse = (button: string) => `<svg viewBox="0 0 20 26" aria-hidden="true"><path d="${button}" fill="#f0634a"/><path d="M10 2a7 7 0 0 1 7 7v8a7 7 0 0 1-14 0V9a7 7 0 0 1 7-7ZM10 2v9M3 11h14" fill="none" stroke="#1d1830" stroke-width="2.4"/></svg>`;
const KEYS: Record<WearSlot, string> = { weapon: mouse('M10 2v9H3V9a7 7 0 0 1 7-7Z'), offhand: mouse('M10 2v9h7V9a7 7 0 0 0-7-7Z'), boots: 'Space', pendant: 'Shift' };
/** What lies over the picture of a slot. With the newer kind of gear a main hand has both mouse buttons. An empty slot has no key, because there is nothing to press. */
export const slotSigns = (slot: WearSlot, empty: boolean) => `${SIGNS}${slot === 'weapon' ? `<span class="hand" role="img">${picture('helping_hand', false, true)}</span>` : ''}${empty ? '' : `<kbd aria-hidden="true">${KEYS[slot]}</kbd>`}`;
const LOCK = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#1d1830" stroke-width="5.4"/><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#fff8e4" stroke-width="2.2"/><rect x="4" y="10.5" width="16" height="11.5" rx="2.5" fill="#f3c64f" stroke="#1d1830" stroke-width="2.2"/><path d="M12 14.5v3.5" stroke="#1d1830" stroke-width="2.6" stroke-linecap="round"/></svg>';
const SIGNS = '<i class="wait"></i><b class="left" aria-hidden="true"></b><i class="charges"></i>';
/** Whether there is anything to press the right button for. A shield is held up. */
export const hasRight = (item: ItemId | null): item is ItemId => item !== null && (rightOf(item) !== null || itemInfo(item).shield === true);
/** With the newer kind of gear: the right click of a main hand, a round sign beside its slot. It alone shows the wait, because the left click always works. */
export const rightSign = (item: ItemId | null) => (SPIRIT.on && hasRight(item) ? `<div class="right"><div class="right-click" role="img" data-tip="right-${item}" aria-label="${rightKnown() ? `Right Click: ${linesOf(rightEffects(item)).map(l => plainOf(l.html)).join('. ')}` : 'Locked: needs a pendant'}">${rightArt(item)}${SIGNS}${LOCK}<kbd aria-hidden="true">${KEYS.offhand}</kbd></div></div>` : '');
/** The same picture and wait on the round button for fingers. */
export const buttonSigns = (item: ItemId, slot: 'offhand' | 'pendant') => `${slot === 'offhand' && SPIRIT.on ? rightArt(item) : picture(item, false, true)}${SPIRIT.on ? SIGNS : ''}${slot === 'offhand' && SPIRIT.on ? LOCK : ''}`;

export interface SlotState {
  /** Milliseconds until it is ready, and how long the whole wait is. */
  left: number; every: number;
  /** It is in use right now, such as a raised shield. */ on?: boolean;
  /** A Helping Hand is on it: it helps friends for less damage, or does full damage because nobody is near. */ hand?: 'none' | 'helps' | 'alone';
  /** There isn't enough spirit energy for it. */ short?: boolean;
  /** There is no right click before there is a pendant, whose energy it needs. */ locked?: boolean;
  /** The red dot: raising the shield will taunt. */ taunts?: boolean;
  /** How many are ready, for boots with more than one dash. */ charges?: readonly [ready: number, most: number];
}
/** Milliseconds: from this long on, a wait has a number and a small glow when it is over. Shorter ones are only the end of a swing. */
const LONG = 2000;

export class SlotWaits {
  private readonly shown = new Map<HTMLElement | WearSlot | 'right', { slot: HTMLElement; text: string; waits: boolean }>();
  constructor(private readonly within: HTMLElement) {}

  /** slot: one of them, the sign of the right click, or a button that has the same signs in it. */
  show(slot: HTMLElement | WearSlot | 'right', state: SlotState) {
    let old = this.shown.get(slot);
    // The bag draws the slots again whenever something changes.
    if (!old?.slot.isConnected) {
      const found = typeof slot !== 'string' ? slot : this.within.querySelector<HTMLElement>(slot === 'right' ? '#worn .right-click' : `#worn [data-wear="${slot}"]`);
      if (!found) return;
      this.shown.set(slot, old = { slot: found, text: '', waits: old?.waits ?? false });
    }
    const { on = false, short = false, locked = false, taunts = false, hand = 'none', charges } = state, waits = state.left > 0, long = state.every >= LONG;
    const full = waits ? Math.round((1 - Math.min(1, state.left / state.every)) * 100) / 100 : 1, seconds = waits && long ? Math.ceil(state.left / 1000) : '';
    const text = [full, seconds, on, short, locked, taunts, hand, charges].join();
    if (text !== old.text) {
      old.text = text;
      const { slot: at } = old;
      at.style.setProperty('--full', String(full));
      at.classList.toggle('waiting', waits); at.classList.toggle('up', on); at.classList.toggle('short', short); at.classList.toggle('locked', locked); at.classList.toggle('taunts', taunts); at.classList.toggle('helps', hand !== 'none'); at.classList.toggle('alone', hand === 'alone');
      at.querySelector('.hand')?.setAttribute('aria-label', hand === 'alone' ? 'Helping Hand: no friend near, full damage' : 'Helping Hand: helps friends, less damage');
      at.querySelector('.left')!.textContent = String(seconds);
      at.querySelector('.charges')!.innerHTML = charges && charges[1] > 1 ? Array.from({ length: charges[1] }, (_, i) => `<i class="${i < charges[0] ? 'has' : ''}"></i>`).join('') : '';
    }
    if (old.waits && !waits && long) {
      old.slot.querySelector('.wait')!.animate([{ boxShadow: 'inset 0 0 0 3px #ffdf86, 0 0 10px 3px #ffdf86' }, { boxShadow: 'inset 0 0 0 3px #ffdf8600, 0 0 10px 3px #ffdf8600' }], { duration: 700, easing: 'ease-out' });
    }
    old.waits = waits;
  }
}
