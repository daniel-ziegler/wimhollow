// The Bellstilt: a bellflower on three stilts. Its only attack is a cloud of poison that it drops where it stands.
// This file has its numbers and its clouds. A cloud goes on by itself, also when the Bellstilt has walked away or is beaten.
import type { Adventure, Note } from '../adventure';
import type { Land } from '../land';
import { solidRadius, thingInfo } from '../things';
import type { Player } from '../world';
import { hurtPlayer, isDown } from './combat';
import type { Feature } from './feature';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const BELLSTILT = {
  /** 15 punches or 5 cuts. An imp has 18. */
  hp: 30,
  /** radius: how much room it takes, with its legs. target: how wide it is for weapons. */
  radius: 0.8, target: 0.8, speed: 1.7, stroll: 0.8,
  /** It comes this close before it drops a cloud, and no two clouds of its own come closer together than `again`. */
  range: 1.5, again: 4500,
  /** After a cloud it stands still for a moment, which is the time to hit it. */
  tired: 1100,
  cloud: {
    /** The circle on the ground shows this long before the poison is there. */
    warns: 1000,
    radius: 2, lasts: 5000,
    /** Whoever is in it loses half a heart, again and again. Two clouds at once hurt no more than one. */
    damage: 10, every: 800,
  },
} as const;

/** What the browser hears about clouds. `opens` and `ends` are milliseconds from now, and `opens` is below 0 once it is open. */
export type BellstiltNews =
  | { t: 'cloud'; id: number; x: number; z: number; opens: number; ends: number }
  /** It never opened, because the Bellstilt was beaten first. */
  | { t: 'stop'; id: number };

export interface Cloud { readonly id: number; readonly x: number; readonly z: number; readonly opens: number; readonly ends: number }
interface Clouds { all: Cloud[]; next: number; /** When poison may hurt each person again. */ readonly again: WeakMap<Player, number> }
const clouds = new WeakMap<Adventure, Clouds>();
function cloudsIn(adventure: Adventure): Clouds {
  let found = clouds.get(adventure);
  if (!found) clouds.set(adventure, found = { all: [], next: 1, again: new WeakMap() });
  return found;
}
const tidy = (n: number) => Math.round(n * 100) / 100;
const tell = (adventure: Adventure, news: BellstiltNews, to?: Player) => adventure.news('bellstilt', news as unknown as Note, to);
const share = (adventure: Adventure, { id, x, z, opens, ends }: Cloud, to?: Player) => tell(adventure, { t: 'cloud', id, x: tidy(x), z: tidy(z), opens: opens - adventure.now, ends: ends - adventure.now }, to);

/** The warning starts now, and the poison follows. */
export function dropCloud(adventure: Adventure, x: number, z: number): Cloud {
  const { warns, lasts } = BELLSTILT.cloud, here = cloudsIn(adventure), opens = adventure.now + warns;
  const cloud = { id: here.next++, x, z, opens, ends: opens + lasts };
  here.all.push(cloud);
  // Tall grass would hide the circle.
  for (const [dx, dz] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]] as const) adventure.clearGround(x + dx, z + dz);
  share(adventure, cloud);
  return cloud;
}
/** Call this when the Bellstilt is beaten. A cloud that is open already stays. */
export function stopCloud(adventure: Adventure, cloud: Cloud) {
  const here = cloudsIn(adventure);
  if (cloud.opens <= adventure.now || !here.all.includes(cloud)) return;
  here.all = here.all.filter(c => c !== cloud);
  tell(adventure, { t: 'stop', id: cloud.id });
}

/** How far a cloud spreads in one direction. Walls and shut doors hold it back, so that nobody is poisoned through one. */
export function spread(land: Land, from: { x: number; z: number }, way: number): number {
  const dx = Math.sin(way), dz = Math.cos(way);
  let far: number = BELLSTILT.cloud.radius;
  for (let tz = Math.floor(from.z - far); tz <= from.z + far; tz++) for (let tx = Math.floor(from.x - far); tx <= from.x + far; tx++) for (const t of land.thingsOn(tx, tz)) {
    if (thingInfo(t.kind).grid !== 'edge' || solidRadius(t) === 0) continue;
    // It runs along z when its turn is 1, and along x when it is 0.
    const alongZ = Number(t.state.turn) % 2 === 1, toward = alongZ ? dx : dz, away = (alongZ ? t.x - from.x : t.z - from.z) / toward;
    if (toward === 0 || away < 0 || away >= far) continue;
    if (Math.abs(alongZ ? from.z + dz * away - t.z : from.x + dx * away - t.x) <= 0.5 + 1e-6) far = away;
  }
  return far;
}
export const inCloud = (land: Land, cloud: { x: number; z: number }, at: { x: number; z: number }) => {
  const gap = Math.hypot(at.x - cloud.x, at.z - cloud.z);
  return gap < BELLSTILT.cloud.radius && gap <= spread(land, cloud, Math.atan2(at.x - cloud.x, at.z - cloud.z));
};

export const bellstilt: Feature = {
  joined(adventure, player) { for (const cloud of cloudsIn(adventure).all) share(adventure, cloud, player); },
  step(adventure) {
    const here = cloudsIn(adventure), { now } = adventure;
    if (!here.all.length) return;
    here.all = here.all.filter(c => c.ends > now);
    const open = here.all.filter(c => c.opens <= now);
    for (const player of open.length ? adventure.players.values() : []) {
      if (now < (here.again.get(player) ?? 0) || isDown(adventure, player) || !open.some(c => inCloud(adventure.land, c, player))) continue;
      // Someone who was hurt a moment ago is safe, so the poison gets them on the next step.
      if (hurtPlayer(adventure, player, BELLSTILT.cloud.damage, player.facing, 0)) here.again.set(player, now + BELLSTILT.cloud.every);
    }
  },
};
