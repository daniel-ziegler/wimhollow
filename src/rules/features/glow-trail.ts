// The glow cap hunt: a light in the Mushroom Hollow that flies ahead to a ring of glow caps. There people pick the ring, which puts the light out, or follow it on to a larger one. The last ring is guarded.
// Only in the lab for now: it does nothing until `startTrails` is called, which a page does for `&glowtrail` in its address (client/alone.ts).
import type { Adventure, Note } from '../adventure';
import { far } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { impsIn, spawnFoe } from './combat';
import type { Feature } from './feature';
import { closedWithGear, hidden } from './gathering';
import { inHollow, type Spot } from './gathering-spots';
import type { ImpKind } from './kinds';

export const TRAIL = {
  /** How many glow caps stand in each ring, one after the other. Few, because Tobias wants rare plants to come slowly. */
  rings: [1, 2, 3],
  /** So far away the first light waits, and so far each ring is from the one before, in steps. */
  first: [5, 7], next: [24, 34],
  /** The light flies this many steps at once, so fast in tiles a second, and waits there until somebody is this close. */
  hop: 6, speed: 6.5, close: 4.5,
  /** The first light sets off by itself once somebody is this close, so that following it is all that people have to do. */
  starts: 1.9,
  /** Whoever doesn't follow it gets it back: it comes this near to them, in steps, this fast, once they were farther than `first` or `flies` from it for so long. After so many times without being followed it leaves people alone for `ignored`. */
  comes: { near: [2, 3], speed: 10, first: 5, waits: 6000, flies: 8, strays: 3500, most: 3 }, ignored: 5 * 60_000,
  /** It goes out when nobody is this close for so long. */
  lost: 26, waits: 25_000,
  /** The next light comes so long after the last one went out, and so long after somebody picked a ring, or people would only wait for the next one. */
  again: 35_000, rests: 20 * 60_000,
  /** One ring is picked at one press, one cap after the other. */
  each: 90,
  guards: ['totter', 'whirl', 'totter'] as readonly ImpKind[], rank: 1,
} as const;
/** What it is about: it waits to be followed, flies ahead, waits at a ring that is there to pick, or hovers over its guards. */
export type TrailIs = 'first' | 'flies' | 'ring' | 'guarded';
/** Where the light is: it left `from` at `at` and gets to x, z after `ms`. size: how many rings it has been to. null: there is none. */
export type TrailNews = { readonly light: { readonly x: number; readonly z: number; readonly from: readonly [number, number]; readonly at: number; readonly ms: number; readonly size: number; readonly is: TrailIs } | null; /** It is gone because somebody picked its ring. */ readonly picked?: boolean };
/** The last ring comes up once no enemy is this close to it. */
const CLEAR = 5;
interface Trail {
  /** first: it waits to be found. comes: on its way to somebody who doesn't follow. flies: on its way. ring: people choose. guarded: the last ring, before its guards fall. picked: the caps come to whoever picked. */
  state: 'none' | 'first' | 'comes' | 'flies' | 'ring' | 'guarded' | 'picked';
  /** The next light comes then, or the next cap of a picked ring. */
  due: number; at: Spot; ring: number; path: Spot[]; there: number; seen: number;
  /** Since when nobody is near it, how often it came to somebody since the last ring, and whether it was followed before that. */
  away: number; came: number; led: boolean;
  light: Thing | null; caps: Thing[]; guards: Set<number>; by: Player | null; told: Set<string>; news: TrailNews;
}
const trails = new WeakMap<Adventure, Trail>();
/** From now on lights come to whoever is in the Hollow. */
export function startTrails(adventure: Adventure) {
  trails.set(adventure, { state: 'none', due: adventure.now + 1500, at: { x: 0, z: 0 }, ring: 0, path: [], there: 0, seen: 0, away: 0, came: 0, led: false, light: null, caps: [], guards: new Set(), by: null, told: new Set(), news: { light: null } });
}

/** Wide enough that whoever stands at the light in its middle reaches for that and not for a cap. */
const wideOf = (count: number) => 1.6 + count * 0.07;
const around = ({ x, z }: Spot, count: number): Spot[] => { const wide = wideOf(count); return Array.from({ length: count }, (_, i) => { const a = (i + 0.5) / count * Math.PI * 2; return { x: x + Math.sin(a) * wide, z: z + Math.cos(a) * wide }; }); };
/** Walks out from a spot over free ground, and picks a place for a ring that is so many steps away. Returns the way there. */
function wayFrom(adventure: Adventure, from: Spot, [near, most]: readonly [number, number], count: number): Spot[] | null {
  const { land } = adventure, start = { x: Math.floor(from.x) + 0.5, z: Math.floor(from.z) + 0.5 }, keyOf = (s: Spot) => `${s.x},${s.z}`;
  const back = new Map<string, Spot | null>([[keyOf(start), null]]), ends: Spot[] = [];
  let edge = [start];
  for (let steps = 1; steps <= most && edge.length; steps++) {
    const next: Spot[] = [];
    for (const s of edge) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const to = { x: s.x + dx, z: s.z + dz };
      if (back.has(keyOf(to)) || !land.isFree(to.x, to.z, 0.35) || (dx && dz && !(land.isFree(s.x + dx, s.z, 0.35) && land.isFree(s.x, s.z + dz, 0.35)))) continue;
      back.set(keyOf(to), s); next.push(to);
      if (steps >= near) ends.push(to);
    }
    edge = next;
  }
  const closed = closedWithGear(adventure), fits = (s: Spot) => inHollow(land, s) === 1 && (!land.map.boss || far(s, land.map.boss) > 16)
    && !closed.some(k => far(k, s) < k.radius + (count ? wideOf(count) + 0.5 : 0.6))
    && [s, ...around(s, count)].every(c => land.isFree(c.x, c.z, 0.35) && !hidden(land, c.x, c.z));
  for (let tries = 0; tries < 80 && ends.length; tries++) {
    const end = ends.splice(Math.floor(adventure.random() * ends.length), 1)[0]!;
    // Away from where it started, and not in a circle.
    if (far(end, from) < near * 0.7 || !fits(end)) continue;
    const way: Spot[] = [];
    for (let s: Spot | null = end; s; s = back.get(keyOf(s)) ?? null) way.unshift(s);
    // It never waits where a tree hides it, but a few steps before that or after.
    const rests: Spot[] = [];
    for (let i = TRAIL.hop; i < way.length - TRAIL.hop / 2; i++) if (!hidden(land, way[i]!.x, way[i]!.z)) { rests.push(way[i]!); i += TRAIL.hop - 1; }
    return [...rests, end];
  }
  return null;
}

function show(adventure: Adventure, t: Trail, light: TrailNews['light'], picked = false) { t.news = { light, ...(picked && { picked }) }; adventure.news('glowTrail', t.news as unknown as Note); }
/** A light that stands still, with its button. */
function rest(adventure: Adventure, t: Trail) { t.light = adventure.add('glow_light', t.at.x, t.at.z, { size: t.ring }); }
function clear(adventure: Adventure, t: Trail) { if (t.light) adventure.remove(t.light); t.light = null; for (const cap of t.caps) if (adventure.things.has(cap.id)) adventure.remove(cap); t.caps = []; }
/** A light that stands where it is. */
const stands = (adventure: Adventure, t: Trail, is: TrailIs) => show(adventure, t, { x: t.at.x, z: t.at.z, from: [t.at.x, t.at.z], at: adventure.now, ms: 0, size: t.ring, is });
function end(adventure: Adventure, t: Trail) {
  const picked = t.state === 'picked';
  clear(adventure, t); t.due = adventure.now + (picked ? TRAIL.rests : t.came >= TRAIL.comes.most ? TRAIL.ignored : TRAIL.again); t.state = 'none'; show(adventure, t, null, picked);
}
function grow(adventure: Adventure, t: Trail) {
  t.caps = around(t.at, TRAIL.rings[t.ring - 1]!).map(({ x, z }) => { adventure.clearGround(x, z); return adventure.add('loot', x, z, { item: 'glowcap', count: 1, placed: true }); });
}
/** Each person hears what a choice means once. */
function tellOnce(adventure: Adventure, t: Trail, at: Spot, id: string, text: string) {
  for (const p of adventure.players.values()) { const key = `${id} ${adventure.key(p)}`; if (far(p, at) < 14 && !t.told.has(key)) { t.told.add(key); adventure.say(p, text); } }
}
function hop(adventure: Adventure, t: Trail, to = t.path.shift()!, speed: number = TRAIL.speed) {
  const ms = Math.round(far(t.at, to) / speed * 1000);
  t.there = t.away = adventure.now + ms;
  show(adventure, t, { x: to.x, z: to.z, from: [t.at.x, t.at.z], at: adventure.now, ms, size: t.ring, is: t.state === 'comes' && !t.led ? 'first' : 'flies' });
  t.at = to;
}
/** Goes ahead to the next ring. false: there is no way to one. */
function lead(adventure: Adventure, t: Trail): boolean {
  const path = wayFrom(adventure, t.at, TRAIL.next, TRAIL.rings[t.ring]!);
  if (!path) return false;
  clear(adventure, t); t.path = path; t.state = 'flies'; hop(adventure, t);
  return true;
}
/** Comes back to somebody who went another way. Whether it did. */
function come(adventure: Adventure, t: Trail, to: Player): boolean {
  const spot = inHollow(adventure.land, to) === 1 ? wayFrom(adventure, to, TRAIL.comes.near, 0)?.at(-1) : undefined;
  if (!spot) return false;
  t.led = t.state === 'flies'; t.came++; clear(adventure, t); t.state = 'comes'; hop(adventure, t, spot, TRAIL.comes.speed);
  return true;
}
function arrive(adventure: Adventure, t: Trail) {
  t.ring++; t.came = 0;
  stands(adventure, t, t.ring < TRAIL.rings.length ? 'ring' : 'guarded');
  if (t.ring < TRAIL.rings.length) {
    t.state = 'ring'; grow(adventure, t); rest(adventure, t);
    tellOnce(adventure, t, t.at, 'ring', `Pick ${TRAIL.rings[t.ring - 1] === 1 ? 'this glow cap' : `these ${TRAIL.rings[t.ring - 1]} glow caps`}, or leave ${TRAIL.rings[t.ring - 1] === 1 ? 'it' : 'them'} and follow the floating one to ${TRAIL.rings[t.ring]}.`);
    return;
  }
  t.state = 'guarded'; t.guards = new Set();
  TRAIL.guards.forEach((kind, i) => { const a = i / TRAIL.guards.length * Math.PI * 2 + 0.6, foe = spawnFoe(adventure, kind, t.at.x + Math.sin(a) * 2.6, t.at.z + Math.cos(a) * 2.6, null, TRAIL.rank); if (foe) t.guards.add(foe.id); });
  tellOnce(adventure, t, t.at, 'guarded', 'The last glow caps are guarded. Beat the guards and they come up.');
}

export const glowTrail: Feature = {
  // A world that stopped in the middle of a hunt forgets it.
  open(adventure) { for (const light of adventure.thingsOf('glow_light')) adventure.remove(light); },
  joined(adventure, player) { const t = trails.get(adventure); if (t) adventure.news('glowTrail', t.news as unknown as Note, player); },
  step(adventure) {
    const t = trails.get(adventure);
    if (!t) return;
    const { now } = adventure, people = [...adventure.players.values()], close = people.reduce<Player | null>((a, p) => (a && far(a, t.at) <= far(p, t.at) ? a : p), null), nearest = close ? far(close, t.at) : Infinity;
    if (t.state === 'none') {
      if (now < t.due) return;
      t.due = now + 2000;
      const who = people.find(p => inHollow(adventure.land, p) === 1), way = who && wayFrom(adventure, who, TRAIL.first, 0);
      if (!way) return;
      t.at = way.at(-1)!; t.ring = 0; t.state = 'first'; t.came = 0; t.seen = t.away = now; rest(adventure, t); stands(adventure, t, 'first');
      return;
    }
    if (t.state === 'picked') {
      if (now < t.due) return;
      t.due = now + TRAIL.each;
      const cap = t.caps.shift();
      if (!cap || !t.by) { end(adventure, t); return; }
      if (adventure.things.has(cap.id)) { adventure.remove(cap); adventure.give(t.by, { glowcap: 1 }); }
      return;
    }
    if (nearest < TRAIL.lost) t.seen = now;
    if (now - t.seen > TRAIL.waits) { end(adventure, t); return; }
    if (t.state === 'comes') {
      if (now < t.there) return;
      // It leads on from there, to another place.
      const path = t.led ? wayFrom(adventure, t.at, TRAIL.next, TRAIL.rings[t.ring]!) : null;
      if (path) { t.path = path; t.state = 'flies'; } else { t.state = 'first'; rest(adventure, t); }
      stands(adventure, t, path ? 'flies' : 'first');
      return;
    }
    if (t.state === 'first' && nearest < TRAIL.starts && lead(adventure, t)) return;
    if (t.state === 'first' || t.state === 'flies') {
      const { comes } = TRAIL, first = t.state === 'first';
      if (nearest < (first ? comes.first : comes.flies)) t.away = Math.max(t.away, now);
      else if (t.came >= comes.most ? now - t.away > TRAIL.waits : now - t.away > (first ? comes.waits : comes.strays)) {
        if (t.came >= comes.most) { end(adventure, t); return; }
        if (close && come(adventure, t, close)) return;
      }
    }
    if (t.state === 'flies' && now >= t.there) { if (!t.path.length) arrive(adventure, t); else if (nearest < TRAIL.close) hop(adventure, t); }
    if (t.state === 'guarded') {
      const imps = impsIn(adventure);
      for (const id of t.guards) { const imp = imps.get(id); if (!imp || imp.state === 'dead') t.guards.delete(id); }
      // Some break into smaller ones, and those count too.
      if (!t.guards.size && ![...imps.values()].some(i => i.state !== 'dead' && far(i, t.at) < CLEAR)) { t.state = 'ring'; grow(adventure, t); stands(adventure, t, 'ring'); }
    }
  },
  use: {
    glow_light(adventure, _player, light) {
      const t = trails.get(adventure);
      if (!t || t.light?.id !== light.id || (t.state !== 'first' && t.state !== 'ring')) return;
      lead(adventure, t);
    },
  },
  /** Whoever picks one cap of a ring gets all of it. */
  used(adventure, player, thing) {
    const t = trails.get(adventure);
    if (t?.state !== 'ring' || !t.caps.some(c => c.id === thing.id) || adventure.things.has(thing.id)) return;
    t.caps = t.caps.filter(c => c.id !== thing.id); t.by = player; t.state = 'picked'; t.due = adventure.now + TRAIL.each;
    if (t.light) adventure.remove(t.light);
    t.light = null; show(adventure, t, null, true);
  },
};
