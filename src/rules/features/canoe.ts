// The canoe: it goes on the river, and whoever gets in is taken down to the beach in the west. How a ride goes is in rules/ride.ts.
import type { Adventure } from '../adventure';
import { CAVES, gotNote } from '../cave';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import { round } from '../numbers';
import { BERTHS, berthOf, fastFor, lasts, laneAt, laneOf, onLane, ridingAt, RIDE, type Ride } from '../ride';
import type { Spot } from '../spots';
import { nearestOn, solidRadius, type Thing } from '../things';
import type { Player } from '../world';
import { intoBarNow } from './bag';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isHidden } from './views';

/** How far from the middle of the river someone may point, how far beside it a canoe lies at most, how far apart canoes are, and how close to a bridge and to the end of the river none may lie. */
const REACHES = 4.2, BESIDE = 1.9, APART = 3.8, BRIDGE = 2.6, END = 45;
/** Where a canoe would lie, and how it is turned. */
export type Berth = Spot & { way: number };
/** The same as `canoeSpot`, whatever canoes lie there already. */
function berthAt(map: WorldMap, x: number, z: number): Berth | null {
  const river = map.wild?.river, lane = river && laneOf(river);
  if (!river?.ride || !lane) return null;
  const { at, off } = onLane(lane, x, z);
  if (Math.abs(off) > REACHES || at < river.ride.from || at > lane.end - END) return null;
  const mid = laneAt(lane, at);
  for (const beside of [Math.min(BESIDE, Math.abs(off)), 1.6, 1.3, 0.9, 0.4]) {
    const aside = Math.sign(off) * Math.min(beside, Math.abs(off)), spot = { x: round(mid.x + Math.cos(mid.way) * aside), z: round(mid.z - Math.sin(mid.way) * aside), way: round(mid.way) };
    if (map.wild!.shore(spot.x, spot.z) > -0.55) continue;
    return map.wild!.decks?.some(d => Math.hypot(d.x - spot.x, d.z - spot.z) < BRIDGE) ? null : spot;
  }
  return null;
}
/** Where a canoe would lie if someone puts it down here, and how it is turned, or null. The browser asks too. */
export function canoeSpot({ map, things }: Land, x: number, z: number): Berth | null {
  const spot = berthAt(map, x, z);
  return spot && [...things.values()].some(t => t.kind === 'canoe' && !t.state.ridden && Math.hypot(t.x - spot.x, t.z - spot.z) < APART) ? null : spot;
}
const QUARTER = Math.PI / 2;

/** Set once somebody rode down the river to the beach. */
const rodeNote = (adventure: Adventure, player: Player) => `canoe:rode:${adventure.key(player)}`;
/** Whether they have ridden down the river to the beach. */
export const hasRidden = (adventure: Adventure, player: Player) => adventure.recall(rodeNote(adventure, player)) === true;
/** Whether they got the canoe that an old cave keeps, and have never ridden one. */
export const isForRiver = (adventure: Adventure, player: Player) => CAVES.some(c => c.gives?.canoe && adventure.recall(gotNote(adventure, player, c.board)) === true) && !adventure.recall(rodeNote(adventure, player)) && !isRiding(adventure, player);
/** How far above the end of the river people are sent with their canoe, in tiles: a ride of about fifteen seconds. And how far from any rock or trunk that is, because Tobias found the first one behind a rock. */
const SENT = 205, OPEN = 2.6;
/** The bank where people are sent, and where their canoe goes on the water in front of them. */
export type Landing = Spot & { boat: Berth };
const sent = new WeakMap<WorldMap, Landing | null>();
/** Where people are sent with it: dry ground beside the river where a canoe goes, on the side towards this spot, and in plain sight if there is such a place. */
export function towardsRiver(land: Land, from: Spot): Landing | null {
  const { map } = land, known = sent.get(map), river = map.wild?.river, lane = river && laneOf(river);
  if (known !== undefined || !lane) return known ?? null;
  const isOpen = (s: Spot) => !isHidden(land, s) && !map.scenery.some(o => Math.hypot(o.x - s.x, o.z - s.z) - o.radius < OPEN);
  let best: Landing | null = null, first: Landing | null = null;
  for (let at = lane.end - SENT; at < lane.end - END && !best; at += 0.5) {
    const { x, z, way } = laneAt(lane, at);
    if (map.wild!.decks?.some(d => Math.hypot(d.x - x, d.z - z) < 10)) continue;
    const side = Math.cos(way) * (from.x - x) - Math.sin(way) * (from.z - z) > 0 ? 1 : -1;
    for (let off = 2.4; off < 4.8; off += 0.2) {
      const spot = { x: round(x + Math.cos(way) * off * side), z: round(z - Math.sin(way) * off * side) };
      if (map.wild!.shore(spot.x, spot.z) <= 0.25 || !land.isFree(spot.x, spot.z)) continue;
      const boat = berthAt(map, x + Math.cos(way) * BESIDE * side, z - Math.sin(way) * BESIDE * side), here = boat && { ...spot, boat };
      first ??= here;
      if (here && isOpen(spot) && isOpen(here.boat)) best = here;
      break;
    }
  }
  best ??= first;
  sent.set(map, best);
  return best;
}

/** One ride: who, in which canoe, how it goes, and how many milliseconds ago it began. */
export type RideNews = [who: number, canoe: number, from: number, off: number, x: number, z: number, ago: number, berth: number, fast: number];
/** full: other riders are on the way to every place on the beach, so this canoe doesn't stay there. */
interface Under extends Ride { readonly canoe: Thing; readonly began: number; readonly full: boolean }
const rides = new WeakMap<Adventure, Map<Player, Under>>();
const ridesIn = (adventure: Adventure) => { let all = rides.get(adventure); if (!all) rides.set(adventure, all = new Map()); return all; };
export const isRiding = (adventure: Adventure, player: Player) => ridesIn(adventure).has(player);
const tell = (adventure: Adventure, to?: Player) => adventure.news('canoe', { rides: [...ridesIn(adventure)].map(([{ id }, { canoe, from, off, x, z, began, berth, fast }]): RideNews => [id, canoe.id, from, off, x, z, adventure.now - began, berth, fast]) }, to);

/** How far apart the middles of two canoes are at least, and how much room there is between one and anything else. */
const ABREAST = 1, CLEAR = 0.6;
/** A place on the beach for whoever gets in now: where no canoe or anything else lies, and no other rider is on the way to. It stays theirs, so nobody has to make room at the end. null if all are taken. reeds: also where something to pick up grows, once no other place is left. without: as if this canoe weren't there. */
function freeBerth(adventure: Adventure, riders: readonly Ride[], without?: Thing, reeds = false): number | null {
  const { land, things } = adventure, taken = new Set(riders.map(r => r.berth)), river = land.map.wild!.river!;
  for (let berth = 0; berth < BERTHS; berth++) {
    if (taken.has(berth)) continue;
    const lane = laneOf(river, berth)!, [[ax, az], [bx, bz]] = berthOf(lane), along = Array.from({ length: 9 }, (_, i) => ({ x: ax + (bx - ax) * i / 8, z: az + (bz - az) * i / 8 }));
    if (!land.isFree(lane.out[0], lane.out[1])) continue;
    if (![...things.values()].some(t => t !== without && t.kind !== 'loot' && !(reeds && t.kind === 'pickup') && Math.hypot(t.x - ax, t.z - az) < 9 && along.some(s => { const at = nearestOn(t, s); return Math.hypot(at.x - s.x, at.z - s.z) < (t.kind === 'canoe' ? ABREAST : solidRadius(t) + CLEAR); }))) return berth;
  }
  return reeds ? null : freeBerth(adventure, riders, without, true);
}
/** A place for whoever gets in now. Nobody can take a canoe off the sand again, so once all places are taken, the one that has been there longest makes room. */
function berthFor(adventure: Adventure, riders: readonly Ride[]): number | null {
  const free = freeBerth(adventure, riders);
  if (free !== null) return free;
  for (const old of [...adventure.thingsOf('canoe')].filter(t => !t.state.afloat).sort((a, b) => a.id - b.id)) {
    const berth = freeBerth(adventure, riders, old);
    if (berth !== null) { adventure.remove(old); return berth; }
  }
  return null;
}
/** Canoes that lie on the sand where something now stands go to a free place beside the others. If all are taken they stay. */
export function makeWay(adventure: Adventure, at: Spot) {
  for (const old of [...adventure.thingsOf('canoe')]) {
    const near = nearestOn(old, at), river = adventure.land.map.wild?.river;
    if (old.state.afloat || !river?.ride || Math.hypot(near.x - at.x, near.z - at.z) > 0.5 + CLEAR) continue;
    const berth = freeBerth(adventure, []);
    if (berth === null) continue;
    const { x, z, way } = laneAt(laneOf(river, berth)!, laneOf(river, berth)!.end);
    adventure.remove(old);
    adventure.add('canoe', round(x), round(z), { turn: round(way / QUARTER), afloat: false });
  }
}
/** How many seconds lie between two canoes that come to the beach at least, so that they don't glide through each other there. */
const APART_BY = 2.4;
/** How fast someone goes who gets in now, so that nobody else arrives at the same time. The later one takes it slower from the start. */
function speedFor({ now, land }: Adventure, riders: readonly Under[], berth: number, from: number): number {
  const river = land.map.wild!.river!, lane = laneOf(river, berth)!, others = riders.map(r => (r.began - now) / 1000 + lasts(laneOf(river, r.berth)!, r)).sort((a, b) => a - b);
  let there = lasts(lane, { from, fast: RIDE.fast });
  for (const other of others) if (Math.abs(there - other) < APART_BY) there = other + APART_BY;
  return round(fastFor(lane, from, there));
}
/** The canoe lies on the sand at the end of the ride, for good: Becca wants nobody to pick it up there. */
function land(adventure: Adventure, player: Player, ride: Under) {
  const lane = laneOf(adventure.land.map.wild!.river!, ride.berth)!, { canoe: { x, z, way } } = ridingAt(lane, ride, lasts(lane, ride));
  ridesIn(adventure).delete(player);
  adventure.remove(ride.canoe);
  if (!ride.full) adventure.add('canoe', round(x), round(z), { turn: round(way / QUARTER), afloat: false });
  if (!adventure.recall(rodeNote(adventure, player))) adventure.remember(rodeNote(adventure, player), true);
}

/** Why no canoe can lie here. Someone took a brook for the river and tried five times, so other water says that it's the wrong one. */
function whyNot({ land: { map } }: Adventure, x: number, z: number): string {
  const river = map.wild?.river, lane = river && laneOf(river), on = lane && onLane(lane, x, z);
  if (on && Math.abs(on.off) < REACHES) return on.at < river.ride!.from ? 'The river is too wild for a canoe here. Try further down.' : 'There is no room for a canoe here. Try a little further along.';
  // Brooks, ponds and the sea are all further away than that.
  return !map.wild || map.wild.shore(x, z) >= 0 || (on && Math.abs(on.off) < 20) ? 'A canoe goes on the river.' : 'This isn’t the right water for a canoe. Wim knows the way to the big river.';
}

/** Whoever didn't get to the end stands where they got in, with the canoe. Along the way some banks are too small to walk away from, and no canoe goes into the water there. */
function backAshore(adventure: Adventure, player: Player, canoe: Thing, { x, z }: Spot) {
  adventure.remove(canoe); adventure.give(player, { canoe: 1 }); intoBarNow(adventure, player, 'canoe');
  adventure.moveTo(player, x, z);
}

export const canoe: Feature = {
  gear: true,
  open(adventure) { for (const thing of adventure.thingsOf('canoe')) if (thing.state.ridden) adventure.change(thing, { ridden: false }); },
  joined(adventure, player) {
    // The world stopped in the middle of their ride, and they weren't taken off the river.
    const key = adventure.key(player), left = adventure.thingsOf('canoe').find(t => t.state.afloat && t.state.rider === key);
    if (left && !ridesIn(adventure).has(player)) backAshore(adventure, player, left, { x: Number(left.state.fromX), z: Number(left.state.fromZ) });
    tell(adventure, player);
  },
  left(adventure, player) {
    const ride = ridesIn(adventure).get(player);
    if (!ride) return;
    // In the middle of the river nobody could reach it from the shore, so they have it with them when they are back.
    ridesIn(adventure).delete(player);
    backAshore(adventure, player, ride.canoe, ride);
    tell(adventure);
  },
  step(adventure) {
    const all = ridesIn(adventure);
    if (!all.size) return;
    for (const [player, ride] of [...all]) {
      const at = ridingAt(laneOf(adventure.land.map.wild!.river!, ride.berth)!, ride, (adventure.now - ride.began) / 1000);
      // Nothing reaches them on the water.
      player.dodge = Math.max(player.dodge, 3);
      adventure.carry(player, round(at.x), round(at.z), at.facing);
      if (!at.done) continue;
      land(adventure, player, ride);
      adventure.moveTo(player, at.x, at.z);
      tell(adventure);
    }
  },
  useItem: {
    canoe(adventure, player, { x, z }) {
      const spot = canoeSpot(adventure.land, x, z);
      if (!spot) { adventure.say(player, whyNot(adventure, x, z)); return; }
      if (adventure.take(player, { canoe: 1 })) adventure.add('canoe', spot.x, spot.z, { turn: round(spot.way / QUARTER) });
    },
  },
  use: {
    canoe(adventure, player, thing) {
      if (isDown(adventure, player) || ridesIn(adventure).has(player)) return;
      if (!thing.state.afloat) return;
      const river = adventure.land.map.wild?.river, lane = river && laneOf(river);
      if (!lane) return;
      const { at, off } = onLane(lane, thing.x, thing.z), riders = [...ridesIn(adventure).values()], berth = berthFor(adventure, riders), from = round(at);
      ridesIn(adventure).set(player, { canoe: thing, from, off: round(off), x: round(player.x), z: round(player.z), berth: berth ?? 0, fast: speedFor(adventure, riders, berth ?? 0, from), full: berth === null, began: adventure.now });
      adventure.change(thing, { ridden: true, rider: adventure.key(player), fromX: round(player.x), fromZ: round(player.z) });
      tell(adventure);
    },
  },
};

/** Dry ground beside the river, for a page made for trying: less than twenty seconds above the sea. */
export function besideRiver(map: WorldMap): Spot {
  const lane = laneOf(map.wild!.river!)!;
  for (let at = lane.end - 225; at < lane.end; at += 0.5) {
    const { x, z, way } = laneAt(lane, at);
    // Down the screen from it, so that the river shows, and with room around.
    for (const side of [1, -1]) for (let off = 2.4; off < 4.2; off += 0.2) {
      const a = x + Math.cos(way) * off * side, b = z - Math.sin(way) * off * side, shore = map.wild!.shore(a, b);
      if ((a - x) * 0.67 + (b - z) * 0.74 > 1.6 && shore > 0.25 && shore < 0.6 && !map.wild!.decks!.some(d => Math.hypot(d.x - a, d.z - b) < 10) && !map.scenery.some(s => Math.hypot(s.x - a, s.z - b) < 2.6)) return { x: round(a), z: round(b) };
    }
  }
  return map.spawn;
}
