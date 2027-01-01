// Beside the board: the patch that you picked and what is left to do for it, or three short rows to pick one from. Pointing at a picture tells what the patch does.
import type { PicksNews } from '../../../rules/features/patch-picks';
import { ITEMS, type ItemId } from '../../../rules/items';
import { standingOf } from '../../levels';
import { hearPicks, leftToDo, onPicks, picksNow, rowsNow } from '../../patch-picks';
import { drawnIn } from '../drawn';
import { picture } from '../pictures';
import { patchLines } from '../tip';
import type { App, StartScreen } from './screen';
import './pick-card.css';

export const patchPicks: StartScreen = ({ game }) => ({ news(news) { hearPicks(game, news as unknown as PicksNews); } });

/** Puts the card at the top of the list of pieces. */
export function pickCard(app: App, before: Element) {
  const { game } = app, card = document.createElement('section');
  card.className = 'picks'; card.hidden = true; card.setAttribute('aria-label', 'Your next patch');
  before.before(card);
  /** They want another one than they picked. */
  let chooses = false;
  const drawn = drawnIn(card), parts = (): string[] => {
    const news = picksNow(game), rows = news ? rowsNow(game) : [];
    if (!news || (!rows.length && !news.pick)) return [];
    const { pick, earned } = news, { level, have, needs, ready, top } = standingOf(game);
    if (pick && !chooses) return [`<div class="next"><span class="of" tabindex="0" data-tip="${pick}">${picture(pick)}</span><div><small>Your next patch</small><b>${ITEMS[pick].name}</b></div><button type="button" data-picks="change">Change</button></div>
      <div class="what">${patchLines(pick)}</div><p class="far"><i style="width:${top ? 0 : ready ? 100 : Math.min(100, Math.round(have / needs * 100))}%"></i><span>${leftToDo(game)}</span></p>`];
    return [`<h3 class="${earned ? 'ready' : ''}">${earned ? `Pick ${earned > 1 ? `${earned} patches` : 'a patch'} to get now` : 'Pick your next patch'}</h3>${earned ? '' : '<p class="how">Your next level or puzzle brings it.</p>'}`,
      ...rows.map(row => `<div class="row"><small>${row.name}</small><div>${row.of.map(({ patch, from }) => { const { name } = ITEMS[patch], waits = from > level; return `<button type="button" data-pick="${patch}" data-tip="${patch}" ${waits ? `aria-disabled="true" data-note="From level ${from} on."` : ''} aria-label="${name}${waits ? `, from level ${from} on` : ''}" ${patch === pick ? 'aria-pressed="true"' : ''}>${picture(patch)}${waits ? `<b>Lv ${from}</b>` : ''}</button>`; }).join('')}</div></div>`)];
  };
  const draw = () => { const all = parts(); card.hidden = !all.length; drawn.draw(all); };
  card.addEventListener('click', event => {
    const at = (event.target as Element).closest<HTMLElement>('[data-pick], [data-picks]');
    if (!at || at.getAttribute('aria-disabled')) return;
    if (at.dataset.picks) chooses = true; else { chooses = false; app.ask('patchPicks', { pick: at.dataset.pick as ItemId }); }
    draw();
  });
  onPicks(() => { chooses = false; draw(); }); draw();
  return draw;
}
