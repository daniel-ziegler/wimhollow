// The Homeward Button, which people get from Ondalo: whoever stands still for a while goes home. Not in a fight, and a hit or a step stops it. Tobias asked for that.
import type { Adventure } from '../adventure';
import { FLOW } from '../spirit';
import type { Player } from '../world';
import { isRiding } from './canoe';
import { HURT, isDown, STRUCK } from './combat';
import type { Feature } from './feature';
import { homeAt } from './revive';

/** goes: how long it takes, which Tobias wants to be 3 seconds. The moments of how it looks are in `T` of client/view/features/homeward.ts. fight: how long after the last hit, given or taken, a fight is over. stands: how long people have to come to a stop, because their last steps arrive late. All in milliseconds. still: whoever moves farther than this many tiles after that has walked away. */
export const HOMEWARD = { goes: 3000, fight: FLOW.fight, stands: 400, still: 0.25 } as const;
/** Why it didn't go, or no longer goes. */
export type Stopped = 'fight' | 'walk' | 'ride' | 'end';
/** The first three are about someone, and everyone hears them, to see it. goes: it began. stopped: it ended early, or, only to them, it didn't begin. home: they are there. fight: whether you are in one. */
export interface HomewardNews { who?: number; goes?: true; stopped?: Stopped; home?: true; fight?: boolean }

const going = new WeakMap<Player, { until: number; x: number; z: number }>();
/** Until when each person's fight lasts. */
const fights = new WeakMap<Player, number>();
const tell = (adventure: Adventure, player: Player, news: HomewardNews) => adventure.news('homeward', { ...news }, player);
const all = (adventure: Adventure, { id: who }: Player, news: HomewardNews) => adventure.news('homeward', { who, ...news });
const has = (adventure: Adventure, player: Player) => !!adventure.bag(player).homeward_button;

function stop(adventure: Adventure, player: Player, stopped: Stopped) { if (going.delete(player)) all(adventure, player, { stopped }); }
function fighting(adventure: Adventure, player: Player) {
  const was = fights.has(player);
  fights.set(player, adventure.now + HOMEWARD.fight);
  if (!was && has(adventure, player)) tell(adventure, player, { fight: true });
  stop(adventure, player, 'fight');
}
STRUCK.push((adventure, { player }) => { fighting(adventure, player); });
HURT.push((adventure, player) => { fighting(adventure, player); });

export const homeward: Feature = {
  gear: true,
  joined(adventure, player) { going.delete(player); tell(adventure, player, { fight: fights.has(player) }); },
  left(_, player) { going.delete(player); fights.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      if ((fights.get(player) ?? Infinity) <= adventure.now) { fights.delete(player); tell(adventure, player, { fight: false }); }
      const go = going.get(player);
      if (!go) continue;
      if (isDown(adventure, player)) stop(adventure, player, 'fight');
      else if (isRiding(adventure, player)) stop(adventure, player, 'ride');
      else if (go.until - adventure.now > HOMEWARD.goes - HOMEWARD.stands) { go.x = player.x; go.z = player.z; }
      else if (Math.hypot(player.x - go.x, player.z - go.z) > HOMEWARD.still) stop(adventure, player, 'walk');
      else if (adventure.now >= go.until) {
        going.delete(player);
        const { x, z } = homeAt(adventure, player);
        adventure.moveTo(player, x, z);
        all(adventure, player, { home: true });
      }
    }
  },
  /** go: true begins, false stops. */
  ask(adventure, player, { go }) {
    if (go === false) { stop(adventure, player, 'end'); return; }
    if (go !== true || going.has(player) || !has(adventure, player) || isDown(adventure, player)) return;
    if (fights.has(player)) { tell(adventure, player, { who: player.id, stopped: 'fight', fight: true }); return; }
    if (isRiding(adventure, player)) { tell(adventure, player, { who: player.id, stopped: 'ride' }); return; }
    going.set(player, { until: adventure.now + HOMEWARD.goes, x: player.x, z: player.z });
    all(adventure, player, { goes: true });
  },
};
