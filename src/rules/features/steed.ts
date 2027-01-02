// The Spirit Mount that Ondalo sells: who has one, and where they ride. Everyone buys their own.
// The browser moves it (client/steed/ride.ts), because it goes where people can't walk, and tells where it is a few times a second. Here that is checked, and others see the rider glide there.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { far, round } from '../numbers';
import { cleanName } from '../names';
import { CORNERS, crosses, overPond, passable, stands, STEED_FAST, STEED_PRICE } from '../steed';
import { mountFrom } from '../professions';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isRiding } from './canoe';
import { QUIET, rides, type Ride } from './riding';
import { hasKnack } from './skills';
import { hasSpirit } from '../stump-spirit';
import { besideTrader } from './trader';

/** To one person: whether they have it. back: they couldn't be where they said, so they are here, and off it. riders: who rides right now, by number, to everyone. */
/** came: to whoever traveled on it, where they and it are now. */
/** name: what they call it. bought: right now, so Ondalo hands over the whistle. */
export type SteedNews = { own: boolean; name?: string; bought?: true } | { back: true } | { came: { x: number; z: number; way: number } } | { riders: readonly number[] };

/** What someone may be ahead of what is allowed, in tiles, for messages that come unevenly. */
const SLACK = 3.2;
/** How much farther someone may come down who gets off over a pond: from the middle of the largest lake to its shore. */
const LEAP = 40;
/** The rules take so many steps to where someone said that they are: a little longer than until the next message, so that nobody stops in between. Whose messages come unevenly gets more, up to `most`. */
const GLIDES = { usual: 9, most: 14, back: 0.25 };
const told = new WeakMap<Adventure, string>();
/** Whoever leaps down isn't one of them any more, so that others see them leap too. */
const ridersOf = (adventure: Adventure) => [...adventure.players.values()].filter(player => rides.has(player) && !rides.get(player)!.lands).map(player => player.id);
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

/** The way that they came since the last message: by the places where something was in between, so that a narrow gap counts that `crosses` would miss. Anything else sent there is no way at all. */
function cornersOf(by: unknown) {
  if (by === undefined) return [];
  if (!Array.isArray(by) || by.length > CORNERS) return null;
  const all: { x: number; z: number }[] = [];
  for (const at of by) { if (!Array.isArray(at) || !isPlace(at[0], at[1])) return null; all.push({ x: at[0], z: at[1] as number }); }
  return all;
}
/** Whether they can have ridden there, and no farther than `most`. */
function came(land: Adventure['land'], from: { x: number; z: number }, by: unknown, to: { x: number; z: number }, most: number, whose: object) {
  const corners = cornersOf(by); if (!corners) return false;
  const all = [...corners, to]; let was = from, long = 0;
  for (const at of all) { long += far(was, at); was = at; }
  was = from;
  return long <= most && all.every(at => { const goes = passable(land, at.x, at.z, whose) && crosses(land, was, at, whose); was = at; return goes; });
}

/** On foot from here on. A bridge and the rim of a cliff are no places to put something, so `moveTo` would take them away from there. */
const getOff = (adventure: Adventure, player: Player, x: number, z: number) => { rides.delete(player); if (stands(adventure.land, x, z, player)) adventure.carry(player, x, z, player.facing); else adventure.moveTo(player, x, z); };

/** Further than any blow pushes within a step: the way home or the door of a cave took them along. */
const TAKEN = 1.5;
/** Ends the ride of whoever is somewhere else at once or in a canoe. Otherwise the next word of their browser, which still rides at the old place, would bring them back there. Says whether it did. */
function isTaken(adventure: Adventure, player: Player, ride: Ride) {
  if (far(ride.on, player) < TAKEN && !isRiding(adventure, player)) return false;
  rides.delete(player); adventure.news('steed', { back: true } satisfies SteedNews, player);
  return true;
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
      if (ride.left <= 0 && ride.lands) { getOff(adventure, player, ride.x, ride.z); continue; }
      if (ride.left <= 0) { ride.waits++; ride.on = { x: player.x, z: player.z }; continue; }
      const share = 1 / ride.left--;
      adventure.carry(player, round(player.x + (ride.x - player.x) * share), round(player.z + (ride.z - player.z) * share), ride.way);
      ride.on = { x: player.x, z: player.z };
    }
    const riders = ridersOf(adventure), now = riders.join();
    if (now !== (told.get(adventure) ?? '')) { told.set(adventure, now); adventure.news('steed', { riders } satisfies SteedNews); }
  },
  /** { buy }: beside Ondalo, on the land that has the old spirit too, because older land never had the mount. { name }: what they call theirs from now on. { x, z, way }: they ride and are there. by: the corners that they went around on the way, as [x, z]. lands: they leap down to there, which takes them so many seconds. off: they get off there. */
  ask(adventure, player, { buy, name, x, z, way, off, lands, by }) {
    const { land } = adventure;
    if (buy === true) {
      if (!ownsSteed(adventure, player) && !isDown(adventure, player) && hasSpirit(adventure.land.map) && besideTrader(adventure, player) && adventure.take(player, STEED_PRICE)) giveSteed(adventure, player, true);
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
    const from = ride ?? player, most = SLACK + STEED_FAST * mountFrom(id => hasKnack(adventure, player, id)) * Math.min(QUIET, ride ? Math.max(0, adventure.now - ride.at) / 1000 : 0) + (ride && (off === true || lands !== undefined) && overPond(land, ride.x, ride.z) ? LEAP : 0);
    if (ride?.late && adventure.now < ride.late && far(ride, to) > most) return;
    // It comes up beside whoever stands right at a wall or a tree, but not behind that.
    // No jumping ahead, no place where it couldn't stand, and through no wall.
    if (far(from, to) > most || !passable(land, to.x, to.z, player) || !(ride ? came(land, from, by, to, most, player) : land.reaches(from, to))) {
      // Their browser moved them by itself, so it has to hear where they are. Otherwise they would jump there only at their next step.
      if (ride) getOff(adventure, player, player.x, player.z); else adventure.carry(player, player.x, player.z, player.facing);
      adventure.news('steed', { back: true } satisfies SteedNews, player);
      return;
    }
    if (off === true) { getOff(adventure, player, to.x, to.z); return; }
    if (lands !== undefined) {
      if (!ride || typeof lands !== 'number' || !(lands > 0 && lands < QUIET)) return;
      rides.set(player, { ...ride, ...to, at: adventure.now, left: Math.max(1, Math.round(lands * 1000 / STEP_MS)), waits: 0, on: { x: player.x, z: player.z }, lands: true }); return;
    }
    // It stood still until this came, so the next one may take longer.
    const takes = !ride ? GLIDES.usual : ride.waits ? Math.min(GLIDES.most, ride.takes + ride.waits) : Math.max(GLIDES.usual, ride.takes - GLIDES.back);
    rides.set(player, { ...to, way: typeof way === 'number' && Number.isFinite(way) ? round(way) : player.facing, at: adventure.now, left: Math.round(takes), takes, waits: 0, on: { x: player.x, z: player.z } });
  },
};
