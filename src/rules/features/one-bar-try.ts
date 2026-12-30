// Pages for trying things: a bar with fewer free slots, and an inventory as it is after a few hours. Only for a world that runs in one page, a server never calls this.
import type { Adventure } from '../adventure';
import { BACKPACKS, listItems, takesSpace, wearOf, type Items } from '../items';
import { sizeBar } from '../slots';
import type { Player } from '../world';
import { barAgain } from './bag';
import { wornBy } from './gear';

/** What someone might carry after a few hours who hasn't put anything into a chest yet: a guess, nobody measured it. */
export const HOURS: Items = {
  thorn_sword: 1, harvest_sickle: 1, acorn_shield: 1, ramhorn_bow: 1,
  dewberry: 21, starberry: 14, bellsquash: 9, cloudberry: 8, glow_gem: 18, moonmorel: 6, glowcap: 16, three_berry_pie: 3, morel_skewers: 2,
  branch: 130, stone: 95, birch_wood: 24, oak_wood: 12, thistle_tuft: 34, reed: 22, soft_fur: 9, pale_silk: 14, blue_silk: 5, cloud_wool: 6, beeswax: 4, wobble_stone: 5, bark_curl: 3, amber: 7, iron_nugget: 11,
};
export interface BarAsk { bar?: unknown; load?: unknown; rows?: unknown }
let few: Items | null = null;
export function askBar(adventure: Adventure, player: Player, { bar, load, rows }: BarAsk) {
  if (bar === 5 || bar === 9) { sizeBar(bar); barAgain(adventure, player); }
  if (typeof rows === 'number' && Number.isInteger(rows) && rows >= 0 && rows <= BACKPACKS) {
    const has = adventure.bag(player).deeper_backpack ?? 0;
    if (rows > has) adventure.give(player, { deeper_backpack: rows - has }); else if (rows < has) adventure.take(player, { deeper_backpack: has - rows });
  }
  if (load === 'few' || load === 'hours') {
    const on = Object.values(wornBy(adventure, player)), now: Items = Object.fromEntries(listItems(adventure.bag(player)).filter(([item]) => takesSpace(item) && !(wearOf(item) && on.includes(item))));
    few ??= now;
    adventure.take(player, now);
    const next: Items = Object.fromEntries(listItems(load === 'hours' ? HOURS : few).filter(([item]) => !on.includes(item)));
    adventure.give(player, next);
  }
}
