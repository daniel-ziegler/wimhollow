// The Bellstilt's numbers, its poison clouds and its petals. Both go on by themselves, also when the Bellstilt is beaten.
// Apart from bellstilt.ts, because the list of enemies needs this, and combat.ts needs that list.
import { meets } from '../wall-forms';
import type { Adventure, Note } from '../adventure';
import type { Land } from '../land';
import { solidRadius, thingInfo } from '../things';
import type { Player } from '../world';
import type { Imp } from './imps';
import { round as tidy } from '../numbers';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const BELLSTILT = {
  /** 15 punches or 5 cuts. An imp has 18. */
  hp: 30,
  /** radius: how much room it takes, with its legs. target: how wide it is for weapons. */
  radius: 1, target: 0.8, speed: 1.5, stroll: 0.7,
  /** How far its middle stays from anything that stands there. Its feet never reach further than that. */
  room: 1.05,
  /** It goes for people who come this close, until they are `lose` away. */
  sight: 5, lose: 11.5,
  /** It comes this close before it drops a cloud, and no two clouds of its own come closer together than `again`. */
  range: 1.7, again: 10_000,
  /** Someone who hits it during the warning stops the cloud, and it tries again after this long. */
  retry: 1500,
  /** After a cloud it stands still for `tired`. Then it backs off until it is `away` from whoever it goes for. */
  tired: 800, away: 3.6,
  cloud: {
    /** The Bellstilt swells up this long before the poison is there, and only `rushed` for someone closer than `near`. */
    warns: 1750, rushed: 1250, near: 1.5,
    /** A blow stops it only in this share of the warning, at its start. */
    stops: 0.14,
    /** It opens `small`, and rolls out fast. After one second it has spread `spreads` further, and it goes on, slower and slower (`eases`), until it is gone. */
    small: 1.3, spreads: 1.65, eases: 0.45, lasts: 7000,
    /** Whoever is in it loses half a heart, again and again. Two clouds at once hurt no more than one. */
    damage: 8, every: 800,
  },
  petal: {
    /** One every so often at whoever it goes for, from up to `range` away. The first comes `first` after it notices them. */
    every: 1500, first: 900, range: 8.4,
    /** This long before each one it stands still and swells up, and picks the spot it shoots at. */
    aims: 400,
    /** It flies straight to that spot, slower than people walk, and hits whoever's middle comes this close to it. */
    speed: 4.1, flies: 10.2, hits: 0.45,
    /** Where it starts: outside the stilts. */
    from: 1.25,
  },
  /** What a petal does: `damage` in all, in `times` parts, `every` so often. Another petal starts it again and adds nothing on top. */
  poison: { damage: 24, times: 6, every: 1000 },
} as const;

/** What the browser hears about clouds. `opens` and `ends` are milliseconds from now, and `opens` is below 0 once it is open. */
/** A cloud comes a second time as it opens, if its caster was shoved away from where it began. */
export type BellstiltNews =
  | { t: 'cloud'; id: number; /** The enemy that casts it, or 0. */ by: number; x: number; z: number; opens: number; ends: number; /** How far it spreads next to a Grunt's. */ size: number; /** It gives its caster's friends health back. */ heals?: true }
  /** It never opened, because the Bellstilt was beaten first. */
  | { t: 'stop'; id: number; by: number }
  /** It is about to shoot a petal. */
  | { t: 'aims'; by: number }
  /** It flies this way at `BELLSTILT.petal.speed` until it is `gone`. `by` is the enemy that shot it. */
  | { t: 'petal'; id: number; by: number; x: number; z: number; dir: number; /** In tiles a second, if not as fast as usual, and how large it is then. */ speed?: number; big?: number }
  | { t: 'gone'; id: number; x: number; z: number; hit: boolean }
  /** Someone is poisoned for this many milliseconds more. 0: no longer. */
  | { t: 'sick'; who: number; left: number };

export interface Cloud { readonly id: number; /** Who dropped it. */ readonly by: Imp | null; x: number; z: number; readonly opens: number; readonly ends: number; readonly damage: number; readonly size: number; /** What part of their health its caster's friends get back in it every second, and at most in one fight. */ readonly mends?: { readonly part: number; readonly most: number } | undefined }
export interface Petal { readonly id: number; readonly by: number; x: number; z: number; readonly dir: number; left: number; /** What it takes in all. */ readonly damage: number; readonly strong?: Strong | undefined }
/** A faster, larger petal. blow: what it takes at once where it hits, on top of the poison. */
/** How close one has to come to somebody's middle. */
export const hitsAt = ({ strong }: Pick<Petal, 'strong'>) => BELLSTILT.petal.hits + 0.33 * ((strong?.big ?? 1) - 1);
export interface Strong { readonly speed: number; readonly big: number; readonly blow: number }
interface Clouds { all: Cloud[]; petals: Petal[]; /** Who is poisoned: how many parts are still to come, and when the next one does. */ readonly sick: Map<Player, { parts: number; at: number; damage: number }>; next: number; /** When poison may hurt each person again. */ readonly again: WeakMap<Player, number> }
const clouds = new WeakMap<Adventure, Clouds>();
export function cloudsIn(adventure: Adventure): Clouds {
  let found = clouds.get(adventure);
  if (!found) clouds.set(adventure, found = { all: [], petals: [], sick: new Map(), next: 1, again: new WeakMap() });
  return found;
}
export const tell = (adventure: Adventure, news: BellstiltNews, to?: Player) => adventure.news('bellstilt', news as unknown as Note, to);
export const share = (adventure: Adventure, { id, by, x, z, opens, ends, size, mends }: Cloud, to?: Player) => tell(adventure, { t: 'cloud', id, by: by?.id ?? 0, x: tidy(x), z: tidy(z), opens: opens - adventure.now, ends: ends - adventure.now, size, ...(mends && { heals: true as const }) }, to);

/** The warning starts now, and the poison follows. */
export function dropCloud(adventure: Adventure, x: number, z: number, by: Imp | null = null, warns: number = BELLSTILT.cloud.warns, damage: number = BELLSTILT.cloud.damage, size = 1, mends?: Cloud['mends']): Cloud {
  const { lasts } = BELLSTILT.cloud, here = cloudsIn(adventure), opens = adventure.now + warns;
  const cloud = { id: here.next++, by, x, z, opens, ends: opens + lasts, damage, size, mends };
  here.all.push(cloud);
  share(adventure, cloud);
  return cloud;
}
/** Blows can shove a Bellstilt about while it casts, so the cloud opens under wherever it has got to. */
export function followCaster(adventure: Adventure, cloud: Cloud) {
  const { by } = cloud;
  if (!by || Math.hypot(by.x - cloud.x, by.z - cloud.z) < 0.05) return;
  cloud.x = by.x; cloud.z = by.z;
  share(adventure, cloud);
}
/** For a Bellstilt that is hit or beaten. A cloud that is open already stays. */
export function stopCloud(adventure: Adventure, cloud: Cloud) {
  const here = cloudsIn(adventure);
  if (cloud.opens <= adventure.now || !here.all.includes(cloud)) return;
  here.all = here.all.filter(c => c !== cloud);
  tell(adventure, { t: 'stop', id: cloud.id, by: cloud.by?.id ?? 0 });
}

/** It leaves from outside the stilts, straight at that spot. */
export function shootPetal(adventure: Adventure, by: Imp, at: { x: number; z: number }, damage: number = BELLSTILT.poison.damage, strong?: Strong) {
  const here = cloudsIn(adventure), { from, flies } = BELLSTILT.petal, dir = Math.atan2(at.x - by.x, at.z - by.z);
  const petal = { id: here.next++, by: by.id, x: by.x + Math.sin(dir) * from, z: by.z + Math.cos(dir) * from, dir, left: flies, damage, strong };
  here.petals.push(petal);
  sharePetal(adventure, petal);
}
export const sharePetal = (adventure: Adventure, { id, by, x, z, dir, strong }: Petal, to?: Player) => tell(adventure, { t: 'petal', id, by, x: tidy(x), z: tidy(z), dir: Math.round(dir * 1000) / 1000, ...(strong && { speed: strong.speed, big: strong.big }) }, to);

/** How far an open cloud has got, this long after it opened. */
export const reachAt = (age: number): number => { const { small, spreads, eases, lasts } = BELLSTILT.cloud; return small + spreads * (Math.max(0, Math.min(lasts, age)) / 1000) ** eases; };
/** As far as a cloud ever gets. */
export const CLOUD_RADIUS = reachAt(BELLSTILT.cloud.lasts);
/** How far a cloud can spread in one direction. Walls and shut doors hold it back, so that nobody is poisoned through one. */
export function spread(land: Land, from: { x: number; z: number }, way: number, most = CLOUD_RADIUS): number {
  const dx = Math.sin(way), dz = Math.cos(way);
  let far = most;
  for (let tz = Math.floor(from.z - far); tz <= from.z + far; tz++) for (let tx = Math.floor(from.x - far); tx <= from.x + far; tx++) for (const t of land.thingsOn(tx, tz)) {
    if (thingInfo(t.kind).grid !== 'edge' || solidRadius(t) === 0) continue;
    far = Math.min(far, meets(t, from, dx, dz) ?? far);
  }
  return far;
}
export const inCloud = (land: Land, cloud: { x: number; z: number; size: number }, at: { x: number; z: number }, age: number) => {
  const gap = Math.hypot(at.x - cloud.x, at.z - cloud.z);
  return gap < reachAt(age) * cloud.size && gap <= spread(land, cloud, Math.atan2(at.x - cloud.x, at.z - cloud.z), gap + 0.01);
};
