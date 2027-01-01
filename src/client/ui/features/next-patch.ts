// What to work toward next, on trial in the lab: three ideas, each a short moving picture out of the game, so that nobody has to read to choose. What somebody picks comes closer with every camp and strong enemy, wherever that is.
// Which three they see is in client/next-patch.ts, and what counts in rules/features/builds.ts. The pictures are films of the game itself, 270 by 192.
import { AREAS } from '../../../rules/areas-map';
import { STITCHES, type BuildsNews, type IdeaId } from '../../../rules/builds';
import { buildsNow } from '../../builds';
import { fightOf } from '../../fight';
import { ideaOf, madeOf, offersOf, type Named } from '../../next-patch';
import { picture } from '../pictures';
import { sizable } from '../sizable';
import fire from './films/fire.webp';
import knives from './films/knives.webp';
import lightning from './films/lightning.webp';
import shadow from './films/shadow.webp';
import top from './films/top.webp';
import wind from './films/wind.webp';
import { side, type App } from './screen';
import './builds.css';
import './next-patch.css';

const FILMS: Readonly<Record<IdeaId, string>> = { fire, knives, lightning, shadow, top, wind };
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

/** Within how many tiles an enemy counts as near. */
const CALM = 12;

export function nextPatch(app: App) {
  const { game } = app, page = document.createElement('section'), way = document.createElement('button');
  page.id = 'next-patch'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', 'What next?');
  way.id = 'next-patch-way'; way.type = 'button'; way.hidden = true;
  document.getElementById('hud')!.append(page); side().append(way);
  sizable(page, { name: 'next-patch', least: { w: 30, h: 20 }, most: { w: 80, h: 42 } });
  /** turn: how often they asked for others. done: what they have just finished. began: whether the first three were shown. */
  let turn = 0, done: IdeaId | null = null, began = false, waits = 0;

  const film = (idea: Named, tag: string) => `<button type="button" data-work="${idea.id}" class="${buildsNow.work === idea.id ? 'on' : ''}"><span class="film"><img src="${FILMS[idea.id]}" alt="">${tag}</span><b>${idea.name}</b></button>`;
  const bar = (id: IdeaId) => `<i class="bar" style="--part:${madeOf(id) / STITCHES.needs}"></i>`;
  function show() {
    const { work } = buildsNow, now = work && ideaOf(work), offers = offersOf(game, turn).filter(o => o.idea.id !== work), home = now?.home && AREAS.find(a => a.id === now.home)!.name.replace(/^The /, 'the ');
    const head = done ? `<p class="came">${ideaOf(done).patches.map(p => picture(p)).join('')}<span>Yours! Sew it on your patchwork.</span></p>` : '';
    page.innerHTML = `<button type="button" class="shut" aria-label="${work ? 'Close' : 'Later'}">${CROSS}</button><div class="in">${head}`
      + (now ? `<h2>${now.name}</h2><div class="now"><span class="film"><img src="${FILMS[now.id]}" alt=""></span><div>${bar(now.id)}<p>Beat camps and strong enemies, anywhere.</p>${home ? `<p><b>Twice as fast in ${home}.</b></p>` : ''}</div></div><h3>Or something else?</h3>` : `<h2>${done ? 'What next?' : 'What do you want to do?'}</h2>`)
      + `<div class="films">${offers.map(({ idea, why }) => film(idea, `${why ? `<em>Goes with your ${why}</em>` : ''}${madeOf(idea.id) ? bar(idea.id) : ''}`)).join('')}</div>`
      + (offers.length > 2 || turn ? '<button type="button" class="others">Show me others</button>' : '') + '</div>';
  }
  const draw = () => {
    const { choice, work } = buildsNow;
    way.hidden = !choice; if (!choice) { page.hidden = true; return; }
    way.innerHTML = work ? `${picture(ideaOf(work).patches.at(-1)!)}<span>${madeOf(work)}/${STITCHES.needs}</span>` : `${picture('spinning_top')}<span>What next?</span>`;
  };
  /** Waits until no enemy is near, so that nothing covers a fight. */
  const calmly = () => {
    clearTimeout(waits);
    const { x, z } = game.position;
    if (fightOf(game).nearest(x, z, CALM, true)) waits = window.setTimeout(calmly, 500); else if (done || !buildsNow.work) open(true);
  };
  const open = (is: boolean) => { page.hidden = !is; way.setAttribute('aria-expanded', String(is)); if (is) show(); else { done = null; page.innerHTML = ''; } };
  way.addEventListener('click', () => { open(page.hidden === true); way.blur(); });
  page.addEventListener('click', e => {
    const on = e.target as Element, work = on.closest<HTMLElement>('[data-work]')?.dataset.work;
    if (on.closest('.shut')) open(false);
    else if (on.closest('.others')) { turn++; show(); }
    else if (work) { app.ask('builds', { work }); open(false); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  return {
    draw,
    heard(news: BuildsNews) {
      if (!('work' in news)) return;
      draw();
      if (news.done) { done = news.done; turn = 0; waits = window.setTimeout(calmly, 1200); } else if (!began && !news.work) open(true);
      began = true;
    },
    key(code: string) { if (code !== 'Escape' || page.hidden) return false; open(false); return true; },
  };
}
