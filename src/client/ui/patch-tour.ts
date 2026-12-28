// Only for trying: the bar on /?test=patches that goes from one step of the patches to the next. Each opens the page anew, as a player stands there by then (rules/features/patch-tour.ts).
import { PATCH_STEPS } from '../../rules/patch-order';
import { stopOf, TOUR } from '../../rules/features/patch-tour';
import { query } from '../address';
import { hearTags } from '../tags-shown';
import './patch-tour.css';

export function patchTour() {
  const id = stopOf(query.get('step'));
  if (!id) return;
  const at = PATCH_STEPS.findIndex(s => s.id === id), { when, line } = TOUR[id], bar = document.createElement('section');
  hearTags(at >= PATCH_STEPS.findIndex(s => s.id === 'collections'));
  bar.id = 'patch-tour';
  bar.innerHTML = `<div><h2>${at + 1} of ${PATCH_STEPS.length}: ${PATCH_STEPS[at]!.name}</h2><p>${line}</p><small>Opens: ${when}.</small></div><button type="button" aria-label="The step before">‹</button><button type="button" aria-label="The next step">›</button>`;
  bar.querySelectorAll('button').forEach((button, i) => {
    const to = at + (i ? 1 : -1);
    button.disabled = !PATCH_STEPS[to];
    button.addEventListener('click', () => { const next = new URL(location.href); next.searchParams.set('step', String(to + 1)); location.href = next.href; });
  });
  document.getElementById('hud')!.append(bar);
}
