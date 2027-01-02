// The stone path from the start to the Mushroom Hollow was led onto the bridge over the deep river when the land was divided. The last steps of the older one were left
// beside it: a strip along the cliff that leads nowhere. Becca wants it gone, so grass is drawn there. This is only for looks: the land itself stays as it is, because saved worlds stand on it.
import { noise, type Wild } from '../../../rules/forest';
import type { WorldMap } from '../../../rules/map';

/** The middle of the path that stays, from before the strip joins it to the bridge. */
const STAYS = [[185, 122.2], [187.5, 126], [189.3, 128], [190.8, 130], [192, 132], [193, 134], [193.3, 136], [192.7, 138], [192.5, 141], [193, 143], [194.4, 145.4]] as const;
/** That path's distance is a little less than it is, so that it stays as wide as it was. */
const AS_WIDE = 0.75;

/** How far a place on the cliff's side of that path is from its middle, or -1 anywhere else. */
function beside(x: number, z: number) {
  if (x < 188 || x > 206 || z < 126 || z >= 145) return -1;
  const i = STAYS.findIndex(([, to]) => to > z), [x0, z0] = STAYS[i - 1]!, [x1, z1] = STAYS[i]!;
  if (x <= x0 + (x1 - x0) * (z - z0) / (z1 - z0)) return -1;
  let near = 99;
  for (let n = 1; n < STAYS.length; n++) {
    const [ax, az] = STAYS[n - 1]!, [bx, bz] = STAYS[n]!, dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return near * AS_WIDE + (noise(x * 0.35, z * 0.35, 941) - 0.5) * 0.5;
}

/** Whether this place was on the strip. */
export const onOlderPath = (map: WorldMap, x: number, z: number) => map.divided === true && beside(x, z) >= 1;

/** The same land for drawing, without that strip. Only the divided land knows where its start ends, and only that has the strip. */
export function withoutOlderPath(old: Wild): Wild {
  const { path, stony, earthen } = old;
  if (!old.start) return old;
  return {
    ...old, path: (x, z) => Math.max(path(x, z), beside(x, z)), ...(earthen && { earthen: (x, z) => Math.max(earthen(x, z), beside(x, z)) }),
    ...(stony && { stony: (x, z) => { const far = beside(x, z), was = stony(x, z); return far < 0 ? was : Math.min(was, Math.max(0, 1.5 - far)); } }),
  };
}
