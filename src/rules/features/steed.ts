// The Spirit Mount that the old spirit on its stump sells: who has one, and where they ride. Everyone buys their own.
// The browser moves it (client/steed/ride.ts), because it goes where people can't walk, and tells where it is a few times a second. Here that is checked, and others see the rider glide there.
import type { Adventure } from '../adventure';
import { far, round } from '../numbers';
import { cleanName } from '../names';
import { crosses, overPond, passable, roomNear, stands, STEED_FAST, STEED_PRICE } from '../steed';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isRiding } from './canoe';
import { besideSpirit } from './stump-spirit-stage';

/** To one person: whether they have it. back: they couldn't be where they said, so they are here, and off it. riders: who rides right now, by number, to everyone. */
/** came: to whoever traveled on it, where they and it are now. */
/** name: what they call it. bought: right now, so the old spirit hands over the whistle. */
export type SteedNews = { own: boolean; name?: string; bought?: true } | { back: true } | { came: { x: number; z: number; way: number } } | { riders: readonly number[] };

/** What someone may be ahead of what is allowed, in tiles, for messages that come unevenly, and for how many seconds without a message they still count as riding. */
const SLACK = 3.2, QUIET = 1.6;
/** How much farther someone may come down who gets off over a pond: from the middle of the largest lake to its shore. */
const LEAP = 40;
/** The rules take so many steps to where someone said that they are, about as long as until the next message. */
const GLIDES = 7;
/** After a journey their browser may still say for so long that they are where they left, and is believed to ride on while it draws the new place. In milliseconds. */
const LATE = 3000;
interface Ride { x: number; z: number; way: number; at: number; left: number; /** Where they were at the last step, to notice when something else takes them away. */ on: { x: number; z: number }; /** Until when places far away are only late news from before a journey. */ late?: number }
const rides = new WeakMap<Player, Ride>(), told = new WeakMap<Adventure, string>();
const ridersOf = (adventure: Adventure) => [...adventure.players.values()].filter(player => rides.has(player)).map(player => player.id);
const noteOf = (adventure: Adventure, player: Player) => `steed:${adventure.key(player)}`;
export const ownsSteed = (adventure: Adventure, player: Player) => adventure.recall(noteOf(adventure, player)) === true;
const nameNote = (adventure: Adventure, player: Player) => `steed-name:${adventure.key(player)}`;
function tellOwn(adventure: Adventure, player: Player, bought = false) {
  const name = adventure.recall(nameNote(adventure, player));
  adventure.news('steed', { own: ownsSteed(adventure, player), ...(typeof name === 'string' ? { name } : {}), ...(bought ? { bought } : {}) } satisfies SteedNews, player);
}
/** The whistle that calls it, also for whoever bought it before there was one. */
function giveWhistle(adventure: Adventure, player: Player) { if (!adventure.bag(player).spirit_whistle) adventure.give(player, { spirit_whistle: 1 }); }
/** Gives it to them with its whistle, also for a stage or a page for trying. */
export function giveSteed(adventure: Adventure, player: Player, bought = false) { adventure.remember(noteOf(adventure, player), true); giveWhistle(adventure, player); tellOwn(adventure, player, bought); }

/** Any place at all: the mountain lies beyond the top and left edge of the map, below 0. Whether someone can be there is for `passable`. */
const isPlace = (x: unknown, z: unknown): x is number => typeof x === 'number' && typeof z === 'number' && Number.isFinite(x) && Number.isFinite(z);

/** On foot from here on. A bridge and the rim of a cliff are no places to put something, so `moveTo` would take them away from there. */
const getOff = (adventure: Adventure, player: Player, x: number, z: number) => { rides.delete(player); if (stands(adventure.land, x, z)) adventure.carry(player, x, z, player.facing); else adventure.moveTo(player, x, z); };

/** Further than any blow pushes within a step: the way home or the door of a cave took them along. */
const TAKEN = 1.5;
/** Ends the ride of whoever is somewhere else at once or in a canoe. Otherwise the next word of their browser, which still rides at the old place, would bring them back there. Says whether it did. */
function isTaken(adventure: Adventure, player: Player, ride: Ride) {
  if (far(ride.on, player) < TAKEN && !isRiding(adventure, player)) return false;
  rides.delete(player); adventure.news('steed', { back: true } satisfies SteedNews, player);
  return true;
}
export const isRider = (player: Player) => rides.has(player);
/** Puts someone somewhere else, such as beside a waystone. Whoever rides stays on their mount and takes it along. stone: what stands there and needs its room. */
export function bring(adventure: Adventure, player: Player, at: { x: number; z: number }, stone?: { x: number; z: number }) {
  const ride = rides.get(player);
  if (!ride) { adventure.moveTo(player, at.x, at.z); return; }
  const { x, z } = roomNear(adventure.land, at, stone), way = round(stone ? Math.atan2(x - stone.x, z - stone.z) + 0.6 : ride.way), { now } = adventure;
  rides.set(player, { x, z, way, at: now + LATE - QUIET * 1000, left: 0, on: { x, z }, late: now + LATE });
  adventure.carry(player, x, z, way);
  adventure.news('steed', { came: { x, z, way } } satisfies SteedNews, player);
}

export const steed: Feature = {
  gear: true,
  joined(adventure, player) { rides.delete(player); if (ownsSteed(adventure, player)) giveWhistle(adventure, player); tellOwn(adventure, player); adventure.news('steed', { riders: ridersOf(adventure) } satisfies SteedNews, player); },
  left(_, player) { rides.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const ride = rides.get(player);
      if (!ride || isTaken(adventure, player, ride)) continue;
      if (isDown(adventure, player) || adventure.now - ride.at > QUIET * 1000) { getOff(adventure, player, player.x, player.z); continue; }
      if (ride.left <= 0) { ride.on = { x: player.x, z: player.z }; continue; }
      const share = 1 / ride.left--;
      adventure.carry(player, round(player.x + (ride.x - player.x) * share), round(player.z + (ride.z - player.z) * share), ride.way);
      ride.on = { x: player.x, z: player.z };
    }
    const riders = ridersOf(adventure), now = riders.join();
    if (now !== (told.get(adventure) ?? '')) { told.set(adventure, now); adventure.news('steed', { riders } satisfies SteedNews); }
  },
  /** { buy }: at the stump. { name }: what they call theirs from now on. { x, z, way }: they ride and are there. off: they get off there. */
  ask(adventure, player, { buy, name, x, z, way, off }) {
    const { land } = adventure;
    if (buy === true) {
      if (!ownsSteed(adventure, player) && !isDown(adventure, player) && besideSpirit(adventure, player) && adventure.take(player, STEED_PRICE)) giveSteed(adventure, player, true);
      return;
    }
    if (name !== undefined) {
      const calls = cleanName(name);
      if (calls && ownsSteed(adventure, player)) { adventure.remember(nameNote(adventure, player), calls); tellOwn(adventure, player); }
      return;
    }
    if (!isPlace(x, z) || !ownsSteed(adventure, player) || isDown(adventure, player) || isRiding(adventure, player)) return;
    // As it is, because right beside a rock a rounded place could lie in it.
    const to = { x, z: z as number }, ride = rides.get(player); if (ride && isTaken(adventure, player, ride)) return;
    const from = ride ?? player, most = SLACK + STEED_FAST * Math.min(QUIET, ride ? Math.max(0, adventure.now - ride.at) / 1000 : 0) + (ride && off === true && overPond(land, ride.x, ride.z) ? LEAP : 0);
    if (ride?.late && adventure.now < ride.late && far(ride, to) > most) return;
    // It comes up beside whoever stands right at a wall or a tree, but not behind that.
    // No jumping ahead, no place where it couldn't stand, and through no wall.
    if (far(from, to) > most || !passable(land, to.x, to.z) || !(ride ? crosses(land, from, to) : land.reaches(from, to))) {
      // Their browser moved them by itself, so it has to hear where they are. Otherwise they would jump there only at their next step.
      if (ride) getOff(adventure, player, player.x, player.z); else adventure.carry(player, player.x, player.z, player.facing);
      adventure.news('steed', { back: true } satisfies SteedNews, player);
      return;
    }
    if (off === true) { getOff(adventure, player, to.x, to.z); return; }
    rides.set(player, { ...to, way: typeof way === 'number' && Number.isFinite(way) ? round(way) : player.facing, at: adventure.now, left: GLIDES, on: { x: player.x, z: player.z } });
  },
};
