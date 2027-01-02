// Chains of patches. A whole chain is told on what starts it, step by step, because that is what it changes: "Finisher: 1. triggers a Fireball that deals 14 damage to the nearest enemy. 2. …".
// The gear that a chain uses says nothing about it. It runs through a chain as features/chains.ts does, so the numbers have all the Efficacy that a chain picks up on its way.
import { buildFrom, type SlotBuild } from '../../rules/features/build';
import { ITEMS, wearOf, type ItemId, type WearSlot } from '../../rules/items';
import { hands } from '../hands';
import { CHAIN, DAISY, levelPower, work, wornOn, type Board, type Link, type Moment, type Working } from '../../rules/patchwork';
import { effectLines, inOne, labelOf, lower, textOf, upper, WHENS, type Effect } from './effect';
import { chainEffects, givesTo, rightTriggers, usedBy } from './effects';
import { lentBy, numbersOf } from './numbers';
import { row } from './rows';

/** One line of a chain. from: every patch that works in it, by their places in board.pieces. */
export interface Step { from: number[]; text: string }
/** by: the gear that starts it, or null if the fight does, such as an enemy that is defeated. from: every patch that it starts at. */
export interface Chain { starts: string; /** The patches that it goes to first, by name. */ first: string; by: WearSlot | null; from: number[]; steps: Step[]; /** How the fight starts it, if a patch waits for that. */ how?: NonNullable<Link['starts']> }

const STARTS: Record<NonNullable<Link['starts']>, string> = { hits: labelOf({ when: { nth: CHAIN.hits }, does: { k: 'uses' } }), kills: WHENS.kill, hurt: WHENS.hurt, breaks: 'When a plate breaks', crits: 'Critical hit' };
/** What people do with a piece of gear that triggers the patches in front of it: "Dash", "Right Click or Finisher". */
export function startOf(item: ItemId): string {
  const slot = wearOf(item);
  return slot === 'weapon' ? `${rightTriggers(item) ? `${hands.touch ? 'Ability' : WHENS.right} or ` : ''}${WHENS.finisher}` : slot === 'boots' ? 'Dash' : slot === 'pendant' || usedBy(item) === 'shift' ? 'Shift' : WHENS.right;
}
const listed = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');

/** What a chain does with a piece that it uses for free. */
function usesEffects(piece: SlotBuild, slot: WearSlot, power: number): Effect[] {
  const gear = piece.item;
  if (slot === 'boots') return [{ gear, when: 'trigger', does: { k: 'stat', stat: 'charge', by: 1, flat: true } }];
  // A pendant casts its spell, and anything else makes a small move of its own.
  const { deals, heals } = slot === 'pendant' ? numbersOf({ ...piece, stronger: piece.stronger * power }) : lentBy({ ...piece, stronger: piece.stronger * power, efficacy: piece.efficacy * power });
  return [...(deals ? [{ gear, when: 'trigger', does: { k: 'damage', much: deals[0]! } } satisfies Effect] : []), ...(heals ? [{ gear, when: 'trigger', does: { k: 'heal', much: heals[0]! }, to: 'group' } satisfies Effect] : [])];
}

/** Everything that this board sets off by itself, by what starts it. */
export function chainsOn(board: Board, does: Working = work(board)): Chain[] {
  const { slots } = buildFrom(board, wornOn(board)), { chains, moments, daisies } = does, linkOf = (id: number) => chains.find(l => l.from === id), momentOf = (id: number) => moments.find(m => m.from === id);
  const behind = (slot: WearSlot) => [...chains, ...moments].filter((o: Link | Moment) => o.back === slot).map(o => o.from);

  const run = (starts: string, by: WearSlot | null, first: readonly number[]): Chain => {
    const met = new Set<number>(), steps: Step[] = [];
    // All that gets something at the same moment is one step. rare: only once a Jam Jar is full.
    for (let now = first.map(id => ({ id, boost: 0, rare: false })); now.length;) {
      const next: typeof now = [], said: { id: number; text: string; rare: boolean }[] = [];
      for (const { id, boost, rare } of now) {
        if (met.has(id)) continue;
        met.add(id);
        const link = linkOf(id), moment = momentOf(id), say = (effects: readonly Effect[]) => { for (const e of effects) said.push({ id, text: textOf(e), rare }); }, on = (to: readonly number[], more: number, late = false) => { for (const o of to) if (!met.has(o)) next.push({ id: o, boost: Math.min(CHAIN.most, more), rare: late }); };
        if (!link) {
          const daisy = daisies.find(d => d.from === id), front = daisy?.slot && slots[daisy.slot];
          if (daisy) { const gives = front ? givesTo({ does: daisy.item, much: daisy.much + boost }, front) : null; if (gives) say([{ ...gives, gear: front!.item }]); else if (daisy.to !== null) said.push({ id, text: `${ITEMS[board.pieces[daisy.to]!.item].name}: ${textOf({ does: { k: 'sooner', ms: DAISY.sooner * (daisy.much + boost) } })}`, rare }); continue; }
          const piece = moment && slots[moment.front];
          if (!piece) continue;
          const gives = givesTo({ does: moment.item, much: moment.much + boost }, piece);
          if (gives) say([{ ...gives, gear: piece.item }]);
          continue;
        }
        const { much, fronts } = link, power = (much + boost) * levelPower(link.might);
        if (link.does === 'stores') { on(link.next, boost + CHAIN.stored * much, true); continue; }
        if (link.does === 'uses') { for (const slot of fronts) { const piece = slots[slot]; if (piece) say(usesEffects(piece, slot, power)); on(behind(slot), boost, rare); } continue; }
        if (link.does === 'grows') say(chainEffects(link, much)); else say(chainEffects(link, power));
        // What only passes on says nothing, so it doesn't use up what is said about a full Jam Jar.
        on(link.next, boost + (link.does === 'grows' ? CHAIN.grows * much : link.does === 'bursts' || link.does === 'echoes' || link.does === 'casts' ? 0 : much - 1), rare && !link.does?.match(/^(bursts|echoes|casts|grows)$/));
      }
      for (const rare of [false, true]) { const all = said.filter(s => s.rare === rare); if (all.length) steps.push({ from: [...new Set(all.map(s => s.id))], text: `${rare ? `every ${CHAIN.jar}rd time, ` : ''}${listed([...new Set(all.map(s => s.text))])}` }); }
      now = next;
    }
    return { starts, first: listed([...new Set(first.map(id => `the ${ITEMS[board.pieces[id]!.item].name}`))]), by, from: [...first], steps };
  };

  const begins = (Object.keys(STARTS) as (keyof typeof STARTS)[]).map((how): Chain => ({ ...run(STARTS[how], how === 'hits' ? 'weapon' : null, chains.filter(l => l.starts === how).map(l => l.from)), how }));
  const geared = (Object.keys(slots) as WearSlot[]).filter(slot => slots[slot]).map(slot => run(startOf(slots[slot]!.item), slot, chains.filter(l => l.back === slot).map(l => l.from)));
  return [...geared, ...begins].filter(c => c.steps.length);
}

/** The steps, numbered if there is more than one. each: what goes into the tag of each step. */
export const stepsList = ({ steps }: Chain, each: (step: Step) => string = () => '', mark: (step: Step) => string = () => '') => `<ol class="steps ${steps.length > 1 ? '' : 'one'}">${steps.map(s => `<li ${each(s)}>${mark(s)}${upper(s.text)}</li>`).join('')}</ol>`;
/** For tooltips. to: what it goes to first, if that isn't what starts it. The short version leaves long steps out, see briefCard in brief.ts. */
export const chainRow = (chain: Chain, to = chain.first) => `${row('sets', chain.starts, `triggers ${to}`)}${stepsList(chain)}`;

// ---- one patch where it lies ----
const nameAt = (board: Board, id: number) => ITEMS[board.pieces[id]!.item].name, owners = (name: string) => `${name}’${name.endsWith('s') ? '' : 's'}`;
/** Which patches trigger this one, by pointing at it or with the gear behind it that they use for free. */
export const patchesBefore = (does: Working, id: number): number[] => {
  const back = [...does.chains, ...does.moments].find(o => o.from === id)?.back, daisy = does.daisies.find(d => d.from === id)?.behind;
  return [...(daisy != null ? [daisy] : []), ...does.chains.filter(l => l.from !== id && (l.next.includes(id) || (l.does === 'uses' && !!back && l.fronts.includes(back)))).map(l => l.from).filter(o => o !== daisy)];
};
/** Which patches this one triggers. */
export const patchesAfter = (does: Working, id: number): number[] => {
  const link = does.chains.find(l => l.from === id);
  return !link ? [] : link.does === 'uses' ? [...new Set([...does.chains, ...does.moments].filter(o => o.back && link.fronts.includes(o.back) && o.from !== id).map(o => o.from))] : [...link.next];
};
/** What people do for the first patch of a chain that leads to this one: "on your dash". Empty where a Jam Jar on the way waits for more, or where several things start it. */
function beganBy(id: number, does: Working): string {
  const met = new Set<number>(), found = new Set<string>();
  for (const now = [...patchesBefore(does, id)]; now.length;) {
    const at = now.pop()!; if (met.has(at)) continue;
    met.add(at);
    const link = does.chains.find(l => l.from === at); if (!link) continue;
    if (link.does === 'stores') return '';
    if (link.starts) found.add(link.starts === 'hits' ? `on ${STARTS.hits.replace(/^E/, 'e')}` : lower(STARTS[link.starts]));
    const gear = link.back && does.cores[link.back]; if (gear) found.add(`on ${doing(gear.item)}`);
    now.push(...patchesBefore(does, at));
  }
  return found.size === 1 ? ` (${[...found][0]})` : '';
}
const doing = (item: ItemId) => startOf(item).split(' or ').map(w => (w === 'Shift' ? w : lower(w))).join(' or ');
/** What triggers a patch right where it lies, a line for each: "Your Woven Boots’ dash triggers this", "The Woodpecker triggers this". */
export function triggeredBy(board: Board, id: number, does: Working): string[] {
  const back = [...does.chains, ...does.moments].find(o => o.from === id)?.back, gear = back && does.cores[back], from = beganBy(id, does), line = (who: string, after = '') => `<p class="row sets"><i class="sets"></i><span><b>${who}</b> triggers this${after}</span></p>`;
  return [...(gear ? [line(`Your ${owners(ITEMS[gear.item].name)} ${doing(gear.item)}`)] : []), ...[...new Set(patchesBefore(does, id).map(o => nameAt(board, o)))].map(name => line(`The ${name}`, from))];
}
/** "the Firefly and the Seed Pod": what this patch triggers, or nothing. */
export const namesAfter = (board: Board, id: number, does: Working) => listed([...new Set(patchesAfter(does, id).map(o => `the ${nameAt(board, o)}`))]);
/** "Triggers the Firefly and the Seed Pod". Null where a chain ends. */
function thenLine(board: Board, id: number, does: Working): string | null {
  const names = namesAfter(board, id, does);
  return names ? row('gains', 'Then', `triggers ${names}`) : null;
}
/** What a patch of a chain does right there: with its own gear, numbers and next patch in place of "the patch it points at". */
export function chainHere(board: Board, id: number, does: Working): string[] {
  const link = does.chains.find(l => l.from === id);
  if (!link) return [];
  const { slots } = buildFrom(board, wornOn(board)), power = link.much * levelPower(link.might), then = thenLine(board, id, does);
  const own = chainEffects(link, link.does === 'grows' || link.does === 'stores' ? link.much : power).map(({ when, ...e }): Effect => e), every = link.does === 'stores' ? `Every ${CHAIN.jar}rd time` : '';
  const does_ = link.does === 'uses' ? link.fronts.flatMap(slot => { const piece = slots[slot]; return piece ? [row('gains', ITEMS[piece.item].name, slot === 'boots' ? inOne([{ does: { k: 'stat', stat: 'charge', by: 1, flat: true } }]) : ['one free attack', ...usesEffects(piece, slot, power).map(({ gear: _, when: _when, ...e }) => lower(textOf(e)))].join(', '))] : []; }) : every ? [row('gains', every, inOne(own))] : own.length ? (effectLines(own).match(/<p[\s\S]*?<\/p>/g) ?? []) : [];
  // What comes next stands right below the first thing that it does, so that the short version has it too.
  const next = then ? [every ? row('gains', every, then.replace(/^.*<\/b> |<\/span><\/p>$/g, '')) : then] : [];
  return [...triggeredBy(board, id, does), ...does_.slice(0, 1), ...next, ...does_.slice(1)];
}
