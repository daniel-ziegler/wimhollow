// What a board comes to, in words and numbers. For each piece that people wear: its numbers ("7.2, 7.2, 19.4 damage", with everything attached), and what every attached patch does to it
// ("heals you and friends within 2 tiles for 8 on use"). What the words mean is in docs/guide/gear.md, "The words for patches".
import { QUIVER } from '../../rules/features/bow';
import { buildFrom, ELEMENTS, type Build, type Element, type SlotBuild } from '../../rules/features/build';
import { BORROW } from '../../rules/features/buckle';
import { aloneWait, MOMENT } from '../../rules/features/between';
import { isWeapon } from '../../rules/features/combat';
import { FIRE, LIFE, LIGHTNING, TWICE } from '../../rules/features/elements';
import { BALM, staffOf } from '../../rules/features/healing';
import { LEAP, PINS, VINE } from '../../rules/features/offhand-ideas';
import { itemInfo, ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { BETWEEN, pieceOf, PRICE, REACH, work, wornIn, wornOn, type Added, type Board, type Working } from '../../rules/patchwork';
import { aroundFriend, LAST, lentBy, numbersOf, plain } from './numbers';
import { percent as part, seconds } from './stats';

export const BUTTONS: Record<WearSlot, string> = { weapon: 'left click', offhand: 'right click', boots: 'Space', pendant: 'Shift' };
const ABILITY: { readonly [I in ItemId]?: string } = { bloom_staff: 'Heal', acorn_maul: 'Stamp', bellringer: 'Ring', cloud_staff: 'Chime', ramhorn_bow: 'Shoot', edelweiss_spear: 'Stab', acorn_shield: 'Shield', glow_lantern: 'Light', pincushion: 'Pull', swallowtail: 'Leap', fiddlehead: 'Vine', willow_bow: 'Shoot', spool_quiver: 'Call back', leather_boots: 'Dash', clover_boots: 'Dash', fire_pendant: 'Fireball', lightning_pendant: 'Lightning', life_pendant: 'Heal' };
/** "Dash (Space)". On a phone there are no keys. */
export const abilityOf = (item: ItemId) => `${ABILITY[item] ?? 'Swing'}${matchMedia('(pointer: coarse)').matches ? '' : ` (${BUTTONS[wornIn(item)!]})`}`;

/** One thing to know. sort: what is compared before and after. word: comes after the value. */
export interface Fact { sort: string; value: string; word: string; /** It isn't as the piece is by itself. */ changed: boolean; /** What it is by itself, if it can be compared, and whether it got worse. */ was?: string; worse?: boolean }
const tenth = (n: number) => Math.round(n * 10) / 10;
const signed = (n: number) => `${n > 0 ? '+' : '−'}${part(Math.abs(n))}`;

function factsOf(piece: SlotBuild): Fact[] {
  const n = numbersOf(piece), was = numbersOf(plain(piece.item)), { quicker, grudge } = piece, facts: Fact[] = [], of = (all: readonly number[] = []) => all.join(', ');
  const add = (sort: string, now: string, before: string, word: string, worse = false) => { if (now) facts.push({ sort, value: now, word, changed: now !== before, was: before, worse }); }, less = (a: readonly number[] = [], b: readonly number[] = []) => a.reduce((x, y) => x + y, 0) < b.reduce((x, y) => x + y, 0);
  add('damage', of(n.deals), of(was.deals), 'damage', less(n.deals, was.deals));
  add('jumps', of(n.jumps), '', `to ${LIGHTNING.jumps} more enemies`);
  // Only the last hit of most combos heals.
  const heals = (all: readonly number[] = []) => of(all.slice(0, -1).some(h => h) ? all : all.slice(-1));
  add('healing', heals(n.heals), heals(was.heals), 'healing', less(n.heals, was.heals));
  if (n.wait) add('wait', seconds(n.wait), seconds(was.wait!), 'cooldown', n.wait > was.wait!); else if (quicker !== 1) add('speed', signed(quicker - 1), '', 'speed', quicker < 1);
  if (n.bigger !== 1) add('range', signed(n.bigger - 1), '', 'range', n.bigger < 1);
  if (grudge !== 1) add('grudge', signed(grudge - 1), '', 'grudge');
  return facts;
}

/** What a pendant does to the piece it is attached to. Its damage and healing are among the piece's numbers already, so this says how much of them is the pendant's. */
function elementOn(piece: SlotBuild, element: Element): string {
  const { item } = piece, n = numbersOf(piece), friend = `heals you and a friend for ${LIFE.health} over ${seconds(LIFE.health * LIFE.every)}`, whole = 'a whole block also', jump = (much: number | undefined) => `jumps on to ${LIGHTNING.jumps} more enemies for ${much}`;
  const last = element === 'life' ? '' : `${staffOf(item) ? 'the last pulse' : 'the last hit'} does ${LAST[element]} more to the nearest enemy`, steals = `heals you${item === 'harvest_sickle' ? ' and a friend' : ''} for ${part(LIFE.steal.part)} of all its damage, up to ${LIFE.steal.most} a second`;
  if (staffOf(item)) {
    const around = aroundFriend(piece);
    if (element === 'life') return `: the last pulse heals ${LIFE.health} more over ${seconds(LIFE.health * LIFE.every)}. On an enemy, it ${steals}`;
    return element === 'fire' ? `: burns an enemy for ${part(FIRE.part)} more damage, and ${last}. On a friend, it burns enemies around them for ${around}` : `: ${last} and stuns. On a friend, lightning jumps from them to the ${LIGHTNING.jumps} closest enemies for ${around}`;
  }
  if (item === 'acorn_shield') return `: ${whole} ${element === 'life' ? friend : element === 'fire' ? `burns, for ${tenth(n.deals![0]! - numbersOf({ ...piece, element: null }).deals![0]!)} of its damage` : `sends out lightning, which ${jump(n.jumps![0])}`}`;
  if (item === 'glow_lantern') return element === 'life' ? 'heals one more friend, or you for half more if you are alone' : `does ${n.deals![0]} damage to each enemy who touches the light`;
  if (item === 'pincushion') return element === 'fire' ? 'leaves pins that burn for as long as they stick' : element === 'lightning' ? 'sends lightning between all enemies with pins, and each feels the pins of the others' : `heals you or a friend for ${PINS.heals} for each pin`;
  if (item === 'spool_quiver') return element === 'fire' ? 'makes arrows burn where they lie, and hurts whoever stands near them' : element === 'lightning' ? 'runs lightning between arrows that lie close together, which hurts whoever crosses it' : `heals you or a friend for ${QUIVER.heals} for each hit on the way back, up to ${QUIVER.healsMost}`;
  if (item === 'swallowtail') return element === 'fire' ? 'leaves fire along its way' : element === 'lightning' ? `goes on to ${LEAP.more} more enemies for ${part(LEAP.part)} of the damage` : `heals you for ${part(LEAP.steals)} of its damage`;
  if (item === 'fiddlehead') return element === 'fire' ? `ends in a blast that does ${VINE.blast} damage where they land` : element === 'lightning' ? `ties them together for ${seconds(VINE.tied)}, and each feels ${part(VINE.shares)} of the hits on the others` : `also pulls a friend to you and heals them for ${VINE.friend}, or you for ${VINE.each} for each enemy`;
  if (item === 'leather_boots') return `leaves a trail that does ${n.deals![0]} damage`;
  if (item === 'clover_boots') return `ends in a burst that does ${n.deals![0]} damage${element === 'fire' ? ', burning included' : element === 'lightning' ? ` and ${jump(n.jumps![0])}` : `. If it hits, it ${friend}`}`;
  if (element === 'fire') return `: burns for ${part(FIRE.part)} more damage. ${last[0]!.toUpperCase()}${last.slice(1)}, and sends fire along the ground`;
  if (element === 'lightning') return `: jumps on to ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} of the damage. ${last[0]!.toUpperCase()}${last.slice(1)}, and stuns`;
  return `: steals life. It ${steals}`;
}
/** The small move that a Buckle adds, with its numbers. other: the piece that lends it. to: whose move ends with it. */
function lentText(other: SlotBuild, to: WearSlot): string {
  const { deals, jumps, heals, grows } = lentBy(other), name = ITEMS[other.item].name, often = `once every ${seconds(BORROW)}`;
  if (wornIn(other.item) === 'boots') return `${to === 'weapon' ? 'ends with a leap at an enemy' : 'makes your dash ready again'}, ${often}, from the ${name}`;
  if (other.item === 'glow_lantern') return `sets a small light that heals ${heals![0]}, ${often}, from the ${name}`;
  const does = [...(deals ? [`does ${deals[0]} damage${jumps ? ` and jumps on for ${jumps[0]}` : ''}`] : []), ...(heals ? [`heals you and a friend for ${heals[0]}`] : []), ...(grows ? [`heals you and a friend for ${grows}${heals ? ' more' : ''} if it hits`] : [])];
  return `ends with a small move of the ${name}, ${often}. It ${does.join(' and ')}`;
}
// The draft in rules/features/between.ts: a patch between two pieces.
/** What a patch is for one of its pieces: a bonus, a penalty or only the trigger. */
export type Tone = 'gains' | 'pays' | 'sets';
/** What people do with this piece that starts something: "you finish a combo". */
const doing = (item: ItemId) => (isWeapon(item) ? 'you finish a combo' : item === 'acorn_shield' ? 'you raise your shield just before a hit' : wornIn(item) === 'boots' ? 'you dash' : `you use your ${ITEMS[item].name}`);
/** One thing that a patch does to a piece, as a whole sentence for the draft's tooltips. */
function sentenceOf(piece: SlotBuild, added: Added, slots: Build['slots'], brief: string): string {
  const text = sentenceFor(piece, added, slots, brief), name = ITEMS[piece.item].name;
  // Boots are more than one.
  return wornIn(piece.item) === 'boots' ? text.replace(new RegExp(`(${name}) (does|is|takes|has|reaches)`), (_, boots, verb) => `${boots} ${{ does: 'do', is: 'are', takes: 'take', has: 'have', reaches: 'reach' }[verb as 'does']}`) : text;
}
function sentenceFor(piece: SlotBuild, added: Added, slots: Build['slots'], brief: string): string {
  const { item } = piece, { change = {} } = added, name = `your ${ITEMS[item].name}`, Your = `Y${name.slice(1)}`, weapon = isWeapon(item), hits = weapon || !!numbersOf(piece).deals, what = hits ? 'damage' : 'healing', said: string[] = [];
  const longer = (much: number) => (weapon ? `does ${part(much)} less damage` : `takes ${part(much)} longer to be ready again`);
  if (added.pays) return `${Your} ${longer(weapon ? -PRICE.stronger : PRICE.wait - 1)}.`;
  if (added.setBy) {
    const gives = pieceOf(added.does)!.sewn, kind = gives && 'moment' in gives ? gives.moment : null, much = added.much ?? 1, next = weapon ? 'in your next combo' : 'the next time you use it';
    const gets = kind === 'sooner' ? `is ready again ${soonerText(item, much)} sooner` : kind === 'mends' ? `also heals you and friends nearby for ${BALM.heals} ${next}` : `does ${part((MOMENT.stronger - 1) * much)} more ${what} ${next}`;
    return `When ${doing(slots[added.setBy]!.item)}, ${name} ${gets}.`;
  }
  if (added.room) return `${Your} has room for ${added.room} more patches.`;
  if (change.stronger) said.push(`does ${part(change.stronger)} more ${what}`);
  if (change.quicker) said.push(change.quicker > 0 ? `${weapon ? 'swings' : 'is ready again'} ${part(change.quicker)} faster` : `is ${part(-change.quicker)} slower`);
  if (change.bigger) said.push(`reaches ${part(change.bigger)} further`);
  return said.length ? `${Your} ${said.join(' and ')}.` : change.twice && weapon ? `Each hit of ${name} lands twice, the second time at half strength.` : `${Your} ${brief}.`;
}
const soonerText = (item: ItemId, much: number) => seconds(Math.min(MOMENT.sooner * much, (aloneWait(item) ?? Infinity) / 2));
function triggered({ does, much = 1 }: Added, item: ItemId): string {
  const gives = pieceOf(does)!.sewn, what = gives && 'moment' in gives ? gives.moment : null;
  return what === 'sooner' ? `ready ${soonerText(item, much)} sooner` : what === 'mends' ? `next use also heals ${BALM.heals}` : `next use +${part((MOMENT.stronger - 1) * much)}`;
}
/** The pendant on a main hand, in a few words. Null where the usual text is short already. */
function briefElement({ item }: SlotBuild, element: Element): string | null {
  if (!isWeapon(item) || staffOf(item)) return null;
  if (element === 'fire') return `: burns for +${part(FIRE.part)} damage, last hit +${LAST.fire}`;
  if (element === 'lightning') return `: jumps to ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} damage, last hit +${LAST.lightning} and stuns`;
  return `: heals you for ${part(LIFE.steal.part)} of its damage`;
}
/** A whole sentence, with the arrow as on the board. */
export const sentenceRow = (tone: Tone, text: string) => `<p class="row ${tone}"><i class="${tone}"></i><span>${text}</span></p>`;
/** One line of a tooltip in the draft: the arrow as on the board, a name, and what happens. */
export const row = (tone: Tone, name: string, text: string) => `<p class="row ${tone}"><i class="${tone}"></i><span><b>${name}:</b> ${text}</span></p>`;
const NAMES: Readonly<Record<string, string>> = { damage: 'Damage', jumps: 'Lightning jumps', healing: 'Healing', wait: 'Cooldown', speed: 'Speed', range: 'Range', grudge: 'Grudge' };
/** The numbers of a worn piece, from what it has by itself to what it has now. */
export const numbersTable = (facts: readonly Fact[]) => (facts.length ? `<dl class="stats">${facts.map(f => `<div><dt>${NAMES[f.sort]}</dt><dd>${f.changed ? `${f.was ? `<small>${f.was} →</small> ` : ''}<b class="${f.worse ? 'worse' : 'better'}">${f.value}</b>` : f.value}</dd></div>`).join('')}</dl>` : '');
/** What one patch does to this piece. It goes on after the ability's name: "Dash (Space)" and "heals you …", or ": +20% damage". */
function addedTo(piece: SlotBuild, added: Added, slots: Build['slots']): string {
  // Health that a pendant gives bit by bit is always the same much, so nothing raises it. Stolen life goes along with the damage.
  const { item, element } = piece, { change = {}, room, joins } = added, { deals, heals = [], grows = 0 } = numbersOf(piece), said: string[] = [], both = heals.reduce((a, b) => a + b, 0) <= grows ? 'damage' : deals ? 'damage and healing' : 'healing';
  if (added.element) return (BETWEEN.on && briefElement(piece, ELEMENTS[added.does]!)) || elementOn(piece, ELEMENTS[added.does]!);
  if (added.pays) return `: ${isWeapon(item) ? `${signed(PRICE.stronger)} ${both}` : `${signed(PRICE.wait - 1)} cooldown`}`;
  if (added.sets) return ': starts it';
  if (added.setBy) return `: ${triggered(added, item)}`;
  if (joins) return lentText(slots[joins]!, wornIn(item)!);
  if (room) return `: ${room} more patches can be attached${wornIn(item) === 'pendant' ? ', and it has arrows on all four sides' : ''}`;
  if (change.mends) return `heals you and friends within ${BALM.reach} tiles for ${BALM.heals} ${isWeapon(item) ? `on hit, once every ${seconds(BALM.wait)}` : item === 'acorn_shield' ? 'when it stops a whole blow' : 'on use'}`;
  if (change.twice) {
    if (isWeapon(item) || item === 'acorn_shield') return `: ×${1 + TWICE.part} ${both}`;
    return itemInfo(item).dash ? 'can be used twice in a row' : item === 'glow_lantern' ? 'sets a second light with half the healing' : item === 'pincushion' || item === 'swallowtail' ? 'hits a second time, at half strength' : item === 'fiddlehead' ? `: ${signed(0.5)} damage` : 'throws a second time, at half strength';
  }
  // Leather Boots without a pendant have only their speed.
  const all = item !== 'leather_boots' || element;
  if (change.stronger && all) said.push(`${signed(change.stronger)} ${both}`);
  if (change.quicker) said.push(`${signed(change.quicker)} speed`);
  if (change.bigger && all) said.push(`${signed(change.bigger)} range`);
  if (change.grudge && all) said.push(`${signed(change.grudge)} grudge`);
  return `: ${said.join(', ')}`;
}

/** One patch on one piece. from, to: their places in board.pieces. text: a whole sentence without its full stop. after: only what comes after the ability's name. */
export interface Attached { from: number; to: number; patch: ItemId; item: ItemId; text: string; after: string; /** In the draft: what it is for this piece. */ tone: Tone; /** In the draft: `after` without its capital, and with what sets it off. */ brief: string; /** In the draft: the same as a whole sentence. */ sentence: string }
/** Everything that is attached to something. */
export function attachedOn(board: Board, does: Working = work(board)): Attached[] {
  const { slots } = buildFrom(board, wornOn(board));
  return WEAR_SLOTS.flatMap(slot => {
    const core = does.cores[slot];
    return core ? core.added.map(added => { const text = addedTo(slots[slot]!, added, slots), bare = text.replace(/^: /, ''); return { from: added.from, to: core.placed, patch: board.pieces[added.from]!.item, item: core.item, text: `${abilityOf(core.item)}${text.startsWith(':') ? '' : ' '}${text}`, after: bare[0]!.toUpperCase() + bare.slice(1), tone: added.pays ? 'pays' : added.sets ? 'sets' : 'gains', brief: added.setBy ? `${bare} when ${doing(slots[added.setBy]!.item)}` : bare, sentence: BETWEEN.on ? sentenceOf(slots[slot]!, added, slots, bare) : text }; }) : [];
  });
}
/** Why a patch does nothing. Null if it does something, or if it needs no piece, such as a heart. */
export function whyNot(board: Board, id: number, does: Working = work(board)): string | null {
  const placed = board.pieces[id], info = placed && pieceOf(placed.item), mine = does.arrows.filter(a => a.from === id);
  const by = does.off.get(id);
  if (by !== undefined) return `No effect: ${board.pieces[by]!.item === 'waking_coal' ? 'patches that touch a Waking Coal stop working' : 'it lies on the sharp side of a Bramble Thorn'}.`;
  if (placed && info?.sewn) {
    if ('spread' in info.sewn) return null;
    if ('area' in info.sewn) return does.areas.some(a => a.from === id && a.feels.length) ? null : `No effect: no ${info.sewn.area === 'bugs' ? 'bug' : 'gear'} within ${REACH} squares.`;
    if (mine.some(a => a.state === 'on' && !('push' in info.sewn! && a.back))) return null;
    const front = mine.find(a => !a.back), behind = mine.find(a => a.back), nameOf = (to: number) => ITEMS[board.pieces[to]!.item].name;
    if (front?.state === 'full') return `No effect: the ${nameOf(front.to!)} has no room for more patches.`;
    if (!front || front.to === null) return 'No effect: point its yellow arrow at your gear.';
    if (behind && behind.to === null) return `No effect: it also needs gear at its back, ${behind.back === 'pays' ? 'which gets worse for it' : 'which you use first'}.`;
    if (placed.item === 'queen_bee' && wornIn(board.pieces[front.to]!.item) === 'weapon') return 'No effect: a main hand has no cooldown.';
    if (behind && does.moments.some(m => m.item === placed.item && m.item !== 'queen_bee' && does.cores[m.front]?.placed === front.to && does.cores[m.back]?.placed === behind.to)) return `No effect: another ${ITEMS[placed.item].name} already does this here.`;
    if (behind && Object.values(does.cores).some(c => c.placed === behind.to && c.added.some(a => a.pays && a.does !== 'bramble_thorn'))) return `No effect: the ${nameOf(behind.to!)} already has a penalty.`;
    return `No effect on the ${nameOf(front.to)}.`;
  }
  if (!placed || !info || wornIn(placed.item) || !info.arrows.length || mine.some(a => a.state === 'on')) return null;
  const at = mine.find(a => a.to !== null), name = at ? `the ${ITEMS[board.pieces[at.to!]!.item].name}` : '', full = mine.some(a => a.state === 'full');
  if (info.joins) return full ? 'Not attached: one of the two takes no more patches.' : 'Not attached: it has to lie between two of your main hand, off-hand and boots.';
  if (info.passes) return 'Not attached: point a charm at it, and its own arrow at a piece you wear.';
  if (full) return `Not attached: ${name || 'that piece'} takes no more patches.`;
  if (!at) return 'Not attached: point its arrow at a piece you wear.';
  if (info.copies) return `Not attached: it needs a charm behind it that helps ${name}.`;
  if (placed.item === 'firefly') return `Not attached: first attach a pendant to ${name}.`;
  if (placed.item !== 'queen_bee' && does.cores.boots?.placed === at.to && !does.cores.boots.element && board.pieces[at.to!]!.item === 'leather_boots') return 'Not attached: the Leather Boots only dash. They have no damage, healing or range.';
  if (placed.item === 'shy_snail') return 'Not attached: it needs an empty pocket beside it.';
  if (placed.item === 'queen_bee') return 'Not attached: it needs another bug beside it.';
  if (placed.item === 'magpie_nest') return 'Not attached: it needs a charm or connector beside it.';
  return `Not attached: it does nothing for ${name}.`;
}

export interface Sum { slots: { slot: WearSlot; item: ItemId; facts: Fact[] }[]; whole: Fact[] }
/** The numbers of everything on a board. */
export function sumOf(board: Board): Sum {
  const { slots, health, grudge } = buildFrom(board, wornOn(board)), whole: Fact[] = [];
  if (health) whole.push({ sort: 'health', value: `+${health}`, word: 'health', changed: true });
  if (grudge !== 1) whole.push({ sort: 'grudge', value: signed(grudge - 1), word: 'grudge from everything you do', changed: true });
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
