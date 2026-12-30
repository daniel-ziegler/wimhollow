// The page of builds to go after, on trial: what a build gives you, what each piece takes and where that is, and a button to follow it. Nobody has to: a followed build is one more goal, and one press takes it away.
// The rules are in rules/features/builds.ts, and what belongs to a build is in rules/builds.ts.
import { AREAS } from '../../../rules/areas-map';
import { BUILDS, WHERE, type Build, type BuildsNews } from '../../../rules/builds';
import { ITEMS } from '../../../rules/items';
import { buildsNow, hearBuilds, needsOf, seenOf } from '../../builds';
import { drawnIn } from '../drawn';
import { kept } from '../pane';
import { picture } from '../pictures';
import { side, type StartScreen } from './screen';
import { nextPatch } from './next-patch';
import { wishList } from './wanted';
import './builds.css';

const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const builds: StartScreen = app => {
  const { game } = app, wishes = wishList(app), choice = nextPatch(app);
  const page = document.createElement('section'), way = document.createElement('button');
  page.id = 'builds'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', 'Builds');
  page.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"></div>`;
  const body = drawnIn(page.querySelector('.in')!);
  way.id = 'builds-way'; way.type = 'button'; way.hidden = true; way.innerHTML = `${picture('shadow_patch')}<span>Builds</span>`;
  document.getElementById('hud')!.append(page); side().append(way);
  for (const id of kept.read<string[]>('builds') ?? []) buildsNow.follows.add(id);

  const card = (build: Build) => {
    const seen = seenOf(game, build), on = buildsNow.follows.has(build.id), all = seen.every(s => s.as === 'yours');
    const rows = seen.map(({ piece, as }) => {
      const area = AREAS.find(a => a.id === piece.area)!.name.replace(/^The /, 'the ');
      if (as === 'hint') return `<article class="hint"><div class="art"><b>?</b></div><div><p>${piece.hint}</p></div></article>`;
      const needs = as === 'yours' ? '' : `<ul>${needsOf(piece).map(([item, of]) => { const has = Math.min(of, game.bag[item] ?? 0); return `<li class="${has < of ? '' : 'has'}">${picture(item)}<b>${has}/${of}</b><span>${ITEMS[item].name}<small>${WHERE[item] ?? area}</small></span></li>`; }).join('')}</ul>`;
      return `<article class="${as}"><div class="art">${picture(piece.patch)}</div><div><h4>${ITEMS[piece.patch].name}${as === 'yours' ? '<em>Yours</em>' : ''}</h4><p>${piece.gets}</p></div>${needs}</article>`;
    }).join('');
    const more = seen.length < build.pieces.length ? '<p class="more">There is more to it, somewhere else.</p>' : '';
    const follow = all ? '' : `<button type="button" data-follow="${build.id}" aria-pressed="${on}">${on ? 'Stop following' : 'Follow'}</button><p class="note">${on ? 'It is on your goals and your map.' : 'Puts the next step on your goals and your map. You can stop at any time.'}</p>`;
    return `<h3>${build.name}</h3><p class="gets">${build.gets}</p>${follow}${rows}${more}${all ? '<p class="more">You have every piece of it.</p>' : ''}`;
  };
  const draw = () => {
    const on = buildsNow.on && !buildsNow.wishes && !buildsNow.choice;
    way.hidden = !on; if (!on) page.hidden = true;
    if (!page.hidden) body.draw(['<h2>Builds</h2>', ...(BUILDS as readonly Build[]).map(build => `<div>${card(build)}</div>`)]);
  };
  const open = (is: boolean) => { page.hidden = !is; way.setAttribute('aria-expanded', String(is)); draw(); };
  way.addEventListener('click', () => { open(page.hidden === true); way.blur(); });
  page.addEventListener('click', e => {
    const on = e.target as Element, id = on.closest<HTMLElement>('[data-follow]')?.dataset.follow;
    if (on.closest('.shut')) open(false);
    else if (id) { if (!buildsNow.follows.delete(id)) buildsNow.follows.add(id); kept.write('builds', [...buildsNow.follows]); draw(); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  return {
    welcome() { buildsNow.on = false; buildsNow.dark.clear(); buildsNow.choice = false; draw(); wishes.draw(); choice.draw(); },
    frame(now) { wishes.frame(now); },
    changed() { draw(); wishes.changed(); choice.draw(); },
    news(news) { const was = buildsNow.on; hearBuilds(news as BuildsNews); if (!was) draw(); wishes.heard(); choice.heard(news as BuildsNews); if ('work' in (news as BuildsNews)) draw(); },
    key(code) { if (wishes.key(code) || choice.key(code)) return true; if (page.hidden || code !== 'Escape') return false; open(false); return true; },
  };
};
