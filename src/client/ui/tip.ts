// The one tooltip for items. Anything on the screen with data-tip="<item id>" gets it: point at it, move there with the Tab key, or tap it on a phone.
// What it says is in tips.ts.
import { isItemId, itemInfo, ITEMS, WEAR, type ItemId, type WearSlot } from '../../rules/items';
import { mark } from './kinds';
import { BETWEEN, isPatch, mostOf } from '../../rules/patchwork';
import { sews, statTable, usesOf } from './stats';
import { TIPS, type TipText } from './tips';
import './tip.css';

const BUTTONS: Record<WearSlot, string> = { weapon: 'Left click', offhand: 'Right click', boots: 'Space', pendant: 'Shift' };
const coarse = () => matchMedia('(pointer: coarse)').matches;

/** "Main hand · Left click", or "Charm · 1 pocket". */
export function kindLine(item: ItemId): string {
  const { wear } = itemInfo(item);
  return wear ? `${WEAR[wear]}${coarse() ? '' : ` · ${BUTTONS[wear]}`}` : isPatch(item) && !sews() ? 'Patch' : (drafts()[item] ?? TIPS[item]).is ?? '';
}
/** A patch that someone finds before they have a needle. */
const EARLY = { does: ['It gives your gear power once it is sewn onto magic cloth. Keep it until you have a needle.'] } as const;
/** Tooltips in place of the usual ones, while a draft is tried. Each of `does` is a line in HTML. */
let drafts: () => { readonly [I in ItemId]?: TipText } = () => ({});
export const draftTips = (of: typeof drafts) => { drafts = of; };
/** What a patch does, in a sentence or two, while a draft is tried: with its general text, and on the board before what it does there. */
let about: (item: ItemId) => string | undefined = () => undefined;
export const draftWords = (of: typeof about) => { about = of; };
export const aboutOf = (item: ItemId): string => { const text = sews() && about(item); return text ? `<p class="about">${text}</p>` : ''; };
/** Whether a second one is of no use, because only one fits on the patchwork. */
export const onlyOne = (item: ItemId) => isPatch(item) && mostOf(item) === 1;
/** Everything about an item below its name: what kind it is, what it is for, its numbers next to what you wear, and what people make from it. kind: false where that stands somewhere else already. */
export function tipBody(item: ItemId, kind = true): string {
  const draft = drafts()[item];
  if (draft && sews()) return `${kind ? `<p class="kind"><span>${mark(item)}${draft.is}</span></p>` : ''}${aboutOf(item)}${draft.does.join('')}`;
  if (BETWEEN.on && itemInfo(item).wear) return `${kind ? `<p class="kind"><span>${mark(item)}${kindLine(item)}</span></p>` : ''}<p>${TIPS[item].does[0] ?? ''}</p>${statTable(item)}`;
  const { does: [first, ...others] } = sews() || !isPatch(item) ? TIPS[item] : EARLY, rest = others.filter(text => sews() || !/attached/i.test(text)), uses = usesOf(item), line = (text: string) => `<p>${text}</p>`;
  return `${kind ? `<p class="kind"><span>${mark(item)}${kindLine(item)}</span></p>` : ''}${first ? line(first) : ''}${statTable(item)}${rest.map(line).join('')}${onlyOne(item) ? `<p class="only">Only one fits on ${sews() ? 'your patchwork' : 'the cloth'}.</p>` : ''}${uses ? line(uses) : ''}`;
}
/** The text alone, for a panel that has more to say, such as what a recipe needs. */
export const tipText = (item: ItemId): string => `<div class="tip-text"><h2>${ITEMS[item].name}</h2>${tipBody(item)}</div>`;

/** Tooltips for what isn't an item, by the word in its data-tip. */
export const MORE_TIPS = new Map<string, () => string>();

/** What else to say about an item because of where it is now, such as on the board. Null for nothing. */
export const NOW: ((item: ItemId) => string | null)[] = [];
/** The whole tooltip in place of the usual one, for something that is on the board. Null for the usual one. */
export const INSTEAD: ((item: ItemId) => string | null)[] = [];
const insteadOf = (item: ItemId) => INSTEAD.map(say => say(item)).find(text => text !== null);
const nowText = (item: ItemId) => NOW.map(say => say(item) ?? '').join('');

const GAP = 12, WIDE = 300;
export class Tip {
  private readonly card = document.createElement('div');
  private on: Element | null = null;

  /** within: what it listens to. home: where the card goes. */
  constructor(within: HTMLElement, home = within) {
    this.card.id = 'tip'; this.card.hidden = true; this.card.setAttribute('role', 'tooltip');
    home.append(this.card);
    const over = (e: Event) => { this.show((e.target as Element).closest('[data-tip]')); };
    within.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) over(e); });
    within.addEventListener('focusin', e => { if ((e.target as Element).matches(':focus-visible')) over(e); });
    // A tap shows it until the next one. The press itself may draw everything again, so this waits for that.
    within.addEventListener('click', e => { if ((e as PointerEvent).pointerType === 'mouse') return; const { x, y } = e as PointerEvent; setTimeout(() => { this.show(document.elementFromPoint(x, y)?.closest('[data-tip]') ?? null); }); });
    // Away while something is dragged, and when what it is about has gone.
    addEventListener('pointerdown', () => this.show(null), true);
    document.addEventListener('pointerleave', () => this.show(null));
    new MutationObserver(() => { if (this.on && !this.on.isConnected) this.show(null); }).observe(within, { childList: true, subtree: true });
  }

  private show(on: Element | null) {
    const item = (on as HTMLElement | null)?.dataset.tip;
    if (on === this.on) return;
    this.on = on;
    this.card.hidden = !on || !item || !(MORE_TIPS.has(item) || isItemId(item));
    if (this.card.hidden || !on) return;
    this.card.innerHTML = MORE_TIPS.get(item!)?.() ?? insteadOf(item as ItemId) ?? `${tipText(item as ItemId)}${nowText(item as ItemId)}`;
    const at = on.getBoundingClientRect(), { offsetWidth: wide, offsetHeight: tall } = this.card, keep = (value: number, most: number) => Math.max(8, Math.min(value, most - 8));
    // Beside it. Above it where the screen is narrow, so that a finger doesn't cover it, and above something long.
    const right = at.right + GAP + wide < innerWidth - 8, left = at.left - GAP - wide > 8, beside = !coarse() && at.width < WIDE && (right || left);
    this.card.style.left = `${beside ? (right ? at.right + GAP : at.left - GAP - wide) : keep(at.left + at.width / 2 - wide / 2, innerWidth - wide)}px`;
    this.card.style.top = `${beside ? keep(at.top, innerHeight - tall) : at.top - GAP - tall > 8 ? at.top - GAP - tall : keep(at.bottom + GAP, innerHeight - tall)}px`;
  }
}
