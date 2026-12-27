// To try the patchwork (SHOW=between), only in a page made for that: every patch in the bag, ready boards, levels, and whom to fight.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { cellsOf, coveredBy, fits, isPatch, keyOf, MOST_POCKETS, NEW_BOARD, PATCH, PIECES, pieceOf, type Board, type Placed } from '../patchwork';
import { WITH_NEEDLE } from '../teaches';
import { far } from '../numbers';
import type { Player } from '../world';
import { readyAgain } from './abilities';
import { bag } from './bag';
import { calmDown, shieldNews } from './between';
import { backAt } from './bosses/boss';
import { heal as giveHealth, healthOf, impsIn, isDown } from './combat';
import { grudgesOf, TOAD_ID } from './grudges';
import { another, CHOICES, clearingOf, FOES, leaveInPeace, meet, standing, type FoesName } from './offhands-try';
import { boardOf, freely, lay, liftPockets } from './patchwork';
import { cleanSooner } from './shield';

const PATCHES = (Object.keys(PIECES) as ItemId[]).filter(isPatch);
type Piece = readonly [item: ItemId, x: number, y: number, turn: number];
const LAID = {
  bugs: [['thorn_sword', 3, 5, 1], ['acorn_shield', 4, 3, 2], ['leather_boots', 0, 2, 3], ['lightning_pendant', 2, 3, 1], ['beehive', 2, 4, 0], ['firefly', 3, 3, 2], ['firefly', 5, 4, 1], ['queen_bee', 1, 3, 0], ['queen_bee', 4, 4, 3], ['ladybird', 3, 6, 3], ['quilted_heart', 2, 0, 0]],
  coal: [['thorn_sword', 0, 3, 3], ['acorn_shield', 2, 6, 2], ['leather_boots', 0, 5, 0], ['lightning_pendant', 3, 3, 2], ['hot_coal', 1, 1, 2], ['twin_cherry', 3, 4, 3], ['bramble_thorn', 4, 3, 2], ['quick_feather', 1, 4, 3], ['quilted_heart', 2, 4, 3], ['firefly', 0, 4, 3]],
  blocks: [['thorn_sword', 2, 2, 3], ['acorn_shield', 2, 4, 2], ['leather_boots', 3, 6, 0], ['lightning_pendant', 6, 2, 0], ['queen_bee', 3, 5, 3], ['queen_bee', 3, 3, 1], ['balm_leaf', 2, 3, 3], ['firefly', 5, 2, 2], ['bramble_thorn', 4, 1, 1], ['quick_feather', 6, 1, 1], ['quilted_heart', 4, 0, 2], ['quilted_heart', 5, 6, 2], ['ladybird', 6, 3, 3]],
  dodges: [['thorn_sword', 2, 3, 3], ['acorn_shield', 6, 1, 3], ['leather_boots', 3, 0, 3], ['lightning_pendant', 4, 5, 1], ['twin_cherry', 4, 1, 2], ['balm_leaf', 3, 2, 3], ['quick_feather', 3, 5, 0], ['bramble_thorn', 1, 3, 0], ['bramble_thorn', 4, 2, 1], ['ladybird', 5, 5, 0], ['quilted_heart', 1, 4, 0], ['firefly', 4, 4, 3]],
  behind: [['thorn_sword', 2, 1, 0], ['acorn_shield', 5, 1, 0], ['leather_boots', 4, 2, 1], ['lightning_pendant', 5, 3, 0], ['bramble_thorn', 1, 2, 0], ['bramble_thorn', 1, 1, 0], ['quick_feather', 5, 4, 3], ['twin_cherry', 3, 1, 2], ['ladybird', 5, 2, 1], ['quick_feather', 3, 2, 2], ['firefly', 3, 3, 2], ['root_knot', 1, 3, 0]],
  /** As in the game: what you wear, and the first two pockets. */
  own: [],
} as const satisfies Record<string, readonly Piece[]>;
export type WayName = keyof typeof LAID;
export const isWay = (value: unknown): value is WayName => typeof value === 'string' && Object.hasOwn(LAID, value);
/** The level that people have when they get their needle, more or less. */
export const BEGINS_AT = 4;
/** One of them as a board with pockets under its patches and no more. The others wait to be placed, as after a new level. */
export function boardOfWay(way: WayName): Board {
  const pieces = (LAID[way] as readonly Piece[]).map(([item, x, y, turn]): Placed => ({ item, x, y, turn })), under = pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf), keys = new Set(under.map(c => keyOf(...c)));
  let patch = NEW_BOARD.patch;
  for (const [x, y] of under) for (const turn of [0, 1]) if (coveredBy(PATCH, { x, y, turn }).every(c => keys.has(keyOf(...c)))) patch = { x, y, turn };
  const first = new Set(coveredBy(PATCH, patch).map(c => keyOf(...c))), board: Board = { patch, spaces: under.filter(c => !first.has(keyOf(...c))), pieces };
  return board;
}
/** Whether every piece of a board has its place, for the test. */
export const liesWell = (board: Board): boolean => board.pieces.every(p => fits({ ...board, pieces: board.pieces.filter(o => o !== p) }, p));

/** Everything to try is in the bag before anybody looks. */
export function prepareBetween(adventure: Adventure, player: Player) {
  for (const recipe of WITH_NEEDLE) adventure.learn(recipe);
  const gear = [...new Set<ItemId | null>(['needle', 'acorn_shield', 'glow_lantern', 'leather_boots', 'clover_boots', ...CHOICES.weapon, ...CHOICES.offhand, ...CHOICES.pendant])].filter(item => item !== null);
  adventure.give(player, Object.fromEntries([...gear.map(item => [item, 1]), ...PATCHES.map(item => [item, item === 'buckle' ? 1 : (['root_knot', 'beehive', 'hot_coal', 'magpie_nest'] as ItemId[]).includes(item) ? 2 : 6])]));
  adventure.remember(backAt('seamantis'), adventure.now + 1e10);
  for (const shrine of adventure.thingsOf('shrine')) if (far(shrine, clearingOf(adventure.land.map)) < 14) adventure.remove(shrine);
  // Looked at already, so that the bag opens at the patchwork.
  bag.ask!(adventure, player, { old: [...WITH_NEEDLE] });
  freely.add(adventure);
  layWay(adventure, player, 'own');
}
export function layWay(adventure: Adventure, player: Player, way: WayName) {
  if (way === 'own') {
    liftPockets(adventure, player, 1 + BEGINS_AT);
    lay(adventure, player, { ...NEW_BOARD, pieces: STARTS.map(([item, x, y, turn]) => ({ item, x, y, turn })) });
    return;
  }
  liftPockets(adventure, player, MOST_POCKETS);
  lay(adventure, player, boardOfWay(way));
}
/** What you wear at first, where the game puts it by itself. */
const STARTS: readonly Piece[] = [['thorn_sword', 2, 1, 0], ['acorn_shield', 3, 1, 0], ['lightning_pendant', 1, 2, 0], ['leather_boots', 5, 2, 0]];
/** As many pockets as someone of this level has. New ones wait to be placed. */
export function beLevel(adventure: Adventure, player: Player, level: number) {
  if (!Number.isInteger(level) || level < 1 || level >= MOST_POCKETS) return;
  liftPockets(adventure, player, 1 + level);
  lay(adventure, player, boardOf(adventure, player));
}
/** So many come one after another, because a few are beaten before a patch has done its thing twice. The Wartlock comes alone. */
const CROWD: { readonly [F in FoesName]?: number } = { imps: 30, mixed: 14 };
const crowds = new WeakMap<Adventure, { fight: FoesName; most: number; come: number; since: number }>();
/** Someone who stands beside them and takes every blow. */
const tanks = new WeakMap<Adventure, Player>();
export type Asked = { fight: FoesName | null; tank: boolean };
export const askedOf = (value: unknown): Asked | null => {
  const { fight, tank } = (value ?? {}) as Record<string, unknown>;
  return fight === null || typeof fight === 'string' && Object.hasOwn(FOES, fight) ? { fight: fight as FoesName | null, tank: tank === true } : null;
};
/** fight: null for nobody, to lay patches in peace. */
export function fightBetween(adventure: Adventure, player: Player, { fight, tank }: Asked) {
  const friend = tank ? [...adventure.players.values()].find(p => p !== player) : undefined;
  calmDown(player);
  if (friend) tanks.set(adventure, friend); else tanks.delete(adventure);
  crowds.delete(adventure);
  if (!fight) { leaveInPeace(adventure); return; }
  for (const slot of ['offhand', 'pendant'] as const) readyAgain(adventure, player, slot);
  cleanSooner(adventure, player, Infinity); shieldNews(adventure, player);
  const most = CROWD[fight];
  if (most) crowds.set(adventure, { fight, most, come: FOES[fight].length, since: adventure.now });
  meet(adventure, player, fight, () => fightBetween(adventure, player, { fight, tank }));
}
/** Call it once for each step. */
export function keepTryingBetween(adventure: Adventure, player: Player) {
  const tank = tanks.get(adventure);
  const crowd = crowds.get(adventure);
  if (crowd && !isDown(adventure, player)) {
    const kinds = FOES[crowd.fight], left = standing(adventure);
    if (crowd.come < crowd.most && left < kinds.length && another(adventure, player, kinds[crowd.come % kinds.length]!)) crowd.come++;
    else if (crowd.come >= crowd.most && !left) { crowds.delete(adventure); adventure.say(player, `All ${crowd.most} beaten in ${Math.round((adventure.now - crowd.since) / 1000)} seconds.`); }
  }
  if (!tank || !adventure.players.has(tank.id)) return;
  const grudges = grudgesOf(adventure), { health, most } = healthOf(adventure, tank);
  for (const id of [...impsIn(adventure).keys(), TOAD_ID]) grudges.add(tank, id, 60);
  if (health < most * 0.6) giveHealth(adventure, tank, most - health);
}
