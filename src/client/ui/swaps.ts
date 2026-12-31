// The row over a slot of what you wear, while the bag is closed: whatever else in the bag goes into that slot, to put on with one click.
// Resting the mouse on the slot or a click brings it up, on a touch screen a tap. Nothing of it shows before that. features/bag.ts says what is in it.
import { ITEMS, type ItemId, type WearSlot } from '../../rules/items';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import './swaps.css';

/** Milliseconds: how long the mouse rests on a slot first, so that nothing opens on its way past, and how long it may be elsewhere before the row goes, longer after a click. */
const RESTS = 180, LEAVES = 300, LEAVES_AFTER_CLICK = 1200;
/** Milliseconds: how long what was chosen stays lit. A second click in that time still lands on the row and not in the world, where it would be a blow. */
const CHOSEN = 350;
/** Pixels between the slots and the row, and between the row and the edge of the screen. */
const GAP = 9, EDGE = 8;

export interface Swapping {
  /** What else could go into this slot. */
  others(slot: WearSlot): readonly ItemId[];
  wear(item: ItemId, slot: WearSlot): void;
  /** Whether a row may be there at all, and whether a mouse that only rests may open one. */
  may(): boolean;
  mayRest(): boolean;
}

export class SwapRow {
  private readonly row = document.createElement('div');
  private slot: WearSlot | null = null;
  /** resting: laid out but not to be seen yet, so that the tooltip already leaves room for it. chosen: on its way out. */
  private state: 'resting' | 'open' | 'chosen' = 'resting';
  private clicked = false;
  private timer = 0;
  /** Runs while the mouse is somewhere else. */
  private leaving = 0;
  private drawn = '';

  constructor(private readonly hud: HTMLElement, private readonly does: Swapping) {
    const { row } = this;
    row.id = 'swaps'; row.hidden = true; row.setAttribute('role', 'group');
    hud.append(row);
    // Before the tooltip hears of it, which asks how high the row is.
    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') this.over(e.target as Element, e.buttons > 0); }, true);
    document.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && this.slot) this.leave(); });
    addEventListener('pointerdown', e => { if (this.slot && this.state !== 'chosen' && !this.has(e.target as Element)) this.close(); }, true);
    row.addEventListener('contextmenu', e => e.preventDefault());
    row.addEventListener('click', e => {
      const button = (e.target as Element).closest<HTMLElement>('[data-swap]');
      if (!button || !this.slot || this.state === 'chosen') return;
      this.state = 'chosen'; button.classList.add('on'); button.blur(); // Space would press it again instead of dashing.
      clearTimeout(this.timer); this.stay();
      this.timer = window.setTimeout(() => this.close(), CHOSEN);
      this.does.wear(button.dataset.swap as ItemId, this.slot);
    });
  }

  get isOpen() { return this.slot !== null && this.state !== 'resting'; }

  /** A click or tap on a slot: opens its row, or closes the one that a click opened. False if there is nothing to choose from. */
  press(slot: WearSlot): boolean {
    if (!this.does.may()) return false;
    if (this.slot === slot && this.isOpen && this.clicked) { this.close(); return true; }
    if (!this.lay(slot)) return false;
    this.open(); this.clicked = true;
    return true;
  }
  close() {
    clearTimeout(this.timer); this.stay();
    this.slot = null; this.clicked = false; this.state = 'resting';
    // Emptied, so that a tooltip of something in it goes too.
    this.row.hidden = true; this.row.innerHTML = this.drawn = '';
  }
  /** The bag, or what they wear, changed. */
  changed() { if (this.slot && this.state !== 'chosen' && !this.lay(this.slot)) this.close(); }
  frame() { if (this.slot && (!this.does.may() || !this.clicked && this.state !== 'chosen' && !this.does.mayRest())) this.close(); }

  private slotAt(on: Element) { return on.closest<HTMLElement>('#worn [data-wear]')?.dataset.wear as WearSlot | undefined; }
  private has(on: Element) { return this.row.contains(on) || (this.slot !== null && this.slotAt(on) === this.slot); }
  private stay() { clearTimeout(this.leaving); this.leaving = 0; }
  private leave() {
    if (this.state === 'resting') this.close();
    else if (this.state === 'open' && !this.leaving) this.leaving = window.setTimeout(() => this.close(), this.clicked ? LEAVES_AFTER_CLICK : LEAVES);
  }
  private over(on: Element, holds: boolean) {
    if (this.slot && this.has(on)) { this.stay(); return; }
    const slot = this.slotAt(on);
    if (slot && !holds && this.state !== 'chosen' && this.does.may() && this.does.mayRest() && this.does.others(slot).length) {
      this.close(); this.lay(slot);
      this.timer = window.setTimeout(() => this.open(), RESTS);
    } else if (this.slot) this.leave();
  }
  private open() { clearTimeout(this.timer); this.stay(); this.state = 'open'; this.row.classList.remove('resting'); }
  /** Draws it and puts it over its slot. */
  private lay(slot: WearSlot): boolean {
    const others = this.does.others(slot), at = this.hud.querySelector(`#worn [data-wear="${slot}"]`)?.getBoundingClientRect();
    if (!others.length || !at) return false;
    const { row } = this, html = others.map(item => `<button type="button" class="slot" data-at="swap-${item}" data-swap="${item}" data-tip="${item}"${rareMark(item)} aria-label="Put on the ${ITEMS[item].name}">${picture(item, false, true)}</button>`).join('');
    if (this.slot !== slot) this.state = 'resting';
    this.slot = slot; row.hidden = false; row.classList.toggle('resting', this.state === 'resting');
    row.setAttribute('aria-label', 'What else you could wear');
    if (html !== this.drawn) row.innerHTML = this.drawn = html;
    const middle = at.left + at.width / 2, wide = row.offsetWidth, left = Math.max(EDGE, Math.min(middle - wide / 2, innerWidth - EDGE - wide));
    // Above everything that is in its way: the bar, the signs of the keys on it, and the tab of the inventory.
    const tops = [...this.hud.querySelectorAll('#worn :is(.gear, .kit, kbd), #hotbar :is(.strap, .unfold)')].map(e => e.getBoundingClientRect()).filter(box => box.height && box.right > left - GAP && box.left < left + wide + GAP).map(box => box.top);
    row.style.left = `${left}px`; row.style.bottom = `${innerHeight - Math.min(at.top, ...tops) + GAP}px`; row.style.setProperty('--at', `${middle - left}px`);
    return true;
  }
}
