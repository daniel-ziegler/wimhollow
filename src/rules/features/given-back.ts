// Whoever has an item that is no longer in the game gets back what it was made of, once for each: from their bag when they join, and from chests and the ground when the world opens.
// The old items stay in the save, and a note says how many were paid for. So going back to an older version brings them back, and nobody is paid twice.
import type { Adventure, Note } from '../adventure';
import { GONE_CROPS, GONE_IDS, GONE_ITEMS, isGone, type GoneId } from '../gone-items';
import { itemInfo, listItems, type Items } from '../items';
import type { Feature } from './feature';
import { contents } from './storage';

type Counts = Partial<Record<GoneId, number>>;
/** What is owed for these items beyond those that were paid for before. It notes them as paid. */
function owed(adventure: Adventure, whose: string, has: Counts): { needs: Items; ids: GoneId[] } {
  const key = `givenBack:${whose}`, paid = (adventure.recall(key) ?? {}) as Counts, needs: Items = {}, ids = GONE_IDS.filter(id => (has[id] ?? 0) > (paid[id] ?? 0));
  for (const id of ids) for (const [item, count] of listItems(GONE_ITEMS[id].needs)) needs[item] = (needs[item] ?? 0) + count * (has[id]! - (paid[id] ?? 0));
  if (ids.length) adventure.remember(key, { ...paid, ...Object.fromEntries(ids.map(id => [id, has[id]!])) } as Note);
  return { needs, ids };
}

/** Lays these around a spot, for anyone to take. */
const leave = (adventure: Adventure, { x, z }: { x: number; z: number }, needs: Items) => listItems(needs).forEach(([item, count], i, { length }) => { const way = i / length * Math.PI * 2; adventure.add('loot', x + Math.sin(way) * 0.3, z + Math.cos(way) * 0.3, { item, count, placed: true }); });

export const givenBack: Feature = {
  gear: true,
  open(adventure) {
    for (const planter of adventure.thingsOf('planter')) { const crop = GONE_CROPS[String(planter.state.crop)]; if (crop) adventure.change(planter, { crop }); }
    for (const chest of adventure.thingsOf('storage_chest')) {
      const { needs, ids } = owed(adventure, `chest:${chest.id}`, Object.fromEntries(GONE_IDS.map(id => [id, Number(chest.state[id]) || 0])));
      if (ids.length) adventure.change(chest, Object.fromEntries(listItems(needs).map(([item, count]) => [item, (contents(chest)[item] ?? 0) + count])));
    }
    // A table that stood somewhere lies there as what it was made of.
    for (const table of [...adventure.thingsOf('chopping_table')]) { adventure.remove(table); leave(adventure, table, GONE_ITEMS.chopping_table.needs); }
    for (const pile of [...adventure.thingsOf('loot')]) {
      const { item, count } = pile.state;
      if (!isGone(item)) continue;
      const { needs } = owed(adventure, `loot:${pile.id}`, { [item]: Number(count) || 1 });
      adventure.remove(pile);
      leave(adventure, pile, needs);
    }
  },
  joined(adventure, player) {
    const { needs, ids } = owed(adventure, adventure.key(player), adventure.goneOf(player));
    if (!ids.length) return;
    adventure.give(player, needs);
    adventure.say(player, `No longer in the game: ${ids.map(id => GONE_ITEMS[id].name).join(', ')}. You got ${listItems(needs).map(([item, count]) => `${count} ${itemInfo(item).name}`).join(', ')} for it.`);
  },
};
