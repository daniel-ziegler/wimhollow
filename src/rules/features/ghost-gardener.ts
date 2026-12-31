// The ghost of a farmer who picked Ghost gardener (rules/professions.ts). It harvests what they planted a while after it is ripe, puts it into the nearest chest and plants the same again. People who are quicker than the ghost still get all of it themselves. Without a chest nearby it leaves everything alone. It works only while somebody plays.
import type { Adventure, Note } from '../adventure';
import { isRipe } from '../crops';
import { listItems, type ItemId } from '../items';
import { KNACK } from '../professions';
import type { Thing } from '../things';
import { ghostPicks } from './farming';
import type { Feature } from './feature';
import { planterOf } from './garden';
import { hasKnack } from './skills';
import { putIn } from './storage';

/** To everyone: the ghost of this person has harvested here, and most of it is this. */
export interface GardenerNews { by: string; x: number; z: number; item: ItemId; many: number }
/** How long it leaves what is ripe, in milliseconds. Only the page for trying changes it (yard-try.ts). */
export const gardenerPace: { waits: number } = { waits: KNACK.farm.waits };
/** How often it looks, and so how long it takes for one plant. */
const LOOKS = 1200;
interface Seen { looked: number; /** Since when each planter is ripe. */ ripe: Map<number, number> }
const worlds = new WeakMap<Adventure, Seen>();
/** The nearest chest that it reaches from there. */
const chestNear = (adventure: Adventure, planter: Thing): Thing | null => { let best: Thing | null = null, reach: number = KNACK.farm.reach; for (const t of adventure.thingsOf('storage_chest')) { const far = Math.hypot(t.x - planter.x, t.z - planter.z); if (far <= reach) { best = t; reach = far; } } return best; };

export const ghostGardener: Feature = {
  gear: true,
  step(adventure) {
    const { now } = adventure, mine = worlds.get(adventure) ?? { looked: -Infinity, ripe: new Map<number, number>() };
    worlds.set(adventure, mine);
    if (!adventure.players.size || now - mine.looked < LOOKS) return;
    mine.looked = now;
    const busy = new Set<string>(), had = mine.ripe;
    mine.ripe = new Map();
    for (const planter of adventure.thingsOf('planter')) {
      const who = isRipe(planter) ? planterOf(planter) : null;
      if (!who) continue;
      const since = had.get(planter.id) ?? now;
      mine.ripe.set(planter.id, since);
      if (now - since < gardenerPace.waits || busy.has(who.name) || !hasKnack(adventure, who, 'ghost_gardener')) continue;
      const chest = chestNear(adventure, planter);
      if (!chest) continue;
      busy.add(who.name); mine.ripe.delete(planter.id);
      const got = listItems(ghostPicks(adventure, who, planter));
      for (const [item, many] of got) putIn(adventure, chest, item, many);
      if (got[0]) adventure.news('ghostGardener', { by: who.name, x: planter.x, z: planter.z, item: got[0][0], many: got[0][1] } satisfies GardenerNews as unknown as Note);
    }
  },
};
