// Everyone's patchwork board. What the pieces do is in rules/patchwork.ts, and what comes of it for the fight is buildOf() in build.ts.
// It begins with a Needle, which each person gets from the Seamantis. Before that they have no board, and what they wear works as it is.
// The browser sends the whole board after each change. Whatever in it can't be goes back in the bag, so nothing here has to be believed.
import type { Adventure } from '../adventure';
import { WEAR_SLOTS, type Items, type Worn } from '../items';
import { BETWEEN, isPatch, MOST_POCKETS, NEW_BOARD, pack, sameBoard, settle, unpack, wornOn, type Board, type Packed } from '../patchwork';
import type { Player } from '../world';
import { healsAt, HERO } from './combat';
import type { Feature } from './feature';
import { wearAll, wornBy } from './gear';
import { pocketsOf } from './levels';

/** What a browser hears about its own board. fights: it can't be changed right now. */
export type PatchworkNews = { board: Packed; pockets: number } | { fights: boolean };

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
/** Each person's board, and what it was made from. */
const known = new WeakMap<Player, { bag: Readonly<Items>; worn: Worn; pockets: number; version: number; board: Board }>();
/** More pockets than the level gives, for trying things. Kept until the world restarts. */
const lifted = new WeakMap<Adventure, Map<string, number>>();
const fights = new WeakSet<Player>();

/** When each person's last fight is over. While they heal, the next bit of health is never further away than HERO.heal. */
const until = new WeakMap<Player, number>();
/** Nobody changes their gear while they fight, so that a swap in the middle of one is no trick. */
export function inFight(adventure: Adventure, player: Player): boolean {
  // Where drafts are tried, everything can change at any time.
  if (BETWEEN.version) return false;
  const heals = healsAt(adventure, player);
  if (heals - adventure.now > HERO.heal) until.set(player, heals);
  return (until.get(player) ?? 0) > adventure.now;
}
export const NOT_NOW = 'You can change your gear 6 seconds after a fight.';

const room = (adventure: Adventure, player: Player) => Math.min(MOST_POCKETS, Math.max(pocketsOf(adventure, player), lifted.get(adventure)?.get(adventure.key(player)) ?? 0));
const tell = (adventure: Adventure, player: Player, { board, pockets }: { board: Board; pockets: number }) => adventure.news('patchwork', { board: pack(board), pockets }, player);

/** Someone's board as it is right now. It stays the same object until something on it changes. */
export function boardOf(adventure: Adventure, player: Player): Board {
  if (!canSew(adventure, player)) return NEW_BOARD;
  const bag = adventure.bag(player), worn = wornBy(adventure, player), pockets = room(adventure, player), last = known.get(player);
  if (last && last.bag === bag && last.worn === worn && last.pockets === pockets && last.version === BETWEEN.version) return last.board;
  const kept = last?.board ?? unpack(adventure.recall(noteOf(adventure, player))) ?? NEW_BOARD, settled = settle(kept, bag, worn, pockets);
  if (sameBoard(kept, settled)) {
    const now = { bag, worn, pockets, version: BETWEEN.version, board: kept };
    known.set(player, now);
    if (last && (last.pockets !== pockets || last.version !== BETWEEN.version)) tell(adventure, player, now);
    return kept;
  }
  return keep(adventure, player, settled, worn, pockets);
}
function keep(adventure: Adventure, player: Player, board: Board, worn: Worn, pockets: number): Board {
  const now = { bag: adventure.bag(player), worn, pockets, version: BETWEEN.version, board };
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
  const wears = next as unknown as Worn, pockets = room(adventure, player), board = settle(wanted, bag, wears, pockets);
  if (WEAR_SLOTS.some(slot => (worn[slot] ?? null) !== wears[slot])) wearAll(adventure, player, wears);
  if (sameBoard(before, board)) tell(adventure, player, { board: before, pockets }); else keep(adventure, player, board, wornBy(adventure, player), pockets);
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
  if (bag.living_thread || bag.life_pendant || board?.spaces.length || board?.pieces.some(p => isPatch(p.item))) giveNeedle(adventure, player);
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
