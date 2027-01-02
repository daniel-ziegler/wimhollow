// Home building as a profession: your house as the server last said, and its part of the Professions page (professions-page.ts). Unlike in the others, the level is the house's and not yours, so friends share it, and it goes down when things are taken away. That is why it isn't one of the CRAFTS.
// The sign of the house and its own window are in features/houses.ts, and what counts and what there is to pick in rules/house-levels.ts.
import type { HouseNews } from '../../rules/features/houses';
import { HEART_KINDS } from '../../rules/features/health';
import { lessBy } from '../../rules/features/shield';
import { AWAY, COMFORT_IDS, COMFORTS, COUNT_IDS, COUNTS, doneBy, HOUSE_FROM, lastsAt, PICKS_AT, SMALLEST, TOP_HOUSE, WARM, type ComfortId } from '../../rules/house-levels';
import { ITEMS, type Items } from '../../rules/items';
import { hands } from '../hands';
import { KEY } from '../keys';
import { buffSign } from './buff-signs';
import { bullet } from './effect';
import { levelBar, levelDots, levelSteps, type Step } from './level-path';
import { MORE_TIPS } from './tip';

export const BUILDING = 'building';
export const home: { now: HouseNews | null } = { now: null };

export const HOUSE = '<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#1d1830" stroke-width="3" stroke-linejoin="round"><path d="M33 7h6v11l-6-5Z" fill="#a59aa0"/><path d="M9 22h30v20H9Z" fill="#eed4a4"/><path d="M24 5 3 24l5 4 16-14 16 14 5-4Z" fill="#f0634a"/><path d="M19 42V32c0-7 10-7 10 0v10Z" fill="#8a5240"/></g></svg>';
const SIGN: Readonly<Record<ComfortId, Parameters<typeof buffSign>[0]>> = { thick_walls: 'armor', kind_hands: 'heals', sharp_edge: 'strikes', brisk_walk: 'leaps', full_heart: 'hearts', clear_head: 'flow', warm_fingers: 'quick', lucky_doormat: 'luck', home_calls: 'saves', hearth_glow: 'mends', keen_eye: 'crits', light_slippers: 'dash' };
export const comfortSign = (id: ComfortId) => buffSign(SIGN[id]);
const pc = (part: number) => `${Math.round(part * 100)}%`;
/** What one of them does, in words. */
export function says(id: ComfortId): string {
  const { buffs, heals, walks, saves, warms } = doneBy([id]), { armor, strikes, hearts, flow, quick, luck, crits, dash } = buffs;
  if (armor) return `You take ${pc(lessBy(armor))} less damage from hits`;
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
export const isPickLevel = (level: number) => (PICKS_AT as readonly number[]).includes(level);
/** What a level brings. */
export const brings = (level: number) => (isPickLevel(level) ? 'Pick a buff' : level > 1 && lastsAt(level) > lastsAt(level - 1) ? `Buffs last ${lastsAt(level) / 60_000} minutes` : '');
/** Whether your house is high enough for a buff of this level and you have picked none. */
export const waitsAt = (at: number): boolean => Boolean(home.now?.house && home.now.house.level >= at && !home.now.picks.some(id => COMFORTS[id].at === at));
export const homeWaits = (): number => PICKS_AT.filter(waitsAt).length;
/** What a building needs to be a house, with a mark at what the one that you stand in has. */
export function needsList(): string {
  const tiles = home.now?.tiles ?? 0;
  return `<ul class="needs">${([[tiles >= SMALLEST, `${SMALLEST} floor tiles`], [tiles > 0, 'Walls all around'], [tiles > 0, 'A door'], [false, 'A roof or another floor over all of it']] as const).map(([has, text]) => `<li class="${has ? 'has' : ''}">${text}</li>`).join('')}</ul>`;
}
export const countsList = ({ gives, many }: NonNullable<HouseNews['house']>): string => `<ul class="counts">${COUNT_IDS.map(id => `<li class="${gives[id] ? '' : 'none'}"><b>${COUNTS[id]}</b><small>${id === 'size' ? `${many.size} floor tiles` : many[id]}</small><strong>+${gives[id]}</strong></li>`).join('')}</ul>`;

// ---- its part of the Professions page ----
/** The level, 0 without a house, and how far it is on the way to the next, from 0 to 1. */
function standing() {
  const house = home.now?.house ?? null, level = house?.level ?? 0, from = HOUSE_FROM[level - 1] ?? 0, next = HOUSE_FROM[level];
  return { house, level, next, part: !house ? 0 : next === undefined ? 1 : (house.points - from) / (next - from) };
}
export function buildingButton(on: boolean): string {
  const { house, level, part } = standing(), waits = homeWaits() > 0;
  return `<button type="button" data-at="craft-${BUILDING}" data-profession="${BUILDING}" aria-pressed="${on}" aria-label="Home building, ${house ? `level ${level}` : 'no house yet'}${waits ? ', a pick waits' : ''}"><i class="home">${HOUSE}</i><span><u>Home building</u><small>${house ? 'Your house' : 'No house yet'}</small><i class="so-far" aria-hidden="true"><u style="width:${Math.round(part * 100)}%"></u></i></span><strong>${level}</strong>${waits ? '<em aria-hidden="true">!</em>' : ''}</button>`;
}

function picks(at: number): string {
  const { level } = standing(), { picks: all = [], by = false } = home.now ?? {}, open = level >= at, mine = all.find(id => COMFORTS[id].at === at), waits = waitsAt(at);
  const one = (id: ComfortId) => {
    const on = id === mine;
    return `<button type="button" class="pick ${on ? 'on' : ''}" data-at="comfort-${id}" data-comfort="${id}" aria-pressed="${on}" ${!open || !by || on ? 'disabled' : ''}><i class="home">${comfortSign(id)}</i><span><b>${COMFORTS[id].name}</b><small>${COMFORTS[id].role}: ${says(id)}</small></span>${on ? '<em>Yours</em>' : open && by ? `<em>${mine ? 'Change to this' : 'Pick this'}</em>` : ''}</button>`;
  };
  return `<section class="picks ${waits ? 'waits' : open ? 'got' : 'later'}"><h3>Level ${at}${waits ? by ? ': pick one' : ': go home to pick one' : ''}</h3><div class="many">${COMFORT_IDS.filter(id => COMFORTS[id].at === at).map(one).join('')}</div></section>`;
}

/** Everything of it beside the list: the level with its buffs, and the card at the right, which a phone has no room for. */
export function buildingPage(bag: Readonly<Items>): string {
  const { house, level, next, part } = standing(), wand = ITEMS.builders_wand.name, minutes = lastsAt(Math.max(1, level)) / 60_000;
  const start = bag.builders_wand ? `${hands.touch ? `Take your ${wand}` : `Press ${KEY.build}`} and build a house. It needs:` : `Craft a ${wand} at a workbench, then build a house. It needs:`;
  const steps = HOUSE_FROM.map((_, i) => i + 1).filter(at => at > level && at <= level + 3).map((at): Step => ({ at, brings: at > 1 && lastsAt(at) > lastsAt(at - 1) ? [`Your buffs last ${lastsAt(at) / 60_000} minutes`] : at === 1 ? ['Your first house'] : [], ...(isPickLevel(at) && { pick: true, picks: 'Pick a buff', choices: COMFORT_IDS.filter(id => COMFORTS[id].at === at).map(id => ({ picture: `<i class="home">${comfortSign(id)}</i>`, name: COMFORTS[id].name, tip: `comfort-${id}` })) }) }));
  const open = PICKS_AT.filter(at => waitsAt(at)), others = PICKS_AT.filter(at => at <= level && !waitsAt(at));
  return `<div class="craft"><header><i class="home">${HOUSE}</i><h2>Home building</h2></header>
    ${house ? levelBar({ level, ...(next !== undefined && { next: level + 1 }), part, have: next === undefined ? 'Highest level' : `${house.points - (HOUSE_FROM[level - 1] ?? 0)} / ${next - (HOUSE_FROM[level - 1] ?? 0)} points`, gain: 'Gain points with furniture, flowers, windows and more room', tip: 'levels-building' }) : `<section class="first-house"><h3>${start}</h3>${needsList()}</section>`}
    ${open.map(picks).join('')}${steps.length ? levelSteps(level, steps) : ''}${house ? `<h3 class="part-of">What your house has</h3>${countsList(house)}` : ''}${others.map(picks).join('')}
    <p class="leaving">Rest at home for ${AWAY.rests / 1000} seconds. When you leave, your buffs work for ${minutes} minutes.</p></div>`;
}
for (const id of COMFORT_IDS) MORE_TIPS.set(`comfort-${id}`, () => `<div class="tip-text"><h2>${COMFORTS[id].name}</h2><p class="kind"><span>${COMFORTS[id].role}</span></p>${bullet(says(id))}</div>`);
MORE_TIPS.set('levels-building', () => `<div class="tip-text"><h2>Level ${standing().level} of ${TOP_HOUSE}</h2>${levelDots(standing().level, TOP_HOUSE, isPickLevel)}${['It’s your house’s level, so it goes down when you take things away', 'Friends who live there share it, and each picks their own buffs'].map(bullet).join('')}</div>`);
