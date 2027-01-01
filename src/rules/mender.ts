// The Mender: an old spirit who sewed for the whole city once, and was sent away with the Spirit Tech. She sits in the Glowing Deeps and hums. What people do with her is in features/mender.ts.
import { hasCook } from './cook';
import type { Items } from './items';
import { fromMarket } from './market';
import type { WorldMap } from './map';
import { westBy } from './moved';
import { far } from './numbers';

type Spot = { readonly x: number; readonly z: number };
/** What Wim and the goals call her once she has said it. */
export const MENDER_NAME = 'Purla';
/** Above the Covered Pit on the screen, on open ground, 14 tiles from the enemy camp below it. Measured on `camped-10`. */
export const MENDER_AT: Spot = { x: 595.5, z: 648.7 };
/** Only on the divided land, with the larger market that Wim remembers. Everywhere else the light still waits in the temple. */
export const hasMender = (map: Pick<WorldMap, 'divided' | 'mountain' | 'market'>) => hasCook(map) && map.market === 'large';
/** Her broken statue in the ruined market, in its own tiles: beside the open way between the round temple and the gate. */
const STATUE = { r: 9.5, u: 13 } as const;
export const statueSpot = (map: WorldMap): Spot => fromMarket(STATUE.r, STATUE.u, westBy(map));

/** What she asks for: these from the bag, and the yarn that she lost around her, which is no item, so that nobody can eat, sell or lose it. */
export const FAVOR = { glowcap: 6 } as const satisfies Items;
/** Where that yarn lies. Everyone finds all of it themselves. */
export const YARN_AT: readonly Spot[] = [{ x: 582.2, z: 658 }, { x: 596, z: 637.4 }, { x: 605.7, z: 642.2 }];
/** How near people have to be to pick it up, to talk to her and to see the statue, in tiles, with some room for a message that comes late. */
export const MENDER_REACH = { yarn: 4, talk: 8, statue: 9 } as const;

/** The way to her from the gate of the market, where it turns. No wild enemy has its home this close to it, so that nobody who follows Wim there is attacked all the time. */
export const WAY_TO_HER: readonly Spot[] = ([[-22, 324], [9, 349], [37, 356], [79, 396], [82, 408], [161, 482], [187, 489], [281, 561], [309, 561], [351, 580], [387, 587], [406, 580], [420, 582], [441, 577], [469, 586], [546, 578], [574, 583], [588, 591], [600, 608], [604, 633], [597, 648]] as const).map(([x, z]) => ({ x, z }));
const CALM = 13;
export function isOnHerWay(map: Pick<WorldMap, 'divided' | 'mountain' | 'market'>, at: Spot): boolean {
  if (!hasMender(map)) return false;
  return WAY_TO_HER.some((b, i) => {
    const a = WAY_TO_HER[i - 1];
    if (!a) return false;
    const x = b.x - a.x, z = b.z - a.z, along = Math.max(0, Math.min(1, ((at.x - a.x) * x + (at.z - a.z) * z) / (x * x + z * z)));
    return far(at, { x: a.x + x * along, z: a.z + z * along }) < CALM;
  });
}
