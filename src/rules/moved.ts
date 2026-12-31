// Where a place is on land that has moved a part of an older one. Lists of places, such as the waystones, keep the numbers of the older land, and everybody who uses one asks here.
import type { WorldMap } from './map';

type Spot = { readonly x: number; readonly z: number };
type On = Pick<WorldMap, 'moved'> | undefined;
/** The same spot as far on as the ground there went, by whole tiles, so that it keeps its place in its tile. */
export function nowAt<S extends Spot>(map: On, spot: S): S {
  if (!map?.moved) return spot;
  const [x, z] = map.moved.to(spot.x, spot.z), dx = Math.round(x - spot.x), dz = Math.round(z - spot.z);
  return dx || dz ? { ...spot, x: spot.x + dx, z: spot.z + dz } : spot;
}
/** How far the ruined market and the trader's beach went. */
const NOT = { x: 0, z: 0 };
export const westBy = (map: On): Spot => map?.moved?.by ?? NOT;
/** The same for a spot that belongs to one of those two. */
export function inWest<S extends Spot>(map: On, spot: S): S { const by = map?.moved?.by; return by ? { ...spot, x: spot.x + by.x, z: spot.z + by.z } : spot; }
