// Beside the board: the patch that you picked and what is left to do for it, or three short rows to pick one from. Pointing at a picture tells what the patch does.
import type { PicksNews } from '../../../rules/features/patch-picks';
import { ITEMS, type ItemId } from '../../../rules/items';
import { isPatch, pocketsIn, roomOf } from '../../../rules/patchwork';
import { CHAIN_GIFT } from '../../../rules/patch-ways';
import { PENDANTS } from '../../../rules/teaches';
import { standingOf } from '../../levels';
import { hearPicks, leftToDo, onPicks, picksNow, rowsNow, takes, towardLevel } from '../../patch-picks';
import { ROLE_IDS, ROLES } from '../../../rules/first-role';
import { leanOf } from '../../first-role';
import { drawnIn } from '../drawn';
import { patchLines, stayCalm } from '../tip';
import { picture } from '../pictures';
import { gainOf } from '../pick-gain';
import { lessonNow, teacherNews } from '../../patch-teacher';
import { chainPractice } from './patch-teacher';
import { boardNow } from './patchwork';
import type { App, StartScreen } from './screen';
import './pick-card.css';

/** In milliseconds: how often it looks whether the way to the next patch has changed, because XP, shrines and pendants come from elsewhere. */
const LOOKS = 700;
/** For so long the card of a patch stays away once you pressed it, while the mouse rests there. In milliseconds. */
const READ = 5000;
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
  /** The picture they pressed, to read about it. Only the button under it picks, so that no press takes a patch by accident. */
  let looks: ItemId | null = null;
  /** So many they had got when they put off the practice. It comes back once they have picked what they earned and got another. */
  let putOff = -1;
  /** Until when it says that a fight comes first. The usual line for that would be hidden behind the window. */
  let fightsUntil = 0;
  /** Patches that were on the board once. Whoever takes one off again knows how it goes. */
  const known = new Set<ItemId>();
  const pocketsLeft = () => { const board = boardNow(); return board ? pocketsIn(board).size - board.pieces.reduce((n, p) => n + roomOf(p.item), 0) : 0; };
  /** What came with the practice for chains, until one of them was on the board. */
  const chained = (): ItemId[] => {
    const news = teacherNews(game), all = Object.keys(CHAIN_GIFT) as ItemId[];
    for (const { item } of boardNow()?.pieces ?? []) known.add(item);
    return news?.kinds === 1 && !news.used && all.every(id => game.bag[id] && !known.has(id)) ? all : [];
  };
  const fitsWhy = (patch: ItemId) => { const lean = leanOf(game), why = lean && ROLES[lean.role].fits.find(f => f.patch === patch)?.why; return why ? `<p class="why">${why}</p>` : ''; };
  /** The patch they got last, until they have put it on the board, with what to do with it. */
  const fresh = (took: readonly ItemId[]): string => {
    const board = boardNow(), last = took.at(-1);
    if (!board) return '';
    for (const { item } of board.pieces) known.add(item);
    if (!last || known.has(last) || !game.bag[last]) return '';
    return `<div class="next got"><span class="of" tabindex="0" data-tip="${last}">${picture(last)}</span><b>${ITEMS[last].name}</b>${fitsWhy(last)}<p>${pocketsLeft() <= 0 ? 'Your pockets are full. Drop it on a patch to swap, or level up for one more.' : 'Drag it onto the board, next to your weapon.'}</p></div>`;
  };
  /** What suits the way you fight stands first, in a row of its own. */
  const suited = (rows: ReturnType<typeof rowsNow>): ReturnType<typeof rowsNow> => {
    const lean = leanOf(game), fits = lean ? ROLES[lean.role].fits.flatMap(f => rows.flatMap(row => row.of).find(p => p.patch === f.patch) ?? []) : [];
    return lean && fits.length ? [{ name: `Good with your ${ITEMS[lean.item].name}`, of: fits }, ...rows.map(row => ({ ...row, of: row.of.filter(p => !fits.includes(p)) })).filter(row => row.of.length)] : rows;
  };
  const drawn = drawnIn(card), parts = (): string[] => {
    const news = picksNow(game), lean = leanOf(game), fits = lean ? ROLES[lean.role].fits : [], why = (patch: ItemId) => fits.find(f => f.patch === patch)?.why ?? '';
    if (!news) return [];
    const rows = suited(rowsNow(game));
    // The very first patch goes on the board before anything else comes up.
    const firsts = !news.took.length && !boardNow()?.pieces.some(p => isPatch(p.item)) ? (Object.keys(game.bag) as ItemId[]).filter(id => game.bag[id] && isPatch(id)) : [];
    if (firsts.length) {
      const mine = ROLE_IDS.map(id => ROLES[id]).find(({ first }) => firsts.includes(first));
      return mine ? [`<h3 class="ready">For your ${ITEMS[mine.item].name}</h3>`, `<div class="next about"><span class="of" tabindex="0" data-tip="${mine.first}">${picture(mine.first)}</span><div><b>${ITEMS[mine.first].name}</b></div></div>`, `<div class="words">${patchLines(mine.first)}</div>`] : [];
    }
    const { pick, earned } = news, { level } = standingOf(game), { have, needs, ready, top } = towardLevel(game), weapon = game.worn.weapon, gain = (patch: ItemId) => (weapon ? gainOf(weapon, patch) : '');
    const links = chained();
    if (links.length) return ['<h3 class="ready">You got these!</h3>', `<div class="links">${links.map(id => `<span class="of" tabindex="0" data-tip="${id}">${picture(id)}${CHAIN_GIFT[id as keyof typeof CHAIN_GIFT]! > 1 ? `<b>×${CHAIN_GIFT[id as keyof typeof CHAIN_GIFT]}</b>` : ''}</span>`).join('')}</div>`,
      `<p class="do">Put the ${ITEMS.firecracker.name} beside your pendant, and turn the ${ITEMS.woodpecker.name} to point at it.${pocketsLeft() < 2 ? ' Drop them on other patches to swap.' : ''}</p>`, '<button type="button" data-picks="later">Later</button>'];
    const got = earned ? '' : fresh(news.took), chains = PENDANTS.some(id => game.bag[id]) && lessonNow(game) === 'chain' && !(putOff >= 0 && (earned || putOff === news.took.length)) ? ['<h3 class="ready">New: chains</h3>', performance.now() < fightsUntil ? '<p class="do">Finish the fight first.</p>' : '<p class="how">With a pendant, patches can set each other off.</p>', '<button type="button" data-picks="chain">Try it out</button>', `<button type="button" data-picks="off">${earned && rows.length ? 'Later, pick a patch first' : 'Later'}</button>`] : [];
    // One thing at a time: first the new patch goes on the board, and then comes the next choice.
    if (got) return ['<h3 class="ready">You got it!</h3>', got, '<button type="button" data-picks="later">Pick the next one</button>'];
    if (chains.length) return chains;
    if (pick && !chooses) return [ '<h3>Your next patch</h3>', `<div class="next"><span class="of" tabindex="0" data-tip="${pick}">${picture(pick)}</span><div><b>${ITEMS[pick].name}</b>${gain(pick) ? `<span class="gain">${gain(pick)}</span>` : ''}</div></div>`,
      `<p class="far"><i style="width:${top ? 0 : ready ? 100 : Math.min(100, Math.round(have / needs * 100))}%"></i><span>${leftToDo(game)}</span></p>`, '<button type="button" data-picks="change">Pick another</button>'];
    if (!rows.length) return [];
    const shown = rows.flatMap(row => row.of).find(p => p.patch === looks), about = shown && [`<div class="next about"><span class="of">${picture(shown.patch)}</span><div><b>${ITEMS[shown.patch].name}</b>${why(shown.patch) ? `<span class="why">${why(shown.patch)}</span>` : ''}${gain(shown.patch) ? `<span class="gain">${gain(shown.patch)}</span>` : ''}</div></div>`,
      shown.from > level ? `<p class="how">You can pick it from level ${shown.from} on.</p>` : `<button type="button" class="take" data-picks="take">${earned ? 'Get this one' : 'Pick this one'}</button>`];
    // Says what the last one was spent on.
    const last = news.took.at(-1), came = earned && last && game.bag[last] ? `You got your ${ITEMS[last].name}. You have ${earned} more to pick.` : '';
    return [`<h3 class="${earned ? 'ready' : ''}">${earned ? `Pick ${earned > 1 ? `${earned} patches` : 'a patch'} to get now` : 'Pick your next patch'}</h3>`, `<p class="${came ? 'do' : 'how'}">${came ? came : earned ? (game.intro && !news.took.length && earned === 1 ? 'A gift from the Seamantis. Every level and every puzzle brings you one more.' : 'Every level and every puzzle brings you one.') : 'Your next level or puzzle brings it.'}</p>`,
      ...rows.map(row => `<div class="sort"><small>${row.name}</small><div>${row.of.map(({ patch, from }) => {
        const { name } = ITEMS[patch], waits = from > level, notes = [waits ? `From level ${from} on.` : '', gain(patch)].filter(Boolean).join(' ');
        return `<button type="button" data-pick="${patch}" data-tip="${patch}" data-note="${notes}" ${waits ? 'class="waits"' : ''} aria-label="${name}. ${notes}" ${patch === (looks ?? pick) ? 'aria-pressed="true"' : ''}>${picture(patch)}${waits ? `<b>Lv ${from}</b>` : ''}</button>`;
      }).join('')}</div></div>`), ...(about || [])];
  };
  let linked = false;
  const draw = () => {
    if (!card.closest('#bag')?.checkVisibility()) return;
    const all = parts(), links = !!chained().length; card.hidden = !all.length; drawn.draw(all);
    // They lie at the end of a long strip, out of sight on a phone.
    if (links && !linked) { const first = card.parentElement?.querySelector<HTMLElement>('[data-spare="woodpecker"]'); if (!first) return; first.scrollIntoView({ block: 'center', inline: 'start' }); }
    linked = links;
  };
  card.addEventListener('click', event => {
    const at = (event.target as Element).closest<HTMLElement>('[data-pick], [data-picks]');
    if (!at) return;
    if (at.dataset.picks === 'chain') { if (chainPractice.start?.() === false) { fightsUntil = performance.now() + 3000; draw(); } return; }
    if (at.dataset.picks === 'off') { putOff = picksNow(game)?.took.length ?? 0; draw(); return; }
    if (at.dataset.picks === 'later') { const links = chained(), last = picksNow(game)?.took.at(-1); if (links.length) for (const id of links) known.add(id); else if (last) known.add(last); draw(); return; }
    // They have read its card, which would lie over the button that comes up now.
    if (at.dataset.pick) { looks = at.dataset.pick as ItemId; stayCalm(READ, event); }
    else if (at.dataset.picks === 'take' && looks) { if (picksNow(game)?.earned) takes(looks); app.ask('patchPicks', { pick: looks }); looks = null; chooses = false; }
    else if (at.dataset.picks === 'change') chooses = true;
    draw();
    // On a phone the button would be below the edge of the screen.
    if (at.dataset.pick) card.querySelector('.about')?.nextElementSibling?.scrollIntoView({ block: 'nearest' });
  });
  onPicks(() => { chooses = false; looks = null; draw(); }); draw();
  drawsToo.add(draw);
  return draw;
}
