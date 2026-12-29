// The mushroom that cooks beside the stone path in the Mushroom Hollow, and what its riddle asks for. What people do with it is in features/cook.ts.
import type { ItemId } from './items';
import type { WorldMap } from './map';

/** Where it stands and where its pot does, a little to its right and in front of it. Only on the divided land that has the climb, on which this was measured: inside the calm around the Hollow's waystone, and on the way to the Wartlock. */
export const COOK_AT = { x: 283, z: 261 } as const, POT_AT = { x: 282.36, z: 262.41 } as const;
export const hasCook = (map: Pick<WorldMap, 'divided' | 'mountain'>) => Boolean(map.divided) && map.mountain === 'climb';

/** What lies beside its pot, and what of that the riddle asks for: a Lantern Soup. */
export const LARDER = ['dewberry', 'glowcap', 'acorn_squash', 'heartbeet', 'bellsquash', 'unicorn_carrot'] as const satisfies readonly ItemId[];
export type FromLarder = (typeof LARDER)[number];
export const isFromLarder = (value: unknown): value is FromLarder => (LARDER as readonly unknown[]).includes(value);
export const RIDDLE: readonly FromLarder[] = ['bellsquash', 'glowcap', 'glowcap'];
export const solvesRiddle = (mix: readonly FromLarder[]) => [...mix].sort().join() === [...RIDDLE].sort().join();
