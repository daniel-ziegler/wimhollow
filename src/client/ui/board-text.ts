// What a board comes to, in words and numbers. For each piece that people wear: its numbers ("7.2, 7.2, 19.4 damage", with everything attached), and what every attached patch does to it
// ("heals you and friends within 2 tiles for 8 on use"). What the words mean is in docs/guide/gear.md, "The words for patches".
import { buildFrom, type Build, type Element, type SlotBuild } from '../../rules/features/build';
import { BORROW } from '../../rules/features/buckle';
import { rightWait } from '../../rules/clicks';
import { aloneWait, MOMENT } from '../../rules/features/between';
import { isWeapon, SHELTER } from '../../rules/features/combat';
import { FIRE, grows, LIFE, LIGHTNING, TWICE } from '../../rules/features/elements';
import { givesOf } from '../../rules/features/shield';
import { FINALE, finalePower } from '../../rules/features/finale';
import { KEEN } from '../../rules/features/keen';
import { BALM, livens, mendsWith, SICKLE, staffOf } from '../../rules/features/healing';
import { energyIn, isShield, itemInfo, ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { ENERGIES, ENERGY_PATCHES, holdsOf, RELEASES } from '../../rules/spirit';
import { KIND_NAMES, nameOfKind, whereIn } from './kind-text';
import { isDry, cellsOf, pieceOf, PIECES, type Sewn, PRICE, WAYS, work, wornIn, wornOn, type Added, type Board, type Placed, type Working } from '../../rules/patchwork';
import { LAST, lentBy, numbersOf, plain } from './numbers';
import { rightKnown } from './right-known';
import { row, type Tone } from './rows';
import { percent as part, seconds } from './stats';
import { elementShort } from './element-text';
import { SPIRIT } from '../../rules/spirit';
import { AID_REACH, aidFrom, AIDS, HELPING } from '../../rules/helping';
import { TAG_NAMES } from './tags';

export const BUTTONS: Record<WearSlot, string> = { weapon: 'left click', offhand: 'right click', boots: 'Space', pendant: 'Shift' };
const ABILITY: { readonly [I in ItemId]?: string } = { bloom_staff: 'Heal', acorn_maul: 'Stamp', bellringer: 'Ring', cloud_staff: 'Wave', ramhorn_bow: 'Shoot', edelweiss_spear: 'Stab', acorn_shield: 'Shield', silver_shield: 'Shield', silver_knives: 'Knife', willow_bow: 'Shoot', leather_boots: 'Dash', clover_boots: 'Dash', fire_pendant: 'Fireball', lightning_pendant: 'Lightning', life_pendant: 'Heal', yellow_pendant: RELEASES.yellow.name, blue_pendant: RELEASES.blue.name };
/** "Dash (Space)". On a phone there are no keys. */
export const abilityOf = (item: ItemId) => `${ABILITY[item] ?? 'Swing'}${matchMedia('(pointer: coarse)').matches ? '' : ` (${BUTTONS[wornIn(item)!]})`}`;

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
  if (piece.mirrors) add('mirrors', part(piece.mirrors), '', 'damage from a ghost beside you');
  if (piece.brims) add('brims', signed(piece.brims), '', `${bothOf(piece)} at ${part(ENERGY_PATCHES.plenty)} energy or more`);
  if (piece.drinks) add('drinks', `+${tenth(piece.drinks)}`, '', 'energy for a dash through an enemy');
  if (piece.finishes) add('finishes', `+${part(piece.finishes)}`, '', `damage below ${part(KEEN.low)} health`);
  if (isShield(piece.item)) { const { health, armor } = givesOf(piece.item); add('health', `+${health}`, `+${health}`, 'health'); add('armor', `+${armor}`, `+${armor}`, 'Armor'); }
  if (grudge !== 1) add('grudge', signed(grudge - 1), '', 'Grudge');
  return facts;
}

/** What a pendant does to the piece it is attached to. Its damage and healing are among the piece's numbers already, so this says how much of them is the pendant's. */
function elementOn(piece: SlotBuild, element: Element): string {
  const { item } = piece, n = numbersOf(piece), grown = grows(piece.efficacy), friend = `heals you and a friend for ${grown} over ${seconds(grown * LIFE.every)}`, whole = 'a Perfect Block also', jump = (much: number | undefined) => `jumps on to ${LIGHTNING.jumps} more enemies for ${much}`;
  const last = element !== 'fire' && element !== 'lightning' ? '' : `${staffOf(item) ? 'the last pulse' : 'the last hit'} does ${tenth(LAST[element] * piece.efficacy)} more to the nearest enemy`, steals = `heals you${item === 'harvest_sickle' ? ' and a friend' : ''} for ${part(LIFE.steal.part)} of all its damage, up to ${tenth(LIFE.steal.most * piece.efficacy)} a second`;
  if (mendsWith(piece)) return `: heals ${item === 'bloom_staff' ? 'the friend you aim at' : item === 'cloud_staff' ? 'every friend its light meets' : 'you and a friend with the last hit'}. ${staffOf(item) ? `The last pulse heals ${grown} more over ${seconds(grown * LIFE.every)}. ` : ''}On an enemy, it ${steals}`;
  if (item === 'acorn_shield') return `: ${whole} ${element === 'life' ? friend : element === 'fire' ? `burns, for ${tenth(n.deals![0]! - numbersOf({ ...piece, elements: [], element: null }).deals![0]!)} of its damage` : `sends out lightning, which ${jump(n.jumps![0])}`}`;
  if (item === 'leather_boots') return `leaves a trail that does ${n.deals![0]} damage`;
  if (item === 'clover_boots') return `ends in a burst that does ${n.deals![0]} damage${element === 'fire' ? ', burning included' : element === 'lightning' ? ` and ${jump(n.jumps![0])}` : `. If it hits, it ${friend}`}`;
  if (wornIn(item) === 'offhand') return element === 'fire' ? `: burns for ${part(FIRE.part)} more damage` : element === 'lightning' ? `: jumps on to ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} of the damage` : `: ${friend} if it hits`;
  if (element === 'fire') return `: burns for ${part(FIRE.part)} more damage. ${last[0]!.toUpperCase()}${last.slice(1)}`;
  if (element === 'lightning') return `: jumps on to ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} of the damage. ${last[0]!.toUpperCase()}${last.slice(1)}, and stuns`;
  return `: steals life. It ${steals}`;
}
/** The small move that a Buckle adds, with its numbers. other: the piece that lends it. to: whose move ends with it. */
function lentText(other: SlotBuild, to: WearSlot, onto: ItemId): string {
  const { deals, jumps, heals, grows } = lentBy(other), name = ITEMS[other.item].name, often = `once every ${seconds(BORROW)}`;
  if (wornIn(other.item) === 'boots') return `${to === 'weapon' ? 'ends with a leap at an enemy' : 'makes your dash ready again'}, ${often}, from the ${name}`;
  const throws = other.item === 'silver_knives' && to === 'weapon', flies = throws ? 'ends by throwing a free knife' : onto === 'silver_knives' ? `also strikes with the ${name} where it hits` : null, does = [...(deals ? [`does ${deals[0]} damage${jumps ? ` and jumps on for ${jumps[0]}` : ''}`] : []), ...(heals ? [`heals you and a friend for ${heals[0]}`] : []), ...(grows ? [`heals you and a friend for ${grows}${heals ? ' more' : ''} if it hits`] : [])];
  return `${flies ?? `ends with a small move of the ${name}`}, ${often}. It ${does.join(' and ')}${throws ? ' and sticks' : ''}`;
}
const soonerText = (item: ItemId, much: number) => seconds(Math.min(MOMENT.sooner * much, (aloneWait(item) ?? Infinity) / 2));
/** What a triggered patch gives this piece. What triggers it is never said, because its green arrow shows that. named: with the piece's name, for where that isn't there already. */
export function triggered({ does, much = 1 }: Pick<Added, 'does' | 'much'>, item: ItemId, both: string, named = false): string {
  const gives = pieceOf(does)!.sewn, what = gives && 'moment' in gives ? gives.moment : null, name = named ? ` ${ITEMS[item].name}` : '', next = `next${name} ${isWeapon(item) ? 'Combo' : 'use'}`;
  return what === 'sooner' ? item === 'silver_knives' ? `one extra${name} throw, once some knives are gone. That knife doesn’t stick` : `${isWeapon(item) && rightKnown() ? `right click${named ? ` of the ${ITEMS[item].name}` : ''} ready` : named ? `${ITEMS[item].name} ready` : 'ready'} ${soonerText(item, much)} sooner` : what === 'mends' ? `${isWeapon(item) ? `next${name} hit` : next} also heals you and friends within ${BALM.reach} tiles for ${tenth(BALM.heals * much)}` : `+${part((MOMENT.stronger - 1) * much)} ${both} with the ${next}`;
}
/** The pendant on a main hand, in a few words. Null where the usual text is short already. */
function briefElement({ item, efficacy }: SlotBuild, element: Element): string | null {
  if (!isWeapon(item) || (staffOf(item) && element === 'life')) return null;
  if (element === 'fire') return `: burns for +${part(FIRE.part)} damage, last hit +${tenth(LAST.fire * efficacy)}`;
  if (element === 'lightning') return `: jumps to ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} damage, last hit +${tenth(LAST.lightning * efficacy)} and stuns`;
  return `: heals you for ${part(LIFE.steal.part)} of its damage`;
}
export const NAMES: Readonly<Record<string, string>> = { health: 'Your health', armor: 'Armor', damage: 'Damage', jumps: 'Lightning jumps', healing: 'Healing', wait: 'Cooldown', speed: 'Speed', range: 'Range', efficacy: 'Efficacy', grudge: 'Grudge', steals: 'Life Steal', crits: 'Critical Hits', finales: 'Extra finishers', opens: 'Hit out of a dash', mirrors: 'Ghost beside you', energy: 'Energy', gains: 'Each second in a fight', bleeds: 'Health for energy', brims: `With ${part(ENERGY_PATCHES.plenty)} energy`, drinks: 'Dash through an enemy', finishes: `Below ${part(KEEN.low)} health` };
/** The numbers of a worn piece, from what it has by itself to what it has now. */
export const numbersTable = (facts: readonly Fact[]) => (facts.length ? `<dl class="stats">${facts.map(f => `<div><dt>${NAMES[f.sort]}</dt><dd>${f.changed ? `${f.was ? `<small>${f.was} →</small> ` : ''}<b class="${f.worse ? 'worse' : 'better'}">${f.value}</b>` : f.value}</dd></div>`).join('')}</dl>` : '');
/** Whether more strength means damage, healing or both for this piece. */
export function bothOf(piece: SlotBuild): string {
  const { deals, heals = [], grows = 0 } = numbersOf(piece);
  return heals.reduce((a, b) => a + b, 0) <= grows ? 'damage' : deals ? 'damage and healing' : 'healing';
}
/** Whether it would heal friends without a Helping Hand too. */
const mendsAlready = (piece: SlotBuild) => livens(piece) && staffOf(piece.item) !== null;
/** What a weapon with a Helping Hand does for friends. */
export function helpText(item: ItemId): string {
  const aid = aidFrom(item);
  if (!aid) return item === 'harvest_sickle' ? `last hit heals the friend within ${SICKLE.reach} tiles who needs it most` : 'also heals friends';
  const much = AIDS[aid].much, lasts = `for ${seconds(AIDS[aid].lasts)}`;
  if (itemInfo(item).bow) return `arrows that pass friends give them ${signed(much)} Speed ${lasts}`;
  return `last hit gives friends within ${AID_REACH.tiles} tiles ${aid === 'guard' ? `${signed(-much)} damage taken` : aid === 'strong' ? `${signed(much)} damage` : `${signed(much)} Speed`} ${lasts}`;
}
/** What one patch does to this piece. It goes on after the ability's name: "Dash (Space)" and "heals you …", or ": +20% damage". */
function addedTo(piece: SlotBuild, added: Added, slots: Build['slots']): string {
  // Health that a pendant gives bit by bit is always the same much, so nothing raises it. Stolen life goes along with the damage.
  const { item, element } = piece, { change = {}, joins } = added, said: string[] = [], both = bothOf(piece);
  if (added.element) { const { turns } = pieceOf(added.does)!; return SPIRIT.on || !['fire', 'lightning', 'life'].includes(turns!) ? elementShort(turns!) : briefElement(piece, turns!) || elementOn(piece, turns!); }
  if (added.braids) return ': has two elements';
  if (added.pays) return `: ${isWeapon(item) ? `${signed(PRICE.stronger)} ${both}` : `${signed(PRICE.wait - 1)} cooldown`}`;
  if (added.uses) return `: used for free on trigger${(added.much ?? 1) > 1 ? `, at ${part(added.much!)} strength` : ''}`;
  if (added.sets || added.starts) return ': triggers it';
  if (added.setBy) return `: ${triggered(added, item, both)}`;
  if (joins) return lentText(slots[joins]!, wornIn(item)!, item);
  if (change.mends) return `heals you and friends within ${BALM.reach} tiles for ${BALM.heals} ${isWeapon(item) ? `on hit, once every ${seconds(BALM.wait)}` : isShield(item) ? 'on a Perfect Block' : 'on use'}`;
  if (change.twice) {
    if (isWeapon(item) || wornIn(item) === 'offhand') return `: ×${1 + TWICE.part} ${both}`;
    return itemInfo(item).dash ? 'can be used twice in a row' : 'throws a second time, at half strength';
  }
  // Boots without a pendant have only their speed.
  const all = wornIn(item) !== 'boots' || element;
  if (change.efficacy && all) said.push(`${signed(change.efficacy)} Efficacy`);
  if (change.friends) return `: ${helpText(item)}${mendsAlready(piece) ? `, for ${signed(HELPING.life - 1)} more` : ''}, ${signed(change.stronger ?? 0)} damage`;
  if (change.stronger && all) said.push(`${signed(change.stronger)} ${both}`);
  if (change.quicker) said.push(`${signed(change.quicker)} ${energyIn(item) ? 'energy each second' : 'speed'}`);
  if (change.bigger && all) said.push(`${signed(change.bigger)} range`);
  if (change.steals) said.push(`+${part(change.steals)} Life Steal`);
  if (change.crits) said.push(`${part(change.crits)} chance of a Critical Hit`);
  if (change.finales) said.push(`one more hit after the last, with ${signed(finalePower(1, change.grander) - 1)} ${both} and ${signed(FINALE.reach - 1)} range`);
  if (change.opens) said.push('the first hit out of a dash is the last hit of the combo');
  if (change.mirrors) said.push(`a ghost beside you strikes the same way for ${part(change.mirrors)} of the damage`);
  if (change.holds) said.push(`holds ${signed(change.holds)} energy`);
  if (change.bleeds) said.push('your patches take health when your energy runs out');
  if (change.brims) said.push(`${signed(change.brims)} ${both} while you have at least ${part(ENERGY_PATCHES.plenty)} of your energy`);
  if (change.drinks) said.push(`through an enemy, it gives you ${tenth(change.drinks)} energy`);
  if (change.drums) said.push(energyIn(item) === 'blue' ? `a Surge also hits everyone around you for ${Math.round(ENERGY_PATCHES.ring.damage * change.drums)} damage` : `a Rush goes on ${tenth(ENERGY_PATCHES.longer * change.drums / 1000)} s longer for each enemy you knock out in it`);
  if (change.pricks) said.push(`enemies hit you ${part(change.pricks)} harder`);
  if (change.finishes) said.push(`+${part(change.finishes)} damage to enemies below ${part(KEEN.low)} health`);
  if (change.grudge && all) said.push(`${signed(change.grudge)} Grudge`);
  return `: ${said.join(', ')}`;
}

/** One patch on one piece. from, to: their places in board.pieces. text: a whole sentence without its full stop. after: only what comes after the ability's name. */
export interface Attached { from: number; to: number; patch: ItemId; item: ItemId; text: string; after: string; /** What it is for this piece. */ tone: Tone; /** `after` without its capital. */ bare: string; /** For a patch that something triggers: what that brings, with the piece's name. */ onTrigger?: string; /** Only the patch says so, because a chain is told on what starts it (chain-text.ts), not on the gear that it uses. */ quiet?: true }
/** Everything that is attached to something. */
export function attachedOn(board: Board, does: Working = work(board)): Attached[] {
  const { slots } = buildFrom(board, wornOn(board));
  return WEAR_SLOTS.flatMap(slot => {
    const core = does.cores[slot];
    return core ? core.added.map(added => { const text = addedTo(slots[slot]!, added, slots), bare = text.replace(/^: /, ''); return { from: added.from, to: core.placed, patch: board.pieces[added.from]!.item, item: core.item, text: `${abilityOf(core.item)}${text.startsWith(':') ? '' : ' '}${text}`, after: bare[0]!.toUpperCase() + bare.slice(1), tone: added.pays ? 'pays' : added.sets || added.starts ? 'sets' : 'gains', bare, ...(added.setBy && { onTrigger: triggered(added, core.item, bothOf(slots[slot]!), true) }), ...((added.uses || added.starts || added.setBy === 'patch') && { quiet: true as const }) }; }) : [];
  });
}
/** What a patch gives Efficacy to or turns into an element, other than gear, a line for each kind of patch. */
export const shinesOn = (board: Board, from: number, does: Working): string[] => {
  const to = new Map<string, number>();
  for (const s of does.shines) if (s.from === from) { const line = `${ITEMS[board.pieces[s.to]!.item].name}|${signed(s.adds)}`; to.set(line, (to.get(line) ?? 0) + 1); }
  const { turns } = pieceOf(board.pieces[from]!.item)!, turned = turns && does.arrows.filter(a => a.from === from && a.state === 'on' && a.to !== null && !wornIn(board.pieces[a.to]!.item)).map(a => row('gains', ITEMS[board.pieces[a.to!]!.item].name, `turns into ${TAG_NAMES[turns]}`));
  if (turned?.length) return turned;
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
  const lines = (b: Board, i: number) => [...new Set(attachedOn(b).filter(a => a.from === i && a.tone === 'gains').map(a => a.onTrigger ?? a.bare))], now = lines(board, id), was = lines(less, at).filter(l => !now.includes(l));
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
  const only = ({ rain_barrel: 'pendant', kettle_drum: 'pendant', blood_thistle: 'pendant', swallow: 'boots', full_moon: 'main hand', helping_hand: 'main hand' } as { readonly [I in ItemId]?: string })[placed.item];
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
