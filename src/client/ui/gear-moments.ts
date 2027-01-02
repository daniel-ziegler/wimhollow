// On trial, only in the lab (`&moments`, client/alone.ts): what gear does, told by the moment in a fight at which it happens instead of piece by piece. patchwork-sum.ts draws it, in two looks to compare with the one of today.
// What several pieces of gear set off is said in full the first time. After that it is only pictures, because that repeated most.
import type { ItemId, WearSlot } from '../../rules/items';
import { AREA_SAYS } from '../../rules/area-patches';
import { TANK } from '../../rules/tank-trial';
import { CHAINED, GIFTS, POINTS } from '../../rules/patch-touch';
import type { Board, Change, Working } from '../../rules/patchwork';
import { lentHits } from '../../rules/features/between';
import type { Fact } from './board-text';
import { upper, WHENS } from './effect';
import { rightTriggers } from './effects';
import type { Gains } from './gains';

/** look: 'words' has a line for each patch, 'pictures' one line for each moment that opens, and 'today' is the panel by piece. */
export const GEAR_LOOK: { on: boolean; look: 'words' | 'pictures' | 'today' } = { on: false, look: 'words' };

type Key = 'always' | 'hit' | 'finisher' | 'right' | 'dash' | 'shift' | 'breaks' | 'crits' | 'kills' | 'hurt';
/** One thing that a patch does then. from: places in board.pieces. again: it was said above already. */
export interface Said { from: readonly number[]; text: string; costs?: true; again?: true; /** It comes after the line before it, as the next step of a chain. */ after?: true }
/** gear: the piece that it is about, or null if the fight brings it. */
export interface Moment { key: Key; name: string; slot: WearSlot | null; gear: number | null; facts: readonly Fact[]; said: Said[] }

const NAMES: Readonly<Record<Exclude<Key, 'right'>, string>> = { always: 'Always', hit: 'Every hit', finisher: 'Finisher', dash: 'Dash', shift: 'Shift', breaks: 'A plate breaks', crits: 'Critical hit', kills: 'You defeat an enemy', hurt: 'You are hit' };
/** Numbers of the gear itself. What patches add has its own line. */
const SHOWN = ['damage', 'jumps', 'healing', 'wait', 'speed', 'range', 'dashes', 'energy', 'gains'];
const ALWAYS = ['health', 'armor', 'grudge'], ORDER: readonly Key[] = ['hit', 'finisher', 'right', 'dash', 'shift', 'breaks', 'crits', 'kills', 'hurt', 'always'];
/** Words that the name of the moment says already. */
const plainer = (says: string) => upper(says.replace(/^(your|its|each) Finisher (that hits )?(on a friend )?/, (_, _whose: string, _hits: string, friend: string) => (friend ? 'on a friend: ' : '')).replace(/^(your dash|Shift) /, '').replace(/^your next (\S+ ?\S*) after (a dash|Shift)/, 'the next $1').replace(/ after (a dash|Shift)$/, ''));
/** The same for what elements add, whose first words are their moment. */
const bare = (html: string) => upper(html.replace(/^<b class="when">(Finisher|On Hit|On Dash|On Shift):?<\/b>:? ?/, ''));
const onFinisher = (change?: Change) => !!(change?.plates || change?.dares);

export function momentsOn(board: Board, does: Working, gains: Gains): Moment[] {
  const all = new Map<Key, Moment>(), itemAt = (id: number): ItemId => board.pieces[id]!.item;
  const at = (key: Key, slot: WearSlot | null = null, gear: number | null = null) => { let m = all.get(key); if (!m) all.set(key, m = { key, name: key === 'right' ? WHENS.right : NAMES[key], slot, gear, facts: [], said: [] }); return m; };
  const hits = lentHits(gains.gear.find(g => g.slot === 'weapon')?.item ?? 'thorn_sword'), told = (says: string) => says.replace('{hits}', hits === 1 ? 'weapon hit' : `${hits} weapon hits`);

  for (const { slot, item, from, facts, lines } of gains.gear) {
    if (from === null) continue;
    const main: Key = slot === 'boots' ? 'dash' : slot === 'pendant' ? 'shift' : 'hit', held = facts.filter(f => ALWAYS.includes(f.sort));
    at(main, slot, from).facts = facts.filter(f => SHOWN.includes(f.sort));
    if (held.length) at('always', slot, from).facts = held;
    if (main === 'hit') { at('finisher', slot, from); at('right', slot, from); }
    for (const id of new Set(does.arrows.filter(a => a.to === from && a.state === 'on').map(a => a.from))) {
      if (does.off.has(id)) continue;
      const patch = itemAt(id), gift = GIFTS[patch]?.[slot], quicker = POINTS[patch] && does.cores[slot]?.added.find(a => a.from === id)?.change?.quicker;
      if (quicker) at(main).said.push({ from: [id], text: `${Math.round(Math.abs(quicker) * 100)}% ${quicker > 0 ? 'faster' : 'slower'}`, ...(quicker < 0 && { costs: true as const }) });
      else if (gift && !CHAINED[patch]) at(main === 'hit' && (onFinisher(gift.change) || gift.tends?.plates) ? 'finisher' : main).said.push({ from: [id], text: plainer(told(gift.says)), ...(gift.costs && { costs: true as const }) });
    }
    // Patches that count what lies in their area.
    if (slot === 'weapon') for (const { from: id, feels } of does.areas) {
      if (!feels.length || !does.arrows.some(a => a.from === id && a.to === from && a.state === 'on')) continue;
      const patch = itemAt(id), area = TANK.areas || patch === 'black_cat' ? AREA_SAYS[patch] : undefined;
      if (area) at(patch === 'black_cat' ? main : 'finisher').said.push({ from: [id], text: upper(area.gives(feels.length).replace(' with every Finisher', '')) });
    }
    for (const l of lines) if (!GIFTS[l.patch] && !POINTS[l.patch]) at(main === 'hit' && /Finisher/.test(l.text) ? 'finisher' : main).said.push({ from: [l.from], text: bare(l.text), ...(l.bad && { costs: true as const }) });
    if (main === 'hit' && !rightTriggers(item)) all.delete('right');
  }

  const met = new Set<number>();
  for (const key of ORDER) for (const chain of gains.chains) {
    const mine = chain.how ? key === chain.how || (key === 'hit' && chain.how === 'hits') : chain.by === 'boots' ? key === 'dash' : chain.by === 'pendant' ? key === 'shift' : key === 'finisher' || key === 'right';
    if (!mine) continue;
    const into = at(key).said, news = chain.steps.filter(s => s.from.some(id => !met.has(id)));
    // What was said above is only pictures here, in the order in which it goes off.
    if (!news.length) { into.push({ from: chain.steps.flatMap(s => s.from), text: '', again: true }); continue; }
    chain.steps.forEach((s, i) => { const again = s.from.every(id => met.has(id)); into.push({ from: s.from, text: again ? '' : upper(s.text), ...(again && { again: true as const }), ...(i && { after: true as const }) }); for (const id of s.from) met.add(id); });
  }
  return ORDER.flatMap(key => { const m = all.get(key); return m && (m.facts.length || m.said.length || key === 'dash' || key === 'shift') ? [m] : []; });
}
