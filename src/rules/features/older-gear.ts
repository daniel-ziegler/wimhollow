// Moves a saved world on to the newer kind of gear (rules/spirit.ts): whatever has no place there is exchanged for what does the same now (rules/older-gear.ts).
// From people's bags when they join, and from chests and the ground when the world opens. Nothing is lost: a note keeps what was there before, so that it can be brought back.
import type { Adventure, Note } from '../adventure';
import { ITEMS, energyIn, isItemId, listItems, wearOf, type ItemId, type Items } from '../items';
import { OLDER, OLDER_IDS, isOlder, type Older, type OlderId } from '../older-gear';
import { ELEMENT_IDS, FIELD, fits, pack, unpack, work, type Board, type Element } from '../patchwork';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import type { Feature } from './feature';
import { boardOf, lay } from './patchwork';
import { contents } from './storage';

const PENDANT: ItemId = 'yellow_pendant';
type Counts = Partial<Record<OlderId, number>>;
const olderIn = (items: Readonly<Items>): Counts => Object.fromEntries(OLDER_IDS.flatMap(id => (items[id] ? [[id, items[id]]] : [])));
/** What all of these are exchanged for. */
function insteadOf(has: Counts): Items {
  const gives: Items = {};
  for (const [id, count] of Object.entries(has) as [OlderId, number][]) for (const [item, each] of listItems(OLDER[id].gives)) gives[item] = (gives[item] ?? 0) + each * count;
  return gives;
}
const before = (whose: string) => `olderGear:before:${whose}`;
/** Keeps the first state only: what comes later is already partly exchanged. */
function keep(adventure: Adventure, whose: string, was: Note) { if (adventure.recall(before(whose)) === undefined) adventure.remember(before(whose), was); }

/** What a main hand has, also where only its Finisher has it. */
const onHand = (board: Board): readonly Element[] => { const core = work(board).cores.weapon; return core ? [...core.elements, ...(core.embers ?? [])] : []; };
/** Where a patch with this element touches the main hand, if there is such a place. */
function spotOf(board: Board, element: Element): Board | null {
  const item = `${element}_patch` as ItemId;
  for (let turn = 0; turn < 4; turn++) for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
    const placed = { item, x, y, turn };
    if (!fits(board, placed)) continue;
    const next = { ...board, pieces: [...board.pieces, placed] };
    if (onHand(next).includes(element)) return next;
  }
  return null;
}

function exchange(adventure: Adventure, player: Player) {
  const key = adventure.key(player), bag = adventure.bag(player), was = { ...bag }, has = olderIn(bag);
  const gearNote = `gear:${key}`, boardNote = `patchwork:board:${key}`, gear = adventure.recall(gearNote) as Record<string, unknown> | undefined, board = adventure.recall(boardNote), some = Object.keys(has).length > 0;
  if (!some && !gear?.offhand) return;
  keep(adventure, key, { bag: { ...bag }, gear: gear ?? null, board: board ?? null } as Note);
  const gives = insteadOf(has), pendant = OLDER_IDS.some(id => has[id] && (OLDER[id] as Older).pendant) && !listItems(bag).some(([item]) => energyIn(item));
  if (pendant) gives[PENDANT] = 1;
  // Whoever had a shield and nothing in the main hand goes on with the shield, which is a weapon now.
  const at = (slot: string) => { const item = gear?.[slot]; return isItemId(item) ? item : null; }, shield = at('offhand'), wore = at('pendant');
  if (gear) adventure.remember(gearNote, { ...gear, weapon: at('weapon') ?? (shield && wearOf(shield) === 'weapon' ? shield : null), offhand: null, pendant: wore && isOlder(wore) ? (pendant ? PENDANT : null) : wore } as Note);
  const laid = unpack(board);
  if (laid) adventure.remember(boardNote, pack({ ...laid, pieces: laid.pieces.flatMap(p => (!isOlder(p.item) ? [p] : (OLDER[p.item] as Older).pendant && pendant ? [{ ...p, item: PENDANT }] : [])) }) as Note);
  if (!some) return;
  adventure.take(player, has as Items);
  adventure.give(player, gives);
  // Their weapon keeps the element that it had, where there is room for the patch.
  const element = ELEMENT_IDS.find(e => wore === `${e}_pendant`), next = element && adventure.bag(player).needle ? spotOf(boardOf(adventure, player), element) : null;
  if (next) lay(adventure, player, next);
  const said = 'Gear is new! Pendants hold energy now (Shift), and elements are patches. Your old pieces were exchanged, and are in your bag.', lost = lostElement(adventure, player);
  adventure.say(player, lost ? `${said} ${lost}` : said);
  // Last, so that it stops nothing: a world's errors stand in /api/health, which is how anyone hears of a save that this got wrong.
  const now = adventure.bag(player), ground = (item: ItemId) => adventure.thingsOf('loot').reduce((sum, t) => sum + (t.state.item === item ? Number(t.state.count) : 0), 0);
  const short = listItems({ ...was, ...gives }).filter(([item]) => !isOlder(item) && (now[item] ?? 0) + ground(item) < (was[item] ?? 0) + (gives[item] ?? 0)).map(([item]) => item);
  if (short.length) throw new Error(`The exchange came up short: ${short.join(', ')}`);
}

/** What to tell someone whose main hand had an element before the exchange and has none now, because no pocket beside it was free for the patch. */
function lostElement(adventure: Adventure, player: Player): string | null {
  const was = adventure.recall(before(adventure.key(player))) as { gear?: { pendant?: unknown } | null } | undefined, element = ELEMENT_IDS.find(e => was?.gear?.pendant === `${e}_pendant`);
  if (!element || !adventure.bag(player).needle) return null;
  const patch = `${element}_patch` as ItemId, board = boardOf(adventure, player), weapon = board.pieces.find(p => wearOf(p.item) === 'weapon')?.item;
  if (!weapon || !adventure.bag(player)[patch] || board.pieces.some(p => p.item === patch) || onHand(board).length) return null;
  return `Your ${ITEMS[weapon].name} has no element, because every pocket beside it is full. Your ${ITEMS[patch].name} is in your bag: free a pocket on your Patchwork and lay the patch beside the ${ITEMS[weapon].name}.`;
}

export const olderGear: Feature = {
  gear: true,
  open(adventure) {
    if (!SPIRIT.on) return;
    for (const id of OLDER_IDS) if (adventure.knew(id)) for (const recipe of OLDER[id].teaches) adventure.learn(recipe);
    for (const chest of adventure.thingsOf('storage_chest')) {
      const inside = contents(chest), has = olderIn(inside);
      if (!Object.keys(has).length) continue;
      keep(adventure, `chest:${chest.id}`, has as Note);
      adventure.change(chest, { ...Object.fromEntries(Object.keys(has).map(id => [id, 0])), ...Object.fromEntries(listItems(insteadOf(has)).map(([item, count]) => [item, (inside[item] ?? 0) + count])) });
    }
    for (const pile of adventure.thingsOf('loot')) {
      const { item, count } = pile.state;
      if (typeof item !== 'string' || !isOlder(item)) continue;
      keep(adventure, `loot:${pile.id}`, { item, count: Number(count) || 1, x: pile.x, z: pile.z });
      const parts = listItems(insteadOf({ [item]: Number(count) || 1 }));
      parts.forEach(([part, many], i) => { const way = i / parts.length * Math.PI * 2; adventure.add('loot', pile.x + Math.sin(way) * 0.3, pile.z + Math.cos(way) * 0.3, { item: part, count: many, placed: true }); });
      adventure.remove(pile);
    }
  },
  joined(adventure, player) {
    if (!SPIRIT.on) return;
    const already = adventure.recall(before(adventure.key(player))) !== undefined;
    exchange(adventure, player);
    // Whoever missed it hears it once more, the next time they come.
    const told = `olderGear:told:${adventure.key(player)}`, lost = already && !adventure.recall(told) ? lostElement(adventure, player) : null;
    if (lost) { adventure.remember(told, true); adventure.say(player, lost); }
  },
};
