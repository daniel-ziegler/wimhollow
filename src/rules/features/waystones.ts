// The waystones: they stand near each boss and in each area, and whoever falls there wakes up beside them, if they have run past them before (waystones-passed.ts, `wakesAt` in revive.ts). Where they are and what they cost is in rules/waystones.ts.
// Someone knows one (`lit`) once they are near it or fight the boss beside it. Ondalo sells each person those that they know, and then a click on it on the map takes them there.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { far } from '../numbers';
import { hasWaystones, isAmongCanoes, isWaystoneId, priceOf, standsWell, stoneAt, stoneFor, waystoneOf, WAYSTONE_IDS, type WaystoneId } from '../waystones';
import { isRiding, makeWay } from './canoe';
import { isDown, keepSafe, mindsIn } from './combat';
import { inCombat } from './in-combat';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import { isMistCleared } from './mist';
import { besideStone } from './revive';
import { bring } from './riding';
import { besideTrader } from './trader';
import { clearViews, waystoneGround } from './views';
import { pass, passedBy } from './waystones-passed';

/** To one person: which they know, which they have bought, which they have run past, so that they can wake up there, and whether Ondalo has those on the mountain yet, and whether it told them how its own takes them back. `went`: they have just been taken to one. `stays`: they asked for that and can't go now. */
export type WaystoneNews = { lit: WaystoneId[]; bought: WaystoneId[]; passed: WaystoneId[]; mountain: boolean; told: boolean } | { stays: true } | Travels;
/** To everyone: who dissolves on the way to one, and who comes together again beside it. */
export interface Travels { who: number; now: 'leaves' | 'arrives'; /** About where they will stand, as they leave. */ to?: Spot }

/** In tiles: from how near people know one, from how near they have run past it, how far from a boss people are in its fight, and how far around its place one looks for room. */
const NEAR = 6, PASSES = 9, FIGHTS = 20, ROOM = 14;
/** One that stands this far from its place, in tiles, is put there again when a world opens, or as close as there is room. */
const MOVED = 1;
/** How long they take to dissolve, and to come together again, in milliseconds. They can't walk meanwhile. */
export const DISSOLVES = 1100, RETURNS = 1100;
/** Nothing hurts them so long after they arrive, in milliseconds. */
const ARRIVES = 2500;
/** People are looked at this often, in milliseconds. */
const LOOKS = 400;

type Spot = { readonly x: number; readonly z: number };
/** `all`: their page asked for every one of them, for trying things. That is never saved, so what they really bought stays as it is. */
interface Mine { lit: Set<WaystoneId>; bought: Set<WaystoneId>; all?: true }
const canGo = ({ all, bought }: Mine, id: WaystoneId) => all === true || bought.has(id);
const all = new WeakMap<Adventure, { people: Map<string, Mine>; next: number; mountain: boolean; going: Map<Player, { to: WaystoneId | Spot; at: number }> }>();
const worldOf = (adventure: Adventure) => { let of = all.get(adventure); if (!of) all.set(adventure, of = { people: new Map(), next: 0, mountain: isMistCleared(adventure), going: new Map() }); return of; };
const noteOf = (key: string) => `waystones:${key}`, toldOf = (key: string) => `waystones-told:${key}`;
function mineOf(adventure: Adventure, player: Player): Mine {
  const { people } = worldOf(adventure), key = adventure.key(player);
  let mine = people.get(key);
  if (!mine) {
    const saved = adventure.recall(noteOf(key)) as { lit?: unknown; bought?: unknown } | null | undefined, ids = (list: unknown) => new Set(Array.isArray(list) ? list.filter(isWaystoneId) : []);
    people.set(key, mine = { lit: ids(saved?.lit), bought: ids(saved?.bought) });
    for (const id of mine.lit) if (waystoneOf(id).free) mine.bought.add(id);
  }
  return mine;
}
function tell(adventure: Adventure, player: Player) {
  const mine = mineOf(adventure, player);
  adventure.news('waystones', { lit: [...mine.lit], bought: WAYSTONE_IDS.filter(id => canGo(mine, id)), passed: [...passedBy(adventure, player)], mountain: worldOf(adventure).mountain, told: adventure.recall(toldOf(adventure.key(player))) === true } satisfies WaystoneNews, player);
}
function save(adventure: Adventure, player: Player, id: WaystoneId) {
  const { lit, bought } = mineOf(adventure, player);
  adventure.remember(noteOf(adventure.key(player)), { lit: [...lit], bought: [...bought] });
  for (const stone of adventure.thingsOf('waystone')) if (stone.state.stone === id) adventure.show(player, stone);
  tell(adventure, player);
}
function light(adventure: Adventure, player: Player, id: WaystoneId): boolean {
  const { lit, bought } = mineOf(adventure, player);
  if (lit.has(id)) return false;
  lit.add(id);
  if (waystoneOf(id).free) bought.add(id);
  save(adventure, player, id);
  return true;
}

/** Everyone on the team can go to all of them from the start, which Becca asked for. The page asks (client/ui/features/waystones.ts), and worlds of strangers, without test tools, say no. */
function openAll(adventure: Adventure, player: Player) {
  const mine = mineOf(adventure, player);
  if (!adventure.testing || mine.all || !hasWaystones(adventure.land.map)) return;
  mine.all = true;
  for (const stone of adventure.thingsOf('waystone')) adventure.show(player, stone);
  tell(adventure, player);
}
/** The nearest spot with room for one, on dry ground and off the way of canoes. People may have built something where it should be. */
function roomFor(adventure: Adventure, { x, z }: { x: number; z: number }) {
  const { land } = adventure, big = [...adventure.things.values()].filter(t => t.kind !== 'pickup' && t.kind !== 'bramble' && far(t, { x, z }) < ROOM + 3);
  for (let r = 0; r < ROOM; r += 1) for (let i = 0, n = Math.max(1, Math.round(r * 5)); i < n; i++) {
    const at = { x: x + Math.round(Math.sin(i / n * Math.PI * 2) * r), z: z + Math.round(Math.cos(i / n * Math.PI * 2) * r) };
    if (land.isFree(at.x, at.z, 1.2) && standsWell(land.map, at) && !big.some(t => far(t, at) < 2.5 && !(t.kind === 'canoe' && isAmongCanoes(land.map, at)))) return at;
  }
  return null;
}
function buy(adventure: Adventure, player: Player, id: WaystoneId) {
  const mine = mineOf(adventure, player), { bought, lit } = mine;
  if (canGo(mine, id) || !lit.has(id) || waystoneOf(id).free || !hasWaystones(adventure.land.map) || !besideTrader(adventure, player) || (waystoneOf(id).mountain && !worldOf(adventure).mountain)) return;
  if (!adventure.take(player, priceOf(id))) return;
  bought.add(id);
  save(adventure, player, id);
}
/** Someone gives them one, such as the old spirit or the Mender the one beside them: from then on they can go there, without paying. */
export function power(adventure: Adventure, player: Player, id: WaystoneId) {
  const { bought, lit } = mineOf(adventure, player);
  if (bought.has(id) || !hasWaystones(adventure.land.map)) return;
  bought.add(id); lit.add(id);
  save(adventure, player, id);
}
const placeOf = (adventure: Adventure, id: WaystoneId) => adventure.thingsOf('waystone').find(t => t.state.stone === id);
function go(adventure: Adventure, player: Player, id: WaystoneId) { if (placeOf(adventure, id) && canGo(mineOf(adventure, player), id)) takeTo(adventure, player, id); }
/** They dissolve here and come together again there, unless they fight, sit in a canoe or lie down. Whoever rides takes their mount along. Says whether they are on their way. */
export function takeTo(adventure: Adventure, player: Player, to: WaystoneId | Spot): boolean {
  const { going } = worldOf(adventure);
  if (going.has(player) || isDown(adventure, player)) return false;
  if (isRiding(adventure, player) || inCombat(adventure, player)) {
    adventure.news('waystones', { stays: true } satisfies WaystoneNews, player);
    adventure.say(player, isRiding(adventure, player) ? 'Not while you are in the canoe.' : 'Not in the middle of a fight.');
    return false;
  }
  going.set(player, { to, at: adventure.now + DISSOLVES });
  keepSafe(adventure, player, DISSOLVES + ARRIVES);
  const goal = typeof to === 'string' ? placeOf(adventure, to) : to;
  adventure.news('waystones', { who: player.id, now: 'leaves', ...(goal && { to: { x: goal.x, z: goal.z } }) } satisfies WaystoneNews);
  return true;
}
function arrive(adventure: Adventure, player: Player, to: WaystoneId | Spot) {
  const stone = typeof to === 'string' ? placeOf(adventure, to) : undefined, spot = typeof to === 'string' ? null : to;
  if ((stone || spot) && !isDown(adventure, player) && !isRiding(adventure, player)) {
    const at = stone ? besideStone(adventure, player, stone) : adventure.land.nearestFree(spot!.x, spot!.z);
    bring(adventure, player, at, stone);
    keepSafe(adventure, player, ARRIVES);
  }
  adventure.news('waystones', { who: player.id, now: 'arrives' } satisfies WaystoneNews);
}

export const waystones: Feature = {
  gear: true,
  open(adventure) {
    const has = hasWaystones(adventure.land.map), there = new Set<unknown>();
    for (const old of adventure.thingsOf('waystone')) {
      const { stone } = old.state;
      if (has && isWaystoneId(stone) && !there.has(stone) && far(old, stoneAt(adventure.land.map, stone)) < MOVED && standsWell(adventure.land.map, old)) there.add(stone); else adventure.remove(old);
    }
    if (!has) return;
    for (const id of WAYSTONE_IDS) {
      const at = there.has(id) ? null : roomFor(adventure, stoneAt(adventure.land.map, id));
      if (!at) continue;
      for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) adventure.clearGround(at.x + dx, at.z + dz);
      adventure.add('waystone', at.x, at.z, { stone: id });
      if (waystoneOf(id).amongCanoes) makeWay(adventure, at);
    }
    clearViews(adventure, waystoneGround(adventure));
  },
  joined(adventure, player) { if (hasWaystones(adventure.land.map)) tell(adventure, player); },
  left(adventure, player) { worldOf(adventure).going.delete(player); worldOf(adventure).people.delete(adventure.key(player)); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure;
    for (const [player, { to, at }] of world.going) if (now >= at) { world.going.delete(player); arrive(adventure, player, to); }
    if (now < world.next || !hasWaystones(adventure.land.map)) return;
    world.next = now + LOOKS;
    if (!world.mountain && isMistCleared(adventure)) { world.mountain = true; for (const player of adventure.players.values()) tell(adventure, player); }
    const stones = adventure.thingsOf('waystone'), minds = mindsIn(adventure);
    for (const player of adventure.players.values()) {
      if (isDown(adventure, player)) continue;
      for (const stone of stones) if (far(stone, player) < NEAR && isWaystoneId(stone.state.stone)) light(adventure, player, stone.state.stone);
      for (const stone of stones) if (far(stone, player) < PASSES && isWaystoneId(stone.state.stone) && pass(adventure, player, stone.state.stone)) tell(adventure, player);
      if (besideTrader(adventure, player)) light(adventure, player, 'beach');
      const boss = minds.find(b => far(b, player) < FIGHTS), stone = boss && stoneFor(adventure.land, boss)?.state.stone;
      if (isWaystoneId(stone) && light(adventure, player, stone) && !isOnOwn(adventure, player)) adventure.say(player, passedBy(adventure, player).has(stone) ? 'There is a waystone nearby. If you fall, you wake up there.' : 'There is a waystone nearby. Run past it, and you wake up there if you fall.');
    }
  },
  seen: { waystone: (adventure, player, { state }) => (isWaystoneId(state.stone) && (waystoneOf(state.stone).free || canGo(mineOf(adventure, player), state.stone)) ? { ...state, powered: true } : state) },
  /** { buy } from Ondalo, or { go } with a click on the map. { told } once Ondalo has said how its own works. { all } is for trying things. */
  ask(adventure, player, { buy: wants, go: to, all: every, told }) {
    if (told === true) { if (hasWaystones(adventure.land.map) && adventure.recall(toldOf(adventure.key(player))) !== true) { adventure.remember(toldOf(adventure.key(player)), true); tell(adventure, player); } return; }
    if (every === true) openAll(adventure, player); else if (isWaystoneId(wants)) buy(adventure, player, wants); else if (isWaystoneId(to)) go(adventure, player, to);
  },
};
