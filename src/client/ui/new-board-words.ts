// What a piece on the board on trial does right now where it lies, in one short line with real numbers, or what it wants if it does nothing (rules/new-board.ts).
import { BLAZE } from '../../rules/element-tricks';
import { partOf, type Act } from '../../rules/features/new-board';
import type { WearSlot } from '../../rules/items';
import { infoOf } from '../../rules/open-sides';
import { countOf, helpsAt, patchOf, POWER, STEP, worksAt, type Does, type Read } from '../../rules/new-board';
import type { Element } from '../../rules/patchwork';

const ELEMENT: { readonly [E in Element]?: string } = { fire: 'Fire', shadow: 'Shadow', radiance: 'Radiance' };
const ACTS: Record<'weapon' | 'pendant' | 'boots', readonly Act[]> = { weapon: ['finisher', 'right'], pendant: ['shift'], boots: ['dash'] }, NAMES: Record<Act, string> = { finisher: 'Finisher', right: 'right click', shift: 'Shift', dash: 'dash' };
const SLOT: { readonly [S in WearSlot]?: string } = { weapon: 'weapon', boots: 'boots', pendant: 'pendant' };
const list = (names: readonly string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1'), pct = (n: number) => `${Math.round(n * 100)}%`, num = (n: number) => String(n < 3 ? Math.round(n * 10) / 10 : Math.round(n)), many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
/** What each does without a place, for one that isn't on the board. */
const PLAIN: Record<Does, string> = { bursts: 'bursts around you', heals: 'sends a healing light to whoever is hurt most', plates: 'gives you a plate that takes damage', dives: 'sends a crow at the nearest enemy' };

export function wordsFor(read: Read, at: number): string {
  const p = read.pieces[at]!, info = patchOf(p.id), near = read.sewn[at]!, { name } = infoOf(p.id), elements = read.elements[at]!, called = elements.map(e => ELEMENT[e] ?? e);
  const slotOf = (i: number) => (Object.keys(read.gear) as WearSlot[]).find(s => read.gear[s] === i), nameOf = (i: number) => { const slot = slotOf(i); return slot ? SLOT[slot] ?? slot : infoOf(read.pieces[i]!.id).name; }, yours = (all: readonly number[]) => { const sorted = [...all].sort((a, b) => Number(!slotOf(a)) - Number(!slotOf(b))); return `${slotOf(sorted[0]!) ? 'your' : 'the'} ${list([...new Set(sorted.map(nameOf))])}`; };
  const turns = called.length > 1 ? ` (${list(called)} take turns)` : '', works = worksAt(read, at);
  if (!info) {
    const slot = slotOf(at)!, { stronger, quicker, crits, steals } = read.helped[at]!, sets = read.sets[slot] ?? [], gets = [...(stronger && helpsAt(read, 'stronger', at) ? [`${pct(stronger)} harder`] : []), ...(quicker ? [`${pct(quicker)} faster`] : []), ...(crits && slot === 'weapon' ? [`${pct(crits)} critical hits`] : []), ...(steals && slot === 'weapon' ? [`heals you for ${pct(steals)}`] : []), ...called];
    return `Your ${SLOT[slot]}: ${gets.length ? `${gets.join(', ')}. ` : ''}${sets.length ? `${list(ACTS[slot as 'weapon'].map(a => NAMES[a])).replace(/^./, c => c.toUpperCase())} ${slot === 'weapon' ? 'set' : 'sets'} off ${many(sets.length, 'patch', 'patches')}.` : 'It sets off nothing yet.'}${turns}`;
  }
  if (info.does) {
    const { does } = info, { weapon, boots } = read.gear, { stronger, crits, steals } = read.helped[at]!, arm = weapon === undefined ? null : read.pieces[weapon]!.id, feet = boots === undefined ? null : read.pieces[boots]!.id;
    const acts = (['weapon', 'pendant', 'boots'] as const).flatMap(slot => { const goes = read.sets[slot]?.find(g => g.at === at); return goes ? ACTS[slot].flatMap(act => { const part = partOf(act, arm, feet); return part ? [{ act, much: POWER[does] * part * STEP ** goes.step * (1 + stronger) }] : []; }) : []; });
    if (!acts.length) return `${name} ${PLAIN[does]}. It wants to touch your gear${near.length ? '' : ', or a patch that goes off'}.`;
    const [first, ...rest] = acts, more = rest.length ? `, ${list(rest.map(a => `${NAMES[a.act]} ${num(a.much)}`))}` : '', of = called.length === 1 ? ` ${called[0]}` : '';
    const says = does === 'bursts' ? `bursts for ${num(first!.much)}${of} damage` : does === 'dives' ? `sends a crow for ${num(first!.much)}${of} damage` : does === 'heals' ? `heals whoever is hurt most by ${num(first!.much)}` : `gives a plate that takes ${num(first!.much)} damage`;
    const puts = (does === 'heals' || does === 'plates') && called.length ? ` ${does === 'heals' ? 'Enemies around them get' : 'Whoever hits it gets'} ${list(called)}.` : '', plus = [...(crits ? [`${pct(crits)} critical hits`] : []), ...(steals && does !== 'heals' && does !== 'plates' ? [`${pct(steals)} of it heals you`] : [])];
    return `Your ${NAMES[first!.act]} ${says}${more}.${puts}${plus.length ? ` ${plus.join(' and ').replace(/^./, c => c.toUpperCase())}.` : ''}${does === 'bursts' || does === 'dives' ? turns : ''}`;
  }
  if (info.gives) return works ? `Gives ${ELEMENT[info.gives]} to ${yours(near.filter(i => !patchOf(read.pieces[i]!.id)?.gives))}.` : `${name} gives ${ELEMENT[info.gives]} to what it touches. It wants your gear, or a patch that goes off.`;
  if (info.holds) return works ? `Your Fire goes up to ${BLAZE.most + read.holds} stacks instead of ${BLAZE.most}, for ${many(countOf(read, at, 'fire'), 'Fire patch', 'Fire patches')}.` : 'Your Fire can have 3 more stacks for each Fire patch that it touches. It wants one.';
  if (info.repeats) {
    const shell = read.shells.find(s => s.at === at), slot = shell && slotOf(shell.of), part = pct(info.repeats);
    if (!shell || !works) return 'Repeats what is at its open side. It wants your gear there, or a patch that goes off.';
    return slot === 'weapon' ? `A ghost repeats your Finisher and right click at ${part}.` : slot === 'boots' ? `Each dash gives ${part} of itself back.` : slot ? `All that Shift sets off goes off again at ${part}.` : `The ${nameOf(shell.of)} goes off again at ${part}.`;
  }
  const { what, each, of, area } = info.helps!, count = countOf(read, at, of, area), for_ = each && count ? `, for ${many(count, area ? `${ELEMENT[of as Element]} patch in its area` : of, area ? `${ELEMENT[of as Element]} patches in its area` : `${of}s`)}` : '', helped = near.filter(i => helpsAt(read, what, i));
  if (!helped.length) return `${name} ${{ stronger: 'makes what it touches hit harder. It wants your weapon or a patch that goes off', quicker: 'makes gear faster. It wants to touch some', crits: 'brings critical hits. It wants your weapon or a patch that goes off', steals: 'heals you for what it touches. It wants your weapon or a patch that does damage' }[what]}.`;
  if (!read.much[at]) return 'Brings 10% critical hits for each Shadow patch in the marked area. It wants one there.';
  const whom = yours(helped), part = pct(read.much[at]!), one = helped.length === 1 && nameOf(helped[0]!) !== 'boots', text = { stronger: `${whom} ${one ? 'is' : 'are'} ${part} stronger`, quicker: `${whom} ${one ? 'is' : 'are'} ${part} faster`, crits: `${whom} ${one ? 'has' : 'have'} ${part} critical hits`, steals: `${part} of what ${whom} ${one ? 'does' : 'do'} heals you` }[what];
  return `${text.replace(/^./, c => c.toUpperCase())}${for_}.`;
}
