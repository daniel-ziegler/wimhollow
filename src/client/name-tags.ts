// The name over a friend's head: cream letters over a bit of thread in the color of their cloak, without a box behind them. Your own doesn't show. People turn them off in the menu (ui/menu.ts).
// In a fight the fight comes first: names get faint, and one that would lie over you, over a health bar or over another name goes away until there is room again. Outside, names that meet move up instead.
import { HIGHER, type AllyBar } from './ally-bars';
import { inFight } from './others';
import { kept } from './ui/pane';

/** Kept in this browser. Whoever never chose has them on. */
export const nameTags = {
  get on() { return shown; },
  set on(on: boolean) { shown = on; kept.write('name-tags', on); },
};
let shown = kept.read<boolean>('name-tags') !== false;

/** In the lab the computer's friends are called after what they do. `&called` in the address gives them names like people's, only in the picture, one of them as long as a name can be. */
const CALLED = ['Juniper', 'Marigold Thistle', 'Moss', 'Odalys', 'Bo', 'Wren of the Fen', 'Pim', 'Clementine', 'Tansy', 'Fig', 'Larkspur', 'Old Bramble', 'Nettle'];
const pretend = new Map<number, string>(), all = new Set<NameTag>();
let pretends = false;
export function pretendNames(on: boolean) { if (on === pretends) return; pretends = on; pretend.clear(); for (const tag of all) tag.write(); }
/** What the address asks for. main.ts hands it over, because the tests have none. */
export function calledOf(query: URLSearchParams) { pretendNames(query.has('called')); }
function calls(id: number, name: string) {
  if (!pretends) return name;
  return pretend.get(id) ?? pretend.set(id, CALLED[pretend.size % CALLED.length]!).get(id)!;
}

/** How much room a name needs beside another one, and how much less once it shows, so that it doesn't flicker. In points of the screen. */
const APART = 4, STAYS = 2;
/** You, from the middle of your head: so far to each side, up and down, in points of the screen. */
const YOU = { half: 30, up: 24, down: 62 };
const WAY = 'M2 6C10 2 18 2 22 6C25 9.500 17.500 10 20 5.500C23 1.500 32 2.500 40 5';
const THREAD = `<svg viewBox="0 0 42 11" aria-hidden="true"><path d="${WAY}"/><path d="${WAY}"/></svg>`;
interface Box { readonly x: number; readonly half: number; readonly top: number; readonly low: number }
const meets = (a: Box, b: Box, room: number) => Math.abs(a.x - b.x) < a.half + b.half + room && a.top < b.low + room && b.top < a.low + room;

export class NameTag {
  readonly element = document.createElement('b');
  /** Over whose head it is, on the screen. away: it isn't to be seen at all right now. */
  x = 0; y = 0; away = false;
  private wide = 60; private high = 18; private up = 0; private out = false; private set = false; private soft = false; private over = false;
  /** Tells the size without asking the page for it in the middle of a picture. */
  private readonly sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([e]) => { const box = e?.borderBoxSize[0]; if (box?.inlineSize) { this.wide = box.inlineSize; this.high = box.blockSize; } });
  constructor(private readonly id: number, private readonly name: string, readonly bar: () => AllyBar | null) {
    const { element } = this;
    element.className = 'name-tag'; this.write(); all.add(this);
    this.sizes?.observe(element);
  }
  private cloak = -1;
  /** They can pick another color at any time. */
  dye(cloak: number) { if (cloak !== this.cloak) { this.cloak = cloak; this.element.style.setProperty('--cloak', `#${cloak.toString(16).padStart(6, '0')}`); } }
  write() { this.element.textContent = calls(this.id, this.name); this.element.insertAdjacentHTML('beforeend', THREAD); }
  remove() { all.delete(this); this.sizes?.disconnect(); this.element.remove(); }

  /** After the bars have their places. you: where your head is on the screen. */
  static place(tags: readonly NameTag[], you: { x: number; y: number } | null, seconds: number) {
    const fights = inFight(), taken: Box[] = [], soon = 1 - Math.exp(-seconds * 14);
    if (fights && you) taken.push({ x: you.x, half: YOU.half, top: you.y - YOU.up, low: you.y + YOU.down });
    const own = new Map<NameTag, Box>();
    for (const tag of tags) { const box = tag.bar()?.box() ?? null; if (box) { taken.push(box); own.set(tag, box); } }
    // In a fight whoever shows already stays, or two at the same height would take turns.
    for (const tag of [...tags].sort((a, b) => (fights ? Number(a.out) - Number(b.out) : 0) || b.y - a.y)) {
      const { element, wide, high, x } = tag;
      if (element.hidden !== tag.away) element.hidden = tag.away;
      if (tag.away) { tag.set = false; continue; }
      const bar = own.get(tag);
      if (!!bar !== tag.over) { tag.over = !!bar; element.classList.toggle('on-bar', tag.over); }
      let low = bar ? bar.top - 1 : tag.y - HIGHER;
      const box = (): Box => ({ x, half: wide / 2, top: low - high, low });
      let out = false;
      if (fights) out = taken.some(other => other !== bar && meets(box(), other, tag.out ? APART : -STAYS));
      else for (const other of taken.sort((a, b) => b.low - a.low)) if (other !== bar && meets(box(), other, 0)) low = other.top - 1;
      if (!out) taken.push(box());
      if (out !== tag.out) { tag.out = out; element.classList.toggle('gives-way', out); }
      if (fights !== tag.soft) { tag.soft = fights; element.classList.toggle('in-fight', fights); }
      const up = tag.y - low;
      tag.up = tag.set ? tag.up + (up - tag.up) * soon : up; tag.set = true;
      element.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${(tag.y - tag.up).toFixed(1)}px)`;
    }
  }
}
