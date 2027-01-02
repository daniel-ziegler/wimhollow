// What a piece on the board on trial does right now where it lies, in one short line with real numbers, or what it wants if it does nothing (rules/new-board.ts).
import { BLAZE } from '../../rules/element-tricks';
import { partOf, type Act } from '../../rules/features/new-board';
import type { WearSlot } from '../../rules/items';
import { infoOf } from '../../rules/open-sides';
import { countOf, helpsAt, isBanner, patchOf, POWER, pushOf, STEP, worksAt, type Does, type Kind, type PatchInfo, type Read } from '../../rules/new-board';
import type { Element } from '../../rules/patchwork';
import { BANNER, POWERS } from '../../rules/powers';

const ELEMENT: { readonly [E in Element]?: string } = { fire: 'Fire', shadow: 'Shadow', radiance: 'Radiance' };
const ACTS: Record<'weapon' | 'pendant' | 'boots', readonly Act[]> = { weapon: ['finisher', 'right'], pendant: ['shift'], boots: ['dash'] }, NAMES: Record<Act, string> = { finisher: 'Finisher', right: 'right click', shift: 'Shift', dash: 'dash' };
const SLOT: { readonly [S in WearSlot]?: string } = { weapon: 'weapon', boots: 'boots', pendant: 'pendant' };
const list = (names: readonly string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1'), pct = (n: number) => `${Math.round(n * 100)}%`, num = (n: number) => String(n < 3 ? Math.round(n * 10) / 10 : Math.round(n)), many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
/** What each does without a place, for one that isn't on the board. */
const PLAIN: Record<Does, string> = { bursts: 'bursts around you', heals: 'sends a healing light to whoever is hurt most', plates: 'gives you a plate that takes damage', dives: 'sends a crow at the nearest enemy' };
/** Some hit an enemy in a way of their own. */
const DIVES: { readonly [id: string]: readonly [plain: string, now: string] } = { frog: ['hits the nearest enemy with its tongue', 'lets the Frog’s tongue hit for'], night_owl: ['sends an owl at the nearest enemy', 'sends an owl for'] };
const oneOf = (of: Kind | Element) => (ELEMENT[of as Element] ? `${ELEMENT[of as Element]} patch` : of), manyOf = (of: Kind | Element, n: number) => many(n, oneOf(of), ELEMENT[of as Element] ? `${oneOf(of)}es` : `${of}s`);

/** A heart: how much health it gives as strong as it is there, and what else it does. */
function heartWords(info: PatchInfo, read: Read, at: number, whom: string, called: readonly string[]): string {
  const k = read.strength[at]!, gives = `Gives ${num(info.health! * k)} health`;
  if (info.near) return `${gives}, and heals you and friends nearby by ${num(info.mends! * k)} each second.`;
  if (info.mends) return `${gives}, and heals you by ${num(info.mends * k)} each second.`;
  if (info.stings) return `${gives}. Whoever hits you gets ${num(info.stings * k)} stacks of ${called.join(' or ')}.`;
  if (info.weighs) return `${gives}. ${whom ? `Makes ${whom} ${pct(info.weighs)} weaker.` : `Whatever touches it is ${pct(info.weighs)} weaker, and nothing does.`}`;
  if (info.rages) return `${gives}. You deal ${pct(info.rages[0] * k)} more damage, and take ${pct(info.rages[1])} more.`;
  if (info.grim) return `${gives}. The less health you have, the more damage you deal, up to ${pct(info.grim * k)}.`;
  return `${gives}.`;
}
/** A patch with a price: what it takes, and what comes out at the other side. */
function priceWords({ price: into }: PatchInfo, read: Read, at: number, whom: (i: number) => string, several: (i: number) => boolean): string {
  const has = read.prices.find(p => p.at === at), big = (s: string) => s.replace(/^./, c => c.toUpperCase());
  const wants = { stronger: 'Weakens what lies at its thin end, and makes what lies at its wide end stronger', quicker: 'Weakens what lies at its frayed end, and makes gear at its tip faster', twice: 'Weakens what lies at its stem, and what its cherries touch sometimes goes off twice' }[into!];
  if (!has) return `${wants}. It wants both to do something in a fight.`;
  return `${big(whom(has.from))} ${several(has.from) ? 'are' : 'is'} ${pct(has.part)} weaker. For that, ${whom(has.to)} ${gainWords(into!, into === 'stronger' ? has.gain / (read.strength[has.to]! - read.gained[has.to]!) : has.gain, several(has.to))}.`;
}
function gainWords(into: 'stronger' | 'quicker' | 'twice', gain: number, several: boolean): string {
  if (into !== 'twice') return `${several ? 'are' : 'is'} ${pct(gain)} ${into === 'quicker' ? 'faster' : 'stronger'}`;
  const every = 1 / gain; return `${several ? 'go' : 'goes'} off ${gain >= 1 ? `${num(1 + gain)} times instead of once` : `twice every ${num(every)} times`}`;
}
/** Its name and what others can look for in it, such as "Heavy Heart: bug, Shadow". Gear has no types. */
export function titleFor(read: Read, at: number): string {
  const { id } = read.pieces[at]!, info = patchOf(id), is = [...(info?.kind ? [info.kind] : []), ...(info ? read.elements[at]!.map(e => ELEMENT[e] ?? e) : [])];
  return `${infoOf(id).name}${is.length ? `: ${is.join(', ')}` : ''}`;
}

export function wordsFor(read: Read, at: number): string {
  const p = read.pieces[at]!, info = patchOf(p.id), near = read.sewn[at]!, { name } = infoOf(p.id), elements = read.elements[at]!, called = elements.map(e => ELEMENT[e] ?? e);
  const slotOf = (i: number) => (Object.keys(read.gear) as WearSlot[]).find(s => read.gear[s] === i), nameOf = (i: number) => { const slot = slotOf(i); return slot ? SLOT[slot] ?? slot : infoOf(read.pieces[i]!.id).name; }, yours = (all: readonly number[]) => { const sorted = [...all].sort((a, b) => Number(!slotOf(a)) - Number(!slotOf(b))); return `${slotOf(sorted[0]!) ? 'your' : 'the'} ${list([...new Set(sorted.map(nameOf))])}`; };
  const turns = called.length > 1 ? ` (${list(called)} take turns)` : '', works = worksAt(read, at);
  if (!info) {
    const slot = slotOf(at)!, { crits, steals, wider } = read.helped[at]!, quicker = read.helped[at]!.quicker + read.faster[at]!, more = read.strength[at]! - 1, sets = read.sets[slot] ?? [], gets = [...(Math.abs(more) > 0.004 && helpsAt(read, 'stronger', at) ? [`${pct(Math.abs(more))} ${more > 0 ? 'stronger' : 'weaker'}`] : []), ...(quicker ? [`${pct(quicker)} faster`] : []), ...(wider && helpsAt(read, 'wider', at) ? [`reaches ${pct(wider)} further`] : []), ...(crits && helpsAt(read, 'crits', at) ? [`${pct(crits)} critical hits`] : []), ...(steals && helpsAt(read, 'steals', at) ? [`${pct(steals)} of the damage heals`] : []), ...called];
    // What a Siphon or a Quick Feather gives stays with the pendant (sharesOf in features/powers.ts).
    const own = read.helped[at]!, shared = slot === 'pendant' && isBanner(read) ? [...(own.stronger ? [`${pct(own.stronger)} more strength`] : []), ...(own.quicker ? [`${pct(own.quicker)} more speed`] : []), ...(crits ? [`${pct(crits)} critical hits`] : []), ...(steals ? [`${pct(steals)} of their damage as healing`] : []), ...called] : [];
    return `Your ${SLOT[slot]}: ${gets.length ? `${gets.join(', ')}. ` : ''}${sets.length ? `${list(ACTS[slot as 'weapon'].map(a => NAMES[a])).replace(/^./, c => c.toUpperCase())} ${slot === 'weapon' ? 'set' : 'sets'} off ${many(sets.length, 'patch', 'patches')}.` : 'It sets off nothing yet.'}${shared.length ? ` Everyone beside your banner gets ${list(shared)}.` : ''}${turns}`;
  }
  if (info.does) {
    const { does, grows } = info, { weapon, boots } = read.gear, { crits, steals, wider } = read.helped[at]!, arm = weapon === undefined ? null : read.pieces[weapon]!.id, feet = boots === undefined ? null : read.pieces[boots]!.id;
    const acts = (['weapon', 'pendant', 'boots'] as const).flatMap(slot => { const goes = read.sets[slot]?.find(g => g.at === at); return goes ? ACTS[slot].flatMap(act => { const part = partOf(act, arm, feet) * pushOf(read, slot, at); return part ? [{ act, much: POWER[does] * part * STEP ** goes.step * read.strength[at]! }] : []; }) : []; });
    if (!acts.length) return `${name} ${DIVES[p.id]?.[0] ?? PLAIN[does]}${grows ? `, more for each ${oneOf(grows.of)} ${grows.area ? 'in its area' : 'that it touches'}` : ''}. It wants to touch your gear${near.length ? '' : ', or a patch that your gear sets off'}.`;
    const [first, ...rest] = acts, more = rest.length ? `, ${list(rest.map(a => `${NAMES[a.act]} ${num(a.much)}`))}` : '', of = called.length === 1 ? ` ${called[0]}` : '';
    const says = does === 'bursts' ? `bursts for ${num(first!.much)}${of} damage` : does === 'dives' ? `${DIVES[p.id]?.[1] ?? 'sends a crow for'} ${num(first!.much)}${of} damage` : does === 'heals' ? `heals whoever is hurt most by ${num(first!.much)}` : `gives a plate that takes ${num(first!.much)} damage`;
    const grown = grows ? ` It grows with each ${oneOf(grows.of)} ${grows.area ? 'in its area' : 'that it touches'}, ${num(countOf(read, at, grows.of, grows.area))} now.` : '';
    const far = wider && helpsAt(read, 'wider', at) ? ` It reaches ${pct(wider)} further.` : '', puts = (does === 'heals' || does === 'plates') && called.length ? ` ${does === 'heals' ? 'Enemies around them get' : 'Whoever hits it gets'} ${list(called)}.` : '', plus = [...(crits ? [`${pct(crits)} critical hits`] : []), ...(steals && does !== 'heals' && does !== 'plates' ? [`${pct(steals)} of it heals you`] : [])];
    return `Your ${NAMES[first!.act]} ${says}${more}.${grown}${puts}${far}${plus.length ? ` ${plus.join(' and ').replace(/^./, c => c.toUpperCase())}.` : ''}${does === 'heals' && isBanner(read) && near.includes(read.gear.pendant!) ? ` Your banner also heals everyone beside it by ${BANNER.mends} a second.` : ''}${does === 'bursts' || does === 'dives' ? turns : ''}`;
  }
  if (info.price) return priceWords(info, read, at, i => yours([i]), i => nameOf(i) === 'boots');
  if (info.health) return heartWords(info, read, at, near.length ? yours(near) : '', called);
  if (info.gives) return works ? `Gives ${ELEMENT[info.gives]} to ${yours(near.filter(i => !patchOf(read.pieces[i]!.id)?.gives))}.${isBanner(read) && near.includes(read.gear.pendant!) ? ' Everyone beside your banner hits with it.' : ''}` : `${name} gives ${ELEMENT[info.gives]} to what it touches. It wants your gear, or a patch that your gear sets off.`;
  if (info.holds) return works ? `Your Fire goes up to ${BLAZE.most + read.holds} stacks instead of ${BLAZE.most}, for ${many(countOf(read, at, 'fire'), 'Fire patch', 'Fire patches')}.` : 'Your Fire can have 3 more stacks for each Fire patch that it touches. It wants one.';
  if (info.repeats) {
    const shell = read.shells.find(s => s.at === at), slot = shell && slotOf(shell.of), part = pct(info.repeats);
    if (!shell || !works) return 'Repeats what is at its open side. It wants your gear there, or a patch that your gear sets off.';
    return slot === 'weapon' ? `A ghost repeats your Finisher and right click at ${part}.` : slot === 'boots' ? `Each dash gives ${part} of itself back.` : slot ? `All that Shift sets off goes off again at ${part}.` : `The ${nameOf(shell.of)} goes off again at ${part}.`;
  }
  const { what, each, of, area } = info.helps!, count = countOf(read, at, of, area), for_ = each && count ? `, for ${manyOf(of, count)}${area ? ' in its area' : ' that it touches'}` : '', helped = near.filter(i => helpsAt(read, what, i));
  const sharing = POWERS.on && POWERS.now === 'banner' && (what === 'crits' || what === 'steals') ? ', or your pendant, whose banner shares it' : '';
  if (!helped.length) return `${name} ${{ stronger: 'makes what it touches stronger. It wants your gear, a heart or a patch that your gear sets off', wider: 'makes what it touches reach further. It wants your weapon or a patch that bursts', quicker: 'makes gear faster. It wants to touch some', crits: 'brings critical hits. It wants your weapon or a patch that does damage', steals: 'heals you for what it touches. It wants your weapon or a patch that does damage' }[what]}${sharing}.`;
  if (!read.much[at]) return `What it touches ${{ stronger: `gets ${pct(each)} stronger`, wider: `reaches ${pct(each)} further`, crits: `gets ${pct(each)} critical hits`, quicker: '', steals: '' }[what]} for each ${oneOf(of)} in the marked area. It wants one there.`;
  const shares = isBanner(read) && what !== 'wider' && helped.includes(read.gear.pendant!), others = shares && what !== 'quicker' ? helped.filter(i => i !== read.gear.pendant) : helped, big = (s: string) => `${s.replace(/^./, c => c.toUpperCase())}${for_}.`;
  // A banner hands it on to friends too, which is all that it does there, except that Shift is ready sooner.
  const all = shares ? { stronger: `everyone beside your banner is ${pct(read.much[at]!)} stronger`, quicker: `everyone beside your banner is ${pct(read.much[at]!)} faster`, crits: `everyone beside your banner has ${pct(read.much[at]!)} critical hits`, steals: `everyone beside your banner heals by ${pct(read.much[at]!)} of their damage`, wider: '' }[what] : '';
  if (!others.length) return big(all);
  const whom = yours(others), part = pct(read.much[at]!), one = others.length === 1 && nameOf(others[0]!) !== 'boots', text = { stronger: `${whom} ${one ? 'is' : 'are'} ${part} stronger`, quicker: `${whom} ${one ? 'is' : 'are'} ${part} faster`, crits: `${whom} ${one ? 'has' : 'have'} ${part} critical hits`, wider: `${whom} ${one ? 'reaches' : 'reach'} ${part} further`, steals: `${part} of what ${whom} ${one ? 'does' : 'do'} heals you` }[what];
  return `${big(text)}${all ? ` ${all.replace(/^./, c => c.toUpperCase())} too.` : ''}`;
}
