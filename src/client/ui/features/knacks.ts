// The window of a profession: its level, and the knacks at each big jump, of which you pick one. At the last level you pick any one more. A click on a level at the top of the bag opens it. The rules are in rules/features/knacks.ts.
import type { FlowNews, KnackNews, PaceNews, WaveNews } from '../../../rules/features/knacks';
import type { SkillNews } from '../../../rules/features/skills';
import { bigsOf, CRAFTS, freeOf, FROM, isCraft, isFreeAt, isKnack, KNACKS, knacksAt, levelAt, NO_FLOW, pickedAt, picksOf, SWAP, titleOf, rankOf, type Craft, type KnackId } from '../../../rules/professions';
import { choppingOf } from '../../chopping/chopping';
import { learned, picked, setFlow, stacksGrow, waiting } from '../../skills';
import { trades } from '../../trades';
import { cookbook } from '../cooking-page';
import { picture } from '../pictures';
import { sizable } from '../sizable';
import { levelTable, pickText } from '../level-lines';
import { hearSkill, tellLost } from '../skill-up';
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
  const card = Object.assign(document.createElement('div'), { className: 'card' }); box.append(card);
  sizable(card, { name: 'knacks', least: { w: 42, h: 20 }, over: true });
  const signs = goingSigns();
  let craft: Craft | null = null, from: string | null = null, whole = false;

  function draw() {
    if (!craft) return;
    const points = learned[craft], level = levelAt(craft, points), begins = FROM[craft][level - 1]!, next = FROM[craft][level], pays = (game.bag.glow_gem ?? 0) >= SWAP.glow_gem;
    // On a phone only this one shows at first: where a pick is still open, or else the last one reached.
    const bigs = picksOf(craft), now = waiting(craft)[0] ?? bigs.filter(at => level >= at).at(-1) ?? bigs[0], last = freeOf(craft, picked);
    const one = (id: KnackId, at: number, mine: KnackId | undefined, free = false) => { const open = level >= at, on = open && id === mine, swap = open && mine !== undefined && !on, { name, item } = KNACKS[id];
      return `<button type="button" data-pick="${id}" ${free ? 'data-free' : ''} class="${on ? 'on' : ''}" aria-pressed="${on}" ${!open || (swap && !pays) ? 'disabled' : ''}>${picture(item, false, true)}<span><b>${name}</b><small>${pickText(id)}</small></span><em>${on ? 'Yours' : swap ? `Swap for ${SWAP.glow_gem} Gem fruit` : open ? 'Pick' : `Level ${at}`}</em></button>`; };
    const rows = bigs.map(at => {
      const free = isFreeAt(craft!, at), all = knacksAt(craft!, at), mine = pickedAt(craft!, at, picked), open = level >= at;
      // Whoever skipped a level takes that pick first, so only what is left of the levels where they have one can be the free one.
      const left = bigsOf(craft!).filter(b => b < at && pickedAt(craft!, b, picked)).map(b => ({ b, ids: knacksAt(craft!, b).filter(id => id !== pickedAt(craft!, b, picked)) }));
      const inside = !free ? all.map(id => one(id, at, mine)).join('') : !open ? '<p>Pick any one more that you haven’t taken yet, from any level.</p>' : left.length ? left.map(({ b, ids }) => `<h4>From level ${b}</h4>${ids.map(id => one(id, at, last, true)).join('')}`).join('') : '<p>Pick one at the levels above first.</p>';
      return `<section class="${open ? '' : 'later'}${at === now ? ' now' : ''}${free ? ' free' : ''}"><h3>${rankOf(craft!, at)}<small>Level ${at}</small></h3><div style="--many:${free ? 3 : all.length}">${inside}</div></section>`;
    });
    const down = box.querySelector('.all')?.scrollTop ?? 0, focus = (document.activeElement as HTMLElement | null)?.dataset?.pick;
    card.innerHTML = `<div class="all"><h2>${titleOf(craft, level)}</h2><p class="so-far"><b>${CRAFTS[craft].name} level ${level}</b><i aria-hidden="true"><u style="width:${next ? Math.round((points - begins) / (next - begins) * 100) : 100}%"></u></i><span>${next ? `${Math.floor(points - begins)} / ${next - begins} XP` : 'The highest level'}</span></p>${levelTable(craft)}${rows.join('')}<button type="button" class="more" aria-expanded="${whole}">${whole ? 'Only this level' : 'Show all levels'}</button></div><button type="button" class="shut" aria-label="Close">${CROSS}</button>`;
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
    if (on === box || on.closest('.shut')) show(null); else if (on.closest('.more')) { whole = !whole; draw(); box.querySelector<HTMLElement>('.more')?.focus({ preventScroll: true }); if (!whole) box.querySelector('.all')!.scrollTop = 0; } else if (isKnack(pick) && !picked.has(pick)) app.ask('knacks', { pick, ...(on.closest('[data-free]') && { free: true }) });
  });
  addEventListener('keydown', e => {
    if (!craft) return;
    // Nothing behind it hears a key.
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyI') { e.preventDefault(); show(null); }
  }, true);
  /** The bag knows how large its stacks are, which nothing sends along with it. */
  const grow = () => { game.grows = stacksGrow(); };
  return {
    welcome() { picked.clear(); trades.fresh.clear(); game.fleet = 1; setFlow(NO_FLOW); show(null); signs.draw(); grow(); },
    news(news) {
      const now = news as SkillNews | KnackNews | PaceNews | FlowNews | WaveNews;
      if ('pace' in now) game.fleet = now.pace;
      else if ('wave' in now) choppingOf(game).quake(now.wave);
      else if ('flow' in now) { setFlow(now.flow); signs.draw(); }
      else if ('learned' in now) { hearSkill(now); grow(); draw(); signs.draw(); }
      else { if (now.all !== undefined) trades.all = now.all; if (now.lost) tellLost(); picked.clear(); for (const id of now.picked) if (isKnack(id)) picked.add(id); grow(); draw(); signs.draw(); cookbook.heard(); }
    },
  };
};
