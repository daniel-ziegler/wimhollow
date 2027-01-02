// The page for the three paths through the first patches (rules/patch-ladders.ts, rules/features/ladders.ts): at each level three cards, the next step of each path, and a small bar that says what to do and starts the next fight.
import type { Role } from '../../../rules/first-role';
import { ITEMS, type ItemId } from '../../../rules/items';
import { LADDERS, PATHS } from '../../../rules/patch-ladders';
import type { LadderNews } from '../../../rules/features/ladders';
import { query } from '../../address';
import { KEY } from '../../keys';
import { hands } from '../../hands';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './ladders.css';

const NAMES: Record<Role, string> = { supporter: 'Supporter', fighter: 'Damage', protector: 'Tank' };
/** What each path begins with. */
const WEARS: Record<Role, string> = { supporter: 'bloom_staff', fighter: 'thorn_sword', protector: 'acorn_shield' };
/** Seconds in which nothing can be pressed, so that a last blow doesn't pick anything. */
const STAYS = 0.7;
const bagOpen = () => document.querySelector('#bag:not([hidden])') !== null;
const press = () => { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: `Key${KEY.patchwork}`, key: KEY.patchwork.toLowerCase(), bubbles: true })); };

export const ladders: StartScreen = app => {
  const hud = document.getElementById('hud')!, cards = document.createElement('div'), bar = document.createElement('div');
  let drawn = '';
  let news: LadderNews | null = null, since = 0, opens = false, waits = false;
  cards.id = 'ladders'; cards.hidden = true; cards.setAttribute('role', 'dialog'); cards.setAttribute('aria-modal', 'true'); cards.setAttribute('aria-labelledby', 'ladders-title');
  bar.id = 'ladder-bar'; bar.hidden = true;
  hud.append(cards, bar);
  const steps = (path: Role, nth: number) => `<span class="steps" aria-label="Step ${nth + 1} of ${LADDERS[path].length}">${LADDERS[path].map((_, i) => `<i class="${i < nth ? 'had' : i === nth ? 'now' : ''}"></i>`).join('')}</span>`;
  const card = ({ path, patch, nth }: LadderNews['offer'][number], i: number) => `<button type="button" data-pick="${patch}" data-path="${path}"><small>${NAMES[path]}</small>${picture(patch, false, true)}<strong>${ITEMS[patch].name}</strong><p>${LADDERS[path][nth]!.says}</p>${steps(path, nth)}${hands.touch ? '' : `<kbd>${i + 1}</kbd>`}</button>`;
  function open(now: LadderNews) {
    if (bagOpen()) press();
    cards.innerHTML = `<div class="dim"></div><div class="middle"><h2 id="ladders-title">Level ${now.level}: pick one</h2><div class="cards">${now.offer.map(card).join('')}</div></div>`;
    cards.hidden = false; since = performance.now(); window.dispatchEvent(new Event('blur')); // lets go of every key and press
  }
  const take = (patch?: string) => {
    if (cards.hidden || !patch || performance.now() - since < STAYS * 1000) return;
    cards.hidden = true; opens = true; app.ask('ladders', { pick: patch as ItemId });
  };
  const others = (path: Role) => `<span class="others">${PATHS.filter(p => p !== path).map(p => `<a href="${linkTo(p)}">Play the ${NAMES[p]}</a>`).join('')}</span>`;
  const linkTo = (path: Role) => { const all = new URLSearchParams(location.search); if (all.get('test') === 'rest') all.set('item', `ladder-${path}`); else { all.set('ladders', path); all.set('wear', `${WEARS[path]},leather_boots`); } return `/?${all}`; };
  function draw() {
    const now = news;
    bar.hidden = !now || now.state === 'pick';
    if (!now || bar.hidden) return;
    const { state, last, sewn, level, left, fell, path } = now, name = last ? ITEMS[last].name : '';
    const html = (state === 'won' ? ['<b>You won the last fight!</b>', others(path)]
      : state === 'fight' ? [`<b>Level ${level}</b><span>${left === 1 ? '1 enemy' : `${left} enemies`} left</span>`]
      : [`<b>Level ${level}</b>`, `<span>${!sewn && last ? `Put the ${name} on your Patchwork${hands.touch ? '' : ` (${KEY.patchwork})`}` : fell ? 'You fell. Move your patches, or try again.' : 'Ready for the next fight?'}</span>`, `<button type="button" data-go ${sewn ? 'class="ready"' : ''}>${fell ? 'Try again' : 'Fight'}</button>`]).join('');
    if (html !== drawn) bar.innerHTML = drawn = html;
  }
  cards.addEventListener('click', e => take((e.target as Element).closest<HTMLElement>('[data-pick]')?.dataset.pick));
  bar.addEventListener('click', e => { if (!(e.target as Element).closest('[data-go]')) return; if (bagOpen()) press(); app.ask('ladders', { go: true }); });
  addEventListener('keydown', e => {
    if (cards.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || ['Enter', 'Space'].includes(e.code)) return;
    e.stopImmediatePropagation();
    const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1];
    if (digit) { e.preventDefault(); take(news?.offer[Number(digit) - 1]?.patch); }
  }, true);
  return {
    welcome() { if (!query.has('ladders')) return; cards.hidden = true; },
    news(heard) {
      const was = news; news = heard as LadderNews; draw();
      waits = news.state === 'pick' && was?.state !== 'pick';
      if (news.state !== 'pick') cards.hidden = true;
      // The board comes up with the new patch, so that there is nothing to look for.
      if (opens && news.state === 'ready') { opens = false; if (!bagOpen()) setTimeout(press, 50); }
    },
    frame() { if (waits && news && document.getElementById('loading') === null) { waits = false; open(news); } },
    still: () => !cards.hidden,
  };
};
