// Blows that bring enemies together instead of pushing them away: the sweeps of the Nightglass Halberd (`gathers` in WEAPONS), and what its hook swings around. The browser asks here too, so that an enemy goes there at once on your own screen.
import { wrap } from './imps';

type Spot = { readonly x: number; readonly z: number };
/** Where a blow drags an enemy: which way, and how many tiles. */
export interface Pull { readonly way: number; readonly tiles: number }
/** most: nobody goes further than that by one blow. leaves: so far from the middle they stop, because they would only push each other away again. least: even whoever stands there already gives way so much, or they wouldn't flinch. All in tiles. */
export const GATHER = { most: 1.9, leaves: 0.3, least: 0.12 };

/** Toward the spot so many tiles ahead of a person who looks this way. comes: how easily this kind is moved (`pushed` in its `power`).
 * Whoever stands behind the person goes around them and not through them. */
export function pullOf(person: Spot, dir: number, ahead: number, who: Spot, comes = 1): Pull {
  const dx = person.x + Math.sin(dir) * ahead - who.x, dz = person.z + Math.cos(dir) * ahead - who.z, off = wrap(Math.atan2(who.x - person.x, who.z - person.z) - dir);
  const way = Math.abs(off) > Math.PI / 2 ? dir + off - Math.sign(off) * Math.PI / 2 : Math.atan2(dx, dz);
  return { way, tiles: Math.max(GATHER.least, Math.min(GATHER.most, Math.hypot(dx, dz) - GATHER.leaves)) * comes };
}
