// "Inventory full", for a moment: over your head, and in place of the number on the inventory's tab (unfold.css).
import type { App } from './features/screen';
import { overHeads } from './over-heads';
import './full-sign.css';

/** In milliseconds. */
const STAYS = 2200;
const SHAKES = [{ transform: 'none', easing: 'ease' }, { transform: 'translateX(-4px)', offset: .25, easing: 'ease' }, { transform: 'translateX(3px)', offset: .55, easing: 'ease' }, { transform: 'translateX(-2px)', offset: .8, easing: 'ease' }, { transform: 'none' }];
let sign: HTMLElement | null = null, timer = 0;
export function showFull(app: App) {
  const hud = document.getElementById('hud')!, { x, z } = app.game.position;
  // It stays in the page once made, because each new part of `#hud` makes the browser work out the looks of all of it again, mid-fight.
  if (!sign) { sign = document.createElement('b'); sign.className = 'full-sign'; sign.setAttribute('role', 'status'); overHeads().prepend(sign); }
  sign.hidden = false;
  sign.innerHTML = '<span>Inventory full</span>';
  hud.classList.add('is-full');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const tab of hud.querySelectorAll('#hotbar .unfold')) tab.animate(SHAKES, 450);
  app.pin(sign, { x, y: 2.1, z });
  clearTimeout(timer);
  timer = window.setTimeout(() => { hud.classList.remove('is-full'); if (sign) { app.pin(sign, null); sign.hidden = true; } }, STAYS);
}
