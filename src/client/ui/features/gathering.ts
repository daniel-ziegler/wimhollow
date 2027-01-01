// A small line for whatever comes into your bag, such as "+2 Gem fruit", in the middle above the hotbar, or above the inventory while it is open (pickups.css). A special find gets a larger one that stays longer (ui/find-rank.ts).
import { ITEM_IDS, itemInfo, ITEMS, replacedBy, type ItemId, type Items } from '../../../rules/items';
import { arriving } from '../../arriving';
import { openedOf } from '../../opened';
import { canSew } from '../../sewing';
import { findLine, findTry, RANK_STAYS, rankOf } from '../find-rank';
import { isPatch, kindWord } from '../kinds';
import { moments } from '../moments';
import { firstUseOf } from '../stats';
import { soundFiles } from '../../sound-files';
import { picture } from '../pictures';
import { chestWindow } from './chest-window';
import './gathering.css';
import './pickups.css';
import type { StartScreen } from './screen';

/** Milliseconds: how long a line stays after the last one of its item, how long it takes to go, and after how long everybody has read it. */
const STAYS = 2800, GOES = 250, READ = 2500;
/** With more than this many, the ones that have waited longest go first. */
const MOST = 4;
/** What is heard as it comes, but not out of a chest. */
const HEARD: { readonly [I in ItemId]?: 'gem-fruit' | 'branch' } = { glow_gem: 'gem-fruit', branch: 'branch' };

export const gathering: StartScreen = ({ game }) => {
  const list = document.createElement('div');
  list.id = 'gathered'; list.setAttribute('role', 'status'); list.append(moments.element);
  document.getElementById('hud')!.append(list);
  const lines = new Map<ItemId, { element: HTMLElement; count: number; since: number; until: number }>();
  let waited = false;
  let before: Items = game.bag;
  /** Every tool you had since you came, because a better one is made from the old one, which is gone by then. */
  let tools: Items = game.bag;
  /** What came since this page was opened. */
  const met = new Set<ItemId>();
  /** What came already, but is still on its way on the screen. */
  const later = new Map<ItemId, number>();

  function got(item: ItemId, count: number, stays?: number) {
    const sound = HEARD[item];
    if (sound && chestWindow.on === null) soundFiles.play(sound);
    let line = lines.get(item);
    // What comes out of a chest was found before.
    const rank = game.gear && chestWindow.on === null ? rankOf(item) : null;
    if (!line) {
      const element = document.createElement('p'), old = game.gear ? replacedBy(tools, item) : null, special = (isPatch(item) && canSew(game)) || old, tag = isPatch(item) && canSew(game) ? 'Patchwork' : old ? `replaces ${ITEMS[old].name}` : game.gear ? kindWord(item) : '';
      // What it is for, until you have had it once.
      const isNew = game.gear && !met.has(item) && !before[item], now = isNew && (rank || itemInfo(item).group === 'materials') ? firstUseOf(item, rank !== null) : '';
      met.add(item);
      if (rank) { element.className = 'find'; element.dataset.rank = rank; element.innerHTML = findLine(rank, picture(item, false, true), ITEMS[item].name, now); }
      else element.innerHTML = `${picture(item)}<b></b><span>${ITEMS[item].name}</span>${now || tag ? `<small${now || special ? '' : ' class="kind"'}>${now || tag}</small>` : ''}`;
      list.append(element);
      lines.set(item, line = { element, count: 0, since: performance.now(), until: 0 });
    } else line.element.querySelector('b')!.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], 220);
    line.count += count; line.until = Math.max(line.until, performance.now() + (stays ?? (rank ? RANK_STAYS[rank] : STAYS)));
    const number = line.element.querySelector('b')!; number.textContent = `+${line.count}`; number.classList.toggle('one', line.count === 1);
    const oldest = [...lines].sort(([, a], [, b]) => a.until - b.until);
    for (const [item, { element }] of oldest.slice(0, Math.max(0, lines.size - MOST))) { element.remove(); lines.delete(item); }
  }
  findTry.showAll = () => { for (const [item, { element }] of lines) { element.remove(); lines.delete(item); } for (const item of ['golden_leaf', 'blue_egg', 'owl_feather', 'bark_curl'] as const) got(item, 1, 15_000); };
  return {
    // What you had already is no news.
    welcome() { before = tools = game.bag; lines.clear(); later.clear(); arriving.clear(); list.replaceChildren(moments.element); },
    changed() {
      if (game.bag === before) return;
      const chests = openedOf(game);
      chests.look();
      for (const item of ITEM_IDS) { const more = (game.bag[item] ?? 0) - (before[item] ?? 0); if (more > 0) { if (chests.takes(item, more) || arriving.has(item)) later.set(item, (later.get(item) ?? 0) + more); else got(item, more); } }
      before = game.bag; tools = { ...tools, ...before };
    },
    frame(now, elapsed) {
      for (const [item, until] of arriving) if (now > until) arriving.delete(item);
      for (const [item, count] of later) if (!arriving.has(item)) { later.delete(item); got(item, count); }
      // Behind a big card nobody sees them, so they wait and come in once it is gone.
      const waits = ['unlocked', 'gift'].some(id => document.getElementById(id)?.hidden === false);
      list.classList.toggle('waits', waits);
      // Whoever has had time to read one doesn't need it again after the card.
      if (waits && !waited) for (const [item, { element, since, until }] of lines) if (now - since > Math.min(READ, (until - since) / 2)) { element.remove(); lines.delete(item); }
      waited = waits;
      if (waits) for (const line of lines.values()) line.until += elapsed;
      for (const [item, { element, until }] of lines) {
        element.classList.toggle('going', now > until);
        if (now > until + GOES) { element.remove(); lines.delete(item); }
      }
    },
  };
};
