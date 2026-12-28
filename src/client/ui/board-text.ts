// What a board comes to, in words and numbers. For each piece that people wear: its numbers ("7.2, 7.2, 19.4 damage", with everything attached), and what every attached patch does to it
// ("heals you and friends within 2 tiles for 8 on use"). What the words mean is in docs/guide/gear.md, "The words for patches".
import { buildFrom, type SlotBuild } from '../../rules/features/build';
import { rightWait } from '../../rules/clicks';
import { SHELTER } from '../../rules/features/combat';
import { LIGHTNING } from '../../rules/features/elements';
import { givesOf } from '../../rules/features/shield';
import { KEEN } from '../../rules/features/keen';
import { energyIn, isShield, ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { ENERGIES, ENERGY_PATCHES, holdsOf, RELEASES } from '../../rules/spirit';
import { KIND_NAMES, nameOfKind, whereIn } from './kind-text';
import { isDry, cellsOf, pieceOf, PIECES, type Sewn, WAYS, work, wornIn, wornOn, type Board, type Placed, type Working } from '../../rules/patchwork';
import { numbersOf, plain } from './numbers';
import { linesOf, plainOf, STATS, type Effect } from './effect';
import { attachedEffects, bendEffects, bothOf } from './effects';
import { row, type Tone } from './rows';
import { percent as part, seconds } from './stats';
import { SPIRIT } from '../../rules/spirit';
import { TAG_NAMES } from './tags';

export const BUTTONS: Record<WearSlot, string> = { weapon: 'left click', offhand: 'right click', boots: 'Space', pendant: 'Shift' };
/** Spells and throws have a name of their own. */
const CASTS: { readonly [I in ItemId]?: string } = { silver_knives: 'Knife', fire_pendant: 'Fireball', lightning_pendant: 'Lightning', life_pendant: 'Heal' };
/** What the numbers beside it are of. For a main hand these are the hits of its Combo, whatever it looks like: the Wooden Staff hurts enemies with every hit, and helps friends besides. */
function moveOf(item: ItemId): string {
  const slot = wornIn(item), energy = energyIn(item);
  return slot === 'weapon' ? 'Combo' : slot === 'boots' ? 'Dash' : energy ? RELEASES[energy].name : isShield(item) ? 'Block' : CASTS[item] ?? ITEMS[item].name;
}
/** "Dash (Space)". On a phone there are no keys. */
export const abilityOf = (item: ItemId) => `${moveOf(item)}${matchMedia('(pointer: coarse)').matches ? '' : ` (${BUTTONS[wornIn(item)!]})`}`;

/** One thing to know. sort: what is compared before and after. word: comes after the value. */
export interface Fact { sort: string; value: string; word: string; /** It isn't as the piece is by itself. */ changed: boolean; /** What it is by itself, if it can be compared, and whether it got worse. */ was?: string; worse?: boolean }
const tenth = (n: number) => Math.round(n * 10) / 10;
export const signed = (n: number) => `${n > 0 ? '+' : '−'}${part(Math.abs(n))}`;

function factsOf(piece: SlotBuild): Fact[] {
  const n = numbersOf(piece), was = numbersOf(plain(piece.item)), { quicker, grudge } = piece, facts: Fact[] = [], of = (all: readonly number[] = []) => all.join(', ');
  const add = (sort: string, now: string, before: string, word: string, worse = false) => { if (now) facts.push({ sort, value: now, word, changed: now !== before, was: before, worse }); }, less = (a: readonly number[] = [], b: readonly number[] = []) => a.reduce((x, y) => x + y, 0) < b.reduce((x, y) => x + y, 0);
  const energy = energyIn(piece.item);
  if (energy) { const { name, most, fights } = ENERGIES[energy], gains = `${tenth(fights * quicker)}`; const holds = holdsOf(energy, piece.holds); add('energy', `${holds}`, `${most}`, name, holds < most); add('gains', gains, `${fights}`, 'a second in a fight', quicker < 1); if (piece.bleeds) add('bleeds', 'yes', '', 'health pays for missing energy'); return facts; }
  add('damage', of(n.deals), of(was.deals), 'damage', less(n.deals, was.deals));
  add('jumps', of(n.jumps), '', `to ${LIGHTNING.jumps} more enemies`);
  // Only the last hit of most combos heals.
  const heals = (all: readonly number[] = []) => of(all.slice(0, -1).some(h => h) ? all : all.slice(-1));
  add('healing', heals(n.heals), heals(was.heals), 'healing', less(n.heals, was.heals));
  if (n.wait) add('wait', seconds(n.wait), seconds(was.wait!), 'cooldown', n.wait > was.wait!); else if (quicker !== 1) add('speed', signed(quicker - 1), '', 'speed', quicker < 1);
  if (n.bigger !== 1) add('range', signed(n.bigger - 1), '', 'range', n.bigger < 1);
  if (piece.efficacy !== 1) add('efficacy', signed(piece.efficacy - 1), '', 'Efficacy');
  if (piece.steals) add('steals', `+${part(piece.steals)}`, '', 'Life Steal');
  if (piece.crits) add('crits', part(Math.min(KEEN.most, piece.crits)), '', 'Critical Hit chance');
  if (piece.finales) add('finales', `+${piece.finales}`, '', piece.finales > 1 ? 'hits at the end of the combo' : 'hit at the end of the combo');
  if (piece.opens) add('opens', 'finisher', '', 'as the first hit out of a dash');
  if (piece.kinder) add('kinder', `+${part(piece.kinder - 1)}`, '', STATS.help);
  if (piece.mirrors) add('mirrors', part(piece.mirrors), '', 'damage from a ghost beside you');
  if (piece.brims) add('brims', signed(piece.brims), '', `${STATS[bothOf(piece)]} at ${part(ENERGY_PATCHES.plenty)} energy or more`);
  if (piece.drinks) add('drinks', `+${tenth(piece.drinks)}`, '', 'energy for a dash through an enemy');
  if (piece.finishes) add('finishes', `+${part(piece.finishes)}`, '', `damage below ${part(KEEN.low)} health`);
  if (isShield(piece.item)) { const { health, armor } = givesOf(piece.item); add('health', `+${health}`, `+${health}`, 'health'); add('armor', `+${armor}`, `+${armor}`, 'Armor'); }
  if (grudge !== 1) add('grudge', signed(grudge - 1), '', 'Grudge');
  return facts;
}

export const NAMES: Readonly<Record<string, string>> = { health: 'Your health', armor: 'Armor', damage: 'Damage', jumps: 'Lightning jumps', healing: 'Healing', wait: 'Cooldown', speed: 'Speed', range: 'Range', efficacy: 'Efficacy', grudge: 'Grudge', steals: 'Life Steal', crits: 'Critical Hits', finales: 'Extra Finishers', opens: 'First hit after a dash', kinder: 'Help for friends', mirrors: 'Ghost beside you', energy: 'Energy', gains: 'Energy per second', bleeds: 'Health for energy', brims: `With ${part(ENERGY_PATCHES.plenty)} energy`, drinks: 'Dash through an enemy', finishes: `Below ${part(KEEN.low)} health` };
/** The numbers of a worn piece, from what it has by itself to what it has now. */
export const numbersTable = (facts: readonly Fact[]) => (facts.length ? `<dl class="stats">${facts.map(f => `<div><dt>${NAMES[f.sort]}</dt><dd>${f.changed ? `${f.was ? `<small>${f.was} →</small> ` : ''}<b class="${f.worse ? 'worse' : 'better'}">${f.value}</b>` : f.value}</dd></div>`).join('')}</dl>` : '');
/** One patch on one piece. from, to: their places in board.pieces. effects: what it does there, as data. text: that in plain words, with the name of the piece. bare: as HTML, without the name. */
export interface Attached { from: number; to: number; patch: ItemId; item: ItemId; effects: Effect[]; text: string; bare: string; /** What it is for this piece. */ tone: Tone; /** Something has to set it off first. */ onTrigger?: true; /** Only the patch says so, because a chain is told on what starts it (chain-text.ts), not on the gear that it uses. */ quiet?: true }
/** Everything that is attached to something. */
export function attachedOn(board: Board, does: Working = work(board)): Attached[] {
  const { slots } = buildFrom(board, wornOn(board));
  return WEAR_SLOTS.flatMap(slot => {
    const core = does.cores[slot];
    return core ? core.added.map((added): Attached => { const effects = attachedEffects(slots[slot]!, added, slots), bare = linesOf(effects).map(l => l.html).join(', '); return { from: added.from, to: core.placed, patch: board.pieces[added.from]!.item, item: core.item, effects, bare, text: `${ITEMS[core.item].name}: ${plainOf(bare)}`, tone: added.pays ? 'pays' : added.sets || added.starts ? 'sets' : 'gains', ...(added.setBy && { onTrigger: true as const }), ...((added.uses || added.starts || added.setBy === 'patch') && { quiet: true as const }) }; }) : [];
  });
}
/** What a patch gives Efficacy to or turns into an element, other than gear, a line for each kind of patch. */
export const shinesOn = (board: Board, from: number, does: Working): string[] => {
  const to = new Map<string, number>();
  for (const s of does.shines) if (s.from === from) { const line = `${ITEMS[board.pieces[s.to]!.item].name}|${signed(s.adds)}`; to.set(line, (to.get(line) ?? 0) + 1); }
  const { turns } = pieceOf(board.pieces[from]!.item)!, turned = turns && does.arrows.filter(a => a.from === from && a.state === 'on' && a.to !== null && !wornIn(board.pieces[a.to]!.item)).map(a => row('gains', ITEMS[board.pieces[a.to!]!.item].name, `turns into ${TAG_NAMES[turns]}`));
  if (turned?.length) return turned;
  const bend = does.bound.get(from), at = bend && does.arrows.find(a => a.from === from && a.state === 'on')?.to;
  if (bend && at != null) return [row('gains', ITEMS[board.pieces[at]!.item].name, linesOf(bendEffects(bend)).map(l => l.html).join(', '))];
  return [...to].map(([line, n]) => { const [name, adds] = line.split('|'); return row('gains', `${name}${n > 1 ? ` ×${n}` : ''}`, `${adds} Efficacy`); });
};
/** "Firefly, 2 Slingshots and Firecracker". */
function together(names: readonly string[]): string {
  const all = [...new Set(names)].map(name => { const n = names.filter(o => o === name).length; return n > 1 ? `${n} ${name}s` : name; });
  return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '';
}
/** Where a patch in a chain goes on from here, or null if this is its end. */
export function chainOn(board: Board, from: number, does: Working): string | null {
  const link = does.chains.find(l => l.from === from), nameOf = (id: number) => ITEMS[board.pieces[id]!.item].name;
  if (!link) return null;
  const next = link.does === 'uses' ? [...does.chains, ...does.moments].filter(o => o.back && link.fronts.includes(o.back) && o.from !== from).map(o => o.from) : link.next, uses = link.fronts.map(slot => does.cores[slot]!.item);
  const said = [...uses.map(item => `${ITEMS[item].name}${link.much > 1 ? ` at ${part(link.much)} strength` : ''}`), ...(next.length ? [together(next.map(nameOf))] : [])];
  return said.length ? row('gains', 'Here', said.join(', then ')) : null;
}
/** What a patch has from the Efficacy that others give it: who gives it, and what it would do without. */
export function shoneOn(board: Board, id: number, does: Working): string | null {
  const much = does.much.get(id), from = does.shines.filter(s => s.to === id), placed = board.pieces[id]!;
  if (!much || !from.length) return null;
  const givers = new Set(from.map(s => board.pieces[s.from]!)), less: Board = { ...board, pieces: board.pieces.filter(p => !givers.has(p)) }, at = less.pieces.indexOf(placed);
  const lines = (b: Board, i: number) => [...new Set(attachedOn(b).filter(a => a.from === i && a.tone === 'gains').map(a => a.bare))], now = lines(board, id), was = lines(less, at).filter(l => !now.includes(l));
  return `${signed(much - 1)} Efficacy from the ${from.map(s => ITEMS[board.pieces[s.from]!.item].name).filter((n, i, all) => all.indexOf(n) === i).join(' and the ')}.${was.length ? ` Without it: ${was.join(', ')}.` : ''}`;
}
/** What the patch behind a Raindrop does between pieces, if anything. */
function copiedBy(board: Board, drop: Placed, seen: readonly Placed[] = []): Sewn | undefined {
  const [x, y] = cellsOf(drop)[0]!, [dx, dy] = WAYS[(drop.turn + 2) % 4]!, behind = board.pieces.find(p => cellsOf(p).some(c => c[0] === x + dx && c[1] === y + dy)), info = behind && pieceOf(behind.item);
  if (!behind || !info || seen.includes(behind)) return undefined;
  return info.copies ? copiedBy(board, behind, [...seen, drop]) : info.charm && info.sewn && !('area' in info.sewn) ? info.sewn : undefined;
}
/** How a patch gets its spirit energy, which is in work() in rules/patchwork.ts. */
export const CONNECTS = 'It has to touch your pendant or a connected Glass Bead.';
const DRY = `No effect: ${CONNECTS.replace('It', 'it')}`;
/** What a patch that uses energy says about it where it lies, or null if it is not one of them. */
export function drawsOn(id: number, does: Working): string | null {
  const flow = does.flows.find(f => f.to === id), pendant = does.cores.pendant;
  return !flow || !pendant ? null : flow.draws ? `Connected: draws ${flow.draws} spirit energy each time.` : `Connected: passes on energy from your ${ITEMS[pendant.item].name}.`;
}
/** Why a patch does nothing. Null if it does something, or if it needs no piece, such as a heart. */
export function whyNot(board: Board, id: number, does: Working = work(board)): string | null {
  const placed = board.pieces[id], info = placed && pieceOf(placed.item), mine = does.arrows.filter(a => a.from === id);
  if (isDry(does, id)) return DRY;
  if (info?.conducts) return !SPIRIT.on ? 'No effect: only pendants with spirit energy need it.' : !does.flows.some(f => f.to === id) ? DRY : does.flows.some(f => f.from === id) ? null : 'No effect yet: put a patch that uses spirit energy beside it.';
  const by = does.off.get(id);
  if (by !== undefined) return `No effect: ${board.pieces[by]!.item === placed!.item ? `it touches another ${ITEMS[placed!.item].name}` : board.pieces[by]!.item === 'hot_coal' ? 'patches that touch a Hot Coal stop working' : 'the red arrow of a Bramble Thorn points at it'}.`;
  if (placed && info?.chain) {
    if (does.chains.some(l => l.from === id)) return null;
    const front = mine.find(a => !a.back), nothing = mine.find(a => a.back && a.to === null);
    if (nothing) return 'No effect: nothing triggers it. Put gear at its green arrow, or point another patch at it that triggers.';
    if (info.chain.does !== 'uses') return 'No effect: point its yellow arrow at a patch that can be triggered, such as a Slingshot, a Firecracker or a Firefly.';
    return front?.state === 'full' ? `No effect: the ${ITEMS[board.pieces[front.to!]!.item].name} has no room for more patches.` : 'No effect: point its yellow arrow at gear that didn’t trigger it.';
  }
  // A Raindrop has the reasons of the patch behind it.
  const sewn = placed && info ? info.sewn ?? (info.copies ? copiedBy(board, placed) : undefined) : undefined;
  if (placed && sewn) {
    if ('spread' in sewn) return null;
    if ('area' in sewn) return does.areas.some(a => a.from === id && a.feels.length) ? null : `No effect: no ${sewn.to === 'gear' ? 'gear' : sewn.to === 'patch' ? 'patch that Efficacy helps' : sewn.to === 'all' ? 'gear or patch that Efficacy helps' : KIND_NAMES[sewn.to]} ${whereIn(sewn.area)}.`;
    if (mine.some(a => a.state === 'on' && !('push' in sewn && a.back))) return null;
    const front = mine.find(a => !a.back), behind = mine.find(a => a.back), nameOf = (to: number) => ITEMS[board.pieces[to]!.item].name;
    if (front?.state === 'full') return `No effect: the ${nameOf(front.to!)} has no room for more patches.`;
    if (!front || front.to === null) return 'No effect: point its yellow arrow at your gear.';
    if (behind && behind.to === null && !('push' in sewn)) return `No effect: ${behind.back === 'pays' ? 'it also needs gear at its red arrow, which pays for it' : 'it also needs gear at its green arrow, which triggers it'}.`;
    if (placed.item === 'queen_bee' && wornIn(board.pieces[front.to]!.item) === 'weapon' && !rightWait(board.pieces[front.to]!.item)) return `No effect: the ${nameOf(front.to)} has no cooldown.`;
    if (behind && does.moments.some(m => m.item === placed.item && m.item !== 'queen_bee' && does.cores[m.front]?.placed === front.to && (m.back ? does.cores[m.back]?.placed : null) === behind.to)) return `No effect: another ${ITEMS[placed.item].name} already does this here.`;
    if (behind && Object.values(does.cores).some(c => c.placed === behind.to && c.added.some(a => a.pays && a.does !== 'bramble_thorn'))) return `No effect: the ${nameOf(behind.to!)} already has a penalty.`;
    return `No effect on the ${nameOf(front.to)}.`;
  }
  if (placed && info?.counts && !does.areas.some(a => a.from === id && a.feels.length)) return `No effect: no ${nameOfKind(info.counts.of)} ${whereIn(info.counts.zone)}.`;
  if (!placed || !info || wornIn(placed.item) || !info.arrows.length || mine.some(a => a.state === 'on')) return null;
  if (info.braids) {
    const to = mine[0]?.to == null ? null : board.pieces[mine[0].to]!.item;
    return to === null || wornIn(to) === 'pendant' ? 'No effect: point its arrow at your main hand, your boots, or a patch that takes an element.' : `No effect yet: point two different element patches at the ${ITEMS[to].name}.`;
  }
  if (info.binds) {
    const to = mine[0]?.to, there = to == null ? undefined : pieceOf(board.pieces[to]!.item);
    return there && !there.links && (there.turns || there.copies) ? `No effect: the ${ITEMS[board.pieces[to!]!.item].name} at its arrow has no effect either.` : 'No effect: point its arrow at an element patch.';
  }
  const crowd = does.crowded.get(id);
  if (crowd) {
    const to = ITEMS[board.pieces[mine[0]!.to!]!.item].name, [one, two] = crowd.map(e => TAG_NAMES[e]);
    return two ? `No effect: the ${to} has ${one} and ${two} already, and two elements are the most.` : `No effect: the ${to} has ${one} already. A Friendship Braid lets it take a second element.`;
  }
  if (info.turns) {
    const [at] = mine, to = at?.to == null ? null : board.pieces[at.to]!.item;
    return to === null ? 'No effect: point its arrow at your main hand, your boots, or a patch that does something by itself, such as a Firecracker.' : at!.state === 'full' ? `No effect: the ${ITEMS[to].name} takes no more patches.` : wornIn(to) === 'pendant' ? 'No effect: a pendant has no hits or dashes to turn into an element.' : Object.values(does.cores).some(c => c.placed === at!.to && c.elements.includes(info.turns!)) ? `No effect: the ${ITEMS[to].name} has this element already.` : `No effect on the ${ITEMS[to].name}.`;
  }
  const at = mine.find(a => a.to !== null), name = at ? `the ${ITEMS[board.pieces[at.to!]!.item].name}` : '', full = mine.some(a => a.state === 'full');
  if (info.joins) return full ? 'No effect: one of the two takes no more patches.' : 'No effect: both its arrows have to point at your main hand, off-hand or boots.';
  if (info.passes) return 'No effect: point a charm at it, and its own arrow at a piece you wear.';
  if (full) return `No effect: ${name || 'that piece'} takes no more patches.`;
  if (at && PIECES[placed.item]?.change && ['mosquito', 'stag_beetle', 'lucky_penny', 'spinning_top', 'grasshopper', 'hand_mirror', 'prize_pumpkin'].includes(placed.item)) return `No effect: it only helps a main hand.`;
  const only = ({ rain_barrel: 'pendant', kettle_drum: 'pendant', blood_thistle: 'pendant', swallow: 'boots', full_moon: 'main hand', helping_hand: 'main hand, if that targets Friends or Both' } as { readonly [I in ItemId]?: string })[placed.item];
  if (only) return `No effect: point its arrow at your ${only}.`;
  if (!at) return `No effect: point its arrow at ${placed.item === 'sun_button' ? 'gear or a patch' : 'a piece you wear'}.`;
  if (info.copies) return `No effect: on the side away from its arrow, it needs a charm that helps ${name}.`;
  if (does.cores.boots?.placed === at.to && !does.cores.boots.element) return `No effect: the ${ITEMS[board.pieces[at.to!]!.item].name} have no damage, healing or range.`;
  if (placed.item === 'shy_snail') return 'No effect: it needs an empty pocket beside it.';
  if (placed.item === 'magpie_nest') return 'No effect: it needs a charm or connector beside it.';
  return `No effect: it does nothing for ${name}.`;
}

export interface Sum { slots: { slot: WearSlot; item: ItemId; facts: Fact[] }[]; whole: Fact[] }
/** The numbers of everything on a board. */
export function sumOf(board: Board): Sum {
  const { slots, health, pricks, guards } = buildFrom(board, wornOn(board)), { cools } = work(board), whole: Fact[] = [];
  if (health) whole.push({ sort: 'health', value: `+${health}`, word: 'health', changed: true });
  if (pricks) whole.push({ sort: 'pricks', value: signed(pricks), word: 'damage taken from hits', changed: true, worse: true });
  if (guards) whole.push({ sort: 'guards', value: signed(-Math.min(SHELTER.most, guards)), word: `damage taken by you and friends within ${SHELTER.reach} tiles`, changed: true });
  if (cools) whole.push({ sort: 'cools', value: `−${part(cools)}`, word: 'on all cooldowns', changed: true });
  return { slots: WEAR_SLOTS.flatMap(slot => { const piece = slots[slot]; return piece ? [{ slot, item: piece.item, facts: factsOf(piece) }] : []; }), whole };
}
const said = ({ value, word }: Fact) => `${value} ${word}`;
function turns(before: readonly Fact[], after: readonly Fact[]): string[] {
  const all = after.flatMap(a => { const b = before.find(f => f.sort === a.sort); return !b ? [said(a)] : b.value === a.value ? [] : [`${b.value} → ${said(a)}`]; });
  return [...all, ...before.filter(b => !after.some(a => a.sort === b.sort)).map(b => `no more ${b.word}`)];
}
/** Which numbers change from one board to another, a line for each piece. */
export function changes(before: Sum, after: Sum): string[] {
  const lines = after.slots.flatMap(a => {
    const b = before.slots.find(s => s.slot === a.slot);
    if (b?.item !== a.item) return [`${ITEMS[a.item].name}: ${a.facts.map(said).join(', ') || WEAR[a.slot].toLowerCase()}`];
    const t = turns(b.facts, a.facts);
    return t.length ? [`${ITEMS[a.item].name}: ${t.join(', ')}`] : [];
  });
  const whole = turns(before.whole, after.whole);
  return [...lines, ...before.slots.filter(b => !after.slots.some(a => a.slot === b.slot)).map(b => `No ${WEAR[b.slot].toLowerCase()}`), ...(whole.length ? [`You: ${whole.join(', ')}`] : [])];
}
