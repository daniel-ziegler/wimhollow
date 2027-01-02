// Nothing stands on the painted paths of the larger mountain or on the one that leads there, because Becca wants every path free. Whatever is put up there asks `asideOf` for its spot, and this moves what older worlds had on them already.
import type { Adventure } from '../adventure';
import { climbPath } from '../climb-paths';
import type { Land } from '../land';
import { mountainPath } from '../mountain-path';
import { solidRadius, type ThingKind } from '../things';
import type { Feature } from './feature';

type Spot = { readonly x: number; readonly z: number };
/** So much stays free to each side of the middle of a path, and so far something goes for it at most, in tiles. */
const FREE = 1, MOST = 6;
/** Whether something this wide would stand on one of those. */
export const onClimbPath = (land: Pick<Land, 'map'>, { x, z }: Spot, radius: number) => land.map.mountain === 'climb' && (climbPath(x, z) - radius < FREE || mountainPath(land.map).some(([a, b]) => Math.abs(a - x) < FREE + radius + 0.01 && Math.hypot(a - x, b - z) - radius < FREE));
/** The same spot, or the closest open one beside the path. */
export function asideOf(land: Land, at: Spot, radius: number): Spot {
  if (!onClimbPath(land, at, radius)) return at;
  for (let far = 0.5; far <= MOST; far += 0.25) for (let i = 0; i < 24; i++) {
    const a = i / 12 * Math.PI, next = { x: Math.round((at.x + Math.sin(a) * far) * 100) / 100, z: Math.round((at.z + Math.cos(a) * far) * 100) / 100 };
    if (!onClimbPath(land, next, radius + 0.1) && land.beyond(next.x, next.z) === land.beyond(at.x, at.z) && land.isFree(next.x, next.z, radius + 0.4)) return next;
  }
  return at;
}
/** What the game itself puts there, and nothing that people made. Waystones see to themselves (waystones.ts), and what belongs to a camp stays as the camp is laid out. */
const KINDS: readonly ThingKind[] = ['ore_rock', 'shrine', 'hideaway', 'landmark'];

export const offPaths: Feature = {
  gear: true,
  open(adventure: Adventure) {
    for (const kind of KINDS) for (const thing of [...adventure.thingsOf(kind)]) {
      if (thing.state.camp) continue;
      const { x, z } = asideOf(adventure.land, thing, solidRadius(thing) ?? 0);
      if (x === thing.x && z === thing.z) continue;
      adventure.remove(thing); adventure.clearGround(x, z); adventure.add(kind, x, z, thing.state);
    }
  },
};
