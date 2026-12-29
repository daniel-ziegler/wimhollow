// How wide the list, the board and the panel of the patchwork are in a wide window. By itself the list gets all the room that the panel doesn't need.
// Both borders between them can be dragged, which this browser remembers, and a double click gives the usual width back.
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
/** The narrowest that the board and the panel get, and all the gaps, in rem. */
const BOARD = 15, PANEL = 17, GAPS = 2;
const KEPT = 'board-widths';
/** In pixels of the page. null: its usual width. */
interface Widths { list: number | null; board: number | null }

export const BORDERS = '<i class="border" data-border="list" title="Drag to change the width. Double click for the usual one."></i><i class="border" data-border="board" title="Drag to change the width. Double click for the usual one."></i>';

/** changed: draw it again. rests: whether nothing is in hand, so that things may move. */
export function widthsOf(page: HTMLElement, changed: () => void, rests: () => boolean) {
  const sum = page.querySelector<HTMLElement>('.sum')!, field = page.querySelector<HTMLElement>('.field')!, list = page.querySelector<HTMLElement>('.pieces')!, border = page.querySelector<HTMLElement>('.border')!;
  let mine: Widths = kept.read<Widths>(KEPT) ?? { list: null, board: null }, tries = 0, wasWide = 0, wasHigh = 0, had = 0, /** It has to be looked at anew, whatever is in it. */ anew = true, /** How long the texts were when there was no room for all of them. */ needed = 0;
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize), set = (name: string, px: number | null) => { if (px === null) page.style.removeProperty(name); else page.style.setProperty(name, `${Math.round(px)}px`); };
  /** Only a wide window has borders. */
  const wide = () => getComputedStyle(border).display !== 'none';
  const within = (n: number, least: number, most: number) => Math.max(least, Math.min(n, most));
  const mostList = () => page.clientWidth - field.offsetWidth - (PANEL + GAPS) * rem();
  const listAt = (px: number) => set('--list', within(px, COLUMN * rem(), Math.max(COLUMN * rem(), mostList())));
  /** The column is as wide as the board really gets, which is less in a low or narrow window. */
  const boardAt = (px: number | null) => { set('--board', px); if (px !== null && field.offsetHeight < px - 1) set('--board', field.offsetHeight); };
  /** All of the panel shows without scrolling, with the bonuses beside the gear. */
  const fits = () => { const [gear, bonuses] = sum.querySelectorAll<HTMLElement>(':scope > section'); return sum.scrollHeight <= sum.clientHeight + 2 && (!bonuses || bonuses.offsetTop === gear!.offsetTop); };

  let drag: { id: number; what: 'list' | 'board'; x: number; from: number } | null = null;
  for (const line of page.querySelectorAll<HTMLElement>('.border')) {
    const what = line.dataset.border as 'list' | 'board';
    line.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      if (e.button !== 0) return;
      line.setPointerCapture(e.pointerId); line.classList.add('held'); document.body.classList.add('sizing');
      drag = { id: e.pointerId, what, x: e.clientX, from: (what === 'list' ? list : field).offsetWidth };
    });
    line.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      // The bag is drawn larger on some screens.
      const to = drag.from + (e.clientX - drag.x) / (page.getBoundingClientRect().width / page.offsetWidth);
      if (what === 'list') { listAt(to); mine = { ...mine, list: list.offsetWidth }; return; }
      const full = to >= page.clientHeight - 4;
      boardAt(full ? null : Math.max(BOARD * rem(), to)); mine = { ...mine, board: full ? null : field.offsetHeight };
    });
    const ends = (e: PointerEvent) => { if (drag?.id !== e.pointerId) return; drag = null; anew = true; line.classList.remove('held'); document.body.classList.remove('sizing'); kept.write(KEPT, mine); changed(); };
    line.addEventListener('pointerup', ends); line.addEventListener('pointercancel', ends);
    line.addEventListener('dblclick', () => { mine = { ...mine, [what]: null }; tries = 0; anew = true; kept.write(KEPT, mine); changed(); });
  }
  new ResizeObserver(() => { if (page.clientWidth && page.clientWidth !== wasWide && rests()) changed(); }).observe(page);

  return {
    /** The page was just opened. */
    begin() { tries = 0; anew = true; },
    /** What the widths go by, to see whether anything changed. */
    key: () => `${page.clientWidth} ${page.clientHeight} ${mine.list} ${mine.board}`,
    /** Goes by what the panel has in it right now, and draws that with write: brief when the next steps of the elements have to be only numbers. many: how many pieces there are. long: how much text, and isBrief: how it is written now. While they change one by one the list only gets narrower, so that the board doesn't move back and forth. */
    settle(write: (brief: boolean) => void, many: number, long: number, isBrief: boolean) {
      if (drag) return;
      const isWide = wide(), tight = isWide ? Boolean(TRIES[tries]!.brief) : isBrief, all = () => (isWide ? fits() : sum.scrollHeight <= sum.clientHeight + 2);
      // Mostly it fits as it is. Trying out other ways makes the browser place everything several times.
      if (!anew && page.clientWidth === wasWide && page.clientHeight === wasHigh && Math.abs(many - had) <= 2 && (!tight || long >= needed) && all()) { had = many; return; }
      anew = false; wasHigh = page.clientHeight; needed = long;
      if (page.clientWidth !== wasWide || Math.abs(many - had) > 2) tries = 0;
      wasWide = page.clientWidth; had = many;
      write(false);
      if (!isWide) { set('--list', null); set('--board', null); page.classList.remove('dense'); if (sum.scrollHeight > sum.clientHeight + 2) write(true); return; }
      const before = field.getBoundingClientRect().left;
      // Room that came free is for the words again, but not for the list.
      tries = TRIES.findIndex(t => t.list === TRIES[tries]!.list);
      for (; ; tries++) {
        const { list, brief = false, dense = false, high = 1 } = TRIES[tries]!;
        if (brief) write(true);
        page.classList.toggle('dense', dense);
        boardAt(mine.board ?? (high < 1 ? high * page.clientHeight : null));
        if (mine.list === null) set('--list', list * rem()); else listAt(mine.list);
        if (tries === TRIES.length - 1 || fits()) break;
      }
      const by = before - field.getBoundingClientRect().left;
      if (Math.abs(by) > 1 && field.dataset.settled && !matchMedia('(prefers-reduced-motion: reduce)').matches) field.animate([{ translate: `${by}px 0` }, { translate: '0 0' }], { duration: 220, easing: 'ease-out' });
      field.dataset.settled = 'yes';
    },
  };
}
