// Only for trying the panel beside the patchwork (/?test=patch-panel): a box of the test page, below the game's window, with few and many patches and the two ways to show next steps.
// It goes away, with LOOK in patchwork-sum.ts, once one way is chosen.
import { PANEL_BOARDS, sewnName, type SewnId } from '../../../rules/features/feel-try';
import { LOOK } from './patchwork-sum';
import { side } from './screen';
import { button, row } from './try-parts';
import './patchwork-sum-try.css';

let changed = () => {};
/** The patchwork draws its panel again when another way is picked. */
export const onLook = (draw: () => void) => { changed = draw; };

/** put: puts a whole board on. mark: brings every button of the page up to date. */
export function panelTry({ put, now, mark }: { put: (id: SewnId) => void; now: () => SewnId | undefined; mark: () => void }) {
  const box = document.createElement('div'), title = document.createElement('p'), on: [HTMLElement, () => boolean][] = [];
  const add = (name: string, act: () => void, is: () => boolean) => { const b = button(name, act); on.push([b, is]); return b; };
  title.textContent = 'Test page, not part of the game';
  box.className = 'panel-try'; box.hidden = true;
  box.append(title, row('', ...PANEL_BOARDS.map(id => add(sewnName(id), () => put(id), () => now() === id))).part,
    row('', ...([[false, 'Next steps if they fit'], [true, 'Always']] as const).map(([full, name]) => add(name, () => { LOOK.full = full; changed(); mark(); }, () => LOOK.full === full))).part);
  side().append(box);
  return {
    again() { for (const [b, is] of on) b.setAttribute('aria-pressed', String(is())); },
    show(open: boolean) { if (box.hidden === !open) return; box.hidden = !open; document.body.classList.toggle('tries-panel', open); if (open) side().inert = false; },
  };
}
