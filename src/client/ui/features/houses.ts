// Your house: a small sign below your health while you are at home, which says its level and what you take along, and how long that still works while you are away. A click on it opens the window where you see what counts and pick.
// The rules are in rules/features/houses.ts, and what counts and what there is to pick in rules/house-levels.ts.
import { AWAY, COMFORT_IDS, COMFORTS, COUNT_IDS, COUNTS, doneBy, HOUSE_FROM, isComfort, lastsAt, PICKS_AT, SMALLEST, WARM, type ComfortId } from '../../../rules/house-levels';
import type { HouseNews } from '../../../rules/features/houses';
import { lessBy } from '../../../rules/features/shield';
import { HEART_KINDS } from '../../../rules/features/health';
import { hands } from '../../hands';
import { buffSign } from '../buff-signs';
import { moments } from '../moments';
import type { StartScreen } from './screen';
import './houses.css';

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
const HOUSE = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#1d1830" stroke-width="3" stroke-linejoin="round"><path d="M33 7h6v11l-6-5Z" fill="#a59aa0"/><path d="M9 22h30v20H9Z" fill="#eed4a4"/><path d="M24 5 3 24l5 4 16-14 16 14 5-4Z" fill="#f0634a"/><path d="M19 42V32c0-7 10-7 10 0v10Z" fill="#8a5240"/></g></svg>';
const SIGN: Readonly<Record<ComfortId, Parameters<typeof buffSign>[0]>> = { thick_walls: 'armor', kind_hands: 'heals', sharp_edge: 'strikes', brisk_walk: 'leaps', full_heart: 'hearts', clear_head: 'flow', warm_fingers: 'quick', lucky_doormat: 'luck', home_calls: 'saves', hearth_glow: 'mends', keen_eye: 'crits', light_slippers: 'dash' };
const pc = (part: number) => `${Math.round(part * 100)}%`, clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** What one of them does, in words. */
function says(id: ComfortId): string {
  const { buffs, heals, walks, saves, warms } = doneBy([id]), { armor, strikes, hearts, flow, quick, luck, crits, dash } = buffs;
  if (armor) return `You take ${pc(lessBy(armor))} less damage`;
  if (strikes) return `You deal ${pc(strikes)} more damage`;
  if (hearts) return `${hearts * HEART_KINDS[0].adds} more health`;
  if (flow) return `Spirit energy comes back ${pc(flow)} faster`;
  if (quick) return `You attack ${pc(quick)} faster`;
  if (luck) return `${pc(luck)} more rare finds`;
  if (crits) return `${pc(crits)} more chance of a Critical Hit`;
  if (dash) return `Your dash is back ${pc(dash)} sooner`;
  if (heals) return `You heal ${pc(heals)} more`;
  if (walks) return `You walk ${pc(walks)} faster`;
  if (saves) return `Once, you stay up with ${pc(saves)} of your health instead of falling`;
  return `You and friends nearby get ${warms} health every ${WARM.every / 1000} seconds`;
}
/** What a level brings. */
const brings = (level: number) => ((PICKS_AT as readonly number[]).includes(level) ? 'Pick a buff' : level > 1 && lastsAt(level) > lastsAt(level - 1) ? `Buffs last ${lastsAt(level) / 60_000} minutes` : '');

export const houses: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const sign = document.createElement('button'), box = document.createElement('div');
  sign.id = 'house-sign'; sign.type = 'button'; sign.hidden = true;
  box.id = 'house'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Your house');
  document.body.append(box);
  let now: HouseNews | null = null, heard = 0, shown = '';
  const waits = (at: number) => now?.house && now.house.level >= at && !now.picks.some(id => COMFORTS[id].at === at);

  function lacking(): string {
    if (!now?.lacks || now.house && now.by) return '';
    const { lacks, tiles } = now, more = Math.max(1, SMALLEST - tiles), builds = app.held === 'builders_wand';
    if (lacks === 'roof') return now.bare ? `${now.bare} more ${now.bare === 1 ? 'tile needs' : 'tiles need'} a roof or a floor above` : 'Add a roof to make this a house';
    if (lacks === 'small') return `${more} more floor ${more === 1 ? 'tile' : 'tiles'} to make this a house`;
    return !builds || lacks === 'floor' ? '' : lacks === 'walls' ? 'A house needs walls all around' : lacks === 'gap' ? 'A house needs a floor without gaps' : 'A house needs a door';
  }
  /** What the sign says now, as HTML. Empty hides it. */
  function line(): string {
    if (!now) return '';
    const { house, by, inside, rest, on } = now, passed = performance.now() - heard, left = on ? on.left - passed : 0, lacks = lacking();
    if (lacks) return `<i>${HOUSE}</i><span><b>Not a house yet</b><small>${lacks}</small></span>`;
    if (house && by) {
      const from = HOUSE_FROM[house.level - 1]!, next = HOUSE_FROM[house.level], ids = now.picks.filter(id => COMFORTS[id].at <= house.level);
      const under = PICKS_AT.some(waits) ? '<small class="pick">Pick a buff!</small>' : !inside || !ids.length ? '' : rest === null ? '<small>Not while you fight</small>' : rest > 0 && rest > passed ? `<small>Buffs ready in ${Math.ceil((rest - passed) / 1000)}</small>` : '<small class="ready">Buffs ready for when you leave</small>';
      return `<i>${HOUSE}</i><span><b>House level ${house.level}</b><u><s style="width:${next ? Math.round((house.points - from) / (next - from) * 100) : 100}%"></s></u>${under}</span>`;
    }
    return on && left > 0 ? `<i>${HOUSE}</i><span class="along">${on.ids.map(id => `<em>${buffSign(SIGN[id])}</em>`).join('')}<b>${clock(left)}</b></span>` : '';
  }
  function draw() {
    if (!sign.isConnected) { const tracks = document.getElementById('tracks'); if (!tracks) return; const fed = document.getElementById('fed'); if (fed?.parentElement === tracks) fed.after(sign); else tracks.prepend(sign); }
    const html = line();
    if (html === shown) return;
    shown = html; sign.hidden = !html; sign.innerHTML = html;
  }

  function fill() {
    if (!now) return;
    const { house, by, picks, tiles } = now, level = house?.level ?? 0, next = HOUSE_FROM[level], from = HOUSE_FROM[level - 1] ?? 0, points = house?.points ?? 0;
    const need = `<ul class="needs">${[[tiles >= SMALLEST, `${SMALLEST} floor tiles`], [tiles > 0, 'Walls all around'], [tiles > 0, 'A door'], [false, 'A roof or another floor over all of it']].map(([has, text]) => `<li class="${has ? 'has' : ''}">${text}</li>`).join('')}</ul>`;
    const counts = house ? `<ul class="counts">${COUNT_IDS.map(id => `<li class="${house.gives[id] ? '' : 'none'}"><b>${COUNTS[id]}</b><small>${id === 'size' ? `${house.many.size} floor tiles` : house.many[id]}</small><strong>+${house.gives[id]}</strong></li>`).join('')}</ul><p class="soft">New kinds of furniture and flowers count the most. More of the same count less and less.</p>` : need;
    const rows = PICKS_AT.map(at => {
      const open = level >= at, mine = picks.find(id => COMFORTS[id].at === at);
      return `<section class="${open ? '' : 'later'} ${waits(at) ? 'now' : ''}"><h3>Level ${at}<small>${!open ? 'Locked' : mine ? 'Yours' : 'Pick one'}</small></h3><div>${COMFORT_IDS.filter(id => COMFORTS[id].at === at).map(id => `<button type="button" data-pick="${id}" class="${id === mine ? 'on' : ''}" aria-pressed="${id === mine}" ${!open || !by || id === mine ? 'disabled' : ''}>${buffSign(SIGN[id])}<span><b>${COMFORTS[id].name}</b><small>${COMFORTS[id].role}</small>${says(id)}</span></button>`).join('')}</div></section>`;
    });
    const gets = next === undefined ? 'The highest level' : `${points} of ${next} points${brings(level + 1) ? `. Level ${level + 1}: ${brings(level + 1).toLowerCase()}` : ''}`;
    const down = box.querySelector('.all')?.scrollTop ?? 0;
    box.innerHTML = `<div class="card"><div class="all"><header><i>${HOUSE}</i><div><h2>${house ? `House level ${level}` : 'Not a house yet'}</h2>${house ? `<p class="so-far"><u><s style="width:${next === undefined ? 100 : Math.round((points - from) / (next - from) * 100)}%"></s></u><span>${gets}</span></p>` : '<p>It needs all of these:</p>'}</div></header>${counts}
      <p>Rest at home for ${AWAY.rests / 1000} seconds. When you leave, your buffs work for ${lastsAt(Math.max(1, level)) / 60_000} minutes.${house && !by ? ' You can only change them at home.' : ''}</p>${rows.join('')}</div><button type="button" class="shut" aria-label="Close">${CROSS}</button></div>`;
    box.querySelector('.all')!.scrollTop = down;
  }
  function show(open: boolean) { if (open === !box.hidden) return; box.hidden = !open; if (open) { fill(); box.focus(); } else sign.blur(); }
  sign.addEventListener('click', e => { e.stopPropagation(); show(true); });
  box.addEventListener('click', e => { const on = e.target as Element, pick = on.closest<HTMLElement>('[data-pick]')?.dataset.pick; if (on === box || on.closest('.shut')) show(false); else if (isComfort(pick)) app.ask('houses', { pick }); });
  addEventListener('keydown', e => {
    if (box.hidden) return;
    // Nothing behind it hears a key.
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); show(false); }
  }, true);

  return {
    welcome() { now = null; show(false); draw(); },
    news(news) {
      now = news as HouseNews; heard = performance.now(); draw();
      if (!box.hidden) fill();
      const { rose } = now;
      if (!rose) return;
      const gain = brings(rose), rows = [{ picture: HOUSE, ...(rose === 1 ? { name: 'This is a house now', text: 'Decorate it to reach level 2' } : { name: gain || 'It looks lovely' }) }];
      moments.tell({ title: `House level ${rose}!`, rows, ...((PICKS_AT as readonly number[]).includes(rose) && { after: `${hands.touch ? 'Tap' : 'Click'} the house sign at the top right` }) });
    },
    frame: draw,
    still: () => !box.hidden,
  };
};
