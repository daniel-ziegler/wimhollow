// Only for trying the patchwork: a box of the test page, below the game's window. /?test=patch-panel has few and many patches, and /?test=patch-tips boards to point at.
import { PANEL_BOARDS, sewnName, type SewnId } from '../../../rules/features/feel-try';
import { LIST_TIPS } from '../tip';
import { FREE } from './patchwork-snap';
import { side } from './screen';
import { button, row } from './try-parts';
import './patchwork-sum-try.css';

/** put: puts a whole board on. */
export function patchTry({ put, now }: { put: (id: SewnId) => void; now: () => SewnId | undefined }) {
  const box = document.createElement('div'), title = document.createElement('p'), on: [HTMLElement, () => boolean][] = [];
  let shown: string | null = null;
  const add = (name: string, act: () => void, is: () => boolean) => { const b = button(name, act); on.push([b, is]); return b; };
  title.textContent = 'Test page, not part of the game';
  box.className = 'panel-try'; box.hidden = true;
  const listTips = (near: boolean) => { LIST_TIPS.near = near; document.body.classList.toggle('list-tips-near', near); again(); };
  const rows: Readonly<Record<string, readonly HTMLElement[]>> = { 'patch-panel': [row('', ...PANEL_BOARDS.map(id => add(sewnName(id), () => put(id), () => now() === id))).part],
    'patch-tips': [row('', ...([['dash', 'Some patches'], ['panel20', 'Full board'], ['roomy', 'Room for more']] as const).map(([id, name]) => add(name, () => put(id), () => now() === id))).part,
      row('Tooltips of the list at the left', ...([[false, 'List: with a line'], [true, 'List: right beside the patch']] as const).map(([near, name]) => add(name, () => listTips(near), () => LIST_TIPS.near === near))).part],
    'smooth-patchwork': [row('Where a patch can’t go', ...([[true, 'Free where it can’t go'], [false, 'Snaps everywhere, as before']] as const).map(([free, name]) => add(name, () => { FREE.on = free; again(); }, () => FREE.on === free))).part] };
  const again = () => { for (const [b, is] of on) b.setAttribute('aria-pressed', String(is())); };
  box.append(title, ...Object.values(rows).flat());
  side().append(box);
  return {
    again,
    /** Which entry is being tried while the bag is open, or null. */
    show(entry: string | null) {
      if (entry === shown) return;
      const mine = entry ? rows[entry] : undefined;
      // Nothing else is tried with it.
      if (entry && entry !== 'patch-tips' && LIST_TIPS.near) listTips(false);
      shown = entry; box.hidden = !mine; document.body.classList.toggle('tries-panel', !!mine);
      for (const part of Object.values(rows).flat()) part.hidden = !mine?.includes(part);
      if (mine) side().inert = false;
    },
  };
}
