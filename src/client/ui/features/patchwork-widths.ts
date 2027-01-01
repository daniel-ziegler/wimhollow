// How wide the list, the board and the panel of the patchwork are. In a wide window the three are beside each other, and in a smaller one the list is above the panel, so that there is one border. By itself the list gets all the room that the panel doesn't need.
// Both borders between them follow the mouse to any width, which this browser remembers, and a double click gives the usual width back.
// What is beside a border makes room: first the panel, down to where it still reads well, then the board, then the panel again.
import { kept } from '../pane';

/** One column of the list and what is around them, in rem. */
const COLUMN = 5.9, AROUND = 1.4;
/** What is tried one after the other until the panel fits: how wide the list is, in rem, whether the next steps are only numbers, whether the panel is closer together, and how much of the height the board takes. */
interface Try { list: number; brief?: boolean; dense?: boolean; high?: number }
const TWO = 2 * COLUMN + AROUND, NARROW = 11;
const TRIES: Try[] = [
  { list: 4 * COLUMN + AROUND }, { list: 3 * COLUMN + AROUND }, { list: TWO },
  { list: TWO, brief: true }, { list: TWO, brief: true, dense: true }, { list: NARROW, brief: true, dense: true }, { list: NARROW, brief: true, dense: true, high: .9 },
];
/** The narrowest that the board and the panel get, and what the panel keeps as long as the board can give way instead, in rem. */
const BOARD = 11, PANEL = 12, READS = 17;
/** Below this the search has a row of its own, in rem. */
const THIN = 9.5;
const KEPT = 'board-widths';
/** In pixels of the page. null: its usual width. */
interface Widths { list: number | null; board: number | null; /** The board's in a smaller window. */ two?: number | null }

export const BORDERS = '<i class="border" data-border="list" title="Drag to change the width. Double click for the usual one."></i><i class="border" data-border="board" title="Drag to change the width. Double click for the usual one."></i>';

/** changed: draw it again. rests: whether nothing is in hand, so that things may move. */
export function widthsOf(page: HTMLElement, changed: () => void, rests: () => boolean) {
  const sum = page.querySelector<HTMLElement>('.sum')!, field = page.querySelector<HTMLElement>('.field')!, border = page.querySelector<HTMLElement>('.border[data-border=board]')!;
  let mine: Widths = kept.read<Widths>(KEPT) ?? { list: null, board: null }, tries = 0, wasWide = 0, wasHigh = 0, had = 0, /** It has to be looked at anew, whatever is in it. */ anew = true, /** How long the texts were when there was no room for all of them. */ needed = 0;
  // The list's and the board's width aren't inherited (patchwork.css), so the board gets them too.
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize), set = (name: '--list' | '--board' | '--field', px: number | null) => { for (const e of name === '--field' ? [page] : [page, field]) if (px === null) e.style.removeProperty(name); else e.style.setProperty(name, `${Math.round(px)}px`); };
  const style = (name: string) => getComputedStyle(page).getPropertyValue(name).trim();
  /** Whether it has borders, which phones don't, and whether it has the layout of a wide window. */
  const borders = () => getComputedStyle(border).display !== 'none', wide = () => style('--wide-page') === '1';
  const within = (n: number, least: number, most: number) => Math.max(least, Math.min(n, most));
  /** How wide every column really is. In a wide window the borders are columns too. */
  const columns = () => { const all = getComputedStyle(page).gridTemplateColumns.split(' ').map(parseFloat); return wide() ? { list: all[0]!, board: all[2]!, panel: all[4]! } : { list: 0, board: all[0]!, panel: all[1]! }; };
  const chosen = () => (wide() ? mine.list !== null || mine.board !== null : typeof mine.two === 'number');
  /** The column is as wide as the board really gets, which is less in a low or narrow window. */
  const boardAt = (px: number | null) => { set('--board', px); if (px !== null && field.offsetHeight < px - 1) set('--board', field.offsetHeight); };
  /** All three, from what somebody dragged. least: how narrow the panel gets before the board gives way. */
  function layOut(least: number) {
    const r = rem(), tall = page.clientHeight, now = columns(), free = now.list + now.board + now.panel;
    const list = wide() ? within(mine.list ?? now.list, COLUMN * r, free - (BOARD + PANEL) * r) : 0, board = within((wide() ? mine.board : mine.two) ?? tall, BOARD * r, Math.max(BOARD * r, free - list - least));
    page.classList.add('set'); page.classList.toggle('thin', wide() && list < THIN * r);
    set('--list', list); set('--board', board); set('--field', Math.min(board, tall));
    return { list, board };
  }
  const usual = () => { page.classList.remove('set', 'thin'); set('--field', null); };
  /** All of the panel shows without scrolling, with the bonuses beside the gear. */
  const fits = () => { const [gear, bonuses] = sum.querySelectorAll<HTMLElement>(':scope > section'); return sum.scrollHeight <= sum.clientHeight + 2 && (!bonuses || bonuses.offsetTop === gear!.offsetTop); };

  let drag: { id: number; what: 'list' | 'board'; x: number; from: number; list: number; least: number; scale: number } | null = null;
  for (const line of page.querySelectorAll<HTMLElement>('.border')) {
    const what = line.dataset.border as 'list' | 'board';
    line.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      if (e.button !== 0) return;
      line.setPointerCapture(e.pointerId); line.classList.add('held'); document.body.classList.add('sizing');
      // The bag is drawn larger on some screens.
      const now = columns(), r = rem();
      drag = { id: e.pointerId, what, x: e.clientX, from: now[what], list: now.list, least: what === 'list' ? within(now.panel, PANEL * r, READS * r) : PANEL * r, scale: page.getBoundingClientRect().width / page.offsetWidth };
    });
    line.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId || (e.clientX === drag.x && !page.classList.contains('set'))) return;
      const to = drag.from + (e.clientX - drag.x) / drag.scale;
      // The list stays as it is while the board is dragged.
      mine = what === 'list' ? { ...mine, list: to } : wide() ? { ...mine, list: mine.list ?? drag.list, board: to } : { ...mine, two: to };
      const { list, board } = layOut(drag.least);
      dragged = !wide() ? { ...mine, two: board } : what === 'list' ? { ...mine, list, board: mine.board === null && drag.least >= READS * rem() ? null : board } : { ...mine, board };
    });
    let dragged: Widths | null = null;
    const ends = (e: PointerEvent) => { if (drag?.id !== e.pointerId) return; drag = null; line.classList.remove('held'); document.body.classList.remove('sizing'); if (!dragged) return; mine = dragged; dragged = null; anew = true; kept.write(KEPT, mine); changed(); };
    line.addEventListener('pointerup', ends); line.addEventListener('pointercancel', ends);
    line.addEventListener('dblclick', () => { mine = { ...mine, [wide() ? what : 'two']: null }; tries = 0; anew = true; kept.write(KEPT, mine); changed(); });
  }
  new ResizeObserver(() => { if (page.clientWidth && page.clientWidth !== wasWide && rests()) changed(); }).observe(page);

  return {
    /** The page was just opened. */
    begin() { tries = 0; anew = true; },
    /** What the widths go by, to see whether anything changed. */
    key: () => `${page.clientWidth} ${page.clientHeight} ${mine.list} ${mine.board} ${mine.two}`,
    /** Goes by what the panel has in it right now, and draws that with write: brief when the next steps of the elements have to be only numbers. many: how many pieces there are. long: how much text, and isBrief: how it is written now. While they change one by one the list only gets narrower, so that the board doesn't move back and forth. */
    settle(write: (brief: boolean) => void, many: number, long: number, isBrief: boolean) {
      if (drag) return;
      const isWide = wide(), tight = isWide && !page.classList.contains('set') ? Boolean(TRIES[tries]!.brief) : isBrief, all = () => (isWide ? fits() : sum.scrollHeight <= sum.clientHeight + 2);
      // Mostly it fits as it is. Trying out other ways makes the browser place everything several times.
      if (!anew && page.clientWidth === wasWide && page.clientHeight === wasHigh && Math.abs(many - had) <= 2 && (!tight || long >= needed) && all()) { had = many; return; }
      anew = false; wasHigh = page.clientHeight; needed = long;
      if (page.clientWidth !== wasWide || Math.abs(many - had) > 2) tries = 0;
      wasWide = page.clientWidth; had = many;
      write(false);
      // Somebody chose the widths, so only the words go by the room.
      if (borders() && chosen()) {
        page.classList.remove('dense'); layOut((isWide && mine.board === null ? READS : PANEL) * rem());
        if (!all()) { write(true); page.classList.toggle('dense', isWide && !fits()); }
        return;
      }
      usual();
      if (!isWide) { set('--list', null); set('--board', null); page.classList.remove('dense'); if (sum.scrollHeight > sum.clientHeight + 2) write(true); return; }
      const before = field.getBoundingClientRect().left;
      // Room that came free is for the words again, but not for the list.
      tries = TRIES.findIndex(t => t.list === TRIES[tries]!.list);
      for (; ; tries++) {
        const { list, brief = false, dense = false, high = 1 } = TRIES[tries]!;
        if (brief) write(true);
        page.classList.toggle('dense', dense);
        boardAt(high < 1 ? high * page.clientHeight : null);
        set('--list', list * rem());
        if (tries === TRIES.length - 1 || fits()) break;
      }
      const by = before - field.getBoundingClientRect().left;
      if (Math.abs(by) > 1 && field.dataset.settled && !matchMedia('(prefers-reduced-motion: reduce)').matches) field.animate([{ translate: `${by}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'ease-out' });
      field.dataset.settled = 'yes';
    },
  };
}
