// The grumpy old spirit that sleeps on a hollow stump in the Birch Grove, and the yellow leaves that lead there. What people do with it is in features/stump-spirit.ts.
import { hasCook } from './cook';
import type { WorldMap } from './map';

/** Becca asked for a name. The cook tells it to people. */
export const SPIRIT_NAME = 'Burlwick';
/** The middle of its stump, in the lupines left of the waystone of the Birch Grove, where Becca circled it on a picture. Only on the land that has the cook. */
export const SPIRIT_AT = { x: 464.9, z: 87.6 } as const;
/** The small clearing in the flowers around it, on the screen from the middle of its stump: wide enough for the mount that it calls, with nothing in front of either (`MOUNT_BY`). */
export const CLEARING = { right: -1.2, down: 1.2, wide: 4.4, deep: 3.6 } as const;
/** Where the mount comes up beside the stump: to the left on the screen, and toward people. */
export const MOUNT_BY = { right: -3.2, down: 2.2 } as const;
export const hasSpirit = (map: Pick<WorldMap, 'divided' | 'mountain'>) => hasCook(map);
/** Single yellow leaves on the ground, one after the other, from the mushroom cook to the spirit. They wind a little, 3 to 7 tiles apart, and are always there. Every spot was measured: free ground on a way around the areas where many enemies live. No enemy has its home near one (`DENS.leaves`). */
export const LEAVES_AT: readonly (readonly [x: number, z: number])[] = [[276.8, 295.6], [281.5, 291.7], [285, 292], [290.5, 290.5], [296.1, 287.4], [300.9, 287.5], [304.6, 291.9], [307.8, 295.7], [311.9, 298.4], [317.5, 295.2], [321.2, 293.7], [324.9, 291.7], [328.1, 288.5], [331.6, 287], [335.9, 282.4], [340, 283.5], [342.4, 279.7], [347.2, 275.5], [351.1, 273.3], [354.4, 274.9], [360.5, 274.1], [364.5, 274.4], [370.9, 273.2], [374.1, 271.5], [377.1, 269.4], [375.9, 265], [377, 258.9], [377.7, 255.3], [379.1, 251.8], [381.1, 247.8], [382.9, 243.3], [388, 239.3], [385.3, 233.4], [384.5, 227.5], [387.1, 223.8], [390.8, 219.7], [393.5, 215.5], [393.4, 210.8], [393.8, 207.6], [393.4, 202.4], [397.3, 199.3], [397.6, 193.2], [402.4, 189.4], [407.1, 188.3], [411.3, 184.9], [411.8, 180.2], [414.5, 176.8], [416.3, 170.9], [420.2, 166.2], [423.3, 167], [424.5, 161.5], [429.4, 157.1], [429.5, 151], [430.6, 145.7], [432.6, 140.3], [435.8, 137.1], [438.3, 134.3], [441.5, 131.4], [445, 126], [445.5, 120.9], [446.1, 115.6], [447.6, 109.3], [453.3, 107.3], [456.2, 105.8], [459.8, 101.2], [462.7, 97.7], [462.4, 93.6], [466.4, 90.6]];
