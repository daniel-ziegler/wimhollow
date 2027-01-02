// What patches say on trial, where they help everything they touch (rules/patch-touch.ts): one short line for each kind of gear, in the words of GIFTS. On the board, lines of gear that a patch doesn't touch are pale, so people see what another place would bring.
import { AREA_SAYS } from '../../rules/area-patches';
import { IDEAS, SAYS, strengthsOn } from '../../rules/patch-ideas';
import { ITEMS, type ItemId } from '../../rules/items';
import { ANYWHERE, CHAINED, GIFTS, POINTS, TOUCH, type Gifts } from '../../rules/patch-touch';
import { PIECES, TENDED, wornIn, type Board, type Working } from '../../rules/patchwork';
import type { Element } from '../../rules/patchwork';
import { lentHits } from '../../rules/features/between';
import { startOf } from './chain-text';
import { BEATS, RINGS, ringsBy } from '../../rules/ringing';
import { STRONG } from '../../rules/strong-edge';
import { TANK } from '../../rules/tank-trial';
import { weaponNow } from './stats';
import './touch-text.css';

const NAMES: Partial<Record<keyof Gifts, string>> = { wisp: 'Healing Wisp', pod: 'Seed Pod', bolt: 'Spirit Bolt', weapon: 'Weapon', boots: 'Boots', pendant: 'Pendant' };
const line = (name: string, text: string, how: '' | 'costs' | 'waits' = '') => `<p class="touches ${how}"><b>${name}:</b> ${text}</p>`;
/** "{hits}" in the words of GIFTS: how many they are with this weapon. */
const told = (says: string, weapon?: ItemId | null) => { const many = lentHits(weapon ?? 'thorn_sword'); return says.replace('{hits}', many === 1 ? 'weapon hit' : `${many} weapon hits`); };
/** On trial (rules/strong-edge.ts): a mark for what works twice as well, because it lies at the strong place of that gear. */
const twice = (does: Working, from: number, to: number) => (STRONG.on && does.strong.get(to) === from ? ` <strong class="twice">×${STRONG.times} in the gold notch</strong>` : '');
/** What the strong place is for, for a piece of gear. */
const notch = (board: Board, id: number, does: Working) => { if (!STRONG.on) return ''; const by = does.strong.get(id); return line('Gold notch', by === undefined ? 'a patch there works twice as well' : `your ${ITEMS[board.pieces[by]!.item].name} works twice as well there`, by === undefined ? 'waits' : ''); };
/** What something is called once an element has come to it, on trial on the page for Radiance: "Radiant Echo Shell". */
const TURNED: { readonly [E in Element]?: string } = { radiance: 'Radiant', fire: 'Burning', shadow: 'Shadowy', wind: 'Windy', lightning: 'Charged' };
const elementsAt = (board: Board, id: number, does: Working): readonly Element[] => {
  const { item } = board.pieces[id]!, slot = wornIn(item), core = slot && does.cores[slot];
  return core ? [...core.elements, ...(core.embers ?? [])] : does.chains.find(l => l.from === id && l.does)?.elements ?? [];
};
export const nameHere = (board: Board, id: number, does: Working): string => {
  const { name } = ITEMS[board.pieces[id]!.item], first = TANK.radiant || TANK.cat ? elementsAt(board, id, does)[0] : undefined;
  return first && TURNED[first] ? `${TURNED[first]} ${name}` : name;
};
/** The line that says what the element there adds. */
const addsHere = (board: Board, id: number, does: Working) => { const all = TANK.radiant || TANK.cat ? elementsAt(board, id, does) : [], many = does.levels?.get(id) ?? 1; if (all.includes('shadow')) return line('Shadowy', 'adds Shadow to every enemy it hits, and counts for the Black Cat'); if (all.includes('fire')) return line('Burning', `adds Fire to every enemy it hits${TANK.areas ? ', and counts for the Candle' : ''}`); return all.includes('radiance') ? line('Radiant', `adds ${many > 1 ? many : 1} Glow to every enemy it hits${TANK.areas ? ', and counts for the Star Lantern' : ''}`) : ''; };
const weaponOn = (board: Board) => Object.values(board.pieces).map(p => p.item).find(i => wornIn(i) === 'weapon');
const pct = (n: number) => `${Math.round(n * 100)}%`;
const listed = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');
/** What a Turtle does besides, on trial (rules/tank-trial.ts). */
const breaks = (item: ItemId, sets: readonly string[] | null) => (item !== 'turtle' || !TANK.on || !TANK.breaks || sets?.length === 0 ? '' : line('When a plate breaks', `sets off ${sets ? `the ${listed(sets)}` : 'the patches it touches'}`));
/** What a Lucky Penny does besides on the page with the Black Cat. */
const crits = (item: ItemId, sets: readonly string[] | null) => (item !== 'lucky_penny' || !TANK.cat || !TANK.crits || sets?.length === 0 ? '' : line('A critical hit', `sets off ${sets ? `the ${listed(sets)}` : 'the patches it touches'}`));
const CAT = 'The weapon it points at gets 10% more critical hits for each Shadow patch in its area';
/** What hearts and the Bluebell do, on trial (rules/ringing.ts). */
const rung = (item: ItemId) => (item === 'bluebell' ? `When something it touches goes off, you take ${pct(RINGS.bell.guards)} less damage for ${RINGS.bell.lasts / 1000} seconds. This adds up, to ${pct(RINGS.bell.guards * RINGS.bell.most)}` : `When something it touches goes off, it heals you for ${BEATS[item]}`);
const ringing = (item: ItemId) => `<p class="touches-all">${rung(item)}.</p>${PIECES[item]!.health ? `<p class="touches-all">+${PIECES[item]!.health} health.</p>` : ''}`;
/** What a patch does, wherever it lies. Null if this rule is off, or has no words of its own for it. */
export function touchLines(item: ItemId): string | null {
  const gifts = TOUCH.on && GIFTS[item];
  if (!TOUCH.on) return null;
  if (IDEAS.on && SAYS[item]) return `<p class="touches-all">${SAYS[item]}.</p>`;
  const area = TANK.areas && AREA_SAYS[item];
  if (area) return `<p class="touches-all">${area.says}.</p>${line('In front', 'must be your weapon')}`;
  if (ringsBy(item)) return ringing(item);
  if (item === 'black_cat' && TANK.cat) return `<p class="touches-all">${CAT}.</p>`;
  const points = POINTS[item];
  if (points) return `${line('In front', `gear gets ${pct(points.quicker)} faster, and ${pct(points.each)} more for each thing on the other sides`)}${line('Other sides', `gear gets ${pct(points.gear)} slower, patches work only ${pct(points.patch)}`, 'costs')}`;
  if (!gifts) { const says = CHAINED[item] ?? ANYWHERE[item]; return says ? `<p class="touches-all">${says}.</p>${CHAINED[item] && !/^Every|^Each hit/.test(says) ? line('Set off by', 'any gear it touches') : ''}` : null; }
  return `${(Object.entries(gifts) as [keyof Gifts, NonNullable<(typeof gifts)[keyof Gifts]>][]).map(([slot, { says, costs }]) => line(NAMES[slot]!, told(says, weaponNow()), costs ? 'costs' : '')).join('')}${breaks(item, null)}${crits(item, null)}${item === 'hot_coal' ? line('Patches', 'those that touch it stop working', 'costs') : ''}`;
}
/** The same for one on the board: what it does right there. */
export function touchHere(board: Board, id: number, does: Working, brief = false): string | null {
  const item = board.pieces[id]!.item, gifts = TOUCH.on && GIFTS[item], itemAt = (to: number) => board.pieces[to]!.item;
  if (!TOUCH.on || does.off.has(id)) return null;
  if (IDEAS.on && SAYS[item]) {
    const on = item === 'pinwheel' ? does.chains.find(l => l.from === id)?.next ?? [] : does.areas.find(a => a.from === id)?.feels ?? [], what = listed([...new Set(on.map(to => ITEMS[itemAt(to)].name))]);
    return `<p class="touches-all">${SAYS[item]}.</p>${!on.length ? line('Here', item === 'pinwheel' ? 'nothing sets it off' : item === 'twin_cherry' ? 'nothing at its ends' : 'no two that mirror each other', 'waits') : line(item === 'pinwheel' ? 'Sets off' : item === 'twin_cherry' ? 'Twice' : 'Stronger', what)}`;
  }
  if (ringsBy(item)) { const by = does.rings.find(r => r.from === id)?.by ?? []; return `${ringing(item)}${by.length ? line('Here', listed(by.map(b => (typeof b === 'number' ? `the ${ITEMS[itemAt(b)].name}` : `your ${startOf(itemAt(does.cores[b]!.placed))}`)))) : line('Here', 'nothing beside it goes off', 'waits')}`; }
  const area = TANK.areas && AREA_SAYS[item];
  if (area) { const seen = (does.areas.find(a => a.from === id)?.feels ?? []).length, on = does.arrows.some(a => a.from === id && a.state === 'on'); return `<p class="touches-all">${area.says}.</p>${on && seen ? line('Here', `${area.gives(seen)}, from ${seen} ${area.of} ${seen === 1 ? 'patch' : 'patches'}`) : line('Here', on ? `nothing, because no ${area.of} patch is in its area` : 'nothing, because it points at no weapon', 'waits')}`; }
  if (item === 'black_cat' && TANK.cat) { const seen = does.areas.find(a => a.from === id)?.feels ?? [], on = does.arrows.some(a => a.from === id && a.state === 'on'); return `<p class="touches-all">${CAT}.</p>${on ? line('Here', `+${seen.length * 10}% critical hits, from ${seen.length} Shadow ${seen.length === 1 ? 'patch' : 'patches'}`) : line('Here', 'nothing, because it points at no weapon', 'waits')}`; }
  const points = POINTS[item];
  if (points) return does.arrows.filter(a => a.from === id && a.state === 'on' && a.to !== null).sort((a, b) => +!!a.hurts - +!!b.hurts).map(a => { const to = itemAt(a.to!), slot = wornIn(to), much = slot && does.cores[slot]!.added.find(c => c.from === id)?.change?.quicker; return line(ITEMS[to].name, !a.hurts ? `${gifts && slot && gifts[slot]?.says}, +${pct(much || 0)}` : slot ? `${pct(points.gear)} slower` : `works only ${pct(points.patch)}`, a.hurts ? 'costs' : ''); }).join('') || null;
  const touched = [...new Set(does.arrows.filter(a => a.from === id && a.state === 'on' && a.to !== null).map(a => a.to!))];
  if (gifts) {
    const at = new Map(touched.map(to => [itemAt(to), to])), slots = new Map<keyof Gifts | null, ItemId>(touched.map(to => [TENDED[itemAt(to) as keyof typeof TENDED] ?? wornIn(itemAt(to)), itemAt(to)]));
    return `${(Object.entries(gifts) as [keyof Gifts, NonNullable<(typeof gifts)[keyof Gifts]>][]).map(([slot, { says, costs }]) => { const on = slots.get(slot); return on ? line(ITEMS[on].name, told(says, weaponOn(board)) + (costs ? '' : twice(does, id, at.get(on)!)), costs ? 'costs' : '') : brief ? '' : line(NAMES[slot]!, told(says, weaponOn(board)), 'waits'); }).join('')}${breaks(item, [...new Set(does.chains.filter(l => l.from === id).flatMap(l => l.next))].map(to => ITEMS[itemAt(to)].name))}${crits(item, [...new Set(does.chains.filter(l => l.from === id).flatMap(l => l.next))].map(to => ITEMS[itemAt(to)].name))}${item === 'hot_coal' && !brief ? line('Patches', 'those that touch it stop working', 'costs') : ''}`;
  }
  if (!CHAINED[item]) return ANYWHERE[item] ? touchLines(item) : null;
  const links = does.chains.filter(l => l.from === id), by = links.flatMap(l => (l.back ? [itemAt(does.cores[l.back]!.placed)] : [])), before = does.chains.filter(l => l.next.includes(id) && !(l.does && by.length)).map(l => ITEMS[l.item].name), sets = [...new Set(links.flatMap(l => l.next))].map(to => ITEMS[itemAt(to)].name);
  const from = [...by.map(gear => `your ${startOf(gear)} (${ITEMS[gear].name})${twice(does, id, board.pieces.findIndex(p => p.item === gear))}`), ...new Set(before)];
  return `<p class="touches-all">${CHAINED[item]}.</p>${from.length ? line('Set off by', listed(from)) : ''}${sets.length ? line('Sets off', listed([...new Set(sets)])) : ''}${IDEAS.on && from.length ? line('Strength', `${pct(strengthsOn(does).get(id) ?? 0)}${links.some(l => l.twice) ? ', two times' : ''}. Each step away from your gear costs ${pct(IDEAS.fades)}`) : ''}${addsHere(board, id, does)}`;
}
/** What patches give boots or a pendant to do for the next hits, which no number of that piece shows. */
export const momentsAt = (board: Board, id: number, does: Working): string => {
  const slot = TOUCH.on && wornIn(board.pieces[id]!.item);
  return slot ? [...new Set(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => a.from))].map(from => { const { item } = board.pieces[from]!, gift = GIFTS[item]?.[slot]; return gift?.moment ? line(ITEMS[item].name, told(gift.says, weaponOn(board))) : ''; }).join('') : '';
};
/** What all patches around a piece of gear do for it, each in one line. */
export function touchingGear(board: Board, id: number, does: Working): string | null {
  const slot = TOUCH.on && wornIn(board.pieces[id]!.item);
  if (!slot) return null;
  const by = [...new Set(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => a.from))].filter(from => !does.off.has(from));
  const rows = by.map(from => { const { item } = board.pieces[from]!, gift = GIFTS[item]?.[slot], quicker = POINTS[item] && does.cores[slot]!.added.find(a => a.from === from)?.change?.quicker; return quicker ? line(ITEMS[item].name, `${pct(Math.abs(quicker))} ${quicker > 0 ? 'faster' : 'slower'}`, quicker > 0 ? '' : 'costs') : gift ? line(ITEMS[item].name, told(gift.says, weaponOn(board)), gift.costs ? 'costs' : '') : CHAINED[item] && does.chains.some(l => l.from === from && l.back === slot) ? line(ITEMS[item].name, `set off by your ${startOf(board.pieces[id]!.item)}`) : ''; });
  return [...new Set(rows), notch(board, id, does)].join('');
}
