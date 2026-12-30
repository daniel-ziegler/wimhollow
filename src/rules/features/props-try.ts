// A corner of a home for the page where fighting is tried (?test=feel): what people build and set down, to see how it answers a blow. Only for a world that runs in one page.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

const laid = new WeakMap<Adventure, number[]>();
/** Puts it beside someone, or takes it away again. */
export function layProps(adventure: Adventure, player: Player, there: boolean) {
  for (const id of laid.get(adventure) ?? []) { const thing = adventure.things.get(id); if (thing) adventure.remove(thing); }
  laid.delete(adventure);
  if (!there) return;
  const x = Math.floor(player.x) + 0.5, z = Math.floor(player.z) + 0.5, ids: number[] = [], add = (...thing: Parameters<Adventure['add']>) => { adventure.clearGround(thing[1], thing[2]); ids.push(adventure.add(...thing).id); };
  for (let i = -1; i <= 1; i++) add('wall', x + i, z - 1.5, { turn: 0 });
  add('lantern', x + 3.4, z - 1.6); add('storage_chest', x - 3.4, z - 0.6); add('landmark', x + 1, z + 3, { look: 'fire', turn: 0 });
  laid.set(adventure, ids);
}
