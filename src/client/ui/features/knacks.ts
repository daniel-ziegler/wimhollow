// The window of a profession: its level, and the knacks at each big jump, of which you pick one. A click on a level at the top of the bag opens it. The rules are in rules/features/knacks.ts.
import type { MarkNews } from '../../../rules/features/hunt';
import type { FlowNews, KnackNews, PaceNews } from '../../../rules/features/knacks';
import type { SkillNews } from '../../../rules/features/skills';
import { bigsOf, CRAFTS, FROM, isCraft, isKnack, KNACKS, knacksAt, levelAt, NO_FLOW, OUT_TEXT, RUN_TEXT, SWAP, titleOf, rankOf, type Craft, type KnackId } from '../../../rules/professions';
import { lacks, soFar, hunt, learned, picked, setFlow, trial } from '../../skills';
import { cookbook } from '../cooking-page';
import { picture } from '../pictures';
import { hearSkill } from '../skill-up';
import { goingSigns } from './going';
import './knacks.css';
import type { StartScreen } from './screen';

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
export const knacks: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const box = document.createElement('div');
  box.id = 'knacks'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Pick a knack');
  // Not in #hud, where an open bag takes every click from what else is there.
  document.body.append(box);
  const going = goingSigns(app);
  let craft: Craft | null = null, from: string | null = null, whole = false;

  function draw() {
    if (!craft) return;
    const points = learned[craft], level = levelAt(craft, points), begins = FROM[craft][level - 1]!, next = FROM[craft][level], small = soFar(craft, level), pays = (game.bag.glow_gem ?? 0) >= SWAP.glow_gem;
    // On a phone only this one shows at first: where a pick is still open, or else the last one reached.
    const bigs = bigsOf(craft), now = bigs.find(at => level >= at && !knacksAt(craft!, at).some(id => picked.has(id))) ?? bigs.filter(at => level >= at).at(-1) ?? bigs[0];
    const rows = bigs.map(at => {
      const all = knacksAt(craft!, at), open = level >= at, mine = all.find(id => picked.has(id));
      const one = (id: KnackId) => { const on = open && id === mine, swap = open && mine !== undefined && !on, { name, text, item } = KNACKS[id], lack = lacks(id);
        return `<button type="button" data-pick="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${!open || lack || (swap && !pays) ? 'disabled' : ''}>${picture(item, false, true)}<span><b>${name}</b>${text}${lack ? ` <strong>${lack}</strong>` : ''}</span><em>${lack && open ? 'Not yet' : on ? 'Yours' : swap ? `Swap for ${SWAP.glow_gem} Gem fruit` : open ? 'Pick' : `Level ${at}`}</em></button>`; };
      return `<section class="${open ? '' : 'later'}${at === now ? ' now' : ''}"><h3>${rankOf(craft!, at)}<small>Level ${at}</small></h3><div style="--many:${all.length}">${all.map(one).join('')}</div></section>`;
    });
    const down = box.querySelector('.all')?.scrollTop ?? 0, focus = (document.activeElement as HTMLElement | null)?.dataset?.pick;
    box.innerHTML = `<div class="card"><div class="all"><h2>${titleOf(craft, level)}</h2><p class="so-far"><b>${CRAFTS[craft].name} level ${level}</b><i aria-hidden="true"><u style="width:${next ? Math.round((points - begins) / (next - begins) * 100) : 100}%"></u></i><span>${next ? `${points} of ${next} points` : 'The highest level'}</span></p>${small ? `<p class="soft">${small}</p>` : ''}${craft === 'gathering' ? `<p class="soft">${RUN_TEXT}. ${OUT_TEXT}.</p>` : ''}${rows.join('')}<button type="button" class="more" aria-expanded="${whole}">${whole ? 'Only this level' : 'Show all levels'}</button></div><button type="button" class="shut" aria-label="Close">${CROSS}</button></div>`;
    box.classList.toggle('whole', whole);
    box.querySelector('.all')!.scrollTop = down;
    if (focus) box.querySelector<HTMLElement>(`[data-pick="${focus}"]`)?.focus();
  }
  function show(what: Craft | null) {
    if (!what && !craft) return;
    const back = from; craft = what; whole = false; box.hidden = !what; from = what ? `${what}-level` : null;
    if (what) { draw(); box.focus(); } else if (back) document.querySelector<HTMLElement>(`#bag [data-at="${back}"]`)?.focus();
  }
  // Before the bag's own listeners, for which a click on a sign means nothing.
  addEventListener('click', e => { const to = (e.target as Element | null)?.closest?.<HTMLElement>('#bag .your-levels [data-craft]')?.dataset.craft; if (isCraft(to)) { e.preventDefault(); e.stopImmediatePropagation(); show(to); } }, true);
  box.addEventListener('click', e => {
    const on = e.target as Element, pick = on.closest<HTMLElement>('[data-pick]')?.dataset.pick;
    if (on === box || on.closest('.shut')) show(null); else if (on.closest('.more')) { whole = !whole; draw(); box.querySelector<HTMLElement>('.more')?.focus({ preventScroll: true }); if (!whole) box.querySelector('.all')!.scrollTop = 0; } else if (isKnack(pick) && !picked.has(pick)) app.ask('knacks', { pick });
  });
  addEventListener('keydown', e => {
    if (!craft) return;
    // Nothing behind it hears a key.
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyI') { e.preventDefault(); show(null); }
  }, true);
  return {
    frame() { going.frame(); },
    welcome() { trial.on = false; picked.clear(); game.fleet = 1; setFlow(NO_FLOW); hunt.mark = null; show(null); going.draw(); },
    news(news) {
      const now = news as unknown as SkillNews | KnackNews | PaceNews | FlowNews | MarkNews | { trial: boolean } | { panel: true };
      if ('trial' in now) { trial.on = now.trial; cookbook.heard(); return; }
      if ('panel' in now) { going.trial(); return; }
      if ('pace' in now) game.fleet = now.pace;
      else if ('flow' in now) { setFlow(now.flow); going.draw(); }
      else if ('mark' in now) hunt.mark = now.mark;
      else if ('learned' in now) { hearSkill(now); draw(); going.draw(); }
      else { picked.clear(); for (const id of now.picked) if (isKnack(id)) picked.add(id); draw(); going.draw(); cookbook.heard(); }
    },
  };
};
