// Only for trying the patchwork: a box of the test page, below the game's window. /?test=patch-panel has few and many patches and two ways to show next steps, /?test=patch-battery the looks of the battery, and /?test=patch-tips the places for tooltips.
// Each goes away, with LOOK in patchwork-sum.ts, CELLS in patchwork-battery.ts or TIPS in ui/tip.ts, once one is chosen.
import { PANEL_BOARDS, sewnName, type SewnId } from '../../../rules/features/feel-try';
import { CELLS } from './patchwork-battery';
import { PINS, TIPS } from '../tip';
import { LOOK } from './patchwork-sum';
import { side } from './screen';
import { button, row } from './try-parts';
import './patchwork-sum-try.css';

let changed = () => {};
/** The patchwork draws itself again when another way is picked. */
export const onLook = (draw: () => void) => { changed = draw; };

/** put: puts a whole board on. mark: brings every button of the page up to date. */
export function patchTry({ put, now, mark }: { put: (id: SewnId) => void; now: () => SewnId | undefined; mark: () => void }) {
  const box = document.createElement('div'), title = document.createElement('p'), on: [HTMLElement, () => boolean][] = [];
  let shown: string | null = null;
  const add = (name: string, act: () => void, is: () => boolean) => { const b = button(name, act); on.push([b, is]); return b; };
  title.textContent = 'Test page, not part of the game';
  box.className = 'panel-try'; box.hidden = true;
  const rows: Readonly<Record<string, readonly HTMLElement[]>> = { 'patch-panel': [row('', ...PANEL_BOARDS.map(id => add(sewnName(id), () => put(id), () => now() === id))).part,
    row('', ...([[false, 'Next steps if they fit'], [true, 'Always']] as const).map(([full, name]) => add(name, () => { LOOK.full = full; changed(); mark(); }, () => LOOK.full === full))).part],
    'patch-battery': [row('', ...([['tint', 'Soft color'], ['cream', 'Like other patches'], ['pink', 'Pink']] as const).map(([look, name]) => add(name, () => { CELLS.look = look; changed(); mark(); }, () => CELLS.look === look))).part],
    // Over the list is only for a window without the wide panel: here the list is too narrow, and the bonuses stay in view anyway.
    'patch-tips': [row('', ...([['panel', 'Instead of the panel'], ['near', 'Right beside it']] as const).map(([at, name]) => add(name, () => { TIPS.at = at; PINS.changed(); mark(); }, () => TIPS.at === at))).part,
      row('', ...([['dash', 'Some patches'], ['panel20', 'Full board'], ['roomy', 'Room for more']] as const).map(([id, name]) => add(name, () => put(id), () => now() === id))).part] };
  box.append(title, ...Object.values(rows).flat());
  side().append(box);
  return {
    again() { for (const [b, is] of on) b.setAttribute('aria-pressed', String(is())); },
    /** Which entry is being tried while the bag is open, or null. */
    show(entry: string | null) {
      if (entry === shown) return;
      const mine = entry ? rows[entry] : undefined;
      shown = entry; box.hidden = !mine; document.body.classList.toggle('tries-panel', !!mine);
      for (const part of Object.values(rows).flat()) part.hidden = !mine?.includes(part);
      if (mine) side().inert = false;
    },
  };
}
