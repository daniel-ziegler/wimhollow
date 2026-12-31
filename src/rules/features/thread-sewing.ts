// Using a Golden Thread: it sews itself into its owner, which takes three seconds. Whoever is hit, walks off, dashes or strikes meanwhile stops, and keeps the thread. It is only used up at the very end, in the same step that makes them stronger.
import type { Adventure } from '../adventure';
import { THREAD, threadOf, TOP_THREAD } from '../golden-thread';
import { far } from '../numbers';
import { PULL } from '../pulling';
import type { Player } from '../world';
import { freeAt, HURT, isDown } from './combat';
import type { Feature } from './feature';
import { setThreads, threadsOf, type ThreadNews } from './golden-thread';
import { letGo } from './pulling';

/** since: by the adventure's clock. free: when their last swing before that ends, so a later one shows. at: where they stand, once their last steps are in. */
interface Sewing { level: number; since: number; free: number; at: { x: number; z: number } | null }
const all = new WeakMap<Adventure, Map<Player, Sewing>>();
const sewingIn = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;
const tell = (adventure: Adventure, news: ThreadNews, to?: Player) => adventure.news('thread', news, to);

function stop(adventure: Adventure, player: Player) { if (sewingIn(adventure).delete(player)) tell(adventure, { who: player.id, stops: true }); }
HURT.push((adventure, player) => stop(adventure, player));

function sew(adventure: Adventure, player: Player, mine: Sewing) {
  const { now } = adventure, { x, z } = player;
  if (isDown(adventure, player) || player.dash || adventure.land.nets.has(player) || freeAt(adventure, player) > mine.free) { stop(adventure, player); return; }
  if (now - mine.since > PULL.late) { mine.at ??= { x, z }; if (far(mine.at, player) > PULL.slips) { stop(adventure, player); return; } }
  if (now - mine.since < THREAD.takes) return;
  // They may have put it into a chest meanwhile.
  if (mine.level !== threadsOf(adventure, player) + 1 || !adventure.take(player, { [threadOf(mine.level)]: 1 })) { stop(adventure, player); return; }
  sewingIn(adventure).delete(player);
  setThreads(adventure, player, mine.level);
  tell(adventure, { who: player.id, sewn: mine.level });
}

export const thread: Feature = {
  gear: true,
  joined(adventure, player) { if (THREAD.on) tell(adventure, { used: threadsOf(adventure, player) }, player); },
  left(adventure, player) { stop(adventure, player); },
  step(adventure) { for (const [player, mine] of [...sewingIn(adventure)]) sew(adventure, player, mine); },
  /** { sew }: begins with the thread of their next level, if they have it. Any other stays where it is. { stop }: they did something else. */
  ask(adventure, player, { sew: begins, stop: ends }) {
    if (ends === true) { stop(adventure, player); return; }
    const level = threadsOf(adventure, player) + 1;
    if (begins !== true || !THREAD.on || level > TOP_THREAD || sewingIn(adventure).has(player)) return;
    if (isDown(adventure, player) || !adventure.bag(player)[threadOf(level)]) { tell(adventure, { who: player.id, stops: true }, player); return; }
    letGo(adventure, player);
    sewingIn(adventure).set(player, { level, since: adventure.now, free: freeAt(adventure, player), at: null });
    tell(adventure, { who: player.id, sews: level });
  },
};
