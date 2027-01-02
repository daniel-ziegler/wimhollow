// Everyone's patchwork board. What the pieces do is in rules/patchwork.ts, and what comes of it for the fight is buildOf() in build.ts.
// It begins with a Needle, which each person gets from the Seamantis. Before that they have no board, and what they wear works as it is.
// The browser sends the whole board after each change. Whatever in it can't be goes back in the bag, so nothing here has to be believed.
import type { Adventure } from '../adventure';
import { ITEMS, WEAR_SLOTS, type Items, type Worn } from '../items';
import { isPatch, MOST_POCKETS, NEW_BOARD, pack, sameBoard, settle, unpack, withAllPockets, wornOn, type Board, type Packed } from '../patchwork';
import { isFor, loosened, regeared, resewn, type Layouts } from '../refit';
import { PLACES, type PlacesOn } from '../patch-places';
import { SPOTS, type SpotsOn } from '../patch-spots';
import type { Player } from '../world';
import { inCombat, NOT_NOW } from './in-combat';
import type { Feature } from './feature';
import { rosesOf, rosy, type Roses } from './rose';
import { wearAll, wornBy } from './gear';
import { pocketsOf } from './levels';

/** What a browser hears about its own board. layouts: how it was with other gear, see regeared(). placed: they have put on a patch at some time. fights: it can't be changed right now. */
export type PatchworkNews = { board: Packed; pockets: number; layouts: Packed[]; placed: boolean } | { fights: boolean };

/** Whether someone has a board. */
export const canSew = (adventure: Adventure, player: Player): boolean => (adventure.bag(player).needle ?? 0) > 0;
/** For whoever beat the Seamantis. One each. */
export function giveNeedle(adventure: Adventure, player: Player) {
  if (canSew(adventure, player)) return;
  adventure.give(player, { needle: 1 });
  adventure.news('bag', { got: 'needle' }, player);
}
/** Whether there is a patch on someone's board. */
export const hasSewn = (adventure: Adventure, player: Player): boolean => boardOf(adventure, player).pieces.some(p => isPatch(p.item));

const noteOf = (adventure: Adventure, player: Player) => `patchwork:board:${adventure.key(player)}`;
/** How each person's board was with the gear they wore before, for when they go back to it. */
const layoutsNote = (adventure: Adventure, player: Player) => `patchwork:layouts:${adventure.key(player)}`;
function layoutsOf(adventure: Adventure, player: Player): Layouts {
  const saved = adventure.recall(layoutsNote(adventure, player));
  return Array.isArray(saved) ? saved.flatMap(b => unpack(b) ?? []) : [];
}
/** What a board can be, with all of someone's pockets on it. */
const fit = (board: Board, bag: Readonly<Items>, worn: Worn, pockets: number, roses: Roses): Board => rosy(withAllPockets(settle(board, bag, worn, pockets), pockets), roses);
/** Someone put on something else: their board for it. Whatever has no place on it any more is told to them. */
function regear(adventure: Adventure, player: Player, before: Board, bag: Readonly<Items>, worn: Worn, pockets: number): Board {
  const { board, layouts } = regeared(before, layoutsOf(adventure, player), worn), now = fit(board, bag, worn, pockets, rosesOf(adventure, player));
  adventure.remember(layoutsNote(adventure, player), [...layouts.slice(0, -1), now].map(pack));
  const left = [...now.pieces.map(p => p.item)], gone = before.pieces.flatMap(({ item }) => { const at = left.indexOf(item); if (at >= 0) left.splice(at, 1); return at < 0 && isPatch(item) && bag[item] ? [ITEMS[item].name] : []; });
  if (gone.length) adventure.say(player, `${gone.length > 1 ? `${gone.slice(0, -1).join(', ')} and ${gone.at(-1)}` : gone[0]} found no place on your Patchwork with your new gear.`);
  else if (SPOTS.on !== 'off') { const loose = loosened(before, now).map(item => ITEMS[item].name); if (loose.length) adventure.say(player, `${loose.length > 1 ? `${loose.slice(0, -1).join(', ')} and ${loose.at(-1)} are` : `${loose[0]} is`} loose on your Patchwork with your new gear.`); }
  return now;
}
/** Each person's board, and what it was made from. */
const known = new WeakMap<Player, { bag: Readonly<Items>; worn: Worn; pockets: number; roses: Roses; board: Board }>();
/** More pockets than the level gives, for trying things. Kept until the world restarts. */
const lifted = new WeakMap<Adventure, Map<string, number>>();
const fights = new WeakSet<Player>();

/** Where a page made for trying lets everything change at any time. */
export const freely = new WeakSet<Adventure>();
/** For how long after a fight the patchwork stays shut, in milliseconds. Tobias asked for no more than half a second for gear, while everything else waits for COMBAT.lasts. */
export const SHUT_AFTER = 500;
/** Nobody changes their patchwork while they fight. What they wear they can change at any time (gear.ts), and the patchwork then follows by itself. */
export function inFight(adventure: Adventure, player: Player): boolean {
  return !freely.has(adventure) && inCombat(adventure, player, SHUT_AFTER);
}

const room = (adventure: Adventure, player: Player) => Math.max(Math.min(MOST_POCKETS, pocketsOf(adventure, player)), lifted.get(adventure)?.get(adventure.key(player)) ?? 0);
/** Whether someone has ever had a patch on their board. Saved, so that the arrow that shows how never comes back. */
function hasPlaced(adventure: Adventure, player: Player, board: Board): boolean {
  const note = `patchwork:placed:${adventure.key(player)}`;
  if (adventure.recall(note)) return true;
  if (!board.pieces.some(p => isPatch(p.item))) return false;
  adventure.remember(note, true);
  return true;
}
const tell = (adventure: Adventure, player: Player, { board, pockets }: { board: Board; pockets: number }) => adventure.news('patchwork', { board: pack(board), pockets, layouts: layoutsOf(adventure, player).map(pack), placed: hasPlaced(adventure, player, board) }, player);

/** Someone's board as it is right now. It stays the same object until something on it changes. */
export function boardOf(adventure: Adventure, player: Player): Board {
  if (!canSew(adventure, player)) return NEW_BOARD;
  const bag = adventure.bag(player), worn = wornBy(adventure, player), pockets = room(adventure, player), roses = rosesOf(adventure, player), last = known.get(player);
  if (last && last.bag === bag && last.worn === worn && last.pockets === pockets && last.roses === roses) return last.board;
  const kept = last?.board ?? unpack(adventure.recall(noteOf(adventure, player))) ?? NEW_BOARD;
  const settled = isFor(kept, worn) || !kept.pieces.length ? fit(kept, bag, worn, pockets, roses) : regear(adventure, player, kept, bag, worn, pockets);
  if (sameBoard(kept, settled)) {
    const now = { bag, worn, pockets, roses, board: kept };
    known.set(player, now);
    if (last && last.pockets !== pockets) tell(adventure, player, now);
    return kept;
  }
  return keep(adventure, player, settled, worn, pockets);
}
function keep(adventure: Adventure, player: Player, board: Board, worn: Worn, pockets: number): Board {
  const now = { bag: adventure.bag(player), worn, pockets, roses: rosesOf(adventure, player), board };
  known.set(player, now);
  adventure.remember(noteOf(adventure, player), pack(board));
  tell(adventure, player, now);
  return board;
}
/** Makes this someone's board, as far as they have what is on it, and puts on what they wear on it. */
export function lay(adventure: Adventure, player: Player, wanted: Board) {
  if (!canSew(adventure, player)) return;
  const bag = adventure.bag(player), before = boardOf(adventure, player), worn = wornBy(adventure, player), next = { ...wornOn(wanted) } as Record<string, unknown>;
  for (const slot of WEAR_SLOTS) if (!bag[next[slot] as keyof Items]) next[slot] = null;
  const wears = next as unknown as Worn, pockets = room(adventure, player), roses = rosesOf(adventure, player), board = fit(wanted, bag, wears, pockets, roses);
  if (WEAR_SLOTS.some(slot => (worn[slot] ?? null) !== wears[slot])) {
    // Gear that took the place of what they wore, just as it would by itself: then the ways back are kept too.
    const { board: own, layouts } = regeared(before, layoutsOf(adventure, player), wears);
    if (sameBoard(fit(own, bag, wears, pockets, roses), board)) adventure.remember(layoutsNote(adventure, player), [...layouts.slice(0, -1), board].map(pack));
    known.set(player, { bag, worn, pockets, roses, board });
    wearAll(adventure, player, wears);
  }
  if (sameBoard(before, board)) tell(adventure, player, { board: before, pockets }); else keep(adventure, player, board, wornBy(adventure, player), pockets);
}
/** For trying things: gear has fixed spots for patches from here on, or none any more (patch-spots.ts). Their board is sewn again for it, and nothing leaves it that has room. */
export function respot(adventure: Adventure, player: Player, on: SpotsOn) {
  const before = boardOf(adventure, player), was = SPOTS.on;
  SPOTS.on = on;
  const pockets = room(adventure, player), worn = wornBy(adventure, player), board = fit(on === was ? before : resewn(before, was), adventure.bag(player), worn, pockets, rosesOf(adventure, player));
  adventure.remember(layoutsNote(adventure, player), [pack(board)]);
  keep(adventure, player, board, worn, pockets);
}
/** For trying things: where patches lie counts in this way from here on (patch-places.ts). The patchwork stays as it is, and what it does is worked out again. */
export function replace(adventure: Adventure, player: Player, on: PlacesOn) {
  const board = boardOf(adventure, player);
  PLACES.on = on;
  keep(adventure, player, { ...board }, wornBy(adventure, player), room(adventure, player));
}
/** For trying things: this many pockets, or null for as many as the level gives. */
export function liftPockets(adventure: Adventure, player: Player, pockets: number | null) {
  const all = lifted.get(adventure) ?? lifted.set(adventure, new Map()).get(adventure)!;
  if (pockets === null) all.delete(adventure.key(player)); else all.set(adventure.key(player), pockets);
}

/** Worlds from before the Needle: whoever has beaten the Seamantis, or has used their board, gets one. Looked at once for each person. */
function makeUp(adventure: Adventure, player: Player) {
  const note = `patchwork:needle:${adventure.key(player)}`;
  if (adventure.recall(note)) return;
  adventure.remember(note, true);
  const bag = adventure.bag(player), board = unpack(adventure.recall(noteOf(adventure, player)));
  if (bag.living_thread || bag.life_pendant || (board && board.spaces.length > NEW_BOARD.spaces.length) || board?.pieces.some(p => isPatch(p.item))) giveNeedle(adventure, player);
}
/** Who has a board and has heard of it. */
const sewing = new WeakSet<Player>();

export const patchwork: Feature = {
  gear: true,
  joined(adventure, player) {
    makeUp(adventure, player);
    if (canSew(adventure, player)) sewing.add(player);
    const board = boardOf(adventure, player);
    tell(adventure, player, { board, pockets: room(adventure, player) });
    adventure.news('patchwork', { fights: fights.has(player) }, player);
  },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const board = boardOf(adventure, player);
      if (canSew(adventure, player) && !sewing.has(player)) { sewing.add(player); tell(adventure, player, { board, pockets: room(adventure, player) }); }
      const now = inFight(adventure, player);
      if (now === fights.has(player)) continue;
      if (now) fights.add(player); else fights.delete(player);
      adventure.news('patchwork', { fights: now }, player);
    }
  },
  /** board: the whole board, as pack() gives it. */
  ask(adventure, player, { board }) {
    const wanted = unpack(board);
    if (wanted && !inFight(adventure, player)) { lay(adventure, player, wanted); return; }
    if (wanted) adventure.say(player, NOT_NOW);
    tell(adventure, player, { board: boardOf(adventure, player), pockets: room(adventure, player) });
  },
};
