// The right click of a shield: it flies out, turns and comes back to whoever threw it, and hits everyone on its way once out and once back. Its damage makes far more Grudge than a hit. The Silver Shield also takes everyone along on its way back. Only in worlds with gear.
// Its numbers are THROWS in shield.ts, and the blow is `special` in WEAPONS (combat.ts). The browser works out the same flight by itself (client/shield-flight.ts), so nothing about it is sent.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { far } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { CATCHES, caught, enemiesNear, foesIn, hurled, impsIn, isDown, special, stun, WEAPONS, weaponOf, type Blow, type Foe } from './combat';
import { brimsAlong } from './energy';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { DRAG, type Imp } from './imps';
import { comesAlong, isLarge, kindOf, LARGE } from './kinds';
import { shieldsBy } from './helping';
import { homeWay, isThrown, outTime, outWay, setAway, throwGrudge, THROWS, type Thrown } from './shield';

interface Spot { x: number; z: number }
/** How far it flies this way before something solid stops it. Both sides ask this. */
export function throwsTo(land: { stopsShot(x: number, z: number, radius: number): boolean }, from: Spot, dir: number, most: number): number {
  let long = 0;
  while (long < most && !land.stopsShot(from.x + Math.sin(dir) * (long + 0.3), from.z + Math.cos(dir) * (long + 0.3), 0.15)) long += 0.1;
  return Math.min(long, most);
}

/** off: when it left the hand. met: whom it has hit on this way, out or back. struck: it has hit somebody, and the first of them counts as the end of a combo. grudge: how many times its damage counts as Grudge. */
interface Flight { item: Thrown; from: Spot; at: Spot; dir: number; far: number; wide: number; off: number; back: boolean; /** How far it has come back so far. */ gone: number; met: Set<Imp | Foe>; /** Friends it has protected. */ had: Set<Player>; struck: boolean; blow: Blow; grudge: number }
const flights = new WeakMap<Adventure, Map<Player, Flight>>();
const flightsIn = (adventure: Adventure) => flights.get(adventure) ?? flights.set(adventure, new Map()).get(adventure)!;
const lastOf = (item: Thrown) => WEAPONS[item].moves.length - 1;

const throwIt: Ability = {
  wait: 6000,
  use(adventure, player, { dir, power }, piece, build) {
    const { item } = piece;
    // As an off-hand, which only the older kind of gear has, it is worn and does nothing.
    if (!isThrown(item) || piece !== build.slots.weapon && build.slots.weapon?.item !== item || flightsIn(adventure).has(player)) return false;
    const own = THROWS[item], blow = WEAPONS[item].special;
    return special(adventure, player, dir, () => {
      const from = { x: player.x, z: player.z };
      flightsIn(adventure).set(player, { item, from, at: { ...from }, dir, far: throwsTo(adventure.land, from, dir, own.far * piece.bigger), wide: own.wide * piece.bigger, off: adventure.now, back: false, gone: 0, met: new Set(), had: new Set(), struck: false, blow: { ...blow, damage: blow.damage * power }, grudge: throwGrudge(item, piece.grudge) });
      setAway(adventure, player, true);
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { acorn_shield: throwIt, silver_shield: throwIt });

/** Hits whoever stands along this piece of its way. */
function meets(adventure: Adventure, player: Player, flight: Flight, to: Spot) {
  const { item, at, met, blow, back } = flight, own = THROWS[item], dx = to.x - at.x, dz = to.z - at.z, long = Math.hypot(dx, dz), dir = long > 0.01 ? Math.atan2(dx, dz) : flight.dir;
  shieldsBy(adventure, player, at, to, flight.had);
  for (const who of enemiesNear(adventure, at, long + flight.wide + 2)) {
    if (met.has(who) || ('kind' in who ? !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who))) continue;
    const t = long > 0.01 ? Math.max(0, Math.min(1, ((who.x - at.x) * dx + (who.z - at.z) * dz) / long ** 2)) : 0, wide = 'kind' in who ? kindOf(who).target : who.radius;
    if (Math.hypot(who.x - at.x - dx * t, who.z - at.z - dz * t) > flight.wide + wide) continue;
    met.add(who);
    const part = back ? own.back : 1, gap = far(who, player), comes = back && own.pulls > 0 && 'kind' in who ? Math.max(0, gap - own.pulls) * comesAlong(who) : 0;
    const way = back && own.pulls ? Math.atan2(player.x - who.x, player.z - who.z) : dir;
    // Small ones come all the way, and less the higher their rank. Large ones hardly move and only stagger, and those that nothing moves (`steady` in kinds/kind.ts) stay where they are, as bosses do.
    if (comes > 0 && 'kind' in who && isLarge(who)) stun(adventure, who, LARGE.staggers);
    hurled(adventure, player, who, way, { ...blow, damage: blow.damage * part, stagger: blow.stagger * part, ...(back && own.pulls > 0 && { push: comes * DRAG.tile, drag: true }) }, flight.struck ? 0 : lastOf(item), flight.grudge);
    flight.struck = true;
  }
}
/** One step of it. Returns whether it is back. */
function flies(adventure: Adventure, player: Player, flight: Flight): boolean {
  const { from, dir } = flight, own = THROWS[flight.item], since = adventure.now - flight.off, out = outTime(own, flight.far);
  if (!flight.back) {
    const on = outWay(own, flight.far, since), to = { x: from.x + Math.sin(dir) * on, z: from.z + Math.cos(dir) * on };
    meets(adventure, player, flight, to); flight.at = to;
    if (since >= out) { flight.back = true; flight.met.clear(); }
    return false;
  }
  const way = homeWay(own, since - out), gap = far(flight.at, player), goes = Math.min(gap, way - flight.gone), to = gap > 0.01 ? { x: flight.at.x + (player.x - flight.at.x) / gap * goes, z: flight.at.z + (player.z - flight.at.z) / gap * goes } : flight.at;
  flight.gone = way; meets(adventure, player, flight, to); flight.at = to;
  return far(to, player) <= own.near;
}

const drops = (adventure: Adventure, player: Player) => { if (flightsIn(adventure).delete(player)) setAway(adventure, player, false); };
const comes = (adventure: Adventure, player: Player, flight: Flight) => { drops(adventure, player); caught(adventure, player, flight.dir, flight.blow.damage, lastOf(flight.item)); };
/** The browser of whoever threw it is this far ahead, in tiles: about 150 ms of its way home. */
const EARLY = 6.2;
CATCHES.now = (adventure, player) => {
  const flight = flightsIn(adventure).get(player);
  if (flight && !(flight.back && far(flight.at, player) < EARLY)) return false;
  if (flight) { meets(adventure, player, flight, player); comes(adventure, player, flight); }
  return true;
};
export const shieldThrow: Feature = {
  gear: true,
  left: drops,
  step(adventure) {
    for (const [player, flight] of [...flightsIn(adventure)]) {
      // Whoever falls, puts it away or is moved somewhere else has it back at once.
      if (isDown(adventure, player) || weaponOf(wornBy(adventure, player)) !== flight.item || far(flight.at, player) > 25) { drops(adventure, player); continue; }
      brimsAlong(adventure, player);
      if (flies(adventure, player, flight)) comes(adventure, player, flight);
    }
  },
};
