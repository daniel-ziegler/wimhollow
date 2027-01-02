// Pulling what grows out of the ground. One press of E begins it and it ends by itself. Whoever asks to stop, dashes, strikes, is hit or is moved away lets go, and the plant stays as it was. The browser keeps people where they are meanwhile, and lets them walk once it is out.
// Only one person can pull a plant at a time. It is given by the feature it belongs to (`use`), once it is out.
import type { Adventure, Note } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { isItemId } from '../items';
import { far } from '../numbers';
import { isPulling, isRooted, notePulling, PULL } from '../pulling';
import { farToUse, useWord, type Thing } from '../things';
import type { Player } from '../world';
import { freeAt, HURT, isDown } from './combat';
import type { Feature } from './feature';
import { hasRoom } from './storage';

/** on: whether plants are pulled in this world. who: takes hold of `pulls`, lets go of `drops`, or has `out` out of the ground. */
export type PullNews = { on: boolean } | { who: number; pulls: number } | { who: number; drops: number } | { who: number; out: number };

/** since: by the adventure's clock. free: when their last swing before that ends, so a later one shows. at: where they stand, once their last steps are in. */
interface Pull { thing: number; since: number; free: number; at: { x: number; z: number } | null }
const all = new WeakMap<Adventure, Map<Player, Pull>>();
const pullsIn = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;
const tell = (adventure: Adventure, news: PullNews, to?: Player) => adventure.news('pulling', news as unknown as Note, to);

/** They do something else, or were hit. The plant stays in the ground. */
export function letGo(adventure: Adventure, player: Player) {
  const mine = pullsIn(adventure).get(player);
  if (!mine) return;
  pullsIn(adventure).delete(player);
  tell(adventure, { who: player.id, drops: mine.thing });
}
HURT.push((adventure, player) => letGo(adventure, player));

function takeHold(adventure: Adventure, player: Player, thing: Thing) {
  const mine = pullsIn(adventure).get(player), { item } = thing.state;
  if (mine?.thing === thing.id) return;
  letGo(adventure, player);
  const other = [...pullsIn(adventure)].find(([, pull]) => pull.thing === thing.id)?.[0], no = () => tell(adventure, { who: player.id, drops: thing.id }, player);
  if (other) { adventure.say(player, `${other.name} is pulling this one out already.`); no(); return; }
  // Better to hear it now than once it is pulled.
  if (isDown(adventure, player) || (thing.kind === 'pickup' && isItemId(item) && !hasRoom(adventure, player, item))) { no(); return; }
  pullsIn(adventure).set(player, { thing: thing.id, since: adventure.now, free: freeAt(adventure, player), at: null });
  tell(adventure, { who: player.id, pulls: thing.id });
}

function pull(adventure: Adventure, player: Player, mine: Pull) {
  const thing = adventure.things.get(mine.thing), { now } = adventure, { x, z } = player;
  if (isDown(adventure, player) || player.dash || adventure.land.nets.has(player) || freeAt(adventure, player) > mine.free) { letGo(adventure, player); return; }
  // A friend's sickle was quicker.
  if (!thing || useWord(thing) === null) { letGo(adventure, player); adventure.say(player, 'Someone else was quicker.'); return; }
  // The time is over, so steps that are in already belong to what comes after.
  if (now - mine.since > PULL.late && now - mine.since < PULL.takes) { mine.at ??= { x, z }; if (far(mine.at, player) > PULL.slips) { letGo(adventure, player); return; } }
  if (now - mine.since < PULL.takes) return;
  if (farToUse(thing, player) > USE_REACH + USE_SLACK || !adventure.land.reaches(player, thing)) { letGo(adventure, player); return; }
  pullsIn(adventure).delete(player);
  // Before it is gone, so that everyone sees whose hands it goes to.
  tell(adventure, { who: player.id, out: thing.id });
  adventure.useNow(player, thing);
}

/** For the pages for trying things: whether plants are pulled out here, or taken at once. */
export function setPulling(adventure: Adventure, on: boolean) {
  for (const player of [...pullsIn(adventure).keys()]) letGo(adventure, player);
  notePulling(adventure, on);
  tell(adventure, { on });
}

export const pulling: Feature = {
  joined(adventure, player) { tell(adventure, { on: isPulling(adventure) }, player); },
  left(adventure, player) { letGo(adventure, player); },
  step(adventure) { for (const [player, mine] of [...pullsIn(adventure)]) pull(adventure, player, mine); },
  before(adventure, player, thing) {
    if (isPulling(adventure) && isRooted(thing)) { takeHold(adventure, player, thing); return true; }
    letGo(adventure, player);
    return false;
  },
  ask(adventure, player, { stop }) { if (stop === true) letGo(adventure, player); },
};
