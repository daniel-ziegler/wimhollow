// The one tooltip for items. Anything on the screen with data-tip="<item id>" gets it: point at it, move there with the Tab key, or tap it on a phone.
// Nobody writes what it says: effects.ts and item-effects.ts have it as data from the rules, and effect.ts turns that into lines. See docs/guide/texts.md.
import { touchLines } from './touch-text';
import { TOUCH } from '../../rules/patch-touch';
import { likeLine } from './like-text';
import { hands } from '../hands';
import type { Cell } from '../../rules/patchwork';
import { picks } from './features/patchwork-cloth';
import { SPIRIT } from '../../rules/spirit';
import { RATE } from './rate';
import { buttonPart, effectLines, priceLine, WHENS, type Effect, type Price } from './effect';
import { patchEffects } from './effects';
import { VERSION_NAMES, versionOf } from '../../rules/dishes';
import { energyIn, isItemId, ITEMS, WEAR, wearOf, type ItemId, type WearSlot } from '../../rules/items';
import { mark } from './kinds';
import { tagsShown } from '../tags-shown';
import { TAG_NAMES } from './tags';
import { drawOf, FIELD, isPatch, mostOf, PIECES, TAG_IDS, TAGS } from '../../rules/patchwork';
import { classOf } from './item-class';
import { besidesOf, itemEffects, rightEffects, rightPriceOf, shiftOf, withPiece } from './item-effects';
import { plain } from './numbers';
import type { SlotBuild } from '../../rules/features/build';
import { rightKnown } from './right-known';
import { picture } from './pictures';
import { pieceNow, sews, statTable, stripOf, thanOf, usesOf } from './stats';
import { explains, learned, onExplain, WORDS, withWords, wordsIn, wordText, type WordId } from './words';
import { abilityLine, briefCard, briefOf, isWhole, moreLine, onWhole } from './brief';
import { rareMark, rareWords } from './rare-look';
import './tip.css';

const BUTTONS: Record<WearSlot, string> = { weapon: 'Left click', offhand: 'Right click', boots: 'Space', pendant: 'Shift' };
const coarse = () => hands.touch;

/** "Main hand · Left click", or "Charm · 1 pocket". */
export function kindLine(item: ItemId): string {
  const wear = wearOf(item), button = wear && BUTTONS[wear], tags = sews() && tagsShown() && !TOUCH.on && TAGS[item] ? ` · ${TAGS[item].length === TAG_IDS.length ? 'All Tags' : TAGS[item].map(tag => TAG_NAMES[tag]).join(' and ')}` : '';
  return `${wear ? `${WEAR[wear]}${coarse() || !button || wear === 'weapon' || wear === 'pendant' && energyIn(item) ? '' : ` · ${button}`}` : isPatch(item) && !sews() ? 'Patch' : classOf(item)}${tags}${onlyOne(item) && sews() ? ' · Unique' : ''}${sews() && PIECES[item]?.loner ? ' · Loner' : ''}`;
}
/** The same for a card: how rare it is stands on a label in its color (rare-look.ts). */
export const kindHtml = (item: ItemId): string => { const word = rareWords(item); return word ? `<span class="rare-word"${rareMark(item)}>${mark(item)}${word}</span>` : kindLine(item); };
/** Everything that a patch does, wherever it lies, and what it costs each time. */
export const patchLines = (item: ItemId): string => { const touching = touchLines(item); if (touching) return touching; const energy = SPIRIT.on && drawOf(item); return `${energy ? priceLine({ energy, each: 'trigger' }) : ''}${effectLines(patchEffects(item, RATE.bends()), { arrows: true })}${abilityLine(item)}${likeLine(item)}`; };
/** A part of a tooltip with a heading of its own, such as the right click. */
const part = (name: string, effects: readonly Effect[], price: Price) => (effects.length ? buttonPart(name, effects, price) : '');
/** The right click of a main hand. elements: what each element would do to it too. */
export const rightPart = (item: ItemId, elements: 'all' | 'own' = 'own'): string => part(WHENS.right, ownsOf(rightEffects(item, pieceNow(item) ?? undefined, elements), pieceNow(item)?.elements, elements), withPiece(rightPriceOf(item, elements === 'own' ? pieceNow(item)?.element : null), pieceNow(item), rightPriceOf(item).wait));
/** What Shift does with a pendant. */
export function shiftPart(item: ItemId): string { const shift = SPIRIT.on ? shiftOf(item, pieceNow(item) ?? undefined) : null; return shift ? part(`Shift: ${shift.name}`, shift.effects, withPiece(shift.price, pieceNow(item))) : ''; }
/** The parts below the main one: the right click and Shift. */
export const partsOf = (item: ItemId): string => `${SPIRIT.on && rightKnown() ? rightPart(item) : ''}${shiftPart(item)}`;
/** Everything that something does by itself, from the rules (item-effects.ts). */
export function aboutItem(item: ItemId): string {
  const piece = pieceNow(item) ?? plain(item);
  return wearOf(item) === 'weapon' ? weaponText(item, piece, statTable(item, 'always'), statTable(item, 'click')) : `${statTable(item)}${effectLines(itemEffects(item, piece))}${partsOf(item)}`;
}
/** What a weapon has already needs no "With Life" in front. */
const ownsOf = (all: readonly Effect[], elements: readonly string[] = [], which = 'own'): Effect[] => all.map(e => { if (which !== 'own' || !e.with || !elements.includes(e.with)) return e; const { with: _, ...rest } = e; return rest; });
/** A weapon, in the order of docs/guide/texts.md: what it always gives, then each click with all that is about it. always, click: the numbers of the two. more: what patches do to it. */
export function weaponText(item: ItemId, piece: SlotBuild, always: string, click: string, more = ''): string {
  const all = ownsOf(itemEffects(item, piece), piece.elements), gives = all.filter(isAlways), garden = besidesOf(item);
  return `${always}${effectLines(gives)}${buttonPart(LEFT(), all.filter(e => !isAlways(e)), {}, `${stripOf(piece)}${click}`)}${more}${partsOf(item)}${garden.length ? `<h3 class="part">${WHENS.harvest}</h3>${effectLines(garden.map(({ when: _, ...e }) => e))}` : ''}`;
}
const LEFT = () => hands.touch ? 'Attack' : 'Left Click', isAlways = ({ does }: Effect) => does.k === 'elements' || does.k === 'stat' && does.stat === 'imbued';
/** Whether a second one is of no use, because only one fits on the patchwork. */
export const onlyOne = (item: ItemId) => isPatch(item) && mostOf(item) === 1;
/** Everything about an item below its name: what kind it is, what it is for, its numbers next to what you wear, and what people make from it. kind: false where that stands somewhere else already. */
export function tipBody(item: ItemId, kind = true): string {
  const uses = usesOf(item), line = kind ? `<p class="kind"><span>${rareWords(item) ? kindHtml(item) : `${mark(item)}<b>${kindLine(item)}</b>`}</span>${thanOf(item)}</p>` : thanOf(item) && `<p class="kind">${thanOf(item)}</p>`, makes = uses ? `<p class="makes-of">${uses}</p>` : '';
  if (!isPatch(item)) return `${line}${aboutItem(item)}${makes}`;
  // A patch that someone finds before they have a needle only says that it needs one.
  return sews() ? `${line}${PICTURE.of?.(item) ?? ''}${patchLines(item)}${makes}` : `${line}${effectLines([{ does: { k: 'use', use: 'sewable' } }])}${makes}`;
}
/** The same in the version that this person has open, with the line that opens the other one. Something short has only one. more: what else holds right now. */
export function bodyNow(item: ItemId, kind = true, more = ''): { html: string; short: boolean; line: string } {
  const all = tipBody(item, kind), short = briefOf(item, all);
  if (short === null || isWhole()) return { html: `${all}${more}`, short: false, line: short === null ? '' : moreLine() };
  return { html: `${/^<p class="kind">[\s\S]*?<\/p>/.exec(all)?.[0] ?? ''}${short}${more}`, short: true, line: moreLine() };
}
/** Its name, where how well a dish came out is the first thing to see. */
export function titleOf(item: ItemId): string {
  const version = versionOf(item), { name } = ITEMS[item], word = VERSION_NAMES[version];
  return version !== 'plain' && name.startsWith(word) ? `<span class="quality ${version}">${word}</span> ${name.slice(word.length + 1)}` : name;
}
/** The text alone, for a panel that has more to say, such as what a recipe needs. */
export const tipText = (item: ItemId): string => `<div class="tip-text"><h2>${titleOf(item)}</h2>${tipBody(item)}</div>`;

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
export const nowText = (item: ItemId) => NOW.map(say => say(item) ?? '').join('');

/** Something that can be done with what a tooltip is about: a button in it, and a key. */
export interface Deed { text: string; key: string; run(): void }
/** A small bag, on the button. */
const POUCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 8.5C8.5 1.5 15.5 1.5 15.5 8.5" fill="none" stroke="#1d1830" stroke-width="2"/><path d="M4.5 8.5h15l1.5 9.5q0 3-3 3H6q-3 0-3-3Z" fill="#f1c98f" stroke="#1d1830" stroke-width="2" stroke-linejoin="round"/><path d="M4 13.5q8 5 16 0" fill="none" stroke="#8f5a36" stroke-width="1.7" stroke-dasharray="2.2 1.8"/><circle cx="12" cy="15.7" r="1.9" fill="#8fd8c4" stroke="#1d1830" stroke-width="1.3"/></svg>';
const GAP = 12, WIDE = 300;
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
/** Where the tooltip of a patch in the list beside the board stands: with those of the board, tied by a thread, or right beside the patch, whatever it covers there. Tried at /?test=patch-tips. */
export const LIST_TIPS = { near: false };
const isNearList = (on: Element) => LIST_TIPS.near && !coarse() && on.closest('.patchwork .tray') !== null;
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

  /** What the finger went down on. What only slides under it afterwards gets no card. */
  private pressed: string | undefined;

  /** What can be done with something, for a button at the end of its tooltip. */
  deedOf: (on: HTMLElement) => Deed | null = () => null;
  /** What needs none, because the page itself says all of it. */
  quiet: (on: HTMLElement) => boolean = () => false;

  /** within: what it listens to. home: where the card goes. */
  constructor(private readonly within: HTMLElement, home = within) {
    this.card.id = 'tip'; this.card.hidden = true; this.card.setAttribute('role', 'tooltip');
    // Above everything on the page, also the bar of the lab, which stands outside of the hud, so that nothing ever covers its name.
    this.card.popover = 'manual'; home.append(this.card); Tip.all.add(this);
    // On the whole page, because the world lies outside of `within`, and going there has to take it away.
    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) { this.mouse = { x: e.clientX, y: e.clientY }; this.over(e.target, true); } });
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || this.pin || !this.word && !this.reaching) return;
      this.mouse = { x: e.clientX, y: e.clientY };
      if (!this.isNear(GAP + 4)) this.settle();
    });
    // Only whoever goes through the page with Tab. After a click and then any key, a slot that is drawn again counts as visibly focused too, and its card then stood there until the mouse was on something else.
    let tabs = false;
    addEventListener('keydown', e => { tabs = e.key === 'Tab'; }, true);
    within.addEventListener('focusin', e => { if (tabs && (e.target as Element).matches(':focus-visible')) this.over(e.target); });
    // A tap shows it until the next one. The press itself may draw everything again, so this waits for that.
    within.addEventListener('click', e => {
      if ((e.target as Element).closest('#tip .tip-do')) { this.act(); return; }
      if (this.card.contains(e.target as Node)) { if (this.pin) return; clearTimeout(this.timer); this.timer = 0; this.card.classList.remove('fades'); this.tapped = !this.tapped; this.tappedWord = this.tapped ? wordAt(e.target) : null; this.fill(); return; }
      // Not for what a press only brought up under the finger, and not over the buttons of a page for trying things.
      const about = this.pressed;
      if ((e as PointerEvent).pointerType === 'mouse' || about === undefined || (e.target as Element).closest('.feel-side')) return;
      const { x, y } = e as PointerEvent;
      setTimeout(() => { const on = document.elementFromPoint(x, y); if (on?.closest<HTMLElement>('[data-tip]')?.dataset.tip === about) this.over(on); });
    });
    // Where even that isn't enough room, the wheel scrolls it while Ctrl is held.
    addEventListener('wheel', e => { if (this.on && explains() && this.card.classList.contains('long')) { e.preventDefault(); e.stopPropagation(); this.card.scrollTop += e.deltaY; } }, { passive: false, capture: true });
    onWhole(() => { if (this.on) { clearTimeout(this.timer); this.timer = 0; this.card.classList.remove('fades'); this.fill(); } });
    onExplain(() => { if (this.stays && !explains()) { this.stays = false; this.settle(); return; } if (this.on) { this.card.classList.remove('fades'); this.fill(); } });
    // Away while something is dragged, and when what it is about has gone.
    addEventListener('pointerdown', e => { this.pressed = (e.target as Element).closest?.<HTMLElement>('[data-tip]')?.dataset.tip; if (!this.card.contains(e.target as Node) && !(this.pin && isAside(e.target))) { this.pin = null; this.show(null); } }, true);
    document.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.pin) this.show(null); }); // A finger leaves after each tap.
    // The menu that Escape opens would lie below it.
    addEventListener('keydown', e => { if (e.key === 'Escape' && !this.pin) this.show(null); });
    new MutationObserver(() => { if (this.on && !this.on.isConnected) this.again(); }).observe(within, { childList: true, subtree: true });
    const others = PINS.changed;
    PINS.changed = () => { others(); this.pins(); };
  }
  /** Something was clicked, let go or drawn again. */
  private pins() {
    // Beside the list it would lie on the board, where the patch in hand goes.
    const now = PINS.of(), mine = now && this.within.contains(now) && !isNearList(now) ? now : null, was = this.pin;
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
    clearTimeout(this.reaching); this.reaching = 0;
    const inside = this.word !== null; this.word = null;
    this.over(document.elementFromPoint(this.mouse.x, this.mouse.y), false, inside);
  }
  /** It would have gone, but Control is held. */
  private stays = false;
  /** mouse: it only just got there, so it may be on its way to a word. inside: it was on one until now. */
  private over(target: EventTarget | null, mouse = false, inside = false) {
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
    const at = target instanceof Element && this.within.contains(target) ? target.closest<HTMLElement>('[data-tip]') : null, on = at && this.quiet(at) ? null : at;
    // While Control is held the tooltip stays until the mouse is on something else that has one. That way it gets to the words of one that stands further away.
    if (!on && !at && this.on?.isConnected && explains() && !hands.touch) { if (!this.stays || inside) { this.stays = true; this.fill(); } return; }
    this.stays = false;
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
    this.on = on; this.tapped = false; this.tappedWord = null; this.word = null; this.panel = on?.closest('[id]') ?? null;
    this.fill();
  }
  /** On the patchwork no tooltip ever lies on something that is sewn on: it stands in place of the gains beside the board, and leaves the numbers at their top free (strength-card.ts) where it can. A thread leads to it from what it is about. Returns whether this is there. */
  private docks(on: HTMLElement): boolean {
    const { card } = this, page = coarse() ? null : on.closest('.patchwork'), gains = page?.querySelector('.sum'), board = page?.querySelector('.field')?.getBoundingClientRect();
    card.classList.remove('tight', 'docked', 'long', 'in-place'); card.style.width = card.style.maxWidth = card.style.maxHeight = '';
    this.tells(null);
    if (isNearList(on)) return false;
    if (!page || !gains || !board) return this.docksInBag(on);
    card.classList.add('docked');
    const place = gains.getBoundingClientRect(), inGains = gains.contains(on), beside = place.left >= board.right - 1;
    if (!inGains) this.tells(page);
    // Below the board it can't move up, and what it is about in the gains stays free.
    const around = on.getBoundingClientRect(), first = beside ? 8 : Math.max(8, board.bottom + 4), wide = Math.min(place.width, 440);
    // In a narrow window the gains are further down, maybe out of sight. There it stands right below the board, or below the list for what is in that.
    const begins = beside ? place.top : Math.min(place.top, (on.closest('.tray') ?? page.querySelector('.told') ?? gains).getBoundingClientRect().bottom + 4);
    // It grows downward from where it always begins, and moves up only if even smaller words don't fit there.
    const free = beside && !inGains ? this.belowNumbers(page, place, wide) : null;
    page.classList.toggle('counts', free !== null);
    const { tall } = free ?? ((!inGains && this.sizes(wide, innerHeight - 8 - Math.max(first, begins), true)) || this.sizes(wide, innerHeight - 8 - first)!);
    const top = free ? free.top : !inGains ? begins : around.bottom + GAP + tall <= innerHeight - 8 || around.top - GAP - tall < first ? around.bottom + GAP : around.top - GAP - tall;
    // Below the board it goes along sideways, so that it stands under what it is about.
    const under = beside || inGains ? place.left : Math.max(place.left, Math.min(around.left + around.width / 2 - wide / 2, place.right - wide));
    card.style.left = `${under}px`; card.style.top = `${Math.max(first, Math.min(top, innerHeight - 8 - tall))}px`;
    if (!inGains) this.ties(on, page);
    return true;
  }
  /** Right below the numbers at the top of the gains, so that they stay in sight. Null where there is no room for it, as in a small window with the list above them. */
  private belowNumbers(page: Element, place: DOMRect, wide: number): { tall: number; top: number } | null {
    const numbers = page.querySelector('.sum .strength')?.getBoundingClientRect();
    if (!numbers || numbers.bottom <= place.top) return null;
    const top = numbers.bottom + GAP / 2, fits = this.sizes(wide, innerHeight - 8 - top, true);
    return fits && { tall: fits.tall, top };
  }
  /** The bag has such a place too, beside its pockets, for all that can be moved while it is open: no pocket is ever covered. */
  private docksInBag(on: HTMLElement): boolean {
    const { card } = this, place = coarse() || !on.closest('#bag .pane, #hotbar, #worn') || on.closest('.telling') ? undefined : document.querySelector('#bag :is([data-tips], .telling):not([hidden])')?.getBoundingClientRect();
    if (!place?.width) return false;
    card.classList.add('in-place');
    card.style.width = card.style.maxWidth = `${place.width}px`; card.style.left = `${place.left}px`;
    const room = innerHeight - 8 - place.top, fits = () => card.offsetHeight <= room, text = card.querySelector<HTMLElement>('.tip-text');
    if (!fits()) card.classList.add('tight');
    if (text && !fits()) shrink(text, fits);
    this.fits(innerHeight - 16);
    card.style.top = `${Math.max(8, Math.min(place.top, innerHeight - 8 - card.offsetHeight))}px`;
    return true;
  }
  /** No higher than this, wherever it stands: its words get smaller, and at last it scrolls below its name. */
  private fits(room: number) {
    const { card } = this, text = card.querySelector<HTMLElement>('.tip-text'), fit = () => card.offsetHeight <= room;
    if (fit()) return;
    if (!card.classList.contains('small')) card.classList.add('tight');
    if (text && !text.style.zoom && !fit()) shrink(text, fit);
    if (!fit()) { card.classList.add('long'); card.style.maxHeight = `${room}px`; }
  }
  /** The page whose gains make way for it. */
  private told: Element | null = null;
  private asks(on: Element | null) { this.lit?.classList.remove('asked'); this.lit?.closest('.cloths')?.classList.remove('tells-one'); on?.classList.add('asked'); on?.closest('.cloths')?.classList.add('tells-one'); this.lit = on; }
  private tells(page: Element | null) { if (this.told !== page) this.told?.classList.remove('tells', 'counts'); page?.classList.add('tells'); this.told = page; if (!page) { this.asks(null); this.thread.remove(); this.ring.remove(); } }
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
  /** What it is about, lit up in the color of the card, and the thread from there. */
  private lit: Element | null = null;
  private readonly thread = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private readonly ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  /** What the ring shows, so that its dashes run on and don't begin anew each time. */
  private ringed = '';
  /** Marks what it is about, and leads a thread from there to the card. Both lie on top of all that is sewn on and never catch the mouse (patchwork.css), the thread above the ring. */
  private ties(on: HTMLElement, page: Element) {
    if (this.lit !== on) this.asks(on);
    const field = page.querySelector('.field')!, { left, top } = field.getBoundingClientRect(), list = on.closest('.tray')?.getBoundingClientRect(), squares = squaresOf(on), own = aroundAll(squares), card = this.card.getBoundingClientRect();
    // From the edge of it that faces the card, so that its own picture stays free, or from the edge of the list.
    const beside = card.left >= own.right - 1, mid = (a: number, b: number) => (a + b) / 2, within = (n: number, least: number, most: number) => Math.max(least, Math.min(n, Math.max(least, most)));
    /** The middle of the squares at that edge. Where they stand apart, as in a U, of one of them. */
    const along = (at: (s: DOMRect) => boolean, a: 'top' | 'left', b: 'bottom' | 'right') => { const ends = squares.filter(at), all = mid(Math.min(...ends.map(s => s[a])), Math.max(...ends.map(s => s[b]))); return ends.some(s => s[a] - 1 <= all && all <= s[b] + 1) ? all : mid(ends[0]![a], ends[0]![b]); };
    const from = beside ? { x: list ? Math.min(own.right, list.right) : own.right, y: along(s => s.right > own.right - 2, 'top', 'bottom') } : { x: along(s => s.bottom > own.bottom - 2, 'left', 'right'), y: list ? Math.min(own.bottom, list.bottom) : own.bottom };
    // What is half scrolled away has its thread where it still shows.
    if (list) { if (beside) from.y = within(from.y, list.top + 6, list.bottom - 6); else from.x = within(from.x, list.left + 6, list.right - 6); }
    // A small cross on a connection that does nothing stays free.
    const svg = (on as Partial<SVGElement>).ownerSVGElement, duds = svg ? [...svg.querySelectorAll<SVGGElement>(`.dud[data-dud="${on.dataset.piece}"]`)] : [], square = field.getBoundingClientRect().width / (FIELD * SQUARE + 12) * SQUARE;
    if (duds.some(d => { const r = d.lastElementChild!.getBoundingClientRect(); return Math.hypot(mid(r.left, r.right) - from.x, mid(r.top, r.bottom) - from.y) < square * 0.3; })) { if (beside) from.y += square * 0.3; else from.x += square * 0.3; }
    const to = beside ? { x: card.left, y: within(from.y, card.top + 26, card.bottom - 26) } : { x: within(from.x, card.left + 26, card.right - 26), y: card.top };
    // Its color begins in the middle of the ring around what it is about, and its dark edge outside of that, so that both are one line. In a list the ring is an outline in pixels, on the board it is a drawing (patchwork.css, picks).
    const one = field.getBoundingClientRect().width / (FIELD * SQUARE + 12), [color, dark] = list ? this.pin ? [2, 5] : [1, 3] : this.pin ? [6 * one, 8.5 * one] : [-3 * one, 0.5 * one];
    const n1 = (n: number) => n.toFixed(1), at = (far: number, across: number) => (beside ? `${n1(far - left)} ${n1(across - top)}` : `${n1(across - left)} ${n1(far - top)}`);
    const [a, b, begins, ends] = beside ? [from.y, to.y, from.x, to.x] : [from.x, to.x, from.y, to.y], bend = mid(begins + dark, ends), curve = `${at(begins + dark, a)}C${at(bend, a)} ${at(bend, b)} ${at(ends, b)}`;
    this.thread.setAttribute('class', `thread${this.pin ? ' stays' : ''}`); this.thread.setAttribute('aria-hidden', 'true');
    this.thread.innerHTML = `<path class="under" d="M${curve}"/><path class="front" d="M${at(begins + color, a)}L${curve}"/>`;
    if (this.thread.parentElement !== field) field.querySelector('.cloths')!.after(this.thread);
    const edge = on.querySelector('.halo path')?.getAttribute('d');
    if (!edge || !svg) { this.ring.remove(); return; }
    this.ring.setAttribute('class', `ring${this.pin ? ' stays' : ''}`); this.ring.setAttribute('aria-hidden', 'true'); this.ring.setAttribute('viewBox', svg.getAttribute('viewBox')!);
    // After a click it is picked, and looks like everything that is.
    const cells = this.pin ? on.dataset.cells?.split(' ').map(c => c.split(',').map(Number) as unknown as Cell) : undefined;
    const html = cells ? picks(cells) : ['glow', 'under', 'front'].map(what => `<path class="${what}" d="${edge}"/>`).join('');
    // It would lie below the ring, so it is drawn once more above it.
    const all = html + duds.map(d => d.outerHTML).join('');
    if (this.ringed !== all) this.ring.innerHTML = this.ringed = all;
    if (this.ring.parentElement !== field) field.append(this.ring);
  }
  /** The words that it can explain. */
  private words: WordId[] = [];
  private textOf(item: string): { text: string; short: boolean; line: string } {
    const said = MORE_TIPS.get(item)?.();
    if (said !== undefined) return { text: said, short: false, line: '' };
    const id = item as ItemId, here = insteadOf(id), now = nowText(id);
    // What a patch does right where it lies has its own short version. Gear has the same one everywhere, with the numbers of its patches in it.
    if (here && isPatch(id)) { const brief = briefCard(here); return brief === null ? { text: here, short: false, line: '' } : { text: isWhole() ? here : brief, short: !isWhole(), line: moreLine() }; }
    const { html, short, line } = bodyNow(id);
    return { text: here && !short ? here : `<div class="tip-text"><h2>${titleOf(id)}</h2>${html}</div>${now}`, short, line };
  }
  private fill() {
    const { on } = this, item = on?.dataset.tip;
    this.card.hidden = !on || !item || !(MORE_TIPS.has(item) || isItemId(item));
    if (this.card.isConnected) this.card.togglePopover(!this.card.hidden);
    if (this.card.hidden || !on) { this.tells(null); return; }
    this.card.classList.toggle('small', on.closest('#hotbar, #worn, #swaps') !== null);
    const { text, short, line } = this.textOf(item!);
    this.words = item!.startsWith('word-') ? [] : wordsIn(text);
    this.card.classList.toggle('pinned', this.pin !== null);
    this.card.innerHTML = item!.startsWith('word-') ? text : withWords(text, this.tapped || (this.word ?? false), this.tappedWord, !line);
    if (short) this.card.querySelector('p.words')?.remove();
    this.card.classList.toggle('brief', short);
    // In the bag and on the patchwork it has a color of its own, and begins with the picture of what it is about.
    const inBag = document.querySelector('#bag:not([hidden])') !== null;
    this.card.classList.toggle('in-bag', inBag);
    if (inBag && isItemId(item!)) this.card.querySelector('.tip-text > h2')?.insertAdjacentHTML('afterbegin', picture(item));
    // Not in a short look, where a word would catch a blow.
    this.card.classList.toggle('points', !this.timer && !coarse() && this.card.querySelector('u[data-tip]') !== null);
    // The short card of food says what it does, but a goal sends people out to find it.
    const sources = short && on.dataset.sends !== undefined && isItemId(item!) ? itemEffects(item).filter(e => e.does.k === 'source').slice(0, 2) : [];
    if (sources.length && !text.includes('Source:')) this.card.querySelector('.tip-text')?.insertAdjacentHTML('beforeend', effectLines(sources));
    // What only holds for this one, such as how many of a patch are free.
    if (on.dataset.note) this.card.querySelector('.tip-text')?.insertAdjacentHTML('beforeend', `<p class="only">${on.dataset.note}</p>`);
    // A word in a number of the patchwork also says what that number comes from.
    const from = item!.startsWith('word-') && on.closest<HTMLElement>('[data-parts]')?.dataset.parts;
    if (from) this.card.querySelector('.tip-text')?.insertAdjacentHTML('beforeend', `<p class="only">From ${from}</p>`);
    // Not in a short look that a key brought up, where a blow could land on it.
    const deed = this.timer && !coarse() && !this.pointed() ? null : this.deedOf(on);
    this.card.insertAdjacentHTML('beforeend', line);
    if (deed) this.card.insertAdjacentHTML('beforeend', `<button type="button" class="tip-do" tabindex="-1">${POUCH}<span>${deed.text}</span><kbd>${deed.key}</kbd></button>`);
    if (this.docks(on)) return;
    this.fits(innerHeight - 16);
    const at = on.getBoundingClientRect(), { offsetWidth: wide, offsetHeight: tall } = this.card, keep = (value: number, most: number) => Math.max(8, Math.min(value, most - 8));
    // Beside it. Below your armor, so that health and energy stay free. Above it in the bar, where it would cover the other slots, where the screen is narrow, so that a finger doesn't cover it, and above something long.
    // On the pages for trying things it goes beside the whole side, so that the other pictures there stay free.
    // On a phone held sideways, what a goal names opens beside the goals, so that they and the round buttons stay free.
    const side = (coarse() ? innerHeight <= 500 ? on.closest('#goals') : null : on.closest('.feel-side'))?.getBoundingClientRect();
    if (side) { this.card.style.left = `${side.left - GAP - wide > 8 ? side.left - GAP - wide : keep(side.right + GAP, innerWidth - wide)}px`; this.card.style.top = `${keep(at.top, innerHeight - tall)}px`; return; }
    // Over the row to choose other gear from (swaps.ts), or beside that where the screen is low, so that none of it is covered.
    const row = on.closest('#worn, #swaps') ? document.querySelector('#swaps:not([hidden])')?.getBoundingClientRect() : on.closest('#hotbar') && document.querySelector('#hotbar .unfolded')?.getBoundingClientRect();
    this.card.classList.toggle('over-swaps', !!row);
    if (row) {
      const above = row.top - GAP - tall > 8;
      this.card.style.left = `${keep(above ? at.left + at.width / 2 - wide / 2 : row.right + GAP, innerWidth - wide)}px`;
      this.card.style.top = `${above ? row.top - GAP - tall : keep(row.bottom - tall, innerHeight - tall)}px`;
      return;
    }
    // On a phone held sideways a card above the bar would lie over you, and over what you are about to put down. So it goes to the left edge.
    const bar = coarse() && innerHeight <= 500 && on.closest('#hotbar')?.getBoundingClientRect();
    if (bar) { this.card.style.left = '8px'; this.card.style.top = `${keep(bar.top - GAP - tall, innerHeight - tall)}px`; return; }
    const left = at.left - GAP - wide > 8, right = at.right + GAP + wide < innerWidth - 8, beside = !coarse() && !on.closest('#hotbar, #worn, #patch-plan, #hearts .armor') && at.width < WIDE && (right || left);
    this.card.style.left = `${beside ? (right ? at.right + GAP : at.left - GAP - wide) : keep(at.left + at.width / 2 - wide / 2, innerWidth - wide)}px`;
    this.card.style.top = `${beside ? keep(at.top, innerHeight - tall) : at.top - GAP - tall > 8 ? at.top - GAP - tall : keep(at.bottom + GAP, innerHeight - tall)}px`;
  }
}
