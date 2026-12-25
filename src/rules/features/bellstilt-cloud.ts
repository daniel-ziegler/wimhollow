// The Bellstilt's numbers, its poison clouds and its petals. Both go on by themselves, also when the Bellstilt is beaten.
// Apart from bellstilt.ts, because the list of enemies needs this, and combat.ts needs that list.
import type { Adventure, Note } from '../adventure';
import type { Land } from '../land';
import { solidRadius, thingInfo } from '../things';
import type { Player } from '../world';
import type { Imp } from './imps';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const BELLSTILT = {
  /** 15 punches or 5 cuts. An imp has 18. */
  hp: 30,
  /** radius: how much room it takes, with its legs. target: how wide it is for weapons. */
  radius: 1, target: 0.8, speed: 1.5, stroll: 0.7,
  /** How far its middle stays from anything that stands there. Its feet never reach further than that. */
  room: 1.05,
  /** It goes for people who come this close, until they are `lose` away. */
  sight: 5, lose: 9,
  /** It comes this close before it drops a cloud, and no two clouds of its own come closer together than `again`. */
  range: 1.7, again: 10_000,
  /** Someone who hits it during the warning stops the cloud, and it tries again after this long. */
  retry: 1500,
  /** After a cloud it stands still for `tired`. Then it backs off until it is `away` from whoever it goes for. */
  tired: 800, away: 3.6,
  cloud: {
    /** The circle on the ground shows this long before the poison is there, and only `rushed` for someone closer than `near`. */
    warns: 500, rushed: 300, near: 1.5,
    /** It opens `small` and takes `grows` to reach its full radius. Walking away is much faster. `lasts` is both together. */
    small: 0.8, radius: 2, grows: 3000, lasts: 7000,
    /** Whoever is in it loses half a heart, again and again. Two clouds at once hurt no more than one. */
    damage: 10, every: 800,
  },
  petal: {
    /** One every so often at whoever it goes for, from up to `range` away. The first comes `first` after it notices them. */
    every: 1500, first: 900, range: 7,
    /** This long before each one it stands still and swells up, and picks the spot it shoots at. */
    aims: 400,
    /** It flies straight to that spot, slower than people walk, and hits whoever's middle comes this close to it. */
    speed: 3.4, flies: 8.5, hits: 0.45,
    /** Where it starts: outside the stilts. */
    from: 1.25,
  },
  /** What a petal does: `damage` in all, in `times` parts, `every` so often. Another petal starts it again and adds nothing on top. */
  poison: { damage: 30, times: 6, every: 1000 },
} as const;

/** What the browser hears about clouds. `opens` and `ends` are milliseconds from now, and `opens` is below 0 once it is open. */
export type BellstiltNews =
  | { t: 'cloud'; id: number; x: number; z: number; opens: number; ends: number }
  /** It never opened, because the Bellstilt was beaten first. */
  | { t: 'stop'; id: number }
  /** It is about to shoot a petal. */
  | { t: 'aims'; by: number }
  /** It flies this way at `BELLSTILT.petal.speed` until it is `gone`. `by` is the enemy that shot it. */
  | { t: 'petal'; id: number; by: number; x: number; z: number; dir: number }
  | { t: 'gone'; id: number; x: number; z: number; hit: boolean }
  /** Someone is poisoned for this many milliseconds more. 0: no longer. */
  | { t: 'sick'; who: number; left: number };

export interface Cloud { readonly id: number; /** Who dropped it. */ readonly by: Imp | null; readonly x: number; readonly z: number; readonly opens: number; readonly ends: number }
export interface Petal { readonly id: number; readonly by: number; x: number; z: number; readonly dir: number; left: number }
interface Clouds { all: Cloud[]; petals: Petal[]; /** Who is poisoned: how many parts are still to come, and when the next one does. */ readonly sick: Map<Player, { parts: number; at: number }>; next: number; /** When poison may hurt each person again. */ readonly again: WeakMap<Player, number> }
const clouds = new WeakMap<Adventure, Clouds>();
export function cloudsIn(adventure: Adventure): Clouds {
  let found = clouds.get(adventure);
  if (!found) clouds.set(adventure, found = { all: [], petals: [], sick: new Map(), next: 1, again: new WeakMap() });
  return found;
}
const tidy = (n: number) => Math.round(n * 100) / 100;
export const tell = (adventure: Adventure, news: BellstiltNews, to?: Player) => adventure.news('bellstilt', news as unknown as Note, to);
export const share = (adventure: Adventure, { id, x, z, opens, ends }: Cloud, to?: Player) => tell(adventure, { t: 'cloud', id, x: tidy(x), z: tidy(z), opens: opens - adventure.now, ends: ends - adventure.now }, to);

/** The warning starts now, and the poison follows. */
export function dropCloud(adventure: Adventure, x: number, z: number, by: Imp | null = null, warns: number = BELLSTILT.cloud.warns): Cloud {
  const { lasts } = BELLSTILT.cloud, here = cloudsIn(adventure), opens = adventure.now + warns;
  const cloud = { id: here.next++, by, x, z, opens, ends: opens + lasts };
  here.all.push(cloud);
  // Tall grass would hide the circle.
  for (const [dx, dz] of [[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]] as const) adventure.clearGround(x + dx, z + dz);
  share(adventure, cloud);
  return cloud;
}
/** For a Bellstilt that is hit or beaten. A cloud that is open already stays. */
export function stopCloud(adventure: Adventure, cloud: Cloud) {
  const here = cloudsIn(adventure);
  if (cloud.opens <= adventure.now || !here.all.includes(cloud)) return;
  here.all = here.all.filter(c => c !== cloud);
  tell(adventure, { t: 'stop', id: cloud.id });
}

/** It leaves from outside the stilts, straight at that spot. */
export function shootPetal(adventure: Adventure, by: Imp, at: { x: number; z: number }) {
  const here = cloudsIn(adventure), { from, flies } = BELLSTILT.petal, dir = Math.atan2(at.x - by.x, at.z - by.z);
  const petal = { id: here.next++, by: by.id, x: by.x + Math.sin(dir) * from, z: by.z + Math.cos(dir) * from, dir, left: flies };
  here.petals.push(petal);
  tell(adventure, { t: 'petal', id: petal.id, by: by.id, x: tidy(petal.x), z: tidy(petal.z), dir: Math.round(dir * 1000) / 1000 });
}

/** How far an open cloud has got, this long after it opened. */
export const reachAt = (age: number): number => { const { small, radius, grows } = BELLSTILT.cloud; return small + (radius - small) * Math.max(0, Math.min(1, age / grows)); };
/** How far a cloud can spread in one direction. Walls and shut doors hold it back, so that nobody is poisoned through one. */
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
export const inCloud = (land: Land, cloud: { x: number; z: number }, at: { x: number; z: number }, age: number) => {
  const gap = Math.hypot(at.x - cloud.x, at.z - cloud.z);
  return gap < reachAt(age) && gap <= spread(land, cloud, Math.atan2(at.x - cloud.x, at.z - cloud.z));
};
