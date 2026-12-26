// A draft of other rules for the patchwork, only for a page made for trying (SHOW=between): each patch lies between two pieces of gear.
// The one in front gains, and the one behind pays for it or sets it off. What a patch does there is in work() in patchwork.ts, for as long as BETWEEN is on.
// Here are the draft's patches, the moments that one piece sets off in another, and the boards and fights to try it with. A server never turns it on.
import type { Adventure, Note } from '../adventure';
import type { ItemId, WearSlot } from '../items';
import { BETWEEN, cellsOf, coveredBy, FIELD, fits, keyOf, NEW_BOARD, PATCH, PIECES, pieceOf, pocketsIn, WAYS, type Board, type Cell, type Moment, type PieceInfo, type Placed } from '../patchwork';
import { WITH_NEEDLE } from '../teaches';
import { far } from '../numbers';
import type { Player } from '../world';
import { readyAgain, sooner } from './abilities';
import { bag } from './bag';
import { backAt } from './bosses/boss';
import { buildOf, FOR_NOW, USED, used, type Build } from './build';
import { BLOCKED, heal as giveHealth, healthOf, impsIn, isDown, STRUCK, SWUNG, WEAPONS, weaponOf } from './combat';
import type { Feature } from './feature';
import { fireballSooner } from './fireball';
import { wornBy } from './gear';
import { grudgesOf, TOAD_ID } from './grudges';
import { balm, CAST } from './healing';
import { another, CLEARING, FOES, leaveInPeace, meet, standing, type FoesName } from './offhands-try';
import { lay, liftPockets } from './patchwork';
import { cleanIn, cleanSooner, GUARD } from './shield';

// ---- the draft's patches ----

/** between: the draft at all, or the patches as they are in the game. */
export interface Rules { between: boolean; prices: boolean; copies: boolean; oneHeart: boolean }
export const RULES: Rules = { between: true, prices: true, copies: true, oneHeart: true };
const AS_IS: { readonly [I in ItemId]?: PieceInfo } = { ...PIECES };
/** The patches of the draft. */
export const PATCHES = ['bramble_thorn', 'quick_feather', 'twin_cherry', 'firefly', 'queen_bee', 'balm_leaf', 'ladybird', 'quilted_heart', 'root_knot'] as const satisfies readonly ItemId[];
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]];
function drafted({ prices, copies, oneHeart }: Rules): { [I in ItemId]?: PieceInfo } {
  const charm = { cells: one, arrows: [[0, 0]], charm: true, ...(copies && { most: Infinity }) } as const satisfies PieceInfo, cherry = { ...charm, cells: two, arrows: [[1, 0]] } as const;
  const heart = AS_IS.quilted_heart!;
  return {
    bramble_thorn: { ...charm, ...(prices ? { sewn: { pull: { stronger: 0.4 }, free: { stronger: 0.15 } } } : { change: () => ({ stronger: 0.2 }) }) },
    quick_feather: { ...charm, ...(prices ? { sewn: { pull: { quicker: 0.35 }, free: { quicker: 0.12 } } } : { change: () => ({ quicker: 0.2 }) }) },
    twin_cherry: { ...cherry, ...(prices ? { sewn: { pull: { twice: true }, free: null } } : { change: () => ({ twice: true }) }) },
    firefly: { ...charm, bug: true, sewn: { moment: 'stronger' } },
    queen_bee: { ...charm, bug: true, sewn: { moment: 'sooner' } },
    balm_leaf: { ...charm, sewn: { moment: 'mends' } },
    ladybird: { ...AS_IS.ladybird!, ...(copies && { most: Infinity }) },
    root_knot: { ...AS_IS.root_knot!, ...(copies && { most: Infinity }) },
    quilted_heart: oneHeart ? { ...heart, health: 0, most: 1, sewn: { touching: 25 } } : heart,
  };
}
/** Changes the rules for the whole page, in the browser and in the world that runs in it. */
export function setRules(next: Rules) {
  Object.assign(RULES, next);
  Object.assign(PIECES, AS_IS, next.between ? drafted(next) : {});
  BETWEEN.on = next.between;
  BETWEEN.version++;
}

// ---- moments ----

/** Milliseconds, and tiles for nothing: each patch sets something off this often at most, how much sooner, and how long the strength of a spell lasts after it is thrown, so that it is there when it lands. */
export const MOMENT = { every: 4000, sooner: 2000, stronger: 1.6, lasts: 1200 } as const;
/** moment: what was just set off. lit: which slots have something waiting for their next use. shield: how long until it can stop a whole blow again. */
export type BetweenNews = { moment: { back: WearSlot; front: WearSlot; item: ItemId } } | { lit: WearSlot[] } | { shield: number; every: number };
interface Waits { /** Whose next use is stronger. blows: how many are left of a combo. until: when it ends, once used. */ stronger: Map<WearSlot, { blows: number; until: number }>; mends: Set<WearSlot>; again: Map<string, number>; told: string }
const all = new WeakMap<Player, Waits>();
const of = (player: Player): Waits => all.get(player) ?? all.set(player, { stronger: new Map(), mends: new Set(), again: new Map(), told: '' }).get(player)!;
const tell = (adventure: Adventure, player: Player, news: BetweenNews) => adventure.news('between', news as unknown as Note, player);
const shieldNews = (adventure: Adventure, player: Player) => { const { offhand } = buildOf(adventure, player).slots; if (offhand?.item === 'acorn_shield') tell(adventure, player, { shield: cleanIn(adventure, player), every: GUARD.wait / offhand.quicker }); };

function setOff(adventure: Adventure, player: Player, { gives, front }: Moment) {
  const mine = of(player), piece = buildOf(adventure, player).slots[front];
  if (!piece) return;
  if (gives === 'mends') mine.mends.add(front);
  else if (gives === 'stronger') mine.stronger.set(front, { blows: front === 'weapon' ? WEAPONS[weaponOf(wornBy(adventure, player))].moves.length : 0, until: Infinity });
  else if (front === 'boots') { const { boots } = player; if (boots) { player.charge = Math.min(boots.charges, player.charge + MOMENT.sooner / boots.recharge); adventure.news('dash', { sooner: MOMENT.sooner }, player); } }
  else if (piece.item === 'acorn_shield') { cleanSooner(adventure, player, MOMENT.sooner); shieldNews(adventure, player); }
  else if (piece.item === 'fire_pendant') fireballSooner(adventure, player, MOMENT.sooner);
  else if (front !== 'weapon') sooner(adventure, player, front, MOMENT.sooner);
}
/** What waited for this piece's next use comes true. */
function spend(adventure: Adventure, player: Player, slot: WearSlot) {
  const mine = of(player), lit = mine.stronger.get(slot);
  if (lit && slot !== 'weapon') lit.until = Math.min(lit.until, adventure.now + MOMENT.lasts);
  if (mine.mends.delete(slot)) balm(adventure, player);
}
USED.push((adventure, player, slot) => {
  if (!BETWEEN.on || isDown(adventure, player)) return;
  const mine = of(player), { moments } = buildOf(adventure, player);
  spend(adventure, player, slot);
  for (const moment of moments) {
    const key = `${moment.item}:${moment.back}:${moment.front}:${moment.from}`;
    if (moment.back !== slot || adventure.now < (mine.again.get(key) ?? 0)) continue;
    mine.again.set(key, adventure.now + MOMENT.every);
    setOff(adventure, player, moment);
    tell(adventure, player, { moment: { back: slot, front: moment.front, item: moment.item } });
  }
});
STRUCK.push((adventure, { player }) => { if (BETWEEN.on && of(player).mends.delete('weapon')) balm(adventure, player); });
SWUNG.push((adventure, { player, move }) => {
  if (!BETWEEN.on) return;
  const { stronger } = of(player), lit = stronger.get('weapon');
  if (lit && --lit.blows <= 0) stronger.delete('weapon');
  if (move === WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1) used(adventure, player, 'weapon');
});
CAST.push((adventure, player) => {
  if (!BETWEEN.on) return;
  of(player).stronger.delete('weapon');
  used(adventure, player, 'weapon');
});
BLOCKED.push((adventure, player) => { if (BETWEEN.on) { shieldNews(adventure, player); used(adventure, player, 'offhand'); } });

/** Boards as they are while something in them is stronger, so that each is made only once. */
const lits = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((_adventure, player, build) => {
  const { stronger } = of(player);
  if (!BETWEEN.on || !stronger.size) return build;
  const key = [...stronger.keys()].join(), made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const slots = { ...build.slots };
  for (const slot of stronger.keys()) if (slots[slot]) slots[slot] = { ...slots[slot], stronger: slots[slot].stronger * MOMENT.stronger };
  const lit = { ...build, slots };
  made.set(key, lit);
  return lit;
});

// ---- to try it with ----

type Piece = readonly [item: ItemId, x: number, y: number, turn: number];
const LAID = {
  blocks: [['thorn_sword', 3, 0, 2], ['acorn_shield', 1, 0, 3], ['leather_boots', 0, 2, 0], ['lightning_pendant', 3, 5, 2], ['queen_bee', 2, 1, 2], ['balm_leaf', 2, 0, 2], ['twin_cherry', 3, 3, 3], ['quilted_heart', 0, 1, 0], ['bramble_thorn', 2, 2, 0], ['quick_feather', 4, 1, 2]],
  dodges: [['thorn_sword', 6, 1, 2], ['acorn_shield', 4, 2, 3], ['leather_boots', 2, 1, 1], ['lightning_pendant', 5, 1, 0], ['twin_cherry', 3, 1, 2], ['balm_leaf', 5, 3, 2], ['quilted_heart', 3, 2, 0], ['quick_feather', 5, 2, 0], ['bramble_thorn', 6, 4, 3], ['ladybird', 5, 0, 1]],
  behind: [['thorn_sword', 1, 4, 3], ['acorn_shield', 5, 4, 1], ['leather_boots', 0, 6, 0], ['lightning_pendant', 1, 1, 0], ['bramble_thorn', 1, 5, 3], ['quick_feather', 4, 4, 2], ['twin_cherry', 1, 2, 1], ['ladybird', 0, 1, 2]],
  /** With the patches as they are in the game. */
  today: [['thorn_sword', 4, 1, 0], ['lightning_pendant', 5, 2, 2], ['firefly', 5, 3, 2], ['quick_feather', 3, 1, 0], ['twin_cherry', 2, 2, 0], ['root_knot', 5, 1, 2], ['bramble_thorn', 4, 4, 3], ['acorn_shield', 0, 0, 0], ['leather_boots', 0, 5, 0]],
} as const satisfies Record<string, readonly Piece[]>;
export type WayName = keyof typeof LAID;
export const isWay = (value: unknown): value is WayName => typeof value === 'string' && Object.hasOwn(LAID, value);
export const POCKETS = 7;
/** One of them as a board with POCKETS pockets, under its patches first and then beside the gear. Call it with the rules that it is made for. */
export function boardOfWay(way: WayName): Board {
  const pieces = LAID[way].map(([item, x, y, turn]): Placed => ({ item, x, y, turn })), under = pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf), keys = new Set(under.map(c => keyOf(...c)));
  let patch = NEW_BOARD.patch;
  for (const [x, y] of under) for (const turn of [0, 1]) if (coveredBy(PATCH, { x, y, turn }).every(c => keys.has(keyOf(...c)))) patch = { x, y, turn };
  const first = new Set(coveredBy(PATCH, patch).map(c => keyOf(...c))), board: Board = { patch, spaces: under.filter(c => !first.has(keyOf(...c))), pieces };
  const worn = new Set(pieces.filter(p => pieceOf(p.item)!.links).flatMap(cellsOf).map(c => keyOf(...c)));
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
    const beside = WAYS.filter(([dx, dy]) => x + dx >= 0 && x + dx < FIELD && worn.has(keyOf(x + dx, y + dy))).length;
    if (board.spaces.length + PATCH.length < POCKETS && beside > 0 && !pocketsIn(board).has(keyOf(x, y)) && !worn.has(keyOf(x, y))) board.spaces.push([x, y]);
  }
  return board;
}
/** Whether every piece of a board has its place, for the test. */
export const liesWell = (board: Board): boolean => board.pieces.every(p => fits({ ...board, pieces: board.pieces.filter(o => o !== p) }, p));

/** Everything to try is in the bag before anybody looks. */
export function prepareBetween(adventure: Adventure, player: Player) {
  for (const recipe of WITH_NEEDLE) adventure.learn(recipe);
  const gear: readonly ItemId[] = ['needle', 'thorn_sword', 'acorn_maul', 'bloom_staff', 'harvest_sickle', 'acorn_shield', 'glow_lantern', 'leather_boots', 'clover_boots', 'lightning_pendant', 'fire_pendant', 'life_pendant'];
  adventure.give(player, Object.fromEntries([...gear.map(item => [item, 1]), ...PATCHES.map(item => [item, item === 'root_knot' ? 2 : 6])]));
  adventure.remember(backAt('seamantis'), adventure.now + 1e10);
  for (const shrine of adventure.thingsOf('shrine')) if (far(shrine, CLEARING) < 14) adventure.remove(shrine);
  // Looked at already, so that the bag opens at the patchwork.
  bag.ask!(adventure, player, { old: [...WITH_NEEDLE] });
  setRules(RULES);
  layWay(adventure, player, 'blocks');
}
export function layWay(adventure: Adventure, player: Player, way: WayName) {
  setRules({ ...RULES, between: way !== 'today' });
  liftPockets(adventure, player, POCKETS);
  lay(adventure, player, boardOfWay(way));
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
  const mine = of(player), friend = tank ? [...adventure.players.values()].find(p => p !== player) : undefined;
  mine.stronger.clear(); mine.mends.clear(); mine.again.clear();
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
  const mine = of(player), tank = tanks.get(adventure);
  for (const [slot, lit] of mine.stronger) if (adventure.now >= lit.until) mine.stronger.delete(slot);
  const lit = [...new Set([...mine.stronger.keys(), ...mine.mends])], told = lit.join();
  if (told !== mine.told) { mine.told = told; tell(adventure, player, { lit }); }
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

export const between: Feature = { gear: true };
