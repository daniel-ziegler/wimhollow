// Who rides the Spirit Mount right now, and how a journey takes them along on it. Apart from steed.ts, which needs protocol.ts and with it every feature: one that imports that goes in a circle, and is then missing from the list of features.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import { roomNear } from '../steed';
import type { Player } from '../world';
import type { SteedNews } from './steed';

/** For how many seconds without a message someone still counts as riding. */
export const QUIET = 1.6;
/** After a journey their browser may still say for so long that they are where they left, and is believed to ride on while it draws the new place. In milliseconds. */
const LATE = 3000;
export interface Ride { x: number; z: number; way: number; at: number; left: number; /** How many steps they get for each message, and how many they have waited for the next one. */ takes: number; waits: number; /** Where they were at the last step, to notice when something else takes them away. */ on: { x: number; z: number }; /** Until when places far away are only late news from before a journey. */ late?: number; /** They have leapt off and are on the way down to there. */ lands?: boolean }
export const rides = new WeakMap<Player, Ride>();

export const isRider = (player: Player) => rides.has(player);
/** Puts someone somewhere else, such as beside a waystone. Whoever rides stays on their mount and takes it along. stone: what stands there and needs its room. */
export function bring(adventure: Adventure, player: Player, at: { x: number; z: number }, stone?: { x: number; z: number }) {
  const ride = rides.get(player);
  if (!ride) { adventure.moveTo(player, at.x, at.z); return; }
  const { x, z } = roomNear(adventure.land, at, stone), way = round(stone ? Math.atan2(x - stone.x, z - stone.z) + 0.6 : ride.way), { now } = adventure;
  rides.set(player, { x, z, way, at: now + LATE - QUIET * 1000, left: 0, takes: ride.takes, waits: 0, on: { x, z }, late: now + LATE });
  adventure.carry(player, x, z, way);
  adventure.news('steed', { came: { x, z, way } } satisfies SteedNews, player);
}
