// The Silver Shield flies out, turns and comes back to whoever threw it, and hits everyone on its way once out and once back. Only in worlds with gear.
// Its numbers are THROW in shield.ts. The browser works out the same flight by itself (client/shield-flight.ts), so nothing about it is sent.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { CATCHES, caught, enemiesNear, foesIn, grandOf, hurled, HURLS, impsIn, isDown, weaponOf, type Blow, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import type { Imp } from './imps';
import { kindOf } from './kinds';
import { homeWay, outTime, outWay, setAway, THROW } from './shield';
import { STEP_MS } from '../config';

interface Spot { x: number; z: number }
/** How far it flies this way before something solid stops it. Both sides ask this. */
export function throwsTo(land: { stopsShot(x: number, z: number, radius: number): boolean }, from: Spot, dir: number, most: number): number {
  let long = 0;
  while (long < most && !land.stopsShot(from.x + Math.sin(dir) * (long + 0.3), from.z + Math.cos(dir) * (long + 0.3), 0.15)) long += 0.1;
  return Math.min(long, most);
}

/** off: when it left the hand. met: whom it has hit on this way, out or back. */
interface Flight { from: Spot; at: Spot; dir: number; far: number; off: number; back: boolean; /** How far it has come back so far, if nobody pulled it. */ gone: number; /** They pulled it back to block. */ pulled: boolean; met: Set<Imp | Foe>; blow: Blow; move: number }
const flights = new WeakMap<Adventure, Map<Player, Flight>>();
const flightsIn = (adventure: Adventure) => flights.get(adventure) ?? flights.set(adventure, new Map()).get(adventure)!;

HURLS.silver_shield = (adventure, player, dir, blow, move) => {
  const from = { x: player.x, z: player.z }, big = buildOf(adventure, player).slots.weapon?.bigger ?? 1, grand = grandOf(adventure, player);
  flightsIn(adventure).set(player, { from, at: { ...from }, dir, far: throwsTo(adventure.land, from, dir, THROW.far * big * grand.reach), off: adventure.now, back: false, gone: 0, pulled: false, met: new Set(), blow: { ...blow, damage: blow.damage * grand.power }, move });
  setAway(adventure, player, true);
};

/** Hits whoever stands along this piece of its way. */
function meets(adventure: Adventure, player: Player, flight: Flight, to: Spot) {
  const { at, met, blow, back, move } = flight, /* Pulled back, it hits as hard as on the way out. */ home = flight.pulled ? 1 : THROW.back, dx = to.x - at.x, dz = to.z - at.z, long = Math.hypot(dx, dz), dir = long > 0.01 ? Math.atan2(dx, dz) : flight.dir;
  for (const who of enemiesNear(adventure, at, long + THROW.wide + 2)) {
    if (met.has(who) || ('kind' in who ? !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who))) continue;
    const t = long > 0.01 ? Math.max(0, Math.min(1, ((who.x - at.x) * dx + (who.z - at.z) * dz) / long ** 2)) : 0, wide = 'kind' in who ? kindOf(who).target : who.radius;
    if (Math.hypot(who.x - at.x - dx * t, who.z - at.z - dz * t) > THROW.wide + wide) continue;
    met.add(who);
    hurled(adventure, player, who, dir, back ? { ...blow, damage: blow.damage * home, stagger: blow.stagger * home } : blow, move);
  }
}
/** One step of it. Returns whether it is back. */
function flies(adventure: Adventure, player: Player, flight: Flight): boolean {
  const { from, dir } = flight, since = adventure.now - flight.off, out = outTime(flight.far);
  if (!flight.back) {
    const on = outWay(flight.far, since), to = { x: from.x + Math.sin(dir) * on, z: from.z + Math.cos(dir) * on };
    meets(adventure, player, flight, to); flight.at = to;
    if (since >= out) { flight.back = true; flight.met.clear(); }
    return false;
  }
  const way = homeWay(since - out), gap = far(flight.at, player), goes = Math.min(gap, flight.pulled ? THROW.pull * STEP_MS / 1000 : way - flight.gone), to = gap > 0.01 ? { x: flight.at.x + (player.x - flight.at.x) / gap * goes, z: flight.at.z + (player.z - flight.at.z) / gap * goes } : flight.at;
  flight.gone = way; meets(adventure, player, flight, to); flight.at = to;
  return far(to, player) <= THROW.near;
}

const drops = (adventure: Adventure, player: Player) => { if (flightsIn(adventure).delete(player)) setAway(adventure, player, false); };
const comes = (adventure: Adventure, player: Player, flight: Flight) => { drops(adventure, player); caught(adventure, player, flight.dir, flight.blow.damage, flight.move); };
/** It turns around wherever it is and comes back much faster. Returns whether it was away. */
export function pullBack(adventure: Adventure, player: Player): boolean {
  const flight = flightsIn(adventure).get(player);
  if (!flight || flight.pulled) return false;
  if (!flight.back) flight.met.clear();
  return flight.back = flight.pulled = true;
}
/** The browser of whoever threw it is this far ahead, in tiles. */
const EARLY = 4;
CATCHES.now = (adventure, player) => {
  const flight = flightsIn(adventure).get(player);
  if (flight && !flight.pulled && !(flight.back && far(flight.at, player) < EARLY)) return false;
  if (flight) { meets(adventure, player, flight, player); comes(adventure, player, flight); }
  return true;
};
export const shieldThrow: Feature = {
  gear: true,
  left: drops,
  step(adventure) {
    for (const [player, flight] of [...flightsIn(adventure)]) {
      // Whoever falls, puts it away or is moved somewhere else has it back at once.
      if (isDown(adventure, player) || !HURLS[weaponOf(wornBy(adventure, player))] || far(flight.at, player) > 25) { drops(adventure, player); continue; }
      if (flies(adventure, player, flight)) comes(adventure, player, flight);
    }
  },
};
