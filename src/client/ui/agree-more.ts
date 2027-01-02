// For whoever ticked the box before it covered what `consent.all` stands for: asks once more, without touching their first yes.
import { consent } from '../consent';

/** An unticked box of its own, hidden for everybody else. Call `tell` whenever the screen it is on shows. */
export function agreeMore(id: string): { row: HTMLElement; tell(): void } {
  const row = document.createElement('div');
  row.className = 'agree'; row.hidden = true;
  row.innerHTML = `<input type="checkbox" id="${id}"><span><label for="${id}">Also record where my XP comes from, what I lose to and whether friends are near</label></span>`;
  const tick = row.querySelector('input')!;
  tick.addEventListener('change', () => { consent.all = tick.checked; });
  return { row, tell: () => { row.hidden = !consent.on || consent.all; tick.checked = consent.all; } };
}
