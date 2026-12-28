// The Snare imp's net: it flies over walls to where someone stood, and holds whoever is still there. They tear free by swinging, or a friend cuts them out.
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
  holds: 700, tight: 0.12, slow: 0.45, lasts: 3500,
  /** So many swings of your own tear it, at most one for each `every`. One blow of a friend is enough. */
  tugs: 3, every: 220,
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
  /** Someone is in it. Sent again with every tug, and to whoever arrives. pace: how much of their speed they keep. */
  | { t: 'held'; who: number; left: number; of: number; pace: number }
  | { t: 'free'; who: number; /** Whether it was torn, by them or by a friend. */ torn: boolean };

interface Spot { x: number; z: number }
/** Whoever throws. id: as everybody knows it. */
interface Thrower extends Spot { id?: number }
/** Enemies are drawn this much behind the news, so this long the rock is still in the hand, in milliseconds. */
const BEHIND = 130;
interface Flying { id: number; from: Spot; to: Spot; at: number; wide: number; damage: number; rock: boolean }
interface Held { since: number; left: number; of: number; tight: boolean; /** When they last tugged at it, and the last swing that was looked at. */ tugged: number; swung: number; foe: Foe }
interface Nets { next: number; flying: Flying[]; held: Map<Player, Held>; calm: Map<number, number>; /** The same for rocks. */ dodges: Map<number, number> }
// One server can run several worlds, so each has nets of its own.
const nets = new WeakMap<Adventure, Nets>();
const netsIn = (adventure: Adventure) => nets.get(adventure) ?? nets.set(adventure, { next: 1, flying: [], held: new Map(), calm: new Map(), dodges: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: NetNews, to?: Player) => adventure.news('nets', news as unknown as Note, to);

/** Whether a net may be thrown at them now: not while one holds them or is on its way, and not right after one. */
export const mayNet = (adventure: Adventure, player: Player) => { const { held, calm } = netsIn(adventure); return !held.has(player) && adventure.now >= (calm.get(player.id) ?? 0); };
/** The same for a rock. Nobody throws any at someone who can't get out of the way. */
export const mayRock = (adventure: Adventure, player: Player) => { const { held, flying, dodges } = netsIn(adventure); return !held.has(player) && !flying.some(f => !f.rock) && adventure.now >= (dodges.get(player.id) ?? 0); };
export const isNetted = (adventure: Adventure, player: Player) => netsIn(adventure).held.has(player);

/** Throws one from here to where they stand. reach: how big it is next to a Grunt's. */
export const castNet = (adventure: Adventure, from: Thrower, at: Player, damage: number, reach = 1) => { netsIn(adventure).calm.set(at.id, adventure.now + NET.calm); cast(adventure, from, at, damage, NET.wide * reach, NET.flies, false); };
export const castRock = (adventure: Adventure, from: Thrower, at: Player, damage: number, reach = 1) => { netsIn(adventure).dodges.set(at.id, adventure.now + ROCK.calm); cast(adventure, from, at, damage, ROCK.wide * reach, BEHIND + Math.round(far(from, at) / ROCK.fast * 1000), true); };
function cast(adventure: Adventure, from: Thrower, at: Spot, damage: number, across: number, flies: number, rock: boolean) {
  const mine = netsIn(adventure), id = mine.next++, to = { x: round(at.x), z: round(at.z) }, wide = round(across);
  mine.flying.push({ id, from: { x: from.x, z: from.z }, to, at: adventure.now + flies, wide, damage, rock });
  tell(adventure, { t: 'cast', id, by: from.id ?? 0, x: round(from.x), z: round(from.z), to: [to.x, to.z], flies, wide, ...(rock ? { rock } : {}) });
}

const paceOf = (h: Held) => (h.tight ? NET.tight : NET.slow);
function share(adventure: Adventure, player: Player, h: Held, to?: Player) {
  adventure.land.nets.set(player, paceOf(h));
  tell(adventure, { t: 'held', who: player.id, left: h.left, of: h.of, pace: paceOf(h) }, to);
}
function hold(adventure: Adventure, player: Player) {
  const { now } = adventure;
  // For friends, whose blows cut it. Your own swings are counted in step(), because not every weapon reaches yourself.
  const foe: Foe = { aside: true, get x() { return player.x; }, get z() { return player.z; }, radius: 0.5, harm: () => {}, hit: by => { if (by !== player) free(adventure, player, true); } };
  const h: Held = { since: now, left: NET.tugs, of: NET.tugs, tight: true, tugged: -Infinity, swung: foughtAt(adventure, player), foe };
  netsIn(adventure).held.set(player, h);
  addFoe(adventure, foe);
  share(adventure, player, h);
}
function free(adventure: Adventure, player: Player, torn: boolean) {
  const mine = netsIn(adventure), h = mine.held.get(player);
  if (!h) return;
  mine.held.delete(player); removeFoe(adventure, h.foe); adventure.land.nets.delete(player);
  mine.calm.set(player.id, adventure.now + NET.calm);
  tell(adventure, { t: 'free', who: player.id, torn });
}

export const netting: Feature = {
  joined(adventure, player) { for (const [who, h] of netsIn(adventure).held) share(adventure, who, h, player); },
  left(adventure, player) { free(adventure, player, false); const { calm, dodges } = netsIn(adventure); calm.delete(player.id); dodges.delete(player.id); },
  step(adventure) {
    const mine = netsIn(adventure), { now } = adventure;
    for (const [player, h] of [...mine.held]) {
      if (now - h.since >= NET.lasts || isDown(adventure, player)) { free(adventure, player, false); continue; }
      const swung = foughtAt(adventure, player), tugs = swung !== h.swung && now - h.tugged >= NET.every, loosens = h.tight && now - h.since >= NET.holds;
      h.swung = swung;
      if (tugs) { h.tugged = now; h.left--; }
      if (h.left <= 0) { free(adventure, player, true); continue; }
      if (loosens) h.tight = false;
      if (tugs || loosens) share(adventure, player, h);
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
    }
  },
};
