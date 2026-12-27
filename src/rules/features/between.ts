// A draft of other rules for the patchwork, only for a page made for trying (SHOW=between): each patch lies between two pieces of gear.
// The one in front gains, and the one behind pays for it or sets it off. A few hurt what lies beside them instead, or help everything in an area. What a patch does there is in work() in patchwork.ts, for as long as BETWEEN is on.
// Here are the draft's patches, the moments that one piece sets off in another, and the boards and fights to try it with. A server never turns it on.
import type { Adventure, Note } from '../adventure';
import { itemInfo, ITEMS, type ItemId, type WearSlot } from '../items';
import { BETWEEN, cellsOf, coveredBy, fits, keyOf, MOST_POCKETS, NEW_BOARD, PATCH, PIECES, pieceOf, type Board, type Cell, type Moment, type PieceInfo, type Placed } from '../patchwork';
import { WITH_NEEDLE } from '../teaches';
import { far } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, readyAgain, sooner } from './abilities';
import { bag } from './bag';
import { backAt } from './bosses/boss';
import { buildOf, FOR_NOW, USED, used, type Build } from './build';
import { BLOCKED, heal as giveHealth, healthOf, impsIn, isDown, STRUCK, SWUNG, WEAPONS, weaponOf } from './combat';
import type { Feature } from './feature';
import { FIREBALL, fireballSooner } from './fireball';
import { wornBy } from './gear';
import { grudgesOf, TOAD_ID } from './grudges';
import { balm, CAST } from './healing';
import { another, CHOICES, clearingOf, FOES, leaveInPeace, meet, standing, type FoesName } from './offhands-try';
import { boardOf, lay, liftPockets } from './patchwork';
import { cleanIn, cleanSooner, GUARD } from './shield';

// ---- the draft's patches ----

/** between: the draft at all, or the patches as they are in the game. */
export interface Rules { between: boolean; prices: boolean; copies: boolean; /** Hearts give less the closer they lie together. */ hearts: boolean }
export const RULES: Rules = { between: true, prices: true, copies: true, hearts: true };
const AS_IS: { readonly [I in ItemId]?: PieceInfo } = { ...PIECES };
/** The patches of the draft. */
export const PATCHES = ['bramble_thorn', 'quick_feather', 'twin_cherry', 'firefly', 'queen_bee', 'balm_leaf', 'ladybird', 'quilted_heart', 'root_knot', 'beeswax', 'waking_coal'] as const satisfies readonly ItemId[];
/** Patches that work in the draft as they do in the game. The Raindrop, Twine and Forked Twig aren't there, because they can't pass on the draft's patches. */
export const AS_BEFORE = ['shy_snail', 'puffcap', 'grumpy_stone', 'magpie_nest', 'acorn_rattle', 'bluebell', 'buckle'] as const satisfies readonly ItemId[];
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]], corner: readonly Cell[] = [[0, 0], [1, 0], [0, 1]];
/** Materials that stand in for new patches, so that the draft saves no new ids, and what they are called here. */
const CALLED: { readonly [I in ItemId]?: string } = { beeswax: 'Beehive' };
const USUAL = Object.fromEntries(Object.keys(CALLED).map(id => [id, ITEMS[id as ItemId].name]));
function drafted({ prices, copies, hearts }: Rules): { [I in ItemId]?: PieceInfo } {
  const charm = { cells: one, arrows: [[0, 0]], charm: true, ...(copies && { most: Infinity }) } as const satisfies PieceInfo, cherry = { ...charm, cells: two, arrows: [[1, 0]] } as const;
  const heart = AS_IS.quilted_heart!;
  return {
    ...(copies && Object.fromEntries(AS_BEFORE.filter(item => item !== 'buckle').map(item => [item, { ...AS_IS[item]!, most: Infinity }]))),
    bramble_thorn: { ...charm, ...(prices ? { sewn: { push: { stronger: 0.4 } } } : { change: () => ({ stronger: 0.2 }) }) },
    quick_feather: { ...charm, ...(prices ? { sewn: { pull: { quicker: 0.35 }, free: { quicker: 0.12 } } } : { change: () => ({ quicker: 0.2 }) }) },
    twin_cherry: { ...cherry, ...(prices ? { sewn: { pull: { twice: true }, free: null } } : { change: () => ({ twice: true }) }) },
    firefly: { ...charm, bug: true, sewn: { moment: 'stronger' } },
    queen_bee: { ...charm, bug: true, sewn: { moment: 'sooner' } },
    balm_leaf: { ...charm, sewn: { moment: 'mends' } },
    ladybird: { ...AS_IS.ladybird!, ...(copies && { most: Infinity }) },
    root_knot: { ...AS_IS.root_knot!, ...(copies && { most: Infinity }) },
    quilted_heart: hearts ? { ...heart, health: 0, most: Infinity, sewn: { spread: 30, near: 10, least: 5 } } : heart,
    beeswax: { cells: corner, arrows: [], sewn: { area: 'bugs' }, ...(copies && { most: Infinity }) },
    waking_coal: { cells: corner, arrows: [], charm: true, sewn: { area: 'gear', change: { stronger: 0.3 }, smothers: prices }, ...(copies && { most: Infinity }) },
  };
}
/** Changes the rules for the whole page, in the browser and in the world that runs in it. */
export function setRules(next: Rules) {
  Object.assign(RULES, next);
  for (const id of PATCHES) delete (PIECES as { [I in ItemId]?: PieceInfo })[id];
  Object.assign(PIECES, AS_IS, next.between ? drafted(next) : {});
  for (const [id, name] of Object.entries(next.between ? CALLED : USUAL)) (ITEMS[id as ItemId] as { name: string }).name = name;
  BETWEEN.on = next.between;
  BETWEEN.version++;
}

// ---- moments ----

/** Milliseconds, and tiles for nothing: each patch sets something off this often at most, how much sooner, and how long the strength of a spell lasts after it is thrown, so that it is there when it lands. */
export const MOMENT = { every: 4000, sooner: 1000, stronger: 1.6, lasts: 1200 } as const;
/** moment: what was just set off. lit: which slots have something waiting for their next use. shield: how long until it can stop a whole blow again. */
export type BetweenNews = { moment: { back: WearSlot; front: WearSlot; item: ItemId } } | { lit: WearSlot[] } | { shield: number; every: number };
interface Waits { /** Whose next use is stronger. blows: how many are left of a combo. until: when it ends, once used. */ stronger: Map<WearSlot, { blows: number; until: number; much: number }>; mends: Set<WearSlot>; again: Map<string, number>; /** How much sooner each piece's next use is already. */ saved: Map<WearSlot, number>; told: string }
const all = new WeakMap<Player, Waits>();
const of = (player: Player): Waits => all.get(player) ?? all.set(player, { stronger: new Map(), mends: new Set(), again: new Map(), saved: new Map(), told: '' }).get(player)!;
const tell = (adventure: Adventure, player: Player, news: BetweenNews) => adventure.news('between', news as unknown as Note, player);
const shieldNews = (adventure: Adventure, player: Player) => { const { offhand } = buildOf(adventure, player).slots; if (offhand?.item === 'acorn_shield') tell(adventure, player, { shield: cleanIn(adventure, player), every: GUARD.wait / offhand.quicker }); };

/** How long a piece waits between two uses by itself. */
export const aloneWait = (item: ItemId): number | undefined => itemInfo(item).dash?.recharge ?? (item === 'acorn_shield' ? GUARD.wait : item === 'fire_pendant' ? FIREBALL.every : ABILITIES[item]?.wait);
/** The same, and with its board. Null for a main hand. */
function waitOf(player: Player, slot: WearSlot, { item, quicker }: { item: ItemId; quicker: number }): { alone: number; now: number } | null {
  const alone = aloneWait(item);
  return alone && slot !== 'weapon' ? { alone, now: slot === 'boots' ? player.boots?.recharge ?? alone : alone / quicker } : null;
}
/** How much sooner it may still get. Everything together never leaves less than half of what a piece waits by itself, so patches can't run away. */
function soonerBy(mine: Waits, wait: { alone: number; now: number } | null, slot: WearSlot, ms: number): number {
  const saved = mine.saved.get(slot) ?? 0, more = wait ? Math.max(0, Math.min(ms, wait.now - wait.alone / 2 - saved)) : 0;
  mine.saved.set(slot, saved + more);
  return more;
}
function setOff(adventure: Adventure, player: Player, { gives, front, much }: Moment) {
  const mine = of(player), piece = buildOf(adventure, player).slots[front];
  if (!piece) return;
  if (gives === 'mends') { mine.mends.add(front); return; }
  if (gives === 'stronger') { mine.stronger.set(front, { much: Math.max(much, mine.stronger.get(front)?.much ?? 0), blows: front === 'weapon' ? WEAPONS[weaponOf(wornBy(adventure, player))].moves.length : 0, until: Infinity }); return; }
  const ms = soonerBy(mine, waitOf(player, front, piece), front, MOMENT.sooner * much);
  if (!ms) return;
  if (front === 'boots') { const { boots } = player; if (boots) { player.charge = Math.min(boots.charges, player.charge + ms / boots.recharge); adventure.news('dash', { sooner: ms }, player); } }
  else if (piece.item === 'acorn_shield') { cleanSooner(adventure, player, ms); shieldNews(adventure, player); }
  else if (piece.item === 'fire_pendant') fireballSooner(adventure, player, ms);
  else if (front !== 'weapon') sooner(adventure, player, front, ms);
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
  mine.saved.delete(slot);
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
  const key = [...stronger].map(([slot, { much }]) => slot + much).join(), made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const slots = { ...build.slots };
  for (const [slot, { much }] of stronger) if (slots[slot]) slots[slot] = { ...slots[slot], stronger: slots[slot].stronger * (1 + (MOMENT.stronger - 1) * much) };
  const lit = { ...build, slots };
  made.set(key, lit);
  return lit;
});

// ---- to try it with ----

type Piece = readonly [item: ItemId, x: number, y: number, turn: number];
const LAID = {
  bugs: [['thorn_sword', 3, 5, 1], ['acorn_shield', 4, 3, 2], ['leather_boots', 0, 2, 3], ['lightning_pendant', 2, 3, 1], ['beeswax', 2, 4, 0], ['firefly', 3, 3, 2], ['firefly', 5, 4, 1], ['queen_bee', 1, 3, 0], ['queen_bee', 4, 4, 3], ['ladybird', 3, 6, 3], ['quilted_heart', 2, 0, 0]],
  coal: [['thorn_sword', 0, 3, 3], ['acorn_shield', 2, 6, 2], ['leather_boots', 0, 5, 0], ['lightning_pendant', 3, 3, 2], ['waking_coal', 1, 1, 2], ['twin_cherry', 3, 4, 3], ['bramble_thorn', 4, 3, 2], ['quick_feather', 1, 4, 3], ['quilted_heart', 2, 4, 3], ['firefly', 0, 4, 3]],
  blocks: [['thorn_sword', 2, 2, 3], ['acorn_shield', 2, 4, 2], ['leather_boots', 3, 6, 0], ['lightning_pendant', 6, 2, 0], ['queen_bee', 3, 5, 3], ['queen_bee', 3, 3, 1], ['balm_leaf', 2, 3, 3], ['firefly', 5, 2, 2], ['bramble_thorn', 4, 1, 1], ['quick_feather', 6, 1, 1], ['quilted_heart', 4, 0, 2], ['quilted_heart', 5, 6, 2], ['ladybird', 6, 3, 3]],
  dodges: [['thorn_sword', 2, 3, 3], ['acorn_shield', 6, 1, 3], ['leather_boots', 3, 0, 3], ['lightning_pendant', 4, 5, 1], ['twin_cherry', 4, 1, 2], ['balm_leaf', 3, 2, 3], ['quick_feather', 3, 5, 0], ['bramble_thorn', 1, 3, 0], ['bramble_thorn', 4, 2, 1], ['ladybird', 5, 5, 0], ['quilted_heart', 1, 4, 0], ['firefly', 4, 4, 3]],
  behind: [['thorn_sword', 2, 1, 0], ['acorn_shield', 5, 1, 0], ['leather_boots', 4, 2, 1], ['lightning_pendant', 5, 3, 0], ['bramble_thorn', 1, 2, 0], ['bramble_thorn', 1, 1, 0], ['quick_feather', 5, 4, 3], ['twin_cherry', 3, 1, 2], ['ladybird', 5, 2, 1], ['quick_feather', 3, 2, 2], ['firefly', 3, 3, 2], ['root_knot', 1, 3, 0]],
  /** As in the game: what you wear, and the first two pockets. */
  own: [],
  /** With the patches as they are in the game. */
  today: [['thorn_sword', 4, 1, 0], ['lightning_pendant', 5, 2, 2], ['firefly', 5, 3, 2], ['quick_feather', 3, 1, 0], ['twin_cherry', 2, 2, 0], ['root_knot', 5, 1, 2], ['bramble_thorn', 4, 4, 3], ['acorn_shield', 0, 0, 0], ['leather_boots', 0, 5, 0]],
} as const satisfies Record<string, readonly Piece[]>;
export type WayName = keyof typeof LAID;
export const isWay = (value: unknown): value is WayName => typeof value === 'string' && Object.hasOwn(LAID, value);
/** The level that people have when they get their needle, more or less. */
export const BEGINS_AT = 4;
/** One of them as a board with pockets under its patches and no more. The others wait to be placed, as after a new level. Call it with the rules that it is made for. */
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
  adventure.give(player, Object.fromEntries([...gear.map(item => [item, 1]), ...[...PATCHES, ...AS_BEFORE].map(item => [item, item === 'buckle' ? 1 : (['root_knot', 'beeswax', 'waking_coal', 'magpie_nest'] as ItemId[]).includes(item) ? 2 : 6])]));
  adventure.remember(backAt('seamantis'), adventure.now + 1e10);
  for (const shrine of adventure.thingsOf('shrine')) if (far(shrine, clearingOf(adventure.land.map)) < 14) adventure.remove(shrine);
  // Looked at already, so that the bag opens at the patchwork.
  bag.ask!(adventure, player, { old: [...WITH_NEEDLE] });
  setRules(RULES);
  layWay(adventure, player, 'own');
}
export function layWay(adventure: Adventure, player: Player, way: WayName) {
  setRules({ ...RULES, between: way !== 'today' });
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
  const mine = of(player), friend = tank ? [...adventure.players.values()].find(p => p !== player) : undefined;
  mine.stronger.clear(); mine.mends.clear(); mine.again.clear(); mine.saved.clear();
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
