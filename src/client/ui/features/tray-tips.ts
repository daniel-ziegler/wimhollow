// What each part of the building tray does, in a small box over it: on pointing at it for a moment, with the Tab key, or by holding a finger on it.
// tray.ts gives everything a `data-tip-title` and a `data-tip-text`, and the box reads them only when it opens.
import { hands } from '../../hands';

const WAITS_MS = 350, HOLD_MS = 450;
/** The two attributes for the box. Neither text may have a double quote in it. */
export const tipOf = (title: string, text: string) => `data-tip-title="${title}" data-tip-text="${text}"`;

/** The same for a finger, which can't draw a row and has no other button. */
const byFinger = (text: string) => text.replace(/\|[^|]*mouse[^|]*/g, '').replace(/ [^.|]*mouse button[^.]*\./g, '').replace(/, or hold and drag[^.]*/g, '').replace(/Click/g, 'Tap').replace(/click/g, 'tap');

export function trayTips(box: HTMLElement) {
  const tip = document.createElement('div'); tip.id = 'tray-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  document.getElementById('hud')!.append(tip);
  let over: HTMLElement | null = null, timer = 0, held = false;
  const hide = () => { clearTimeout(timer); over = null; tip.hidden = true; };
  const show = (on: HTMLElement) => {
    if (!on.isConnected || box.hidden) return;
    const { tipTitle = '', tipText = '' } = on.dataset, title = document.createElement('b'), at = on.getBoundingClientRect();
    title.textContent = tipTitle; tip.replaceChildren(title, ...(hands.touch ? byFinger(tipText) : tipText).split('|').map(line => { const p = document.createElement('p'); p.textContent = line; return p; }));
    tip.hidden = false;
    const { width, height } = tip.getBoundingClientRect(), left = Math.max(8, Math.min(innerWidth - width - 8, at.left + at.width / 2 - width / 2)), top = at.top - height - 12;
    tip.style.left = `${left}px`; tip.style.top = `${Math.max(8, top)}px`;
  };
  const wait = (e: Event, ms: number) => {
    const on = (e.target as Element).closest<HTMLElement>('[data-tip-title]');
    if (on === over) return;
    // Once one is open, the next opens at once.
    const open = !tip.hidden; hide(); over = on;
    if (on) timer = window.setTimeout(() => { held = hands.touch; show(on); }, open ? 0 : ms);
  };
  box.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') wait(e, WAITS_MS); });
  box.addEventListener('pointerleave', hide);
  box.addEventListener('focusin', e => { if (!hands.touch && (e.target as Element).matches(':focus-visible')) wait(e, 0); });
  box.addEventListener('focusout', hide);
  box.addEventListener('pointerdown', e => { held = false; hide(); if (e.pointerType !== 'mouse') wait(e, HOLD_MS); });
  for (const end of ['pointerup', 'pointercancel'] as const) box.addEventListener(end, e => { if (e.pointerType !== 'mouse') { clearTimeout(timer); if (held) setTimeout(hide, 2500); else hide(); } });
  box.addEventListener('contextmenu', e => e.preventDefault());
  // Whoever held a finger on something wanted to read about it, not to press it.
  box.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } else if (tip.hidden) clearTimeout(timer); }, true);
  addEventListener('keydown', hide);
  return { hide };
}
