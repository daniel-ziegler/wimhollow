// Chests that people keep things in, and what a thief drops. Everyone shares what is inside.
//
// For other features: contents(), putIn() and takeOut(). They save and tell everyone. If you take a chest down, call
// takeOut() first, or what is inside is lost.
import type { Adventure, Note } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { isItemId, ITEM_IDS, ITEMS, type ItemId, type Items } from '../items';
import type { Thing } from '../things';
import type { Feature } from './feature';

/** What the browser hears when you press Use on a chest. */
export interface StorageNews { open: number }

/** How close you have to be to pick up what lies there, in tiles. */
const PICK_UP = 0.9;

/** The state holds a count for each item, like `{ branch: 3 }`. */
export function contents({ state }: Thing): Items {
  const inside: Items = {};
  for (const id of ITEM_IDS) { const count = state[id]; if (typeof count === 'number' && count > 0) inside[id] = count; }
  return inside;
}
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

export const storage: Feature = {
  use: { storage_chest: (adventure, player, chest) => adventure.news('storage', { open: chest.id } satisfies StorageNews as unknown as Note, player) },

  step(adventure) {
    for (const loot of adventure.thingsOf('loot')) for (const player of adventure.players.values()) {
      if (Math.hypot(player.x - loot.x, player.z - loot.z) > PICK_UP) continue;
      const { item, count } = loot.state;
      adventure.remove(loot);
      if (isItemId(item)) { adventure.give(player, { [item]: Number(count) }); adventure.say(player, `You got ${count} × ${ITEMS[item].name}.`); }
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
    } else if (isItemId(take)) {
      const some = takeOut(adventure, chest, take, count);
      if (some > 0) adventure.give(player, { [take]: some });
    }
  },
};
