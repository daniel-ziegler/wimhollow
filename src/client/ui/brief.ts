// The short version of a tooltip: what you understand at a glance. Holding Control shows everything (tipBody in tip.ts), and letting go the short one again.
// Nothing here is written for an item either. It picks from the same data as the whole tooltip: which of its numbers and effects come first. docs/guide/texts.md says what each kind of item shows.
import { TOUCH } from '../../rules/patch-touch';
import { likeLine, likeOf } from './like-text';
import { hands } from '../hands';
import { WEAPONS, isWeapon } from '../../rules/features/combat';
import { isEdible } from '../../rules/food';
import { wearOf, type ItemId } from '../../rules/items';
import { drawOf, elementOf, isPatch, pieceOf } from '../../rules/patchwork';
import { SPIRIT } from '../../rules/spirit';
import { effectLines, inOne, lower, pips, plainOf, priceLine, SHORT, time, toneOf, upper, WHENS, type Effect } from './effect';
import { patchEffects } from './effects';
import { itemEffects, rightEffects, shiftOf } from './item-effects';
import { plain } from './numbers';
import { RATE } from './rate';
import { rightKnown } from './right-known';
import { pieceNow, sews, statTable } from './stats';
import { explains } from './words';
import './brief.css';

// ---- short or whole ----
const KEPT = 'wimhollow-whole-tips', heard: (() => void)[] = [];
/** With a finger there is no key to hold, so a tap opens everything and that stays. */
let tapped = (() => { try { return localStorage.getItem(KEPT) !== null; } catch { return false; } })();
/** Whether tooltips show everything now: while Control is held (words.ts), or once a finger opened it. */
export const isWhole = () => explains() || (hands.touch && tapped);
/** Called when a tap changes that. For the key there is onExplain. */
export const onWhole = (then: () => void) => { heard.push(then); };
function changeWhole() {
  tapped = !tapped;
  try { if (tapped) localStorage.setItem(KEPT, 'yes'); else localStorage.removeItem(KEPT); } catch { /* private browsing */ }
  for (const then of heard) then();
}
/** The line at the bottom that says how to see the rest, and a button for a finger. Whoever holds the key knows how. The mark stays then, see isRead in words.ts. */
export const moreLine = () => (hands.touch ? `<button type="button" class="more" data-whole tabindex="-1">Tap for ${isWhole() ? 'less' : 'more details'}</button>` : isWhole() ? '<i data-whole hidden></i>' : '<p class="more" data-whole>Hold <kbd>Ctrl</kbd> for more</p>');
globalThis.addEventListener?.('click', e => { if (e.target instanceof Element && e.target.closest('button[data-whole]')) { e.preventDefault(); e.stopImmediatePropagation(); changeWhole(); } }, true);

// ---- what it says ----
const line = (label: string, text: string) => `<p class="fx gains"><i class="dot"></i><span>${label && `<b class="when">${label}:</b> `}${label ? text : upper(text)}</span></p>`;
/** What a button does in a few words: "jumps behind the enemy, 18 damage". Several strengths of the same become one range. */
export function gistOf(all: readonly Effect[], most = 3): string {
  const own = all.filter(e => !e.with && SHORT[e.does.k] !== null && !(e.does.k === 'stat' && e.does.stat === 'burst')), hits = own.filter(e => e.to !== 'others' && (e.does.k === 'damage' && e.does.much !== undefined || e.does.k === 'blows' && !e.does.heals)), bits: string[] = [];
  const much = hits.map(({ does }) => (does.k === 'damage' ? does.much! : does.k === 'blows' ? does.each.reduce((a, b) => a + b, 0) : 0)).map(n => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n))), least = Math.min(...much), top = Math.max(...much), times = hits[0]?.times;
  for (const e of own) {
    const isHit = hits.includes(e);
    if (!isHit && (e.does.k === 'damage' || e.does.k === 'blows')) continue;
    if (isHit && e !== hits[0]) continue;
    const say = SHORT[e.does.k], bit = isHit ? `${times ? `<span class="num">${times}</span> × ` : ''}<span class="num">${least === top ? top : `${least} to ${top}`}</span> damage` : say ? say(e) : `${inOne([{ ...e, when: undefined, within: undefined, rests: undefined }]).replace(/^(<[^>]*>)?[A-Z](?=[a-z])/, c => c.toLowerCase())}${typeof e.when === 'string' && e.when !== 'tap' ? ` (${lower(WHENS[e.when])})` : ''}`;
    if (!bits.includes(bit)) bits.push(bit);
  }
  return bits.slice(0, most).join(', ');
}
/** The first few lines of what an item does, without what only makes it exact. */
const firsts = (all: readonly Effect[], many: number, arrows = false) => effectLines(all.slice(0, many).map(({ rests: _, told: _told, ...e }) => e), { arrows });

function gear(item: ItemId): string {
  const piece = pieceNow(item) ?? plain(item), table = statTable(item, 'brief');
  if (isWeapon(item)) {
    const right = SPIRIT.on && rightKnown() ? gistOf(rightEffects(item, piece)) : '';
    // What it stores from the hits you take is the whole point of a weapon that has it.
    const stores = itemEffects(item, piece).filter(({ per }) => typeof per === 'object' && 'taken' in per);
    return `<div class="combo-dots">${pips(WEAPONS[item].moves.length, false)}<span>${WEAPONS[item].moves.length} ${WEAPONS[item].moves.length === 1 ? 'hit' : 'hits'}</span></div>${table}${stores.length ? firsts(stores, 1) : ''}${right && line(WHENS.right, right)}`;
  }
  const shift = SPIRIT.on ? shiftOf(item, piece) : null;
  return `${table}${shift ? line(`Shift: ${shift.name}`, gistOf(shift.effects)) : ''}${firsts(itemEffects(item, piece).filter(e => e.does.k !== 'move'), 1)}`;
}
/** What "Ability" stands for, in one line below a patch that isn't connected yet. To point at the word people first have to keep the tooltip open. Control explains it as it does all words. */
export const abilityLine = (item: ItemId): string => (!explains() && patchEffects(item).some(e => e.special) ? `<p class="none">Ability means ${hands.touch ? 'weapon button' : WHENS.right}, ${WHENS.finisher}, dash or ${hands.touch ? 'pendant button' : 'Shift'}</p>` : '');
/** What only says how a patch is set off. What comes of it stands beside it. */
const HOWS: readonly string[] = ['sets', 'heard'];
function patch(item: ItemId): string {
  const all = patchEffects(item, RATE.bends()), energy = SPIRIT.on && drawOf(item), price = energy ? priceLine({ energy, each: 'trigger' }) : '';
  // Its name says which element it gives. What a stack of that does is what people want to know.
  if (elementOf(item)) return `${price}${firsts(all, pieceOf(item)!.greater ? 3 : 2)}`;
  const kind = all.filter(e => toneOf(e) !== 'pays'), first = kind[0], good = first && HOWS.includes(first.does.k) ? kind.slice(0, 2) : kind.slice(0, 1), bad = all.find(e => toneOf(e) === 'pays');
  return `${price}${firsts(good, 2, true)}${bad ? bad.does.k === 'by' ? '<p class="fx pays"><i class="pays"></i><span>Weakens the gear there</span></p>' : firsts([bad], 1, true) : ''}${abilityLine(item)}${likeOf(item) === 'cloth' ? '' : likeLine(item)}`;
}
/** Uses that only say where something goes. */
const PLACES: readonly string[] = ['framed', 'sharpens', 'fills', 'grows', 'atop'];
function other(item: ItemId): string {
  const all = itemEffects(item), does = all.filter(e => e.does.k !== 'source');
  if (isEdible(item)) { const lasts = does.find(e => e.lasts)?.lasts, own = does.slice(0, 2).map(({ lasts: _, ...e }) => e); return `${effectLines(own)}${lasts ? `<p class="lasts">${time(lasts)}</p>` : ''}`; }
  if (!does.length) return firsts(all, 2);
  // Not where it goes, but what comes of it. A tool also names what it newly opens.
  const isPlace = ({ does: d }: Effect) => d.k === 'use' && PLACES.includes(d.use), gains = does.filter(e => !isPlace(e)), opens = gains.find(({ does: d }) => d.k === 'use' && (d.use === 'breaks_in' || d.use === 'cuts_in')), first = gains[0] ?? does[0]!, table = statTable(item, 'brief');
  return `${table}${table && !gains.length ? '' : firsts(opens && opens !== first ? [first, opens] : [first], 2)}`;
}
const lengthOf = (html: string) => plainOf(html).replace(/\s+/g, ' ').trim().length;
/** The short version of what stands below the name and the kind. Null where the whole one is short already. */
export function briefOf(item: ItemId, all: string): string | null {
  if (isPatch(item) && (!sews() || TOUCH.on)) return null;
  const short = wearOf(item) ? gear(item) : isPatch(item) ? patch(item) : other(item), long = lengthOf(all);
  return !short || long < 120 || lengthOf(short) > long * 0.6 ? null : short;
}
/** The same for a patch where it lies on the board, whose card says what it does right there: why it or a part of it doesn't work, and its first lines. */
export function briefCard(html: string): string | null {
  const page = document.createElement('div');
  page.innerHTML = html;
  const text = page.querySelector('.tip-text'), rows = text ? [...text.children].filter(e => !e.matches('h2, .kind, .why, .part, .price')) : [];
  if (!text) return null;
  // Of a chain the first line says where it goes. All that comes of it is only there at once if it is short.
  const long = rows.filter(e => e.matches('.steps') && (e.textContent ?? '').length > 90);
  for (const e of long) { e.remove(); rows.splice(rows.indexOf(e), 1); }
  if (rows.length < 4) return long.length ? page.innerHTML : null;
  // An element patch works for everything around it, and a spell can have an element of its own there, so they have a line more.
  for (const row of rows.slice(/^(Element|Spell|Chain)/.test(text.querySelector('.kind')?.textContent ?? '') ? 3 : 2)) row.remove();
  return page.innerHTML;
}
