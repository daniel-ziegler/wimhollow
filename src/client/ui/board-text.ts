// What a board comes to, in words and numbers. For each piece that people wear: its numbers ("7, 7, 14 damage"), and what every attached patch does to it
// ("heals you and friends within 2 tiles for 8 on use"). What the words mean is in docs/guide/gear.md, "The words for patches".
import { CLOVER, TRAIL } from '../../rules/features/boots';
import { buildFrom, ELEMENTS, type Element, type SlotBuild } from '../../rules/features/build';
import { BORROW } from '../../rules/features/buckle';
import { isWeapon, WEAPONS } from '../../rules/features/combat';
import { FIRE, LIFE, LIGHTNING, THROW } from '../../rules/features/elements';
import { BALM, LANTERN, SICKLE, STAFF } from '../../rules/features/healing';
import { LEAP, PINS, VINE } from '../../rules/features/offhand-ideas';
import { GUARD } from '../../rules/features/shield';
import { itemInfo, ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { pieceOf, work, wornIn, wornOn, type Added, type Board, type Working } from '../../rules/patchwork';
import { percent as part, seconds } from './stats';

export const BUTTONS: Record<WearSlot, string> = { weapon: 'left click', offhand: 'right click', boots: 'Space', pendant: 'Shift' };
const ABILITY: { readonly [I in ItemId]?: string } = { bloom_staff: 'Heal', acorn_maul: 'Stamp', acorn_shield: 'Shield', glow_lantern: 'Light', pincushion: 'Pull', swallowtail: 'Leap', fiddlehead: 'Vine', leather_boots: 'Dash', clover_boots: 'Dash', fire_pendant: 'Fireball', lightning_pendant: 'Lightning', life_pendant: 'Beam' };
/** "Dash (Space)". On a phone there are no keys. */
export const abilityOf = (item: ItemId) => `${ABILITY[item] ?? 'Swing'}${matchMedia('(pointer: coarse)').matches ? '' : ` (${BUTTONS[wornIn(item)!]})`}`;

/** The numbers of a piece that patches change, and its cooldown in milliseconds. */
function numbersOf(item: ItemId, element: Element | null): { deals?: readonly number[]; heals?: readonly number[]; wait?: number } {
  const wait = itemInfo(item).dash?.recharge;
  switch (item) {
    case 'bloom_staff': return { heals: STAFF.pulses.map(p => p.heals) };
    case 'harvest_sickle': return { deals: WEAPONS[item].moves.map(m => m.damage), heals: [SICKLE.heals] };
    case 'acorn_shield': return { deals: [GUARD.damage], wait: GUARD.wait };
    case 'glow_lantern': return { heals: [LANTERN.heals], wait: LANTERN.wait, ...(element && element !== 'life' && { deals: [LANTERN.damage] }) };
    case 'pincushion': return { deals: [PINS.damage], wait: PINS.wait };
    case 'swallowtail': return { deals: [LEAP.damage, LEAP.open], wait: LEAP.wait };
    case 'fiddlehead': return { deals: [VINE.damage], wait: VINE.wait };
    case 'leather_boots': return { wait: wait!, ...(element && { deals: [TRAIL.damage] }) };
    case 'clover_boots': return { heals: [CLOVER.heals], wait: wait!, ...(element && { deals: [CLOVER.damage] }) };
    case 'fire_pendant': case 'lightning_pendant': case 'life_pendant': return { deals: [THROW.damage], wait: THROW.every };
  }
  return isWeapon(item) ? { deals: WEAPONS[item].moves.map(m => m.damage) } : {};
}

/** One thing to know. sort: what is compared before and after. word: comes after the value. */
export interface Fact { sort: string; value: string; word: string; /** It isn't as the piece is by itself. */ changed: boolean }
const signed = (n: number) => `${n > 0 ? '+' : '−'}${part(Math.abs(n))}`;

function factsOf(piece: SlotBuild): Fact[] {
  const { deals, heals, wait } = numbersOf(piece.item, piece.element), { quicker, bigger, grudge } = piece, facts: Fact[] = [];
  // A weapon that does everything twice just hits harder.
  const stronger = piece.stronger * (piece.twice && (isWeapon(piece.item) || piece.item === 'acorn_shield') ? 1.5 : 1), by = (all: readonly number[]) => all.map(n => Math.round(n * stronger * 10) / 10).join(', ');
  if (deals) facts.push({ sort: 'damage', value: by(deals), word: 'damage', changed: stronger !== 1 });
  if (heals) facts.push({ sort: 'healing', value: by(heals), word: 'healing', changed: stronger !== 1 });
  if (wait) facts.push({ sort: 'wait', value: seconds(wait / quicker), word: 'cooldown', changed: quicker !== 1 });
  else if (quicker !== 1) facts.push({ sort: 'speed', value: signed(quicker - 1), word: 'speed', changed: true });
  if (bigger !== 1) facts.push({ sort: 'range', value: signed(bigger - 1), word: 'range', changed: true });
  if (grudge !== 1) facts.push({ sort: 'grudge', value: signed(grudge - 1), word: 'grudge', changed: true });
  return facts;
}

/** What a pendant does to the piece it is attached to. Its damage is among the piece's numbers. */
function elementOn(item: ItemId, element: Element): string {
  const friend = `heals you and a friend for ${LIFE.health}`, blocks = 'when it stops a whole blow';
  if (item === 'bloom_staff') return element === 'life' ? `heals for ${LIFE.health} more with its last pulse` : `${element === 'fire' ? 'burns' : 'strikes'} enemies around whoever it heals, with its last pulse`;
  if (item === 'acorn_shield') return element === 'life' ? `${friend} ${blocks}` : `${element === 'fire' ? 'burns' : 'strikes'} enemies close by ${blocks}`;
  if (item === 'glow_lantern') return element === 'life' ? 'heals one more friend, or you for half more if you are alone' : `deals ${LANTERN.damage} damage to each enemy who touches the light`;
  if (item === 'pincushion') return element === 'fire' ? 'leaves pins that burn for as long as they stick' : element === 'lightning' ? 'sends lightning between all enemies with pins, and each feels the pins of the others' : `heals you or a friend for ${PINS.heals} for each pin`;
  if (item === 'swallowtail') return element === 'fire' ? 'leaves fire along its way' : element === 'lightning' ? `goes on to ${LEAP.more} more enemies for ${part(LEAP.part)} of the damage` : `heals you for ${part(LEAP.steals)} of its damage`;
  if (item === 'fiddlehead') return element === 'fire' ? `ends in a blast that deals ${VINE.blast} damage where they land` : element === 'lightning' ? `ties them together for ${seconds(VINE.tied)}, and each feels ${part(VINE.shares)} of the hits on the others` : `also pulls a friend to you and heals them for ${VINE.friend}, or you for ${VINE.each} for each enemy`;
  if (item === 'leather_boots') return `leaves a trail that deals ${TRAIL.damage} damage`;
  if (item === 'clover_boots') return `ends in a burst that deals ${CLOVER.damage} damage${element === 'fire' ? ' and burns enemies' : element === 'lightning' ? ' and jumps on to more enemies' : `. If it hits, it ${friend}`}`;
  if (element === 'fire') return `burns enemies for ${part(FIRE.part)} more damage. The last hit of a combo deals ${FIRE.third} more and sends fire along the ground`;
  if (element === 'lightning') return `also hits ${LIGHTNING.jumps} more enemies for ${part(LIGHTNING.part)} of the damage. The last hit of a combo deals ${LIGHTNING.bolt} more and stuns`;
  return `${friend} with the last hit of a combo, which deals ${LIFE.bloom} more`;
}
/** What one patch does to this piece. It goes on after the ability's name: "Dash (Space)" and "heals you …", or ": +20% damage". */
function addedTo(item: ItemId, added: Added, board: Board, element: Element | null): string {
  const { change = {}, room, joins } = added, { deals, heals } = numbersOf(item, element), worn = wornOn(board), said: string[] = [], both = deals && heals ? 'damage and healing' : heals ? 'healing' : 'damage';
  if (added.element) return elementOn(item, ELEMENTS[added.does]!);
  if (joins) return `ends with a small move of the ${ITEMS[worn[joins]!].name}, once every ${seconds(BORROW)}`;
  if (room) return `: ${room} more patches can be attached${wornIn(item) === 'pendant' ? ', and it has arrows on all four sides' : ''}`;
  if (change.mends) return `heals you and friends within ${BALM.reach} tiles for ${BALM.heals} ${isWeapon(item) ? `on hit, once every ${seconds(BALM.wait)}` : item === 'acorn_shield' ? 'when it stops a whole blow' : 'on use'}`;
  if (change.twice) {
    if (isWeapon(item) || item === 'acorn_shield') return `: ${signed(0.5)} ${both}`;
    return itemInfo(item).dash ? 'has one more charge' : item === 'glow_lantern' ? 'sets a second light with half the healing' : item === 'pincushion' || item === 'swallowtail' ? 'hits a second time, at half strength' : item === 'fiddlehead' ? `: ${signed(0.5)} damage` : 'throws a second time, at half strength';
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
export interface Attached { from: number; to: number; patch: ItemId; item: ItemId; text: string; after: string }
/** Everything that is attached to something. */
export function attachedOn(board: Board, does: Working = work(board)): Attached[] {
  const { slots } = buildFrom(board, wornOn(board));
  return WEAR_SLOTS.flatMap(slot => {
    const core = does.cores[slot];
    return core ? core.added.map(added => { const text = addedTo(core.item, added, board, slots[slot]?.element ?? null), bare = text.replace(/^: /, ''); return { from: added.from, to: core.placed, patch: board.pieces[added.from]!.item, item: core.item, text: `${abilityOf(core.item)}${text.startsWith(':') ? '' : ' '}${text}`, after: bare[0]!.toUpperCase() + bare.slice(1) }; }) : [];
  });
}
/** Why a patch does nothing. Null if it does something, or if it needs no piece, such as a heart. */
export function whyNot(board: Board, id: number, does: Working = work(board)): string | null {
  const placed = board.pieces[id], info = placed && pieceOf(placed.item), mine = does.arrows.filter(a => a.from === id);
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
