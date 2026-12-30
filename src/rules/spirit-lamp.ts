// The Spirit Lamp, whose recipe Ondalo sells: no enemy appears where its light falls (features/imps.ts, features/dens.ts). Becca asked that this is true for exactly the light that people see.
// It works day and night. Enemies from outside can still walk in, and those who were there before the lamp stay until they are beaten or nobody is near, and then never come back.
import type { Land } from './land';
import { far } from './numbers';

interface Spot { readonly x: number; readonly z: number }
/** How far its light reaches, in tiles. The picture draws it as wide (view/features/spirit-lamp.ts and lampOf in view/things.ts). */
export const LAMPLIGHT_REACH = 16;
/** Whether the light of any Spirit Lamp falls there. Asked anew each time, so it holds from the first moment after a restart. */
export const inLamplight = (land: Pick<Land, 'ofKind'>, at: Spot): boolean => { for (const lamp of land.ofKind('spirit_lamp')) if (far(lamp, at) < LAMPLIGHT_REACH) return true; return false; };

/** Room that a boss needs around its place, on lands that don't say how large its clearing is. */
const BOSS = 10;
/** Whether a lamp there would shine on the home of a boss, or of the first imps, whom every newcomer has to meet. Those always come back, so no lamp goes there, or its promise would be broken. */
export function shinesOnHome({ map }: Pick<Land, 'map'>, at: Spot): boolean {
  const first = map.places?.firstImps, homes = [map.boss, map.arena, map.mantis, map.ram, first && { x: first[0], z: first[1], radius: 2 }];
  return homes.some(home => home && far(home, at) < LAMPLIGHT_REACH + ('radius' in home && typeof home.radius === 'number' ? home.radius : BOSS));
}
