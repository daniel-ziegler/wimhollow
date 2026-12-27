// Chests that people keep things in, and what a thief drops. Everyone shares what is inside.
//
// For other features: contents(), putIn() and takeOut(). They save and tell everyone. If you take a chest down, call
// takeOut() first, or what is inside is lost.
import type { Adventure, Note } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { isItemId, ITEM_IDS, itemInfo, ITEMS, listItems, type ItemId, type Items } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { hasTaken, justFound, roomOf } from './bag';
import type { Feature } from './feature';
import { hides } from './gathering';

/** What the browser hears when you press Use on a chest. */
export interface StorageNews { open: number }

/** How close you have to be to pick up what a thief dropped, in tiles. */
const PICK_UP = 0.9;
/** How far from someone their things land, and how much room each has from others that lie there, in tiles. */
const NEAREST = 0.7, FARTHEST = 2.4, APART = 0.55;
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
  if (count > 0) adventure.change(chest, { [item]: had - count });
  return count;
}
/** Leaves items on the ground for whoever walks there. */
export const drop = (adventure: Adventure, x: number, z: number, item: ItemId, count: number) => adventure.add('loot', x, z, { item, count });

/**
 * Where something lands that a person drops toward a spot: that way, but only as far as nothing is between, so that it
 * never ends up behind a wall or in the water. It turns aside a little when treetops would hide it, or things lie there.
 */
function landing({ land, things }: Adventure, player: Player, x: number, z: number) {
  const dx = x - player.x, dz = z - player.z, far = Math.hypot(dx, dz), toward = far > 0.01 ? Math.atan2(dx, dz) : player.facing;
  const most = Math.min(FARTHEST, Math.max(NEAREST, far)), pieces = Math.ceil(most / 0.1);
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
  const count = Math.min(most, adventure.bag(player)[item] ?? 0);
  if (count < 1 || !adventure.take(player, { [item]: count })) return false;
  const spot = landing(adventure, player, x, z);
  adventure.add('loot', spot.x, spot.z, { item, count, placed: true });
  return true;
}
const FULL = 'Your bag and your bar are full. Put things in a storage chest, or drop some.';
/** Whether at least one more of an item fits in someone's bag. If not, it tells them. */
export function hasRoom(adventure: Adventure, player: Player, item: ItemId): boolean {
  if (roomOf(adventure, player, item) > 0) return true;
  adventure.say(player, FULL);
  return false;
}
/** Puts what didn't fit in someone's bag on the ground beside them, on a pile of the same that lies there already if there is one. */
export function leave(adventure: Adventure, player: Player, items: Items) {
  for (const [item, count] of listItems(items)) {
    const pile = adventure.thingsOf('loot').find(t => t.state.placed && t.state.item === item && Math.hypot(t.x - player.x, t.z - player.z) <= FARTHEST);
    if (pile) { adventure.change(pile, { count: Number(pile.state.count) + count }); continue; }
    const spot = landing(adventure, player, player.x, player.z);
    adventure.add('loot', spot.x, spot.z, { item, count, placed: true });
  }
  adventure.say(player, `Your bag is full. On the ground: ${listItems(items).map(([item, count]) => `${count} × ${ITEMS[item].name}`).join(', ')}.`);
}
/** Someone takes as much of a pile as fits, and the rest stays. */
function takePile(adventure: Adventure, player: Player, pile: Thing, item: ItemId) {
  const count = Number(pile.state.count), some = Math.min(count, roomOf(adventure, player, item));
  if (some < count) adventure.change(pile, { count: count - some }); else adventure.remove(pile);
  adventure.give(player, { [item]: some });
}
/** Everyone has their own key, and gets a new one if it is gone, so theirs stay with them. */
export const canPutDown = (item: ItemId) => !itemInfo(item).own;

export const storage: Feature = {
  use: {
    storage_chest: (adventure, player, chest) => adventure.news('storage', { open: chest.id } satisfies StorageNews as unknown as Note, player),
    loot(adventure, player, pile) {
      const { item } = pile.state;
      if (!isItemId(item) || !hasRoom(adventure, player, item)) return;
      hasTaken(adventure, player);
      takePile(adventure, player, pile, item);
      justFound(adventure, player, item);
    },
  },

  step(adventure) {
    for (const loot of adventure.thingsOf('loot')) if (!loot.state.placed) for (const player of adventure.players.values()) {
      if (Math.hypot(player.x - loot.x, player.z - loot.z) > PICK_UP) continue;
      const { item } = loot.state;
      if (!isItemId(item)) { adventure.remove(loot); break; }
      // It lies there for whoever has room.
      if (roomOf(adventure, player, item) <= 0) continue;
      takePile(adventure, player, loot, item);
      break;
    }
  },

  ask(adventure, player, { chest: id, put, take, count }) {
    const chest = typeof id === 'number' ? adventure.things.get(id) : undefined;
    if (chest?.kind !== 'storage_chest' || Math.hypot(chest.x - player.x, chest.z - player.z) > USE_REACH + USE_SLACK) return;
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) return;
    if (isItemId(put)) {
      const some = Math.min(count, adventure.bag(player)[put] ?? 0);
      if (some > 0 && adventure.take(player, { [put]: some })) putIn(adventure, chest, put, some);
    } else if (isItemId(take) && hasRoom(adventure, player, take)) {
      const some = takeOut(adventure, chest, take, Math.min(count, roomOf(adventure, player, take)));
      if (some > 0) adventure.give(player, { [take]: some });
    }
  },
};
