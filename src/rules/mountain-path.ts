// The dirt path from where people arrive to the bridge of the mountain. It appears once someone has beaten the Wartlock (`features/ending.ts`).
// It is only for the eye: nobody walks differently on it, and it weaves between the trees, so none of them makes way.
import type { Wild } from './forest';
import type { WorldMap } from './map';
import { along, trailTo } from './trail';

/** On `forest-14`. The last point lies past the bridge's first planks, because the path gets thin at its end. */
const TO_MOUNTAIN: Parameters<typeof trailTo>[0] = [
  [52.5, 68.5], [51.5, 63.6], [49.4, 59.1], [46.4, 55.4], [42.6, 52.9], [38.5, 51], [35.3, 48.3], [32.9, 44.4], [30.4, 40.1], [27.8, 36], [25.4, 32], [22.6, 28.8], [19, 26.6], [15.4, 24.1], [12.3, 20.5], [9.1, 16.8], [6.6, 14.2], [3, 10.3],
];
/** The same to the larger mountain, whose bridge begins further up the screen. */
const TO_CLIMB: Parameters<typeof trailTo>[0] = [...TO_MOUNTAIN.slice(0, -3), [8.6, 17.4], [4.2, 14.6], [-0.4, 11.8], [-4.9, 8.8], [-8.3, 5.4], [-10.5, 2.2], [-12.1, 0.1], [-14.4, -2.4]];
const PATHS = { islands: { spots: along(TO_MOUNTAIN), trail: trailTo(TO_MOUNTAIN) }, climb: { spots: along(TO_CLIMB), trail: trailTo(TO_CLIMB) } };
const pathOf = ({ mountain }: Pick<WorldMap, 'mountain'>) => PATHS[mountain === 'climb' ? 'climb' : 'islands'];
/** Spots along its middle, about a tile apart. */
export const mountainPath = (map: Pick<WorldMap, 'mountain'>) => pathOf(map).spots;

/** The same land with the path on it. */
export function withMountainPath(map: Pick<WorldMap, 'mountain'>, old: Wild): Wild {
  const { trail } = pathOf(map);
  const joined = (path: Wild['path']): Wild['path'] => (x, z) => { const before = path(x, z); return before < 0.3 || old.beyond?.(x, z) || old.shore(x, z) < 0.9 ? before : Math.min(before, trail(x, z)); };
  return { ...old, path: joined(old.path), earthen: joined(old.earthen ?? old.path) };
}
