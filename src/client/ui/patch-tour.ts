// Only for trying: the bar while somebody plays an order of the patches (/?test=patches&step=4). It opens the next step as the game would, brings one more patch, and calls enemies. All steps on one screen are in patch-plan.ts, and what happens in the world in rules/features/patch-tour.ts.
import { ITEMS, type ItemId } from '../../rules/items';
import { COMES, IDEAS, nameOfStep, planText, standAt, TRIGGERS } from '../../rules/patch-plan';
import { playingOf } from '../../rules/features/patch-tour';
import { query } from '../address';
import { hearTags } from '../tags-shown';
import type { App } from './features/screen';
import { draft, keepDraft, linkTo } from './patch-kept';
import { picture } from './pictures';
import { describeSetup } from './setup';
import { patchLines } from './tip';
import './patch-tour.css';

/** There the bar would lie over the fight. */
const SMALL = matchMedia('(max-width: 740px), (max-height: 500px)');

export function patchTour(app: App) {
  const playing = playingOf(query);
  if (!playing) return;
  const { plan } = playing, { steps } = plan, bar = document.createElement('section'), choice = document.createElement('div');
  let { at } = playing, fights = false, all = false, folded = SMALL.matches, left: ItemId[] = [], offered: ItemId[] = [], fresh: ItemId[] = steps[at]!.patches.slice(0, steps[at]!.first);
  const begin = () => { left = steps[at]!.patches.slice(steps[at]!.first); hearTags(steps.slice(0, at + 1).some(s => s.id === 'collections')); };
  const ask = (what: Record<string, unknown>) => { app.ask('patchLessons', what); };
  const mine = draft(), isMine = planText(mine.plan) === planText(plan);
  function draw() {
    const step = steps[at]!, done = mine.approved.has(step.id), button = (does: string, text: string, off = false) => `<button type="button" data-do="${does}"${off ? ' disabled' : ''}>${text}</button>`;
    bar.classList.toggle('folded', folded);
    bar.innerHTML = `<button type="button" class="fold" data-do="fold" aria-expanded="${!folded}"><small>Step ${at + 1} of ${steps.length}</small><strong>${nameOfStep(step.id)}</strong><i></i></button><div><p>${IDEAS[step.id]}</p><small>Opens after ${TRIGGERS[step.trigger].short}.</small></div>`
      + (fresh.length ? `<p class="fresh"><b>New</b>${fresh.map(p => `<span>${picture(p)}${ITEMS[p].name}</span>`).join('')}</p>` : '')
      + button('foes', fights ? 'Send enemies away' : 'Call enemies') + button('patch', left.length ? `Next patch (${left.length} left)` : 'No more patches here', !left.length)
      + `<button type="button" class="next" data-do="next"${steps[at + 1] ? '' : ' disabled'}>${steps[at + 1] ? `Next step: ${nameOfStep(steps[at + 1]!.id)}` : 'This is the last step'}</button>`
      + (at && !all ? button('all', 'Give me all earlier patches') : '') + (isMine ? `<button type="button" data-do="approve" aria-pressed="${done}">${done ? 'Approved' : 'Approve this step'}</button>` : '') + button('back', 'All steps');
    choice.hidden = !offered.length;
    choice.innerHTML = offered.length ? `<div class="offer"><h2>Choose one</h2><div>${offered.map(p => `<button type="button" data-patch="${p}">${picture(p)}<strong>${ITEMS[p].name}</strong><span class="tip-text">${patchLines(p)}</span></button>`).join('')}</div></div>` : '';
  }
  const take = (patch: ItemId) => { left = left.filter(p => p !== patch); offered = []; fresh = [patch]; ask({ teach: patch }); draw(); };
  const any = (from: ItemId[]) => from[Math.floor(Math.random() * from.length)]!;
  bar.id = 'patch-tour'; choice.id = 'patch-choice';
  bar.addEventListener('click', e => {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-do]'), does = button?.dataset.do;
    // So that Space and Enter are for the game again.
    button?.blur();
    if (does === 'fold') folded = !folded;
    else if (does === 'foes') { fights = !fights; folded ||= fights && SMALL.matches; ask({ foes: fights ? standAt(plan, at).foes : '' }); }
    else if (does === 'patch') {
      const { comes } = steps[at]!;
      if (comes === 'choose' && left.length > 1) { const one = any(left); offered = [one, any(left.filter(p => p !== one))]; } else { take(comes === 'random' ? any(left) : left[0]!); return; }
    } else if (does === 'next' && steps[at + 1]) {
      at++; offered = []; all = false; folded = SMALL.matches; begin(); fresh = steps[at]!.patches.slice(0, steps[at]!.first);
      // The game says what is new only once a fight is over.
      if (fights) { fights = false; ask({ foes: '' }); }
      ask({ open: at, plan: planText(plan) });
      history.replaceState(null, '', linkTo(plan, at));
    } else if (does === 'all') { all = true; ask({ all: at, plan: planText(plan) }); }
    else if (does === 'approve') { const { id } = steps[at]!; if (!mine.approved.delete(id)) mine.approved.add(id); keepDraft(mine); }
    else if (does === 'back') { location.assign(linkTo(plan)); return; }
    draw();
  });
  choice.addEventListener('click', e => { const patch = (e.target as Element).closest<HTMLElement>('[data-patch]')?.dataset.patch as ItemId | undefined; if (patch) take(patch); });
  for (const box of [bar, choice]) for (const type of ['wheel', 'pointerdown'] as const) box.addEventListener(type, e => e.stopPropagation());
  describeSetup(() => ({ link: linkTo(plan, at), step: steps[at]!.id, comes: COMES[steps[at]!.comes], plan: planText(plan) }));
  begin(); draw();
  document.getElementById('hud')!.append(bar, choice);
}
