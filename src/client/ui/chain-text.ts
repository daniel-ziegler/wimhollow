// Chains of patches in words. A whole chain is told on what starts it, step by step, because that is what it changes: "When you dash: 1. throws a Fireball for 14 damage. 2. …".
// The gear that a chain uses says nothing about it. It runs through a chain as features/chains.ts does, so the numbers have all the Efficacy that a chain picks up on its way.
import { buildFrom, type SlotBuild } from '../../rules/features/build';
import { isShield, ITEMS, type ItemId, type WearSlot } from '../../rules/items';
import { CHAIN, work, wornOn, type Board, type Link, type Moment, type Spell, type Working } from '../../rules/patchwork';
import { LIFE, THROW } from '../../rules/features/elements';
import { FAN, KNIVES } from '../../rules/features/offhands';
import { bothOf, triggered } from './board-text';
import { lentBy, numbersOf } from './numbers';
import { row } from './rows';
import { percent } from './stats';

/** One line of a chain. from: every patch that works in it, by their places in board.pieces. */
export interface Step { from: number[]; text: string }
/** by: the gear that starts it, or null if the fight does, such as an enemy that is defeated. from: every patch that it starts at. */
export interface Chain { starts: string; by: WearSlot | null; from: number[]; steps: Step[] }

const STARTS: Record<NonNullable<Link['starts']>, string> = { hits: `Every ${CHAIN.hits}th hit`, kills: 'When an enemy is defeated', hurt: 'When you get hurt' };
const startOf = (slot: WearSlot, item: ItemId) => (slot === 'boots' ? 'When you dash' : slot === 'weapon' ? 'After a whole Combo' : isShield(item) ? 'When you block a hit' : `When you use your ${ITEMS[item].name}`);
const tenth = (n: number) => Math.round(n * 10) / 10;
const listed = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');

/** What a chain does with a piece that it uses for free. */
function usesText(piece: SlotBuild, slot: WearSlot, power: number): string {
  const { item } = piece, { name } = ITEMS[item];
  if (slot === 'boots') return 'makes your dash ready again';
  // A pendant casts its spell, and anything else makes a small move of its own.
  const { deals, heals, jumps } = slot === 'pendant' ? numbersOf({ ...piece, stronger: piece.stronger * power }) : lentBy({ ...piece, stronger: piece.stronger * power, efficacy: piece.efficacy * power });
  const much = listed([...(deals ? [`${deals[0]} damage`] : []), ...(jumps ? [`${jumps[0]} to more enemies`] : []), ...(heals ? [`${heals[0]} healing`] : [])]), does = item === 'fire_pendant' ? 'throws a Fireball' : item === 'lightning_pendant' ? 'strikes with Lightning' : item === 'life_pendant' ? 'heals with your Life Pendant' : item === 'silver_knives' ? 'throws a knife' : !deals && heals ? `heals with your ${name}` : `strikes with your ${name}`;
  return `${does}${much ? ` for ${much}` : ''}`;
}

/** What a patch casts. */
const spellText = (spell: Spell, power: number) => ({ fireball: `throws a Fireball for ${tenth(THROW.damage * power)} damage`, bolt: `strikes with Lightning for ${tenth(THROW.damage * power)} damage`, heals: `heals whoever needs it most for ${tenth(LIFE.heals * power)}`, knives: `throws ${FAN.many} knives for ${tenth(KNIVES.damage * power)} damage each` })[spell];

/** Everything that this board sets off by itself, by what starts it. */
export function chainsOn(board: Board, does: Working = work(board)): Chain[] {
  const { slots } = buildFrom(board, wornOn(board)), { chains, moments } = does, linkOf = (id: number) => chains.find(l => l.from === id), momentOf = (id: number) => moments.find(m => m.from === id);
  const behind = (slot: WearSlot) => [...chains, ...moments].filter((o: Link | Moment) => o.back === slot).map(o => o.from);

  const run = (starts: string, by: WearSlot | null, first: readonly number[]): Chain => {
    const met = new Set<number>(), steps: Step[] = [];
    // All that gets something at the same moment is one step. rare: only once a Jam Jar is full.
    for (let now = first.map(id => ({ id, boost: 0, rare: false })); now.length;) {
      const next: typeof now = [], said: { id: number; text: string; rare: boolean }[] = [];
      for (const { id, boost, rare } of now) {
        if (met.has(id)) continue;
        met.add(id);
        const link = linkOf(id), moment = momentOf(id), say = (text: string) => said.push({ id, text, rare }), on = (to: readonly number[], more: number, late = false) => { for (const o of to) if (!met.has(o)) next.push({ id: o, boost: Math.min(CHAIN.most, more), rare: late }); };
        if (!link) {
          const piece = moment && slots[moment.front];
          if (!piece) continue;
          const text = triggered({ does: moment.item, much: moment.much + boost }, piece.item, bothOf(piece), true);
          say(moment.gives === 'mends' ? `makes your ${text.replace('also heals', 'also heal')}` : moment.gives === 'sooner' && piece.item !== 'silver_knives' ? `gets your ${text}` : `gives ${text}`);
          continue;
        }
        const { much, fronts } = link, power = much + boost;
        if (link.does === 'stores') { on(link.next, boost + CHAIN.stored * much, true); continue; }
        if (link.does === 'uses') { for (const slot of fronts) { const piece = slots[slot]; if (piece) say(usesText(piece, slot, power)); on(behind(slot), boost, rare); } continue; }
        if (link.does === 'bursts') say(`bursts around you for ${tenth(CHAIN.burst.damage * power)} damage`);
        if (link.does === 'echoes') say(`repeats your last hit at ${percent(CHAIN.echo.part * power)} damage`);
        if (link.does === 'casts') say(spellText(link.spell!, power));
        if (link.does === 'grows') say(`gives all that follows +${percent(CHAIN.grows * much)} Efficacy`);
        // What only passes on says nothing, so it doesn't use up what is said about a full Jam Jar.
        on(link.next, boost + (link.does === 'grows' ? CHAIN.grows * much : link.does === 'bursts' || link.does === 'echoes' || link.does === 'casts' ? 0 : much - 1), rare && !link.does?.match(/^(bursts|echoes|casts|grows)$/));
      }
      for (const rare of [false, true]) { const all = said.filter(s => s.rare === rare); if (all.length) steps.push({ from: [...new Set(all.map(s => s.id))], text: `${rare ? `every ${CHAIN.jar}rd time, ` : ''}${listed([...new Set(all.map(s => s.text))])}` }); }
      now = next;
    }
    return { starts, by, from: [...first], steps };
  };

  const begins = (Object.keys(STARTS) as (keyof typeof STARTS)[]).map(how => run(STARTS[how], how === 'hits' ? 'weapon' : null, chains.filter(l => l.starts === how).map(l => l.from)));
  const geared = (Object.keys(slots) as WearSlot[]).filter(slot => slots[slot]).map(slot => run(startOf(slot, slots[slot]!.item), slot, chains.filter(l => l.back === slot).map(l => l.from)));
  return [...geared, ...begins].filter(c => c.steps.length);
}

const upper = (text: string) => text.replace(/^./, c => c.toUpperCase());
/** The steps, numbered if there is more than one. each: what goes into the tag of each step. */
export const stepsList = ({ steps }: Chain, each: (step: Step) => string = () => '') => `<ol class="steps ${steps.length > 1 ? '' : 'one'}">${steps.map(s => `<li ${each(s)}>${upper(s.text)}</li>`).join('')}</ol>`;
/** For tooltips. */
export const chainRow = (chain: Chain) => `${row('sets', chain.starts, '')}${stepsList(chain)}`;
