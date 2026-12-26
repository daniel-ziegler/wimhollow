// The one tooltip. Anything on the screen with data-tip="<item id>" gets it, and so does a place on the map with data-place="<name>" and data-line: point at it, move there with the Tab key, or tap it on a phone.
// What it says about items is in tips.ts, and about places in features/map-places.ts.
import { isItemId, itemInfo, ITEMS, WEAR, type ItemId, type WearSlot } from '../../rules/items';
import { TIPS } from './tips';
import './tip.css';

const BUTTONS: Record<WearSlot, string> = { weapon: 'Left click', offhand: 'Right click', boots: 'Space', pendant: 'Shift' };
const coarse = () => matchMedia('(pointer: coarse)').matches;

/** The text alone, for a panel that has more to say, such as what a recipe needs. */
export function tipText(item: ItemId): string {
  const { wear } = itemInfo(item), { is, does = [], wait } = TIPS[item] ?? {}, kind = wear ? `${WEAR[wear]}${coarse() ? '' : ` · ${BUTTONS[wear]}`}` : is;
  return `<div class="tip-text"><h2>${ITEMS[item].name}</h2>${kind || wait ? `<p class="kind"><span>${kind ?? ''}</span>${wait ? `<b>Every ${wait}</b>` : ''}</p>` : ''}${does.map(line => `<p>${line}</p>`).join('')}</div>`;
}

const placeText = ({ place, line }: DOMStringMap) => `<div class="tip-text"><h2>${place}</h2>${line ? `<p>${line}</p>` : ''}</div>`;
const ANY = '[data-tip], [data-place]';

const GAP = 12;
export class Tip {
  private readonly card = document.createElement('div');
  private on: Element | null = null;

  /** within: what it listens to. home: where the card goes. */
  constructor(within: HTMLElement, home = within) {
    this.card.id = 'tip'; this.card.hidden = true; this.card.setAttribute('role', 'tooltip');
    home.append(this.card);
    const over = (e: Event) => { this.show((e.target as Element).closest(ANY)); };
    within.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) over(e); });
    within.addEventListener('focusin', e => { if ((e.target as Element).matches(':focus-visible')) over(e); });
    // A tap shows it until the next one. The press itself may draw everything again, so this waits for that.
    within.addEventListener('click', e => { if ((e as PointerEvent).pointerType === 'mouse') return; const { x, y } = e as PointerEvent; setTimeout(() => { this.show(document.elementFromPoint(x, y)?.closest(ANY) ?? null); }); });
    // Away while something is dragged, and when what it is about has gone.
    addEventListener('pointerdown', () => this.show(null), true);
    document.addEventListener('pointerleave', () => this.show(null));
    new MutationObserver(() => { if (this.on && !this.on.isConnected) this.show(null); }).observe(within, { childList: true, subtree: true });
  }

  private show(on: Element | null) {
    const about = (on as HTMLElement | null)?.dataset, item = about?.tip;
    if (on === this.on) return;
    this.on = on;
    this.card.hidden = !about?.place && (!isItemId(item) || !TIPS[item]);
    if (this.card.hidden || !on) return;
    this.card.innerHTML = about?.place ? placeText(about) : tipText(item as ItemId);
    const at = on.getBoundingClientRect(), { offsetWidth: wide, offsetHeight: tall } = this.card, keep = (value: number, most: number) => Math.max(8, Math.min(value, most - 8));
    // Beside it, or where it is narrow above it, so that a finger doesn't cover it.
    const right = at.right + GAP + wide < innerWidth - 8, left = at.left - GAP - wide > 8, beside = !coarse() && (right || left);
    this.card.style.left = `${beside ? (right ? at.right + GAP : at.left - GAP - wide) : keep(at.left + at.width / 2 - wide / 2, innerWidth - wide)}px`;
    this.card.style.top = `${beside ? keep(at.top, innerHeight - tall) : at.top - GAP - tall > 8 ? at.top - GAP - tall : keep(at.bottom + GAP, innerHeight - tall)}px`;
  }
}
