// Chests that people keep things in, and what a thief drops. Everyone shares what is inside.
//
// For other features: contents(), putIn() and takeOut(). They save and tell everyone. If you take a chest down, call
// takeOut() first, or what is inside is lost.
import type { Adventure, Note } from '../adventure';
import { LEAVE_REACH, USE_REACH, USE_SLACK } from '../config';
import { holds, isItemId, ITEM_IDS, isSeed, itemInfo, ITEMS, listItems, outOf, toolSlotOf, type ItemId, type Items } from '../items';
import { isPatch } from '../patchwork';
import type { Land } from '../land';
import type { Thing } from '../things';
import type { Player } from '../world';
import { carried, hasPlaced, hasTaken, justFound, partWith, roomOf, slotsOf, staysInBag } from './bag';
import { chestSpot, placeFor } from './building-plan';
import { lacksForRoom, onlyInRooms } from '../rooms';
import { hasPutChest } from './first-room';
import { isDown } from './combat';
import type { WimLineId } from '../wim-lines';
import type { Feature } from './feature';
import { hides } from './gathering';
import { DEFENDED, RAID_AT, RAIDS } from './waves';
import { ruinOf } from './ruin';
import { giveSeasons, lessSeasoned, putSeasons, takeSeasons } from './seasoned';
import { isFood } from '../food';

/** What the browser hears when you press Use on a chest, or what Wim says about it. */
export type StorageNews = { open: number } | { says: WimLineId } | { /** Something had no room, or fell beside them. */ full: true } | { /** How many stayed in the chest after "Take all", for want of room. */ left: number }

/** How close you have to be to pick up what a thief dropped, in tiles. */
const PICK_UP = 0.9;
/** The same for what fell from their own full inventory. It lies a little apart, and comes back as soon as there is room. */
const OWN = 1.7;
/** How far from someone their things land, and how much room each has from others that lie there, in tiles. Within USE_REACH, so that E takes it back from where they stand. */
const NEAREST = 0.7, FARTHEST = USE_REACH - 0.1, APART = 0.75;
/** Counts treetops as this much bigger, so that no part of an item is under their leaves. */
const CROWN = 1.3;
/** Which ways to try, from where someone aims, in radians. */
const ASIDE = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.14];

/** The state holds a count for each item, like `{ branch: 3 }`. */
export function contents({ state }: Thing): Items {
  const inside: Items = {};
  for (const id of ITEM_IDS) { const count = state[id]; if (typeof count === 'number' && count > 0) inside[id] = count; }
  return inside;
}
/** How many things are inside, all kinds together. */
export const stored = (chest: Pick<Thing, 'state'>) => ITEM_IDS.reduce((sum, id) => sum + (Number(chest.state[id]) || 0), 0);
export function putIn(adventure: Adventure, chest: Thing, item: ItemId, count: number) {
  adventure.change(chest, { [item]: (contents(chest)[item] ?? 0) + count });
}
/** Takes out as many as there are, up to `most`, and says how many that was. */
export function takeOut(adventure: Adventure, chest: Thing, item: ItemId, most = Infinity): number {
  const had = contents(chest)[item] ?? 0, count = Math.min(had, most);
  if (count > 0) { takeSeasons(adventure, chest, item, count); adventure.change(chest, { [item]: had - count }); }
  return count;
}
/** The same once what was on them is with whoever took them. */
const lessIn = (adventure: Adventure, chest: Thing, item: ItemId, count: number) => adventure.change(chest, { [item]: Math.max(0, (contents(chest)[item] ?? 0) - count) });
/** How far from a workbench or a cooking station a chest may stand for people to use what is in it, in tiles. */
export const NEARBY = 7;
/** The chests that a workbench or a cooking station can use, the nearest first: those nearby with no wall or shut door between. Both sides ask it. */
export const chestsBy = (land: Land, { x, z }: { x: number; z: number }): Thing[] => { const far = (t: Thing) => Math.hypot(t.x - x, t.z - z); return [...land.ofKind('storage_chest')].filter(t => far(t) <= NEARBY && land.reaches({ x, z }, t)).sort((a, b) => far(a) - far(b) || a.id - b.id); };
/** All that lies in these together. */
export function allIn(chests: readonly Thing[]): Items {
  const all: Items = {};
  for (const chest of chests) for (const [item, count] of listItems(contents(chest))) all[item] = (all[item] ?? 0) + count;
  return all;
}
/** What someone can craft from at a workbench: what they have, and what lies in those chests. Tools only count while people have them. */
export function stockOf(bag: Readonly<Items>, chests: readonly Thing[]): Items {
  const all = { ...bag };
  for (const [item, count] of listItems(allIn(chests))) if (!toolSlotOf(item)) all[item] = (all[item] ?? 0) + count;
  return all;
}
/** Takes this out of their inventory first, and the rest from those chests, the first one first. All of it, or nothing and false. */
export function takeWith(adventure: Adventure, player: Player, needs: Readonly<Items>, chests: readonly Thing[]): boolean {
  const bag = adventure.bag(player);
  if (!holds(stockOf(bag, chests), needs)) return false;
  const own = Object.fromEntries(listItems(needs).map(([item, wanted]) => [item, Math.min(wanted, bag[item] ?? 0)]).filter(([, n]) => Number(n) > 0)) as Items;
  if (listItems(own).length && !adventure.take(player, own)) return false;
  for (const [item, wanted] of listItems(needs)) { let left = wanted - (own[item] ?? 0); for (const chest of chests) if (left > 0) left -= takeOut(adventure, chest, item, left); }
  return true;
}
/** Leaves items on the ground for whoever walks there. */
export const drop = (adventure: Adventure, x: number, z: number, item: ItemId, count: number) => adventure.add('loot', x, z, { item, count });

/**
 * Where something lands that a person drops toward a spot: that way, but only as far as nothing is between, so that it
 * never ends up behind a wall or in the water. It turns aside a little when treetops would hide it, or things lie there.
 */
function landing({ land, things }: Adventure, player: Player, x: number, z: number, least = NEAREST) {
  const dx = x - player.x, dz = z - player.z, far = Math.hypot(dx, dz), toward = far > 0.01 ? Math.atan2(dx, dz) : player.facing;
  const most = Math.min(FARTHEST, Math.max(least, far)), pieces = Math.ceil(most / 0.1);
  const lying = [...things.values()].filter(t => t.kind === 'loot' || t.kind === 'pickup');
  const trees = land.map.scenery.filter(s => !land.felled.has(s.id) && Math.hypot(s.x - player.x, s.z - player.z) < 14).map(s => ({ ...s, kind: s.kind === 'hollowtree' ? 'oak' as const : s.kind, size: s.size * CROWN }));
  let best: { x: number; z: number } | null = null, good = -1, from = 0;
  for (const aside of ASIDE) {
    for (let i = 0; i <= pieces; i++) {
      const at = most * i / pieces, spot = { x: player.x + Math.sin(toward + aside) * at, z: player.z + Math.cos(toward + aside) * at };
      if (!land.isFree(spot.x, spot.z, 0.25)) break;
      const how = (trees.some(s => hides(s, spot.x, spot.z)) ? 0 : 2) + (lying.every(t => Math.hypot(t.x - spot.x, t.z - spot.z) >= APART) ? 1 : 0) + (at >= NEAREST - 0.01 ? 0.5 : 0);
      // Along the first line that will do, it goes as far as it can.
      if (how > good || (how === good && aside === from)) { best = spot; good = how; from = aside; }
    }
    if (good === 3.5) break;
  }
  return best ?? land.nearestFree(player.x, player.z);
}
/** Puts all that someone has of an item on the ground, or up to `most`, in one pile that anyone can take. False if they have none. */
export function putDown(adventure: Adventure, player: Player, item: ItemId, x: number, z: number, most = Infinity): boolean {
  const items = outOf(adventure.bag(player), item, most);
  if (!listItems(items).length || !adventure.take(player, items)) return false;
  for (const [id, count] of listItems(items)) { const spot = landing(adventure, player, x, z); const pile = adventure.add('loot', spot.x, spot.z, { item: id, count, placed: true }); if (isFood(id)) putSeasons(adventure, pile, id, lessSeasoned(adventure, player, id)); }
  return true;
}
const isFull = (adventure: Adventure, player: Player) => adventure.news('storage', { full: true } satisfies StorageNews, player);
/** Whether at least one more of an item fits in someone's bag. If not, it tells them. */
export function hasRoom(adventure: Adventure, player: Player, item: ItemId): boolean {
  if (roomOf(adventure, player, item) > 0) return true;
  isFull(adventure, player);
  return false;
}
/** Their own pile of the same this near comes along to where they are, in tiles, so that a long fight with a full bag leaves one pile of each thing and not one wherever something fell. */
const GATHERS = 40;
/** Players that the computer plays. Nobody needs what they have no room for, so it is gone. */
export const LEAVES_NOTHING = new WeakSet<Player>();
/** Puts what didn't fit in someone's bag on the ground around them, on their own pile of the same if there is one. It goes back to them by itself once they have room, and anyone else can take it with E. */
export function leave(adventure: Adventure, player: Player, items: Items) {
  if (LEAVES_NOTHING.has(player)) return;
  const whose = adventure.key(player), gapTo = (t: Thing) => Math.hypot(t.x - player.x, t.z - player.z);
  for (const [item, more] of listItems(items)) {
    let count = more;
    const piles = [...adventure.thingsOf('loot')].filter(t => t.state.whose === whose && t.state.item === item && gapTo(t) <= GATHERS), pile = piles.find(t => gapTo(t) <= FARTHEST && adventure.land.reaches(player, t));
    for (const other of piles) if (other !== pile) { count += Number(other.state.count); adventure.remove(other); }
    if (pile) { adventure.change(pile, { count: Number(pile.state.count) + count }); continue; }
    const spot = landing(adventure, player, player.x, player.z, FARTHEST - 0.4);
    adventure.add('loot', spot.x, spot.z, { item, count, placed: true, whose });
  }
  isFull(adventure, player);
}
/** Someone takes as much of a pile as fits, and the rest stays. */
function takePile(adventure: Adventure, player: Player, pile: Thing, item: ItemId) {
  const count = Number(pile.state.count), some = Math.min(count, roomOf(adventure, player, item));
  adventure.give(player, { [item]: some });
  giveSeasons(adventure, player, pile, { [item]: some });
  if (some < count) adventure.change(pile, { count: count - some }); else adventure.remove(pile);
}
/** Everyone has their own key, and gets a new one if it is gone, so theirs stay with them. */
export const canPutDown = (item: ItemId) => !itemInfo(item).own;
/** Whether it goes into a chest. Patches are only on the Patchwork page, and people drop them there for each other. The ones in chests from before can be taken out. */
export const canStore = (item: ItemId) => canPutDown(item) && !isPatch(item);

/**
 * What goes along when someone puts everything in that the chest already has some of: the count of each item. What they
 * have in the bar to use from there, such as seeds, stays. The browser asks too, to show whether there is anything.
 */
export const matching = (chest: Pick<Thing, 'state'>, bag: Readonly<Items>, bar: readonly (ItemId | null)[], seeds = false): Items =>
  Object.fromEntries(listItems(bag).filter(([item]) => Number(chest.state[item]) > 0 && canStore(item) && (seeds || !isSeed(item)) && !(itemInfo(item).use && bar.includes(item))));

/** Wim warns each person once, as they put their first things into a chest, for as long as raiders can still come. One vague line that doesn't name them: the rest is theirs to find out. */
function warn(adventure: Adventure, player: Player, before: number) {
  const note = `storage:warned:${adventure.key(player)}`;
  if (!RAIDS.on || before >= RAID_AT || adventure.recall(note) || adventure.recall(DEFENDED) || !ruinOf(adventure.thingsOf('ruin'))) return;
  adventure.remember(note, true);
  adventure.news('storage', { says: 'chest' } satisfies StorageNews, player);
}
/** Puts these in, as far as someone has them. from: the slot of the bar that they come from. */
function store(adventure: Adventure, player: Player, chest: Thing, items: Items, from?: unknown) {
  const before = stored(chest);
  for (const [item, count] of listItems(items)) {
    const out = outOf(adventure.bag(player), item, count), some = listItems(out).reduce((sum, [, n]) => sum + n, 0);
    if (some < 1 || !canStore(item)) continue;
    partWith(adventure, player, item, some, from, () => { if (!adventure.take(player, out)) return false; for (const [id, n] of listItems(out)) { putIn(adventure, chest, id, n); if (isFood(id)) putSeasons(adventure, chest, id, lessSeasoned(adventure, player, id)); } return true; });
  }
  if (stored(chest) > before) warn(adventure, player, before);
}

/** Who heard already that a pile has no room in their inventory, by its id, until they walk off. */
const hearers = new WeakMap<Adventure, Map<number, Set<number>>>();
const toldOf = (adventure: Adventure) => { let told = hearers.get(adventure); if (!told) hearers.set(adventure, told = new Map()); return told; };
/** Which chest each person has open, by their id. Not saved: a chest is shut unless someone is at it. */
const lids = new WeakMap<Adventure, Map<number, number>>();
const lidsOf = (adventure: Adventure) => { let open = lids.get(adventure); if (!open) lids.set(adventure, open = new Map()); return open; };
const isUp = (adventure: Adventure, chest: number) => [...lidsOf(adventure).values()].includes(chest);
const isNear = (chest: Thing, player: Player) => Math.hypot(chest.x - player.x, chest.z - player.z) <= LEAVE_REACH + USE_SLACK;
/** Someone opens a chest, or leaves theirs with null. Everyone sees its lid go up with the first and down with the last. */
function hold(adventure: Adventure, player: number, chest: number | null) {
  const open = lidsOf(adventure), had = open.get(player) ?? null;
  if (had === chest) return;
  const changes = [had, chest].filter(id => id !== null), were = changes.map(id => isUp(adventure, id));
  if (chest === null) open.delete(player); else open.set(player, chest);
  changes.forEach((id, i) => {
    const thing = adventure.things.get(id);
    if (thing && isUp(adventure, id) !== were[i]) for (const each of adventure.players.values()) adventure.show(each, thing);
  });
}

export const storage: Feature = {
  // `up` only goes to the browsers and is never saved.
  seen: { storage_chest: (adventure, _player, { id, state }) => (isUp(adventure, id) ? { ...state, up: true } : state) },
  left: (adventure, player) => hold(adventure, player.id, null),
  useItem: {
    storage_chest(adventure, player, { x, z }, way = 0) {
      const lacks = lacksForRoom(adventure.land, placeFor('storage_chest', x, z));
      if (lacks) { adventure.say(player, onlyInRooms(lacks)); return; }
      const spot = chestSpot(adventure.land, adventure.players.values(), x, z);
      if (!spot) { adventure.say(player, 'There’s no room for a storage chest here.'); return; }
      if (!adventure.take(player, { storage_chest: 1 })) return;
      adventure.clearGround(spot.x, spot.z);
      adventure.add('storage_chest', spot.x, spot.z, { turn: way / 2 });
      hasPlaced(adventure, player, 'storage_chest');
      hasPutChest(adventure, player, spot);
    },
  },
  use: {
    storage_chest(adventure, player, chest) {
      hold(adventure, player.id, chest.id);
      adventure.news('storage', { open: chest.id } satisfies StorageNews as unknown as Note, player);
    },
    loot(adventure, player, pile) {
      const { item } = pile.state;
      if (!isItemId(item) || !hasRoom(adventure, player, item)) return;
      hasTaken(adventure, player);
      takePile(adventure, player, pile, item);
      justFound(adventure, player, item);
    },
  },

  step(adventure) {
    for (const [id, open] of lidsOf(adventure)) {
      const player = adventure.players.get(id), chest = adventure.things.get(open);
      if (!player || !chest || !isNear(chest, player) || isDown(adventure, player)) hold(adventure, id, null);
    }
    const told = toldOf(adventure);
    for (const id of told.keys()) if (!adventure.things.has(id)) told.delete(id);
    for (const loot of adventure.thingsOf('loot')) for (const player of adventure.players.values()) {
      const { item, placed, whose } = loot.state, own = !!placed && whose === adventure.key(player);
      if (placed && !own) continue;
      const far = Math.hypot(player.x - loot.x, player.z - loot.z);
      if (far > (own ? OWN : PICK_UP)) { if (far > OWN + 1) told.get(loot.id)?.delete(player.id); continue; }
      if (!adventure.land.reaches(player, loot)) continue;
      if (!isItemId(item)) { adventure.remove(loot); break; }
      // It lies there for whoever has room, and says once to whoever doesn't why it stays.
      if (roomOf(adventure, player, item) <= 0) {
        if (!own && !told.get(loot.id)?.has(player.id)) { told.set(loot.id, (told.get(loot.id) ?? new Set()).add(player.id)); isFull(adventure, player); }
        continue;
      }
      takePile(adventure, player, loot, item);
      break;
    }
  },

  /** { put, count, from } puts some of an item in, { match } everything that the chest has some of, { take, count, bag } takes some out, with bag: true into the bag and not into a free slot of the bar, { all } whatever fits, and { shut: true } says that they closed it. */
  ask(adventure, player, { chest: id, put, take, count, bag, from, match, all, shut }) {
    // They may have opened another one already.
    if (shut === true) { if (lidsOf(adventure).get(player.id) === id) hold(adventure, player.id, null); return; }
    const chest = typeof id === 'number' ? adventure.things.get(id) : undefined;
    if (chest?.kind !== 'storage_chest' || !isNear(chest, player) || !adventure.land.reaches(player, chest) || isDown(adventure, player)) return;
    // Its window is still open for whoever walked off and came back.
    hold(adventure, player.id, chest.id);
    if (match === true) { store(adventure, player, chest, matching(chest, carried(adventure, player), slotsOf(adventure, player).bar)); return; }
    if (all === true) {
      const fits = listItems(contents(chest)).filter(([item]) => roomOf(adventure, player, item) > 0);
      for (const [item, most] of fits) { const some = Math.min(most, roomOf(adventure, player, item)); if (some < 1) continue; adventure.give(player, { [item]: some }); giveSeasons(adventure, player, chest, { [item]: some }); lessIn(adventure, chest, item, some); }
      if (stored(chest)) adventure.news('storage', { left: stored(chest) } satisfies StorageNews, player);
      return;
    }
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return;
    if (isItemId(put)) {
      if (!canPutDown(put)) { adventure.say(player, `Everyone has their own ${ITEMS[put].name}, so yours stays with you.`); return; }
      if (!canStore(put)) { adventure.say(player, 'Patches stay in your Patchwork. You can drop one there for a friend.'); return; }
      store(adventure, player, chest, { [put]: count }, from);
    } else if (isItemId(take) && hasRoom(adventure, player, take)) {
      const out = outOf(contents(chest), take, Math.min(count, roomOf(adventure, player, take))), any = listItems(out).length > 0;
      if (any) { adventure.give(player, out); giveSeasons(adventure, player, chest, out); }
      for (const [id, n] of listItems(out)) lessIn(adventure, chest, id, n);
      if (any && bag === true) staysInBag(adventure, player, take);
    }
  },
};
