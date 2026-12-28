// The one tooltip for items. Anything on the screen with data-tip="<item id>" gets it: point at it, move there with the Tab key, or tap it on a phone.
// Nobody writes what it says: effects.ts and item-effects.ts have it as data from the rules, and effect.ts turns that into lines. See docs/guide/texts.md.
import { SPIRIT } from '../../rules/spirit';
import { RATE } from './rate';
import { effectLines, priceLine, type Effect, type Price } from './effect';
import { patchEffects } from './effects';
import { isItemId, ITEMS, WEAR, wearOf, type ItemId, type WearSlot } from '../../rules/items';
import { mark } from './kinds';
import { tagsShown } from '../tags-shown';
import { TAG_NAMES } from './tags';
import { drawOf, isPatch, mostOf, PIECES, TAG_IDS, TAGS } from '../../rules/patchwork';
import { classOf } from './item-class';
import { itemEffects, rightEffects, rightPriceOf, shiftOf, withPiece } from './item-effects';
import { plain } from './numbers';
import { rightKnown } from './right-known';
import { pieceNow, sews, statTable, stripOf, usesOf } from './stats';
import { explains, learned, onExplain, WORDS, withWords, wordsIn, wordText, type WordId } from './words';
import { hands } from '../hands';
import './tip.css';

const BUTTONS: Record<WearSlot, string> = { weapon: 'Left click', offhand: 'Right click', boots: 'Space', pendant: 'Shift' };
const coarse = () => hands.touch;

/** "Main hand · Left click", or "Charm · 1 pocket". */
export function kindLine(item: ItemId): string {
  const wear = wearOf(item), button = wear && BUTTONS[wear], tags = sews() && tagsShown() && TAGS[item] ? ` · ${TAGS[item].length === TAG_IDS.length ? 'All Tags' : TAGS[item].map(tag => TAG_NAMES[tag]).join(' and ')}` : '';
  return `${wear ? `${WEAR[wear]}${coarse() || !button ? '' : ` · ${button}`}` : isPatch(item) && !sews() ? 'Patch' : classOf(item)}${tags}${onlyOne(item) && sews() ? ' · Unique' : ''}${sews() && PIECES[item]?.loner ? ' · Loner' : ''}`;
}
/** Everything that a patch does, wherever it lies, and what it costs each time. */
export const patchLines = (item: ItemId): string => { const energy = SPIRIT.on && drawOf(item); return `${effectLines(patchEffects(item, RATE.bends()), { arrows: true })}${energy ? priceLine({ energy, each: 'trigger' }) : ''}`; };
/** A part of a tooltip with a heading of its own, such as the right click. */
const part = (name: string, effects: readonly Effect[], price: Price) => (effects.length ? `<h3 class="part">${name}</h3>${effectLines(effects)}${priceLine(price)}` : '');
/** The right click of a main hand. elements: what each element would do to it too. */
export const rightPart = (item: ItemId, elements: 'all' | 'own' = 'own'): string => part('Right Click', rightEffects(item, pieceNow(item) ?? undefined, elements), withPiece(rightPriceOf(item, elements === 'own' ? pieceNow(item)?.element : null), pieceNow(item), rightPriceOf(item).wait));
/** What Shift does with a pendant. */
export function shiftPart(item: ItemId): string { const shift = SPIRIT.on ? shiftOf(item) : null; return shift ? part(`Shift: ${shift.name}`, shift.effects, withPiece(shift.price, pieceNow(item))) : ''; }
/** The parts below the main one: the right click and Shift. */
export const partsOf = (item: ItemId): string => `${SPIRIT.on && rightKnown() ? rightPart(item) : ''}${shiftPart(item)}`;
/** Everything that something does by itself, from the rules (item-effects.ts). */
export function aboutItem(item: ItemId): string {
  const piece = pieceNow(item) ?? plain(item);
  return `${stripOf(piece)}${statTable(item)}${effectLines(itemEffects(item, piece))}${partsOf(item)}`;
}
/** Whether a second one is of no use, because only one fits on the patchwork. */
export const onlyOne = (item: ItemId) => isPatch(item) && mostOf(item) === 1;
/** Everything about an item below its name: what kind it is, what it is for, its numbers next to what you wear, and what people make from it. kind: false where that stands somewhere else already. */
export function tipBody(item: ItemId, kind = true): string {
  const uses = usesOf(item), line = kind ? `<p class="kind"><span>${mark(item)}<b>${kindLine(item)}</b></span></p>` : '', makes = uses ? `<p class="makes-of">${uses}</p>` : '';
  if (!isPatch(item)) return `${line}${aboutItem(item)}${makes}`;
  // A patch that someone finds before they have a needle only says that it needs one.
  return sews() ? `${line}${PICTURE.of?.(item) ?? ''}${patchLines(item)}${makes}` : `${line}${effectLines([{ does: { k: 'use', use: 'sewable' } }])}${makes}`;
}
/** The text alone, for a panel that has more to say, such as what a recipe needs. */
export const tipText = (item: ItemId): string => `<div class="tip-text"><h2>${ITEMS[item].name}</h2>${tipBody(item)}</div>`;

/** Tooltips for what isn't an item, by the word in its data-tip. */
export const MORE_TIPS = new Map<string, () => string>();
// Every word that is underlined somewhere has one, for where it doesn't stand in a tooltip already.
for (const [id, word] of Object.entries(WORDS)) MORE_TIPS.set(`word-${id}`, () => `<div class="tip-text"><h2>${word.name}</h2>${word.means}</div>`);

/** Draws how a patch works, for beside its text. The patchwork page fills it in. */
export const PICTURE: { of: ((item: ItemId) => string | null) | null } = { of: null };

/** The whole tooltip in place of the usual one, for something that is on the board. Null for the usual one. */
export const INSTEAD: ((item: ItemId) => string | null)[] = [];
const insteadOf = (item: ItemId) => INSTEAD.map(say => say(item)).find(text => text !== null);
/** What else to say about an item because of how it is right now, such as the water in a pail. Null for nothing. */
export const NOW: ((item: ItemId) => string | null)[] = [];
const nowText = (item: ItemId) => NOW.map(say => say(item) ?? '').join('');

/** Something that can be done with what a tooltip is about: a button in it, and a key. */
export interface Deed { text: string; key: string; run(): void }
/** A small bag, on the button. */
const POUCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 8.5C8.5 1.5 15.5 1.5 15.5 8.5" fill="none" stroke="#1d1830" stroke-width="2"/><path d="M4.5 8.5h15l1.5 9.5q0 3-3 3H6q-3 0-3-3Z" fill="#f1c98f" stroke="#1d1830" stroke-width="2" stroke-linejoin="round"/><path d="M4 13.5q8 5 16 0" fill="none" stroke="#8f5a36" stroke-width="1.7" stroke-dasharray="2.2 1.8"/><circle cx="12" cy="15.7" r="1.9" fill="#8fd8c4" stroke="#1d1830" stroke-width="1.3"/></svg>';
const GAP = 12, WIDE = 300;
/** How close it comes to what is sewn on, where it stands right beside it. */
const NEAR = 7;
/** Where the tooltips of the patchwork stand: in place of the gains beside the board, right beside what they are about, or across: over the list for whatever is on the board, and in place of the gains for whatever is in the list. Being tried on /?test=patch-tips. */
export const TIPS: { at: 'panel' | 'near' | 'across' } = { at: 'panel' };
/** How long it takes to fade, in milliseconds, as in tip.css. */
const FADES_MS = 300;
/** How long the mouse has to get from something to a word in its tooltip, over whatever lies between and below, in milliseconds. */
const REACHES_MS = 350;
/** The defined word that this is on, if it is one. */
const wordAt = (target: EventTarget | null) => ((target instanceof Element && target.closest<HTMLElement>('u[data-tip]')?.dataset.tip?.slice('word-'.length)) || null) as WordId | null;
/** The buttons of a page for trying things, which leave what is picked in the game as it is. */
export const isAside = (target: EventTarget | null) => target instanceof Element && target.closest('.feel-side, .panel-try') !== null;
/** Makes a long text smaller, in a small window, until it fits. */
function shrink(text: HTMLElement, fits: () => boolean, by: 'zoom' | 'fontSize' = 'zoom', least = 0.7) {
  for (let size = 0.95; size > least - 0.01 && !fits(); size -= 0.05) text.style[by] = by === 'zoom' ? `${size}` : `${(size * 0.74).toFixed(3)}rem`;
}
/** What stays open because somebody clicked it, so that the mouse can go to a word in its tooltip. of: that, or null. changed: call it when it may be something else, or was drawn again. */
export const PINS = { of: (): HTMLElement | null => null, changed: () => {} };
/** Until when nothing pops up under a mouse that rests, because the page shows something there, and where the mouse was. */
const calm = { until: 0, x: 0, y: 0 };
export function stayCalm(ms: number, { clientX: x, clientY: y }: Pick<MouseEvent, 'clientX' | 'clientY'>) { Object.assign(calm, { until: performance.now() + ms, x, y }); }
/** The squares of a piece on the board, in pixels, or the box of anything else. The box of a piece is larger than its cloth, because its picture is turned and has empty corners. */
function squaresOf(piece: Element): DOMRect[] {
  const cells = (piece as HTMLElement).dataset.cells, svg = (piece as Partial<SVGElement>).ownerSVGElement;
  if (!cells || !svg) return [piece.getBoundingClientRect()];
  const { left, top, width } = svg.getBoundingClientRect(), { x, y, width: all } = svg.viewBox.baseVal, one = width / all;
  return cells.split(' ').map(c => { const [cx, cy] = c.split(',').map(Number) as [number, number]; return new DOMRect(left + (cx * SQUARE - x) * one, top + (cy * SQUARE - y) * one, SQUARE * one, SQUARE * one); });
}
/** How wide a square of the board is in its drawing, as Q in features/patchwork.ts. */
const SQUARE = 64;
const aroundAll = (all: readonly DOMRect[]) => { const left = Math.min(...all.map(r => r.left)), top = Math.min(...all.map(r => r.top)); return new DOMRect(left, top, Math.max(...all.map(r => r.right)) - left, Math.max(...all.map(r => r.bottom)) - top); };
export class Tip {
  private readonly card = document.createElement('div');
  /** What it is about, and the panel around that. */
  private on: HTMLElement | null = null;
  private panel: Element | null = null;
  /** Runs while it only shows for a moment. */
  private timer = 0;
  /** Someone tapped it, so it explains all of its words until it goes away. */
  private tapped = false;
  /** The word that they tapped, if it was one. */
  private tappedWord: WordId | null = null;
  /** The word in it that the mouse points at, or last did. */
  private word: WordId | null = null;
  /** Runs while the mouse may be on its way to a word. */
  private reaching = 0;
  private mouse = { x: 0, y: 0 };
  /** What somebody clicked, see PINS. It stays, whatever the mouse is on. */
  private pin: HTMLElement | null = null;

  /** What can be done with something, for a button at the end of its tooltip. */
  deedOf: (on: HTMLElement) => Deed | null = () => null;

  /** within: what it listens to. home: where the card goes. */
  constructor(private readonly within: HTMLElement, home = within) {
    this.card.id = 'tip'; this.card.hidden = true; this.card.setAttribute('role', 'tooltip');
    home.append(this.card); Tip.all.add(this);
    // On the whole page, because the world lies outside of `within`, and going there has to take it away.
    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) { this.mouse = { x: e.clientX, y: e.clientY }; this.over(e.target, true); } });
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || this.pin || !this.word && !this.reaching) return;
      this.mouse = { x: e.clientX, y: e.clientY };
      if (!this.isNear(GAP + 4)) this.settle();
    });
    within.addEventListener('focusin', e => { if ((e.target as Element).matches(':focus-visible')) this.over(e.target); });
    // A tap shows it until the next one. The press itself may draw everything again, so this waits for that.
    within.addEventListener('click', e => {
      if ((e.target as Element).closest('#tip .tip-do')) { this.act(); return; }
      if (this.card.contains(e.target as Node)) { if (this.pin) return; clearTimeout(this.timer); this.timer = 0; this.card.classList.remove('fades'); this.tapped = !this.tapped; this.tappedWord = this.tapped ? wordAt(e.target) : null; this.fill(); return; }
      // Not for what a press only brought up under the finger, and not over the buttons of a page for trying things.
      if ((e as PointerEvent).pointerType === 'mouse' || !(e.target as Element).closest('[data-tip]') || (e.target as Element).closest('.feel-side')) return; const { x, y } = e as PointerEvent; setTimeout(() => this.over(document.elementFromPoint(x, y)));
    });
    // Where even that isn't enough room, the wheel scrolls it while C is held.
    addEventListener('wheel', e => { if (this.on && explains() && !e.ctrlKey && this.card.classList.contains('long')) { e.preventDefault(); e.stopPropagation(); this.card.scrollTop += e.deltaY; } }, { passive: false, capture: true });
    onExplain(() => { if (this.on) { this.card.classList.remove('fades'); this.fill(); } });
    // Away while something is dragged, and when what it is about has gone.
    addEventListener('pointerdown', e => { if (!this.card.contains(e.target as Node) && !(this.pin && isAside(e.target))) { this.pin = null; this.show(null); } }, true);
    document.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.pin) this.show(null); }); // A finger leaves after each tap.
    new MutationObserver(() => { if (this.on && !this.on.isConnected) this.again(); }).observe(within, { childList: true, subtree: true });
    const others = PINS.changed;
    PINS.changed = () => { others(); this.pins(); };
  }
  /** Something was clicked, let go or drawn again. */
  private pins() {
    const now = PINS.of(), mine = now && this.within.contains(now) ? now : null, was = this.pin;
    this.pin = mine;
    if (mine && was?.dataset.tip === mine.dataset.tip) { this.on = mine; this.fill(); } else if (mine) this.show(mine);
    else if (was) { this.show(null); this.settle(); }
  }

  hide() { this.show(null); }
  private static readonly all = new Set<Tip>();
  /** Takes every card away, for something that is said in its place. */
  static hideAll() { for (const tip of Tip.all) tip.hide(); }
  /** Shows it for a moment, such as when a key takes something in hand. Pointing at it keeps it. */
  peek(on: HTMLElement | null, ms: number) {
    if (!on || this.pin || getComputedStyle(on).visibility === 'hidden') return;
    this.show(on);
    if (this.card.hidden) return;
    const ends = () => {
      this.timer = 0;
      if (this.pointed()) return;
      // Whoever reads what a word means isn't done yet.
      if (explains()) { this.timer = window.setTimeout(ends, 500); return; }
      this.card.classList.add('fades');
      this.timer = window.setTimeout(() => { if (explains()) ends(); else this.show(null); }, FADES_MS);
    };
    this.timer = window.setTimeout(ends, ms);
    this.fill();
  }

  /** Does what the button in it says. Returns whether there was one. */
  act(): boolean {
    const deed = this.on && !this.card.hidden ? this.deedOf(this.on) : null;
    if (!deed) return false;
    this.show(null);
    deed.run();
    return true;
  }
  /** Whether it shows a button with this key right now. */
  offers(key: string): boolean { return !this.card.hidden && this.card.querySelector('.tip-do kbd')?.textContent === key; }
  private pointed() { return !hands.touch && this.on?.matches(':hover') === true; }
  /** Whether the mouse is on the card, or this close to it. Only its words catch the mouse, so that it hides nothing below it. */
  private isNear(slack: number): boolean {
    const { left, right, top, bottom } = this.card.getBoundingClientRect(), { x, y } = this.mouse;
    return !this.card.hidden && x > left - slack && x < right + slack && y > top - slack && y < bottom + slack;
  }
  /** The mouse didn't go to a word, or is done with it: on to whatever it is over now. */
  private settle() {
    clearTimeout(this.reaching); this.reaching = 0; this.word = null;
    this.over(document.elementFromPoint(this.mouse.x, this.mouse.y));
  }
  /** mouse: it only just got there, so it may be on its way to a word. */
  private over(target: EventTarget | null, mouse = false) {
    if (this.pin) {
      // A word stays explained until the mouse is on another one, or off the card.
      const inside = target instanceof Node && this.card.contains(target), id = inside ? wordAt(target) ?? this.word : null;
      if (id && id !== this.word) learned();
      if (id !== this.word) { this.word = id; this.fill(); }
      return;
    }
    if (target instanceof Node && this.card.contains(target)) {
      const id = mouse && wordAt(target);
      if (id && id !== this.word) { clearTimeout(this.reaching); this.reaching = 0; this.word = id; learned(); this.fill(); }
      return;
    }
    if (mouse && this.card.classList.contains('points') && !(target instanceof Node && this.on?.contains(target)) && this.isNear(GAP + 4)) {
      if (!this.word && !this.reaching) this.reaching = window.setTimeout(() => this.settle(), REACHES_MS);
      return;
    }
    if (mouse && performance.now() < calm.until && Math.hypot(this.mouse.x - calm.x, this.mouse.y - calm.y) < 30) { this.show(null); return; }
    const on = target instanceof Element && this.within.contains(target) ? target.closest<HTMLElement>('[data-tip]') : null;
    // The mouse on its way over the world doesn't end a short look.
    if (on ? on !== this.on || this.card.classList.contains('fades') : !this.timer) this.show(on);
    // Pointing at what only showed for a moment keeps it, with its button.
    else if (on && this.timer && this.pointed()) this.show(on);
  }
  /** The bar and the bag draw themselves again whenever something changes, also under a mouse that rests. What stands in the same place now goes on. */
  private again() {
    // Whoever drew it again says so right after that.
    if (this.pin) return;
    const { at } = this.on!.dataset, now = at && this.panel?.isConnected ? this.panel.querySelector<HTMLElement>(`[data-at="${at}"]`) : null;
    if (now?.dataset.tip) { this.on = now; this.fill(); } else this.show(null);
  }
  private show(on: HTMLElement | null) {
    clearTimeout(this.timer); this.timer = 0; clearTimeout(this.reaching); this.reaching = 0;
    this.card.classList.remove('fades');
    this.on = on; this.tapped = false; this.tappedWord = null; this.word = null; this.near = null; this.panel = on?.closest('[id]') ?? null;
    this.fill();
  }
  /** On the patchwork no tooltip ever lies on something that is sewn on. Where it stands instead is TIPS. Returns whether this is there. */
  private docks(on: HTMLElement): boolean {
    const { card } = this, page = coarse() ? null : on.closest('.patchwork'), gains = page?.querySelector('.sum'), board = page?.querySelector('.field')?.getBoundingClientRect();
    card.classList.remove('tight', 'docked', 'long'); card.style.width = card.style.maxWidth = card.style.maxHeight = '';
    this.tells(null);
    if (!page || !gains || !board) return this.docksInBag(on);
    card.classList.add('docked');
    const place = gains.getBoundingClientRect(), inGains = gains.contains(on), beside = place.left >= board.right - 1, free = Math.min(400, board.left - GAP - 8);
    if (TIPS.at === 'near' && !inGains) { this.goesNear(on, page, place); return true; }
    // Over the list, which nobody needs while they look at the board, so that what lights up in the gains can be read too.
    const onList = TIPS.at === 'across' && beside && free >= 230 && on.closest('.field') !== null;
    if (!inGains && !onList) this.tells(page);
    // Below the board it can't move up, and what it is about in the gains stays free.
    const around = on.getBoundingClientRect(), first = beside ? 8 : Math.max(8, board.bottom + 4), column = gains.firstElementChild?.getBoundingClientRect().width || place.width, wide = onList ? free : Math.min(inGains ? place.width : column, 440);
    // In a narrow window the gains are further down, maybe out of sight. There it stands right below the board, or below the list for what is in that.
    const begins = beside ? place.top : Math.min(place.top, (on.closest('.tray') ?? page.querySelector('.told') ?? gains).getBoundingClientRect().bottom + 4);
    // It grows downward from where it always begins, and moves up only if even smaller words don't fit there.
    const { tall } = (!inGains && this.sizes(wide, innerHeight - 8 - Math.max(first, begins), true)) || this.sizes(wide, innerHeight - 8 - first)!;
    const top = !inGains ? begins : around.bottom + GAP + tall <= innerHeight - 8 || around.top - GAP - tall < first ? around.bottom + GAP : around.top - GAP - tall;
    card.style.left = `${onList ? board.left - GAP - free : place.left}px`; card.style.top = `${Math.max(first, Math.min(top, innerHeight - 8 - tall))}px`;
    if (this.told) this.fadesBelow(gains);
    return true;
  }
  /** The bag has such a place too, beside its pockets, for all that can be moved while it is open: no pocket is ever covered. */
  private docksInBag(on: HTMLElement): boolean {
    const { card } = this, place = coarse() || !on.closest('#bag .pane, #hotbar, #worn') ? undefined : document.querySelector('#bag [data-tips]')?.getBoundingClientRect();
    if (!place?.width) return false;
    card.style.width = card.style.maxWidth = `${place.width}px`; card.style.left = `${place.left}px`;
    const room = innerHeight - 8 - place.top, fits = () => card.offsetHeight <= room, text = card.querySelector<HTMLElement>('.tip-text');
    if (!fits()) card.classList.add('tight');
    if (text && !fits()) shrink(text, fits);
    card.style.top = `${Math.max(8, Math.min(place.top, innerHeight - 8 - card.offsetHeight))}px`;
    return true;
  }
  /** The page whose gains make way for it. */
  private told: Element | null = null;
  /** Only the columns that it stands in make way, so that in a wide window the bonuses stay in view beside it. */
  private fadesBelow(gains: Element) {
    const { left, right } = this.card.getBoundingClientRect();
    for (const part of gains.children) { const r = part.getBoundingClientRect(); part.classList.toggle('covered', r.left < right && r.right > left); }
  }
  private tells(page: Element | null) { if (this.told !== page) this.told?.classList.remove('tells'); page?.classList.add('tells'); this.told = page; }
  /** Makes it this wide and no higher than `room`: smaller first, and at last it scrolls. What words mean stands below the text, in the same card, and there is always room for the longest of them, so that the text stays where it is while someone points at one.
   * tall: its height, with that room. all: how high it is with every word explained. */
  private sizes(wide: number, room: number): { tall: number; all: number };
  /** easily: only if it doesn't have to be much smaller for that. Null otherwise. */
  private sizes(wide: number, room: number, easily: true): { tall: number; all: number } | null;
  private sizes(wide: number, room: number, easily = false): { tall: number; all: number } | null {
    const { card } = this, text = card.querySelector<HTMLElement>('.tip-text'), shown = card.querySelector<HTMLElement>('dl.words, p.words'), high = () => card.offsetHeight;
    card.classList.remove('tight', 'long'); card.style.maxHeight = ''; if (text) text.style.zoom = ''; if (shown) shown.style.fontSize = '';
    card.style.width = card.style.maxWidth = `${wide}px`;
    const words = document.createElement('dl'), means = this.words.map(id => { const div = document.createElement('div'); div.innerHTML = wordText(id); return div; });
    words.className = 'words'; words.append(...means);
    if (shown) shown.replaceWith(words); else if (means.length) text?.after(words);
    const longest = means.reduce<HTMLElement | null>((a, b) => (!a || b.offsetHeight > a.offsetHeight ? b : a), null);
    if (longest) words.replaceChildren(longest);
    if (high() > room) card.classList.add('tight');
    if (easily && high() > room) return null;
    if (text && high() > room) shrink(text, () => high() <= room);
    const least = high();
    if (longest) words.replaceChildren(...means);
    const all = high();
    if (shown) words.replaceWith(shown); else words.remove();
    if (shown && high() > room) shrink(shown, () => high() <= room, 'fontSize', 0.85);
    if (easily && high() > room) return null;
    if (text && high() > room) shrink(text, () => high() <= room);
    if (shown && high() > room) shrink(shown, () => high() <= room, 'fontSize');
    if (high() > room) { card.classList.add('long'); card.style.maxHeight = `${room}px`; }
    return { tall: Math.max(least, high()), all };
  }
  /** As close to what it is about as it gets, without lying on that or on anything else that is sewn on. */
  private goesNear(on: HTMLElement, page: Element, gains: DOMRect) {
    const { card } = this, mine = squaresOf(on), own = aroundAll(mine), list = page.querySelector('.tray')!.getBoundingClientRect(), inList = list.left <= own.left && list.right >= own.right, lies = [own.left, own.top, own.width, own.height].map(Math.round).join();
    const sewn = [...page.querySelectorAll('.field .piece[data-piece]')].filter(p => p !== on).flatMap(squaresOf), taken = [...mine, ...sewn, ...(inList ? [list] : [])];
    const over = (r: DOMRect, x: number, y: number, w: number, h: number) => x < r.right && x + w > r.left && y < r.bottom && y + h > r.top, covers = (x: number, y: number, w: number, h: number) => y + h > innerHeight - 8 || taken.some(r => over(r, x, y, w, h));
    // While someone reads it, it stays where it is, as long as all of it has room there.
    const was = this.near?.lies === lies ? this.near : null;
    if (was) { const { tall } = this.sizes(was.wide, innerHeight - 16); if (this.word || !covers(was.x, was.y, was.wide, tall)) { this.sizes(was.wide, innerHeight - 8 - was.y); return; } }
    let best = { far: Infinity, x: 8, y: 8, wide: WIDE };
    for (const wide of [300, 360, 260]) {
      // Measuring takes a moment, so the other widths are only tried where this one stands far away.
      if (best.far < 45) break;
      const { tall, all } = this.sizes(wide, innerHeight - 16), mostX = innerWidth - 8 - wide, mostY = innerHeight - 8 - tall;
      const xs = new Set([8, mostX, own.left + own.width / 2 - wide / 2, ...taken.flatMap(r => [r.left - NEAR - wide, r.right + NEAR, r.left, r.right - wide])].map(x => Math.round(Math.max(8, Math.min(x, mostX)))));
      const ys = new Set([8, mostY, own.top + own.height / 2 - tall / 2, ...taken.flatMap(r => [r.top - NEAR - tall, r.bottom + NEAR, r.top, r.bottom - tall])].map(y => Math.round(Math.max(8, Math.min(y, mostY)))));
      for (const x of xs) for (const y of ys) {
        const gap = Math.hypot(Math.max(0, own.left - x - wide, x - own.right), Math.max(0, own.top - y - tall, y - own.bottom));
        // Of two that are as close, the one that leaves the list and the gains free, and then the one that stands more beside it.
        const far = gap + (over(list, x, y, wide, tall) ? 40 : 0) + (over(gains, x, y, wide, tall) ? 25 : 0) + Math.hypot(x + wide / 2 - own.left - own.width / 2, y + tall / 2 - own.top - own.height / 2) * 0.05;
        // A little farther is fine if every word then has room below it.
        if (far < best.far && !covers(x, y, wide, tall)) { const much = far + (all > tall && covers(x, y, wide, all) ? 30 : 0); if (much < best.far) best = { far: much, x, y, wide }; }
      }
    }
    if (best.far === Infinity) best = { far: 0, x: gains.left, y: gains.top, wide: Math.min(gains.width, 440) };
    this.near = { ...best, lies };
    this.sizes(best.wide, innerHeight - 8 - best.y); card.style.left = `${best.x}px`; card.style.top = `${best.y}px`;
  }
  private near: { x: number; y: number; wide: number; lies: string } | null = null;
  /** The words that it can explain. */
  private words: WordId[] = [];
  private fill() {
    const { on } = this, item = on?.dataset.tip;
    this.card.hidden = !on || !item || !(MORE_TIPS.has(item) || isItemId(item));
    if (this.card.hidden || !on) { this.tells(null); return; }
    this.card.classList.toggle('small', on.closest('#hotbar, #worn') !== null);
    const text = MORE_TIPS.get(item!)?.() ?? insteadOf(item as ItemId) ?? `${tipText(item as ItemId)}${nowText(item as ItemId)}`;
    this.words = item!.startsWith('word-') ? [] : wordsIn(text);
    this.card.classList.toggle('pinned', this.pin !== null);
    this.card.innerHTML = item!.startsWith('word-') ? text : withWords(text, this.tapped || (this.word ?? false), this.tappedWord);
    // Not in a short look, where a word would catch a blow.
    this.card.classList.toggle('points', !this.timer && !coarse() && this.card.querySelector('u[data-tip]') !== null);
    // What only holds for this one, such as how many of a patch are free.
    if (on.dataset.note) this.card.querySelector('.tip-text')?.insertAdjacentHTML('beforeend', `<p class="only">${on.dataset.note}</p>`);
    // Not in a short look that a key brought up, where a blow could land on it.
    const deed = this.timer && !coarse() && !this.pointed() ? null : this.deedOf(on);
    if (deed) this.card.insertAdjacentHTML('beforeend', `<button type="button" class="tip-do" tabindex="-1">${POUCH}<span>${deed.text}</span><kbd>${deed.key}</kbd></button>`);
    if (this.docks(on)) return;
    const at = on.getBoundingClientRect(), { offsetWidth: wide, offsetHeight: tall } = this.card, keep = (value: number, most: number) => Math.max(8, Math.min(value, most - 8));
    // Beside it. Above it in the bar, where it would cover the other slots, where the screen is narrow, so that a finger doesn't cover it, and above something long.
    // On the pages for trying things it goes beside the whole side, so that the other pictures there stay free.
    const side = coarse() ? null : on.closest('.feel-side')?.getBoundingClientRect();
    if (side) { this.card.style.left = `${side.left - GAP - wide > 8 ? side.left - GAP - wide : keep(side.right + GAP, innerWidth - wide)}px`; this.card.style.top = `${keep(at.top, innerHeight - tall)}px`; return; }
    const left = at.left - GAP - wide > 8, right = at.right + GAP + wide < innerWidth - 8, beside = !coarse() && !on.closest('#hotbar, #worn, #patch-plan') && at.width < WIDE && (right || left);
    this.card.style.left = `${beside ? (right ? at.right + GAP : at.left - GAP - wide) : keep(at.left + at.width / 2 - wide / 2, innerWidth - wide)}px`;
    this.card.style.top = `${beside ? keep(at.top, innerHeight - tall) : at.top - GAP - tall > 8 ? at.top - GAP - tall : keep(at.bottom + GAP, innerHeight - tall)}px`;
  }
}
