// The spirit deer that the old spirit on its stump sells: who has one, and where they ride. Everyone buys their own.
// The browser moves it (client/steed/ride.ts), because it goes where people can't walk, and tells where it is a few times a second. Here that is checked, and others see the rider glide there.
import type { Adventure } from '../adventure';
import { far, round } from '../numbers';
import { crosses, passable, STEED_FAST, STEED_PRICE } from '../steed';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { besideSpirit } from './stump-spirit-stage';

/** To one person: whether they have it. back: they couldn't be where they said, so they are here, and off it. riders: who rides right now, by number, to everyone. */
export type SteedNews = { own: boolean } | { back: true } | { riders: readonly number[] };

/** What someone may be ahead of what is allowed, in tiles, for messages that come unevenly, and for how many seconds without a message they still count as riding. */
const SLACK = 3.2, QUIET = 1.6;
/** The rules take so many steps to where someone said that they are, about as long as until the next message. */
const GLIDES = 7;
interface Ride { x: number; z: number; way: number; at: number; left: number }
const rides = new WeakMap<Player, Ride>(), told = new WeakMap<Adventure, string>();
const ridersOf = (adventure: Adventure) => [...adventure.players.values()].filter(player => rides.has(player)).map(player => player.id);
const noteOf = (adventure: Adventure, player: Player) => `steed:${adventure.key(player)}`;
export const ownsSteed = (adventure: Adventure, player: Player) => adventure.recall(noteOf(adventure, player)) === true;
/** Gives it to them, also for a stage or a page for trying. */
export function giveSteed(adventure: Adventure, player: Player) { adventure.remember(noteOf(adventure, player), true); adventure.news('steed', { own: true } satisfies SteedNews, player); }

const isPlace = (land: Adventure['land'], x: unknown, z: unknown): x is number => typeof x === 'number' && typeof z === 'number' && Number.isFinite(x) && Number.isFinite(z) && x >= 0 && z >= 0 && x < land.map.size && z < land.map.size;

export const steed: Feature = {
  gear: true,
  joined(adventure, player) { rides.delete(player); adventure.news('steed', { own: ownsSteed(adventure, player) } satisfies SteedNews, player); adventure.news('steed', { riders: ridersOf(adventure) } satisfies SteedNews, player); },
  left(_, player) { rides.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const ride = rides.get(player);
      if (!ride) continue;
      if (isDown(adventure, player) || adventure.now - ride.at > QUIET * 1000) { rides.delete(player); adventure.moveTo(player, player.x, player.z); continue; }
      if (ride.left <= 0) continue;
      const share = 1 / ride.left--;
      adventure.carry(player, round(player.x + (ride.x - player.x) * share), round(player.z + (ride.z - player.z) * share), ride.way);
    }
    const riders = ridersOf(adventure), now = riders.join();
    if (now !== (told.get(adventure) ?? '')) { told.set(adventure, now); adventure.news('steed', { riders } satisfies SteedNews); }
  },
  /** { buy }: at the stump. { x, z, way }: they ride and are there. off: they get off there. */
  ask(adventure, player, { buy, x, z, way, off }) {
    const { land } = adventure;
    if (buy === true) {
      if (!ownsSteed(adventure, player) && !isDown(adventure, player) && besideSpirit(adventure, player) && adventure.take(player, STEED_PRICE)) giveSteed(adventure, player);
      return;
    }
    if (!isPlace(land, x, z) || !ownsSteed(adventure, player) || isDown(adventure, player)) return;
    const to = { x: round(x), z: round(z as number) }, ride = rides.get(player), from = ride ?? player, most = SLACK + STEED_FAST * Math.min(QUIET, ride ? (adventure.now - ride.at) / 1000 : 0);
    // It comes up beside whoever stands right at a wall or a tree, but not behind that.
    // No jumping ahead, no place where it couldn't stand, and through no wall.
    if (far(from, to) > most || !passable(land, to.x, to.z) || !(ride ? crosses(land, from, to) : land.reaches(from, to))) {
      rides.delete(player);
      if (!land.isFree(player.x, player.z)) adventure.moveTo(player, player.x, player.z);
      adventure.news('steed', { back: true } satisfies SteedNews, player);
      return;
    }
    if (off === true) { rides.delete(player); adventure.moveTo(player, to.x, to.z); return; }
    rides.set(player, { ...to, way: typeof way === 'number' && Number.isFinite(way) ? round(way) : player.facing, at: adventure.now, left: GLIDES });
  },
};
