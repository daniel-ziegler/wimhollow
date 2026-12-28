// Only for trying the panel beside the patchwork (/?test=patch-panel): a row above it with few and many patches, and its two looks. Nobody sees it anywhere else.
// It goes away, with LOOK in patchwork-sum.ts, once one look is chosen.
import { PANEL_BOARDS, sewnName, type SewnId } from '../../../rules/features/feel-try';
import { openEntry } from '../answered';
import { LOOK } from './patchwork-sum';

let wears: { put: (id: SewnId) => void; now: () => SewnId | undefined } | null = null;
/** The page for trying says how it puts a whole board on. */
export const onWearBoard = (on: NonNullable<typeof wears>) => { wears = on; };
const button = (what: string, name: string, on: boolean) => `<button type="button" data-panel="${what}" aria-pressed="${on}">${name}</button>`;
export const panelRow = () => (wears && openEntry()?.id === 'patch-panel' ? `<div class="panel-try">${PANEL_BOARDS.map(id => button(id, sewnName(id), wears!.now() === id)).join('')}<span></span>${button('full', 'Next steps', !LOOK.brief)}${button('brief', 'Short', LOOK.brief)}</div>` : '');
/** draw: shows the panel again. */
export function hearPanelRow(panel: HTMLElement, draw: () => void) {
  panel.addEventListener('click', e => {
    const what = (e.target as Element).closest<HTMLElement>('[data-panel]')?.dataset.panel;
    if (!what) return;
    if (what === 'full' || what === 'brief') LOOK.brief = what === 'brief'; else wears!.put(what as SewnId);
    draw();
  });
}
