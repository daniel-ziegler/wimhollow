// Beside the board: the patch that comes next, what on the board leads there, and how far it is. Below it a few that strong enemies teach. Pointing at a picture tells what the patch does.
import { kindOf } from '../../../rules/features/kinds';
import { RARE_KINDS } from '../../../rules/features/rares';
import type { LeadsNews } from '../../../rules/features/patch-steps';
import { ITEMS } from '../../../rules/items';
import { TRICKS } from '../../../rules/patch-tricks';
import { leadsNow, onLeads } from '../../leads';
import { drawnIn } from '../drawn';
import { picture } from '../pictures';
import './lead-card.css';

/** So many tricks at once, so that they stay a choice and not a list. */
const SHOWN = 3;
function told({ next, tricks }: LeadsNews): string[] {
  const some = tricks.slice(0, SHOWN).map(kind => {
    const patch = TRICKS[kind]!, { one } = kindOf({ kind }), rare = (RARE_KINDS as readonly string[]).includes(kind);
    return `<span class="trick" tabindex="0" data-tip="${patch}" data-note="Beat a ${rare ? '' : 'Veteran '}${one} to learn this.">${picture(patch)}</span>`;
  });
  const from = next?.from ? `Goes with your ${ITEMS[next.from].name}` : 'Something new';
  return [...(next ? [`<div class="next" tabindex="0" data-tip="${next.id}">${picture(next.id)}<div><small>Next patch</small><b>${ITEMS[next.id].name}</b><span>${from}</span></div>
    ${next.of ? `<p class="far"><i style="width:${Math.round((next.many / next.of) * 100)}%"></i><span>${next.of - next.many} more ${next.of - next.many === 1 ? 'enemy' : 'enemies'}</span></p>` : '<p class="far none"><span>Solve a puzzle for it</span></p>'}</div>`] : []), ...(some.length ? [`<div class="tricks"><small>Strong enemies teach</small>${some.join('')}</div>`] : [])];
}
/** Puts the card at the top of the list of pieces. */
export function leadCard(before: Element) {
  const card = document.createElement('div');
  card.className = 'lead'; card.hidden = true;
  before.before(card);
  const drawn = drawnIn(card), draw = () => { const news = leadsNow(), parts = news ? told(news) : []; card.hidden = !parts.length; drawn.draw(parts); };
  onLeads(draw); draw();
}
