// "Inventory full", for a moment: over your head, and in place of the number on the inventory's tab (unfold.css).
import type { App } from './features/screen';
import './full-sign.css';

/** In milliseconds. */
const STAYS = 2200;
let sign: HTMLElement | null = null, timer = 0;
export function showFull(app: App) {
  const hud = document.getElementById('hud')!, { x, z } = app.game.position;
  if (!sign) { sign = document.createElement('b'); sign.className = 'full-sign'; sign.setAttribute('role', 'status'); hud.prepend(sign); }
  sign.innerHTML = '<span>Inventory full</span>';
  hud.classList.remove('is-full'); void sign.offsetWidth; hud.classList.add('is-full');
  app.pin(sign, { x, y: 2.1, z });
  clearTimeout(timer);
  timer = window.setTimeout(() => { hud.classList.remove('is-full'); if (sign) { app.pin(sign, null); sign.remove(); sign = null; } }, STAYS);
}
