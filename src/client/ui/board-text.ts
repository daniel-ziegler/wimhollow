// What a board comes to, in words and numbers. For each piece that people wear: its numbers ("7.2, 7.2, 19.4 damage", with everything attached), and what every attached patch does to it
// ("heals you and friends within 2 tiles for 8 on use"). What the words mean is in docs/guide/gear.md, "The words for patches".
import { SPOTS } from '../../rules/patch-spots';
import { spotsAt } from '../../rules/patchwork';
import { buildFrom, type SlotBuild } from '../../rules/features/build';
import { rightWait } from '../../rules/clicks';
import { SHELTER } from '../../rules/features/combat';
import { TOUGH } from '../../rules/features/tough';
import { LIGHTNING } from '../../rules/features/elements';
import { givesOf, ownGrudge } from '../../rules/features/shield';
import { KEEN } from '../../rules/features/keen';
import { energyIn, isShield, ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { ENERGIES, ENERGY_PATCHES, holdsOf, RELEASES } from '../../rules/spirit';
import { ELEMENTALS } from '../../rules/elementals';
import { DAISY, isDry, cellsOf, elementOf, type Element, isElemental, levelPower, pieceOf, type Sewn, within, WAYS, work, wornIn, wornOn, type Board, type Placed, type Working } from '../../rules/patchwork';
import { numbersOf, plain } from './numbers';
import { inOne, lower, partText, plainOf, STATS, textOf, upper, WHENS, whyText, type Effect, type Lack, type Stat, type Why } from './effect';
import { attachedEffects, kindledEffect, pricksEffect, bothOf, isKind, patchEffects, placeIn, wants } from './effects';
import { row, type Tone } from './rows';
import { percent as part, seconds } from './stats';
import { SPIRIT } from '../../rules/spirit';
import { TAG_NAMES } from './tags';
import { hands } from '../hands';

export const BUTTONS: Record<WearSlot, string> = { weapon: 'left click', offhand: 'right click', boots: 'Space', pendant: 'Shift' };
/** Spells and throws have a name of their own. */
const CASTS: { readonly [I in ItemId]?: string } = { silver_knives: 'Knife', fire_pendant: 'Fireball', lightning_pendant: 'Lightning', life_pendant: 'Heal' };
/** What the numbers beside it are of. For a main hand these are the hits of its Combo, whatever it looks like: the Wooden Staff hurts enemies with every hit, and helps friends besides. */
function moveOf(item: ItemId): string {
  const slot = wornIn(item), energy = energyIn(item);
  return slot === 'weapon' ? 'Combo' : slot === 'boots' ? 'Dash' : energy ? RELEASES[energy].name : CASTS[item] ?? ITEMS[item].name;
}
/** "Dash (Space)". On a phone there are no keys. */
export const abilityOf = (item: ItemId) => `${moveOf(item)}${hands.touch ? '' : ` (${BUTTONS[wornIn(item)!]})`}`;

/** One thing to know. sort: what is compared before and after. word: comes after the value. */
export interface Fact { sort: string; value: string; word: string; /** It isn't as the piece is by itself. */ changed: boolean; /** What it is by itself, if it can be compared, and whether it got worse. */ was?: string; worse?: boolean }
const tenth = (n: number) => Math.round(n * 10) / 10;
export const signed = (n: number) => `${n > 0 ? '+' : '−'}${part(Math.abs(n))}`;

/** A number and its words, just as a tooltip has them. */
const factOf = (sort: string, effect: Effect): Fact => { const [value = '', ...word] = plainOf(textOf(effect)).split(' '); return { sort, value, word: word.join(' '), changed: true }; };
const more = (stat: Stat, by: number, flat = false): Effect => ({ does: { k: 'stat', stat, by, ...(flat && { flat: true as const }) } });
/** With how much energy a Full Moon works. */
export const PLENTY = `with ${ENERGY_PATCHES.plenty < 1 ? 'at least ' : ''}${part(ENERGY_PATCHES.plenty)} ${STATS.energy}`;

function factsOf(piece: SlotBuild): Fact[] {
  const n = numbersOf(piece), was = numbersOf(plain(piece.item)), { quicker, grudge } = piece, facts: Fact[] = [], of = (all: readonly number[] = []) => all.join(', ');
  const add = (sort: string, now: string, before: string, word: string, worse = false) => { if (now) facts.push({ sort, value: now, word, changed: now !== before, was: before, worse }); }, less = (a: readonly number[] = [], b: readonly number[] = []) => a.reduce((x, y) => x + y, 0) < b.reduce((x, y) => x + y, 0);
  const energy = energyIn(piece.item);
  if (energy) { const { most, fights } = ENERGIES[energy], gains = `${tenth(fights * quicker)}`; const holds = holdsOf(energy, piece.holds); add('energy', `${holds}`, `${most}`, STATS.holds, holds < most); add('gains', gains, `${fights}`, `${STATS.flow} ${lower(WHENS.fight)}`, quicker < 1); if (energy !== 'blue' && piece.efficacy !== 1) facts.push(factOf('efficacy', more('efficacy', piece.efficacy - 1))); if (piece.bleeds) add('bleeds', `${ENERGY_PATCHES.health}`, '', lower(NAMES.bleeds), true); return facts; }
  add('damage', of(n.deals), of(was.deals), STATS.damage, less(n.deals, was.deals));
  add('jumps', of(n.jumps), '', `${STATS.damage} to ${LIGHTNING.jumps} more enemies`);
  // Only the last hit of most combos heals.
  const heals = (all: readonly number[] = []) => of(all.slice(0, -1).some(h => h) ? all : all.slice(-1));
  add('healing', heals(n.heals), heals(was.heals), STATS.healing, less(n.heals, was.heals));
  if (n.wait) add('wait', seconds(n.wait), seconds(was.wait!), STATS.cooldown, n.wait > was.wait!); else if (quicker !== 1) add('speed', signed(quicker - 1), '', STATS.speed, quicker < 1);
  if (n.charges! > 1) add('dashes', `${n.charges}`, `${was.charges}`, lower(NAMES.dashes));
  if (n.bigger !== 1) add('range', signed(n.bigger - 1), '', STATS.range, n.bigger < 1);
  if (piece.efficacy !== 1) facts.push(factOf('efficacy', more('efficacy', piece.efficacy - 1)));
  if (piece.steals) facts.push(factOf('steals', more('steal', piece.steals)));
  if (piece.crits) add('crits', part(Math.min(KEEN.most, piece.crits)), '', STATS.crit);
  if (piece.finales) add('finales', `+${piece.finales}`, '', `extra ${WHENS.finisher}${piece.finales > 1 ? 's' : ''}`);
  if (piece.opens) add('opens', WHENS.finisher, '', `as the ${lower(NAMES.opens)}`);
  if (piece.mirrors) add('mirrors', part(piece.mirrors), '', `${STATS.damage} from a ${lower(NAMES.mirrors)}`);
  if (piece.brims) add('brims', signed(piece.brims), '', `${STATS[bothOf(piece)]} ${PLENTY}`);
  if (piece.drinks) add('drinks', `+${tenth(piece.drinks)}`, '', NAMES.drinks);
  if (piece.plates) add('plates', part(Math.min(TOUGH.plates.least, piece.plates)), '', lower(NAMES.plates));
  if (piece.dares) add('dares', `+${tenth(piece.dares)}`, '', NAMES.dares);
  if (piece.finishes) facts.push(factOf('finishes', { ...more('damage', piece.finishes), if: { below: KEEN.low } }));
  if (isShield(piece.item)) { const { health, armor } = givesOf(piece.item); add('health', `+${health}`, `+${health}`, STATS.health); add('armor', `+${armor}`, `+${armor}`, STATS.armor); }
  if (grudge !== 1 || isShield(piece.item)) { const own = ownGrudge(piece.item); add('grudge', signed(grudge - 1), own === 1 ? '' : signed(own - 1), STATS.grudge, grudge < own); }
  return facts;
}

/** What each number is called where it stands before the value, here and on the Patchwork page (gains.ts). */
export const NAMES = {
  health: upper(STATS.health), armor: STATS.armor, damage: upper(STATS.damage), jumps: 'Lightning jumps', healing: upper(STATS.healing), wait: upper(STATS.cooldown), speed: STATS.speed, dashes: 'Dashes in a row', range: upper(STATS.range), efficacy: STATS.efficacy, grudge: STATS.grudge, steals: STATS.steal, crits: STATS.crit, taken: upper(STATS.taken),
  finales: `Extra ${WHENS.finisher}s`, opens: 'First hit after a dash', mirrors: 'Ghost that repeats each hit', finishes: `${upper(STATS.damage)} below ${part(KEEN.low)} health`,
  pricks: upper(STATS.hits), burn: upper(STATS.burn), energy: upper(STATS.holds), gains: STATS.flow, bleeds: `Health per missing ${STATS.energy}`, brims: upper(PLENTY), drinks: `${STATS.energy} per ${lower(WHENS.dash_hit)}`,
  plates: 'Off one hit per plate', dares: `${STATS.armor} after a ${lower(WHENS.dash_hit)}`, clings: `${STATS.armor} per enemy close by`, knits: `${STATS.health} a second in a fight`,
} as const;
/** The numbers of a worn piece, from what it has by itself to what it has now. */
export const numbersTable = (facts: readonly Fact[]) => (facts.length ? `<dl class="stats">${facts.map(f => `<div><dt>${NAMES[f.sort as keyof typeof NAMES]}</dt><dd>${f.changed ? `${f.was && f.sort !== 'wait' ? `<small>${f.was} →</small> ` : ''}<b class="${f.worse ? 'worse' : 'better'}">${f.value}</b>` : f.value}</dd></div>`).join('')}</dl>` : '');
/** One patch on one piece. from, to: their places in board.pieces. effects: what it does there, as data. text: that in plain words, with the name of the piece. bare: as HTML, without the name. */
export interface Attached { from: number; to: number; patch: ItemId; item: ItemId; effects: Effect[]; text: string; bare: string; /** What it is for this piece. */ tone: Tone; /** Something has to set it off first. */ onTrigger?: true; /** Only the patch says so, because a chain is told on what starts it (chain-text.ts), not on the gear that it uses. */ quiet?: true }
/** Without the second patch of the same element on the same piece: they put it there together, and each already says how much that is in all. */
export const onceEach = (all: readonly Attached[]): Attached[] => all.filter((a, i) => { const turns = elementOf(a.patch); return !turns || all.findIndex(b => b.to === a.to && elementOf(b.patch) === turns) === i; });
/** Everything that is attached to something. */
export function attachedOn(board: Board, does: Working = work(board)): Attached[] {
  const { slots } = buildFrom(board, wornOn(board));
  return WEAR_SLOTS.flatMap(slot => {
    const core = does.cores[slot];
    return core ? core.added.map((added): Attached => { const effects = attachedEffects(slots[slot]!, added, slots), bare = inOne(effects); return { from: added.from, to: core.placed, patch: board.pieces[added.from]!.item, item: core.item, effects, bare, text: `${ITEMS[core.item].name}: ${plainOf(bare)}`, tone: added.pays ? 'pays' : added.sets || added.starts ? 'sets' : 'gains', ...(added.setBy && { onTrigger: true as const }), ...((added.uses || added.starts || added.setBy === 'patch' && !does.daisies.some(d => d.from === added.from)) && { quiet: true as const }) }; }) : [];
  });
}
/** What a patch does to something, and in a red row of its own what that costs. */
export function rowsOf(tone: Tone, name: string, effects: readonly Effect[]): string[] {
  const say = inOne, costs = tone === 'gains' ? effects.filter(e => e.bad) : [], rest = effects.filter(e => !costs.includes(e)), yours = costs.filter(isPricks), others = costs.filter(e => !isPricks(e));
  return [...(rest.length ? [row(tone, name, say(rest))] : []), ...(others.length ? [row('pays', name, say(others))] : []), ...(yours.length ? [row('pays', 'You', say(yours))] : [])];
}
const isPricks = ({ does }: Effect) => does.k === 'stat' && does.stat === 'hits';
/** "Fire level 2: 2 Burn and +25% damage". What an element does for a patch that casts or bursts. */
const levelText = (e: Element, level: number) => `${TAG_NAMES[e]} level ${level}${level > 1 ? `: ${level} ${ELEMENTALS[e].stack} and ${signed(levelPower(level) - 1)} strength` : `: 1 ${ELEMENTALS[e].stack}`}`;
/** The elements that a patch of a chain has where it lies, and their level. */
export function levelsOf(id: number, does: Working): string[] {
  const link = does.chains.find(l => l.from === id), given = new Set(does.currents.filter(c => c.to === id && !c.gear).map(c => c.element)), level = does.levels.get(id);
  return link && level ? [...new Set([...link.elements, ...given])].filter(e => link.elements.includes(e) || level > 1).map(e => { const [name, does] = levelText(e, level).split(': '); return row('gains', name!, does!); }) : [];
}
/** A connection that does nothing, of a patch that isn't stopped as a whole: where it is, and why. */
export interface Dud { from: number; to: number; x: number; y: number; way: number; why: Why }
/** Every connection that touches gear, or a patch that could have taken its element, for nothing. */
export function dudsOn({ pieces }: Board, does: Working): Dud[] {
  const reached = new Set(does.currents.flatMap(c => c.by)), works = new Set(does.arrows.filter(a => a.state === 'on').map(a => a.from));
  const elements = does.lost.filter(l => reached.has(l.by) && !does.off.has(l.by)).map(({ by, from: _, to, x, y, way, element, has }): Dud => {
    const { item } = pieces[to]!, heals = pieceOf(item)!.chain?.spell === 'heals' && element !== 'life';
    return { from: by, to, x, y, way, why: heals ? { k: 'useless', item } : { k: 'has', item, elements: has } };
  });
  const arrows = does.arrows.flatMap(({ from, to, x, y, way, state, back }): Dud[] => {
    if (back || to === null || state === 'on' || does.off.has(from)) return [];
    const { item } = pieces[to]!, patch = pieces[from]!.item, { chain, passes } = pieceOf(patch)!;
    if (state === 'full') return [{ from, to, x, y, way, why: { k: 'full', item } }];
    // Where no arrow works, the text of the whole patch says why.
    if (!works.has(from) || !wornIn(item) || chain || passes) return [];
    return [{ from, to, x, y, way, why: patch === 'hourglass' ? { k: 'lacks', item, stats: ['cooldown'] } : does.cores.boots?.placed === to && !does.cores.boots.element ? { k: 'lacks', item, stats: ['damage', 'healing', 'range'] } : { k: 'useless', item } }];
  });
  return [...elements, ...arrows];
}
/** The same in words, for one patch that works somewhere else. */
export const dudLines = (board: Board, id: number, does: Working = work(board)): string[] => (whyNot(board, id, does) ? [] : [...new Set(dudsOn(board, does).filter(d => d.from === id).map(d => partText(d.why)))]);
/** What a patch gives Efficacy to or turns into an element, other than gear, a line for each kind of patch. */
export const shinesOn = (board: Board, from: number, does: Working): string[] => {
  const to = new Map<string, number>();
  for (const s of does.shines) if (s.from === from) { const line = `${ITEMS[board.pieces[s.to]!.item].name}|${signed(s.adds)}`; to.set(line, (to.get(line) ?? 0) + 1); }
  const e = elementOf(board.pieces[from]!.item);
  // What gear gets stands there already.
  if (e) {
    const names = new Map<number, string[]>();
    for (const to of new Set(does.currents.filter(c => c.element === e && !c.gear && c.by.includes(from) && does.chains.some(l => l.from === c.to && (l.elements.includes(e) || (does.levels.get(c.to) ?? 1) > 1))).map(c => c.to))) { const level = does.levels.get(to) ?? 1; names.set(level, [...(names.get(level) ?? []), ITEMS[board.pieces[to]!.item].name]); }
    return [...names].map(([level, all]) => row('gains', together(all), levelText(e, level)));
  }
  const daisy = does.daisies.find(d => d.from === from && d.to !== null);
  if (daisy) return [row('gains', ITEMS[board.pieces[daisy.to!]!.item].name, inOne([{ does: { k: 'sooner', ms: DAISY.sooner * daisy.much } }]))];
  const kindled = does.kindles.get(from), patch = kindled && does.arrows.find(a => a.from === from && a.state === 'on' && a.to !== null && !wornIn(board.pieces[a.to]!.item))?.to;
  if (kindled && patch != null) return rowsOf('gains', ITEMS[board.pieces[patch]!.item].name, [kindledEffect(kindled.by), ...(kindled.pricks ? [pricksEffect(kindled.pricks)] : [])]);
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
/** What a patch that uses energy says about it where it lies, or null if it is not one of them. */
export function drawsOn({ pieces }: Board, id: number, does: Working): string | null {
  const flow = does.flows.find(f => f.to === id), pendant = does.cores.pendant;
  return !flow || !pendant || !flow.draws && !pieceOf(pieces[id]!.item)!.conducts ? null : flow.draws ? `Connected: ${flow.draws} ${STATS.energy} each time.` : `Connected to your ${ITEMS[pendant.item].name}.`;
}
/** Why a patch does nothing. Null if it does something, or if it needs no piece, such as a heart. */
export function whyNot(board: Board, id: number, does: Working = work(board)): string | null { const why = whyOf(board, id, does); return why && whyText(why); }
const needs = (...all: Lack[]): Why => ({ k: 'needs', all });
/** The same as data. effect.ts has the words. */
/** Which other pieces keep a patch from working, so that the board can point at them: the elements that are there already, whatever it touches, or the gear that has no room. */
export function stoppedBy(board: Board, id: number, does: Working = work(board)): number[] {
  const by = does.off.get(id);
  if (by !== undefined) return by === id ? [] : [by];
  const why = whyOf(board, id, does), to = does.arrows.find(a => a.from === id && a.to !== null)?.to;
  if (!why || to == null) return [];
  if (why.k === 'full') return [to];
  if (why.k !== 'has') return [];
  const from = elementsAt(board, to, does).filter(o => o !== id);
  return from.length ? from : [to];
}
/** The patches that give an element to something. */
const elementsAt = (board: Board, to: number, does: Working) => [...new Set(does.currents.filter(c => c.to === to && isElemental(board.pieces[c.by[0]!]!.item)).flatMap(c => c.by))];
/** Whether one patch stops the other by touching it: a Hot Coal or a Bramble Thorn, or a Loner of the same kind. */
const stops = (board: Board, by: number, id: number) => { const a = board.pieces[by]!, b = board.pieces[id]!, sewn = pieceOf(a.item)!.sewn, near = within(b, 1).some(c => cellsOf(a).some(o => o[0] === c[0] && o[1] === c[1])); return near && (a.item === b.item ? !!pieceOf(a.item)!.loner : !!sewn && ('push' in sewn || 'area' in sewn && !!sewn.smothers)); };
function whyOf(board: Board, id: number, does: Working): Why | null {
  const why = reasonFor(board, id, does);
  if (why?.k !== 'needs' || SPOTS.on === 'off') return why;
  // It points at gear, but not where that has a loop.
  const at = does.arrows.filter(a => a.from === id && a.to === null).map(({ x, y, way }) => board.pieces.find(p => spotsAt(p) && cellsOf(p).some(c => c[0] === x + WAYS[way]![0] && c[1] === y + WAYS[way]![1]))).find(p => p);
  return at ? { k: 'loop', item: at.item } : why;
}
function reasonFor(board: Board, id: number, does: Working): Why | null {
  const placed = board.pieces[id], info = placed && pieceOf(placed.item), mine = does.arrows.filter(a => a.from === id), itemAt = (to: number) => board.pieces[to]!.item, dry = needs({ what: 'connected', place: 'touching' });
  if (!placed || !info) return null;
  // Beads and a Forked Twig are of use as soon as an element runs through them.
  if ((info.conducts || info.passes) && does.currents.some(c => c.from === id)) return null;
  if (isDry(does, id)) return dry;
  if (info.conducts) return !SPIRIT.on ? needs({ what: 'energy' }) : !does.flows.some(f => f.to === id) ? dry : does.flows.some(f => f.from === id) ? null : needs({ what: 'draws', place: 'touching' });
  const by = does.off.get(id);
  if (by !== undefined) { const item = itemAt(by), { sewn } = pieceOf(item)!, lacks = !stops(board, by, id) && info.needs; return { k: lacks ? lacks === 'light' ? 'dark' : 'calm' : item === placed.item ? 'another' : sewn && 'area' in sewn ? 'touches' : 'pointed', item }; }
  // An element patch works once it reaches something. Where other elements were stronger everywhere, it says which.
  if (isElemental(placed.item)) {
    if (does.currents.some(c => c.by.includes(id))) return null;
    const lost = does.crowded.get(id), at = lost && cellsOf(placed).flatMap(([x, y]) => WAYS.map(([dx, dy]) => board.pieces.findIndex(p => cellsOf(p).some(c => c[0] === x + dx && c[1] === y + dy)))).find(to => to >= 0 && (elementsAt(board, to, does).length || Object.values(does.cores).some(c => c.placed === to && c.element)));
    return lost && at !== undefined ? { k: 'has', item: itemAt(at), elements: lost, takenBy: [...new Set(elementsAt(board, at, does).map(itemAt))] } : needs({ what: 'element', place: 'touching' });
  }
  if (info.chain) {
    if (does.chains.some(l => l.from === id)) return null;
    const front = mine.find(a => !a.back);
    if (mine.some(a => a.back && a.to === null)) return needs({ what: 'trigger', at: 'starts' });
    if (info.chain.does !== 'uses') return needs({ what: 'triggered', at: 'front' });
    return front?.state === 'full' ? { k: 'full', item: itemAt(front.to!) } : needs({ what: 'other', at: 'front' });
  }
  // A Raindrop has the reasons of the patch behind it.
  const sewn = info.sewn ?? (info.copies ? copiedBy(board, placed) : undefined);
  if (sewn) {
    if ('spread' in sewn) return null;
    if ('area' in sewn) return does.areas.some(a => a.from === id && a.feels.length) ? null : needs({ what: sewn.to === 'gear' ? 'gear' : sewn.to === 'patch' ? 'helped_patch' : sewn.to === 'all' ? 'helped' : { kind: sewn.to }, place: placeIn(sewn.area) });
    if (mine.some(a => a.state === 'on' && !('push' in sewn && a.back))) return null;
    if ('hurries' in sewn) {
      const front = mine.find(a => !a.back), hears = !mine.some(a => a.back && a.state === 'off');
      return front?.state === 'full' ? { k: 'full', item: itemAt(front.to!) } : hears ? needs({ what: 'waits', at: 'front' }) : needs({ what: 'acting', at: 'starts' });
    }
    const front = mine.find(a => !a.back), behind = mine.find(a => a.back);
    if (!front || front.to === null) return needs({ what: 'gear', at: 'front' });
    const item = itemAt(front.to);
    if (front.state === 'full') return { k: 'full', item };
    if (behind && behind.to === null && !('push' in sewn)) return needs({ what: 'gear', at: behind.back === 'pays' ? 'back' : 'starts' });
    if (placed.item === 'queen_bee' && wornIn(item) === 'weapon' && !rightWait(item)) return { k: 'lacks', item, stats: ['cooldown'] };
    if (behind && does.moments.some(m => m.item === placed.item && m.item !== 'queen_bee' && does.cores[m.front]?.placed === front.to && (m.back ? does.cores[m.back]?.placed : null) === behind.to)) return { k: 'twice', item: placed.item };
    if (behind && Object.values(does.cores).some(c => c.placed === behind.to && c.added.some(a => a.pays && a.does !== 'bramble_thorn'))) return { k: 'penalty', item: itemAt(behind.to!) };
    return { k: 'useless', item };
  }
  if (info.raises) return does.areas.some(a => a.from === id && a.feels.length) ? null : needs({ what: 'lesser', place: 'touching' });
  if (info.counts && !does.areas.some(a => a.from === id && a.feels.length)) { const { of, zone } = info.counts; return needs({ what: isKind(of) ? { kind: of } : { tag: of }, place: placeIn(zone) }); }
  if (wornIn(placed.item) || !info.arrows.length || mine.some(a => a.state === 'on')) return null;
  const at = mine.find(a => a.to !== null), item = at ? itemAt(at.to!) : null, point = info.arrows.length > 1 ? 'either' : 'front', full = mine.find(a => a.state === 'full');
  if (info.rooms) return needs({ what: 'holder', at: point });
  if (info.turns) {
    if (!item || wornIn(item) === 'pendant') return needs({ what: 'element', at: point });
    return full ? { k: 'full', item } : Object.values(does.cores).some(c => c.placed === at!.to && c.elements.includes(info.turns!)) ? { k: 'has', item, elements: [info.turns] } : { k: 'useless', item };
  }
  if (full) return { k: 'full', item: itemAt(full.to!) };
  if (info.joins) return needs({ what: 'worn', at: point });
  if (info.passes) return needs({ what: 'points' }, { what: 'gear', at: point });
  const want = wants(placed.item);
  if (!item || want !== 'gear' && want !== 'any') return needs({ what: want, at: point });
  if (placed.item === 'hourglass') return { k: 'lacks', item, stats: ['cooldown'] };
  if (info.copies) return needs({ what: 'behind' });
  if (does.cores.boots?.placed === at!.to && !does.cores.boots.element) return { k: 'lacks', item, stats: ['damage', 'healing', 'range'] };
  const per = patchEffects(placed.item).map(e => e.per);
  return per.includes('pocket') ? needs({ what: 'pocket', place: { squares: 1 } }) : per.includes('touching') ? needs({ what: 'patch', place: 'touching' }) : { k: 'useless', item };
}

export interface Sum { slots: { slot: WearSlot; item: ItemId; facts: Fact[] }[]; whole: Fact[] }
/** The numbers of everything on a board. */
export function sumOf(board: Board): Sum {
  const { slots, health, knits, pricks, guards, clings } = buildFrom(board, wornOn(board)), whole: Fact[] = [];
  if (health) whole.push(factOf('health', more('health', health, true)));
  if (knits) whole.push({ sort: 'knits', value: `+${tenth(knits)}`, word: NAMES.knits, changed: true, worse: false, was: '' });
  if (pricks) whole.push({ sort: 'pricks', value: signed(pricks), word: STATS.hits, changed: true, worse: true });
  if (guards) whole.push(factOf('guards', more('taken', -Math.min(SHELTER.most, guards))));
  if (clings) whole.push({ sort: 'clings', value: `+${tenth(clings)}`, word: `${STATS.armor} per enemy close by`, changed: true, worse: false, was: '' });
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
