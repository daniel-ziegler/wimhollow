// The dirt path from where people arrive to the bridge of the mountain. It appears once someone has beaten the Wartlock (`features/ending.ts`).
// It is only for the eye: nobody walks differently on it, and it weaves between the trees, so none of them makes way.
import type { Wild } from './forest';
import { isBeyond } from './mountain';
import { along, trailTo } from './trail';

/** On `forest-14`. The last point lies past the bridge's first planks, because the path gets thin at its end. */
const TO_MOUNTAIN: Parameters<typeof trailTo>[0] = [
  [52.5, 68.5], [51.5, 63.6], [49.4, 59.1], [46.4, 55.4], [42.6, 52.9], [38.5, 51], [35.3, 48.3], [32.9, 44.4], [30.4, 40.1], [27.8, 36], [25.4, 32], [22.6, 28.8], [19, 26.6], [15.4, 24.1], [12.3, 20.5], [9.1, 16.8], [6.6, 14.2], [3, 10.3],
];
/** Spots along its middle, about a tile apart. */
export const MOUNTAIN_PATH = along(TO_MOUNTAIN);
const trail = trailTo(TO_MOUNTAIN);

/** The same land with the path on it. */
export function withMountainPath(old: Wild): Wild {
  const joined = (path: Wild['path']): Wild['path'] => (x, z) => { const before = path(x, z); return before < 0.3 || isBeyond(x, z) || old.shore(x, z) < 0.9 ? before : Math.min(before, trail(x, z)); };
  return { ...old, path: joined(old.path), earthen: joined(old.earthen ?? old.path) };
}
