// The Snare imp's net: it flies over walls to where someone stood, and holds whoever is still there. Every swing of theirs and
// every blow of a friend on it lets them out sooner. One that catches nobody lies there for a while, and only slows whoever walks over it.
// Land.stride in land.ts does the holding, on both sides. Nets aren't saved. How the imp behaves is in kinds/netter.ts.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { addFoe, foughtAt, hurtPlayer, impsIn, isDown, removeFoe, stun, type Foe } from './combat';
import type { Feature } from './feature';

/** Distances are in tiles, times in milliseconds. They can change while a net is out, in the combat lab. */
export const NET = {
  /** In the air. The spot is marked all that time, and it doesn't follow you. */
  flies: 465,
  /** How far around the spot it catches, and what that takes from someone's health. */
  wide: 1.05, damage: 6,
  /** Someone in it can hardly move for `holds`, and goes at `slow` of their speed after that. It falls off by itself after `lasts`. */
  holds: 800, tight: 0.1, slow: 0.35, lasts: 4000,
  /** Every hit on it takes this share off the time that is left: a swing of your own, at most one for each `every`, or any blow of a friend. */
  cuts: 0.1, every: 220,
  /** One that caught nobody lies there this long, and people go at `drags` of their speed while they are on it. It never holds anybody. */
  lies: 4000, drags: 0.6,
  /** Nobody throws another one at the same person until this long after the last one was thrown, or came off them. */
  calm: 5000,
  /** One that caught nobody drops on whoever else stands there, and holds other enemies for this long. */
  tangles: 1500,
};

/** What it throws while no net may fly. Only one such rock is on its way to each person, however many throw. */
export const ROCK = {
  /** It reaches back with the rock for `wind`, and then hurls it at where someone stood, this `fast` in tiles a second. That spot is marked. `far` is how far it throws. */
  wind: 650, fast: 21,
  /** How far around the spot it hits, and what it takes. Less than a slash of an imp. */
  wide: 0.7, damage: 6, push: 0.4,
  /** From one of its rocks to the next, and until anybody throws one at the same person again. */
  far: 9.5, every: 2600, calm: 1700,
};

/** What the browser hears. Times are in milliseconds. */
export type NetNews =
  | { t: 'cast'; id: number; /** Which enemy threw it. */ by: number; x: number; z: number; to: [x: number, z: number]; flies: number; wide: number; rock?: boolean }
  /** It came down. `held`: whom it caught, by player id. */
  | { t: 'down'; id: number; x: number; z: number; wide: number; held: number[]; rock?: boolean }
  /** Someone is in it, for `left` more of `of` milliseconds. Sent again with every hit on it, and to whoever arrives. pace: how much of their speed they keep. */
  | { t: 'held'; who: number; left: number; of: number; pace: number; hit?: boolean }
  /** One lies on the ground, until `gone`. pace: how much of their speed people keep on it. */
  | { t: 'lies'; id: number; x: number; z: number; wide: number; pace: number }
  | { t: 'gone'; id: number }
  | { t: 'free'; who: number; /** Whether it was torn, by them or by a friend. */ torn: boolean };

interface Spot { x: number; z: number }
/** Whoever throws. id: as everybody knows it. */
interface Thrower extends Spot { id?: number }
/** Enemies are drawn this much behind the news, so this long the rock is still in the hand, in milliseconds. */
const BEHIND = 130;
interface Flying { id: number; from: Spot; to: Spot; at: number; wide: number; damage: number; rock: boolean }
interface Held { since: number; ends: number; of: number; tight: boolean; /** Whether anybody hit it. */ torn: boolean; /** When they last tugged at it, and the last swing that was looked at. */ tugged: number; swung: number; foe: Foe }
interface Nets { next: number; flying: Flying[]; held: Map<Player, Held>; calm: Map<number, number>; /** The same for rocks. */ dodges: Map<number, number>; /** When each one on the ground goes. */ lying: Map<number, number> }
// One server can run several worlds, so each has nets of its own.
const nets = new WeakMap<Adventure, Nets>();
const netsIn = (adventure: Adventure) => nets.get(adventure) ?? nets.set(adventure, { next: 1, flying: [], held: new Map(), calm: new Map(), dodges: new Map(), lying: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: NetNews, to?: Player) => adventure.news('nets', news as unknown as Note, to);

/** Whether a net may be thrown at them now: not while one holds them or is on its way, and not right after one. */
export const mayNet = (adventure: Adventure, player: Player) => { const { held, calm } = netsIn(adventure); return !held.has(player) && adventure.now >= (calm.get(player.id) ?? 0); };
/** The same for a rock. Nobody throws any at someone who can't get out of the way. */
export const mayRock = (adventure: Adventure, player: Player) => { const { held, flying, dodges } = netsIn(adventure); return !held.has(player) && !flying.some(f => !f.rock) && adventure.now >= (dodges.get(player.id) ?? 0); };
export const isNetted = (adventure: Adventure, player: Player) => netsIn(adventure).held.has(player);

/** Throws one from here to where they stand, or to `to`. reach: how big it is next to a Grunt's. */
export const castNet = (adventure: Adventure, from: Thrower, at: Player, damage: number, reach = 1, to: Spot = at) => { netsIn(adventure).calm.set(at.id, adventure.now + NET.calm); cast(adventure, from, to, damage, NET.wide * reach, NET.flies, false); };
export const castRock = (adventure: Adventure, from: Thrower, at: Player, damage: number, reach = 1) => { netsIn(adventure).dodges.set(at.id, adventure.now + ROCK.calm); cast(adventure, from, at, damage, ROCK.wide * reach, BEHIND + Math.round(far(from, at) / ROCK.fast * 1000), true); };
function cast(adventure: Adventure, from: Thrower, at: Spot, damage: number, across: number, flies: number, rock: boolean) {
  const mine = netsIn(adventure), id = mine.next++, to = { x: round(at.x), z: round(at.z) }, wide = round(across);
  mine.flying.push({ id, from: { x: from.x, z: from.z }, to, at: adventure.now + flies, wide, damage, rock });
  tell(adventure, { t: 'cast', id, by: from.id ?? 0, x: round(from.x), z: round(from.z), to: [to.x, to.z], flies, wide, ...(rock ? { rock } : {}) });
}

const paceOf = (h: Held) => (h.tight ? NET.tight : NET.slow);
function share(adventure: Adventure, player: Player, h: Held, hit = false, to?: Player) {
  adventure.land.nets.set(player, paceOf(h));
  tell(adventure, { t: 'held', who: player.id, left: Math.max(0, Math.round(h.ends - adventure.now)), of: h.of, pace: paceOf(h), ...(hit ? { hit } : {}) }, to);
}
/** Somebody hit it. */
function cut(adventure: Adventure, player: Player, h: Held) {
  h.ends -= Math.max(0, h.ends - adventure.now) * NET.cuts; h.torn = true;
  share(adventure, player, h, true);
}
function hold(adventure: Adventure, player: Player) {
  const { now } = adventure;
  // For friends, whose blows cut at it. Your own swings are counted in step(), because not every weapon reaches yourself.
  const foe: Foe = { aside: true, get x() { return player.x; }, get z() { return player.z; }, radius: 0.5, harm: () => {}, hit: by => { if (by !== player) cut(adventure, player, h); } };
  const h: Held = { since: now, ends: now + NET.lasts, of: NET.lasts, tight: true, torn: false, tugged: -Infinity, swung: foughtAt(adventure, player), foe };
  netsIn(adventure).held.set(player, h);
  addFoe(adventure, foe);
  share(adventure, player, h);
}
function free(adventure: Adventure, player: Player) {
  const mine = netsIn(adventure), h = mine.held.get(player);
  if (!h) return;
  mine.held.delete(player); removeFoe(adventure, h.foe); adventure.land.nets.delete(player);
  mine.calm.set(player.id, adventure.now + NET.calm);
  tell(adventure, { t: 'free', who: player.id, torn: h.torn });
}
function lie(adventure: Adventure, id: number, { x, z }: Spot, radius: number) {
  adventure.land.snags.set(id, { x, z, radius, pace: NET.drags }); netsIn(adventure).lying.set(id, adventure.now + NET.lies);
  tell(adventure, { t: 'lies', id, x, z, wide: radius, pace: NET.drags });
}

export const netting: Feature = {
  joined(adventure, player) {
    for (const [who, h] of netsIn(adventure).held) share(adventure, who, h, false, player);
    for (const [id, { x, z, radius, pace }] of adventure.land.snags) if (netsIn(adventure).lying.has(id)) tell(adventure, { t: 'lies', id, x, z, wide: radius, pace }, player);
  },
  left(adventure, player) { free(adventure, player); const { calm, dodges } = netsIn(adventure); calm.delete(player.id); dodges.delete(player.id); },
  step(adventure) {
    const mine = netsIn(adventure), { now } = adventure;
    for (const [id, ends] of [...mine.lying]) if (now >= ends) { mine.lying.delete(id); adventure.land.snags.delete(id); tell(adventure, { t: 'gone', id }); }
    for (const [player, h] of [...mine.held]) {
      if (now >= h.ends || isDown(adventure, player)) { free(adventure, player); continue; }
      const swung = foughtAt(adventure, player), tugs = swung !== h.swung && now - h.tugged >= NET.every, loosens = h.tight && now - h.since >= NET.holds;
      h.swung = swung;
      if (loosens) h.tight = false;
      if (tugs) { h.tugged = now; cut(adventure, player, h); } else if (loosens) share(adventure, player, h);
    }
    const landed = mine.flying.filter(f => now >= f.at);
    if (!landed.length) return;
    mine.flying = mine.flying.filter(f => now < f.at);
    for (const { id, from, to, wide, damage, rock } of landed) {
      const way = Math.atan2(to.x - from.x, to.z - from.z);
      if (rock) {
        for (const p of adventure.players.values()) if (far(p, to) < wide) hurtPlayer(adventure, p, damage, way, ROCK.push);
        tell(adventure, { t: 'down', id, ...to, wide, held: [], rock });
        continue;
      }
      // A dash, a raised shield or whatever else keeps a blow away keeps this away too.
      const caught = [...adventure.players.values()].filter(p => far(p, to) < wide && !mine.held.has(p) && hurtPlayer(adventure, p, damage, way, 0) && !isDown(adventure, p));
      if (!caught.length) for (const o of impsIn(adventure).values()) if (far(o, to) < wide) stun(adventure, o, NET.tangles);
      tell(adventure, { t: 'down', id, ...to, wide, held: caught.map(p => p.id) });
      for (const p of caught) hold(adventure, p);
      if (!caught.length) lie(adventure, id, to, wide);
    }
  },
};
