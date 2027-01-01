// Beside the board: the patch that you picked and what is left to do for it, or three short rows to pick one from. Pointing at a picture tells what the patch does.
import type { PicksNews } from '../../../rules/features/patch-picks';
import { ITEMS, type ItemId } from '../../../rules/items';
import { PENDANTS } from '../../../rules/teaches';
import { standingOf } from '../../levels';
import { hearPicks, leftToDo, onPicks, picksNow, rowsNow, towardLevel } from '../../patch-picks';
import { drawnIn } from '../drawn';
import { picture } from '../pictures';
import { gainOf } from '../pick-gain';
import { lessonNow } from '../../patch-teacher';
import { chainPractice } from './patch-teacher';
import type { App, StartScreen } from './screen';
import './pick-card.css';

/** In milliseconds: how often it looks whether the way to the next patch has changed, because XP, shrines and pendants come from elsewhere. */
const LOOKS = 700;
const drawsToo = new Set<() => void>();
export const patchPicks: StartScreen = ({ game }) => {
  let next = 0;
  return { news(news) { hearPicks(game, news as unknown as PicksNews); }, frame() { const now = performance.now(); if (now < next) return; next = now + LOOKS; for (const draw of drawsToo) draw(); } };
};

/** Puts the card at the top of the list of pieces. */
export function pickCard(app: App, before: Element) {
  const { game } = app, card = document.createElement('div');
  card.className = 'picks'; card.hidden = true; card.setAttribute('role', 'group'); card.setAttribute('aria-label', 'Your next patch');
  before.before(card);
  /** They want another one than they picked. */
  let chooses = false;
  const drawn = drawnIn(card), parts = (): string[] => {
    const news = picksNow(game), rows = news ? rowsNow(game) : [];
    if (!news) return [];
    const { pick, earned } = news, { level } = standingOf(game), { have, needs, ready, top } = towardLevel(game), weapon = game.worn.weapon, gain = (patch: ItemId) => (weapon ? gainOf(weapon, patch) : '');
    const chains = PENDANTS.some(id => game.bag[id]) && lessonNow(game) === 'chain' ? ['<h3 class="ready">New: chains</h3>', '<p class="how">With a pendant, patches can set each other off.</p>', '<button type="button" data-picks="chain">Try it out</button>'] : [];
    if (pick && !chooses) return [...chains, '<h3>Your next patch</h3>', `<div class="next"><span class="of" tabindex="0" data-tip="${pick}">${picture(pick)}</span><div><b>${ITEMS[pick].name}</b>${gain(pick) ? `<span class="gain">${gain(pick)}</span>` : ''}</div></div>`,
      `<p class="far"><i style="width:${top ? 0 : ready ? 100 : Math.min(100, Math.round(have / needs * 100))}%"></i><span>${leftToDo(game)}</span></p>`, '<button type="button" data-picks="change">Pick another</button>'];
    if (!rows.length) return chains;
    return [...chains, `<h3 class="${earned ? 'ready' : ''}">${earned ? `Pick ${earned > 1 ? `${earned} patches` : 'a patch'} to get now` : 'Pick your next patch'}</h3>`, earned ? '' : '<p class="how">Your next level or puzzle brings it.</p>',
      ...rows.map(row => `<div class="sort"><small>${row.name}</small><div>${row.of.map(({ patch, from }) => {
        const { name } = ITEMS[patch], waits = from > level, notes = [waits ? `From level ${from} on.` : '', gain(patch) ? `About ${gain(patch)}.` : ''].filter(Boolean).join(' ');
        return `<button type="button" data-pick="${patch}" data-tip="${patch}" data-note="${notes}" ${waits ? 'aria-disabled="true"' : ''} aria-label="${name}. ${notes}" ${patch === pick ? 'aria-pressed="true"' : ''}>${picture(patch)}${waits ? `<b>Lv ${from}</b>` : ''}</button>`;
      }).join('')}</div></div>`)];
  };
  const draw = () => { if (!card.closest('#bag')?.checkVisibility()) return; const all = parts(); card.hidden = !all.length; drawn.draw(all); };
  card.addEventListener('click', event => {
    const at = (event.target as Element).closest<HTMLElement>('[data-pick], [data-picks]');
    if (!at || at.getAttribute('aria-disabled')) return;
    if (at.dataset.picks === 'chain') { chainPractice.start?.(); return; }
    if (at.dataset.picks) chooses = true; else { chooses = false; app.ask('patchPicks', { pick: at.dataset.pick as ItemId }); }
    draw();
  });
  onPicks(() => { chooses = false; draw(); }); draw();
  drawsToo.add(draw);
  return draw;
}
