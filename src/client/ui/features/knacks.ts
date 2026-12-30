// The window of a profession: its level, and the two knacks at each big jump, of which you pick one. A click on a level at the top of the bag opens it. The rules are in rules/features/knacks.ts.
import type { KnackNews } from '../../../rules/features/knacks';
import type { SkillNews } from '../../../rules/features/skills';
import { BIG, CRAFTS, FROM, isCraft, isKnack, KNACKS, knacksAt, levelAt, smallsText, SWAP, titleOf, type Craft } from '../../../rules/professions';
import { learned, picked } from '../../skills';
import { cookbook } from '../cooking-page';
import { picture } from '../pictures';
import { hearSkill } from '../skill-up';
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
  let craft: Craft | null = null, from: string | null = null;

  function draw() {
    if (!craft) return;
    const points = learned[craft], level = levelAt(points), next = FROM[level], small = smallsText(craft, level), pays = (game.bag.glow_gem ?? 0) >= SWAP.glow_gem;
    const rows = BIG.map(at => {
      const [a, b] = knacksAt(craft!, at), open = level >= at, mine = [a, b].find(id => id && picked.has(id));
      const one = (id: typeof a) => { if (!id) return ''; const on = open && id === mine, swap = open && mine !== undefined && !on, { name, text, item } = KNACKS[id];
        return `<button type="button" data-pick="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${!open || (swap && !pays) ? 'disabled' : ''}>${picture(item, false, true)}<span><b>${name}</b>${text}</span><em>${on ? 'Yours' : swap ? `Swap for ${SWAP.glow_gem} Gem fruit` : open ? 'Pick' : `Level ${at}`}</em></button>`; };
      return `<section class="${open ? '' : 'later'}"><h3>${titleOf(craft!, at)}<small>Level ${at}</small></h3><div>${one(a)}<i>or</i>${one(b)}</div></section>`;
    });
    const focus = (document.activeElement as HTMLElement | null)?.dataset?.pick;
    box.innerHTML = `<div class="card"><h2>${titleOf(craft, level)}</h2><p class="so-far"><b>${CRAFTS[craft].name} level ${level}</b><i aria-hidden="true"><u style="width:${next ? Math.round((points - FROM[level - 1]!) / (next - FROM[level - 1]!) * 100) : 100}%"></u></i><span>${next ? `${points} of ${next} points` : 'The highest level'}</span></p>${small ? `<p class="soft">${small}</p>` : ''}${rows.join('')}<button type="button" class="shut" aria-label="Close">${CROSS}</button></div>`;
    if (focus) box.querySelector<HTMLElement>(`[data-pick="${focus}"]`)?.focus();
  }
  function show(what: Craft | null) {
    if (!what && !craft) return;
    const back = from; craft = what; box.hidden = !what; from = what ? `${what}-level` : null;
    if (what) { draw(); box.focus(); } else if (back) document.querySelector<HTMLElement>(`#bag [data-at="${back}"]`)?.focus();
  }
  // Before the bag's own listeners, for which a click on a sign means nothing.
  addEventListener('click', e => { const to = (e.target as Element | null)?.closest?.<HTMLElement>('#bag .your-levels [data-craft]')?.dataset.craft; if (isCraft(to)) { e.preventDefault(); e.stopImmediatePropagation(); show(to); } }, true);
  box.addEventListener('click', e => {
    const on = e.target as Element, pick = on.closest<HTMLElement>('[data-pick]')?.dataset.pick;
    if (on === box || on.closest('.shut')) show(null); else if (isKnack(pick) && !picked.has(pick)) app.ask('knacks', { pick });
  });
  addEventListener('keydown', e => {
    if (!craft) return;
    // Nothing behind it hears a key.
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyI') { e.preventDefault(); show(null); }
  }, true);
  return {
    welcome() { picked.clear(); show(null); },
    news(news) { if ('learned' in (news as object)) { hearSkill(news as unknown as SkillNews); draw(); return; } const now = news as unknown as KnackNews; picked.clear(); for (const id of now.picked) if (isKnack(id)) picked.add(id); draw(); cookbook.heard(); },
  };
};
