// The mushroom that cooks among the trees of the Mushroom Hollow, and what its riddle asks for. What people do with it is in features/cook.ts.
import type { ItemId } from './items';
import type { Land } from './land';
import type { WorldMap } from './map';
import { far } from './numbers';

/** Where it stands and where its pot does, a little to its right and in front of it. Only on the divided land that has the climb, on which this was measured: about 20 tiles from the stone path, behind trees and on the way to nothing else. Becca wants people to find it by the smell of its soup, so it must not show from the path. */
export const COOK_AT = { x: 269, z: 293 } as const, POT_AT = { x: 268.36, z: 294.41 } as const;
/** Nobody is attacked this close to it or to the Mender, in tiles: farther than any kind strikes. */
const QUIET = 11;
export const isByCook = (land: Pick<Land, 'ofKind'>, at: { x: number; z: number }): boolean => { for (const kind of ['mushroom_cook', 'mender'] as const) for (const one of land.ofKind(kind)) if (far(one, at) < QUIET) return true; return false; };
export const hasCook = (map: Pick<WorldMap, 'divided' | 'mountain'>) => Boolean(map.divided) && map.mountain === 'climb';

/** What lies beside its pot. Four of these go in, one after the other, and none of them twice. */
export const LARDER = ['dewberry', 'glowcap', 'acorn_squash', 'heartbeet', 'bellsquash', 'unicorn_carrot'] as const satisfies readonly ItemId[];
export type FromLarder = (typeof LARDER)[number];
export const PLACES = 4;
const isFromLarder = (value: unknown): value is FromLarder => (LARDER as readonly unknown[]).includes(value);
export const isMix = (value: unknown): value is FromLarder[] => Array.isArray(value) && value.length === PLACES && value.every(isFromLarder) && new Set(value).size === PLACES;

/** The colors as people see them on the pictures. */
const COLOR: Readonly<Record<FromLarder, string>> = { dewberry: 'purple', glowcap: 'blue', acorn_squash: 'orange', heartbeet: 'pink', bellsquash: 'orange', unicorn_carrot: 'orange' };
const areBeside = (mix: readonly FromLarder[], a: (item: FromLarder) => boolean, b: (item: FromLarder) => boolean) => mix.some((item, i) => i > 0 && ((a(item) && b(mix[i - 1]!)) || (b(item) && a(mix[i - 1]!))));
/** Its riddle. Only one mix fits all of these, and none of them can be left out: tests/cook.test.ts tries every mix. It goes like this: something that glows would touch an orange end, so berry and heart are in the middle, and so on. */
export const RIDDLE: readonly { says: string; fits(mix: readonly FromLarder[]): boolean }[] = [
  { says: 'First and last wear the same color.', fits: mix => COLOR[mix[0]!] === COLOR[mix[mix.length - 1]!] },
  { says: 'If it shines at night, keep it off orange.', fits: mix => !areBeside(mix, item => item === 'glowcap', item => COLOR[item] === 'orange') },
  { says: 'One thing dug out of the ground. Not two!', fits: mix => mix.filter(item => item === 'heartbeet' || item === 'unicorn_carrot').length === 1 },
  { says: 'The bell rings before the heart beats.', fits: mix => mix.includes('bellsquash') && mix.indexOf('bellsquash') < mix.indexOf('heartbeet') },
  { says: 'Berries won’t sit next to acorns.', fits: mix => !areBeside(mix, item => item === 'dewberry', item => item === 'acorn_squash') },
];
/** Which line of the riddle this mix breaks first. -1: none, so it is right. */
export const breaks = (mix: readonly FromLarder[]) => RIDDLE.findIndex(line => !line.fits(mix));
