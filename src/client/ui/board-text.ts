// What a board comes to, in words and numbers: "7, 7, 14 damage", "Every 3.3 s". Beside the board for each piece, and as "before → after" while something is moved.
import { buildFrom, type Element, type SlotBuild } from '../../rules/features/build';
import { ITEMS, WEAR, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { wornOn, type Board } from '../../rules/patchwork';

/** The numbers of a piece that get stronger, and its wait in seconds. When a number changes in the rules, change it here and in tips.ts. */
const NUMBERS: { readonly [I in ItemId]?: { deals?: readonly number[]; heals?: readonly number[]; wait?: number } } = {
  thorn_sword: { deals: [6, 6, 12] }, bloom_staff: { heals: [4, 4, 8] }, harvest_sickle: { deals: [4, 4, 8] }, acorn_maul: { deals: [14, 14] },
  glow_lantern: { heals: [10], wait: 6 }, leather_boots: { wait: 4 }, clover_boots: { heals: [4], wait: 5 },
  fire_pendant: { deals: [14], wait: 4 }, lightning_pendant: { deals: [14], wait: 4 }, life_pendant: { deals: [14], wait: 4 },
};
export const ELEMENT_NAMES: Record<Element, string> = { fire: 'Fire', lightning: 'Lightning', life: 'Life' };

/** One thing to know. sort: what is compared before and after. word: comes after the value. */
export interface Fact { sort: string; value: string; word: string; /** It isn't as the piece is by itself. */ changed: boolean }
const percent = (n: number) => `${n > 1 ? '+' : '−'}${Math.round(Math.abs(n - 1) * 100)}%`;

function factsOf(slot: WearSlot, piece: SlotBuild): Fact[] {
  const { deals, heals, wait } = NUMBERS[piece.item] ?? {}, { stronger, quicker, bigger, grudge, element } = piece, facts: Fact[] = [];
  const by = (all: readonly number[]) => all.map(n => Math.round(n * stronger)).join(', ');
  if (deals) facts.push({ sort: 'damage', value: by(deals), word: 'damage', changed: stronger !== 1 });
  if (heals) facts.push({ sort: 'health', value: by(heals), word: 'health', changed: stronger !== 1 });
  if (!deals && !heals && stronger !== 1) facts.push({ sort: 'stronger', value: percent(stronger), word: 'strength', changed: true });
  if (wait) facts.push({ sort: 'wait', value: `${Math.round(wait / quicker * 10) / 10} s`, word: 'wait', changed: quicker !== 1 });
  else if (quicker !== 1) facts.push({ sort: 'quicker', value: percent(quicker), word: 'speed', changed: true });
  if (bigger !== 1) facts.push({ sort: 'bigger', value: percent(bigger), word: 'size', changed: true });
  if (grudge !== 1) facts.push({ sort: 'grudge', value: percent(grudge), word: 'grudge', changed: true });
  if (element && slot !== 'pendant') facts.push({ sort: 'element', value: ELEMENT_NAMES[element], word: '', changed: true });
  if (piece.twice) facts.push({ sort: 'twice', value: 'Happens twice', word: '', changed: true });
  if (piece.mends) facts.push({ sort: 'mends', value: 'Also heals', word: '', changed: true });
  return facts;
}
export interface Sum { slots: { slot: WearSlot; item: ItemId; element: Element | null; facts: Fact[] }[]; whole: Fact[] }
/** Everything that a board does. */
export function sumOf(board: Board): Sum {
  const { slots, health, grudge, buckled } = buildFrom(board, wornOn(board)), whole: Fact[] = [];
  if (health) whole.push({ sort: 'health', value: `+${health}`, word: 'health', changed: true });
  if (grudge !== 1) whole.push({ sort: 'grudge', value: percent(grudge), word: 'grudge from everything', changed: true });
  if (buckled) whole.push({ sort: 'buckled', value: `${WEAR[buckled[0]]} + ${WEAR[buckled[1]].toLowerCase()}`, word: 'joined', changed: true });
  return { slots: WEAR_SLOTS.flatMap(slot => { const piece = slots[slot]; return piece ? [{ slot, item: piece.item, element: piece.element, facts: factsOf(slot, piece) }] : []; }), whole };
}
const said = ({ value, word }: Fact) => (word ? `${value} ${word}` : value);
function turns(before: readonly Fact[], after: readonly Fact[]): string[] {
  const all = after.flatMap(a => { const b = before.find(f => f.sort === a.sort); return !b ? [said(a)] : b.value === a.value ? [] : [`${b.value} → ${said(a)}`]; });
  return [...all, ...before.filter(b => !after.some(a => a.sort === b.sort)).map(b => `no more ${b.word || b.value.toLowerCase()}`)];
}
/** What changes from one board to another, a line for each piece. */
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
