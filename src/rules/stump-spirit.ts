// The grumpy old spirit that sleeps on a hollow stump in the Birch Grove, and the yellow leaves that lead there. What people do with it is in features/stump-spirit.ts.
import { hasCook } from './cook';
import type { WorldMap } from './map';

/** Becca asked for a name. The cook tells it to people. */
export const SPIRIT_NAME = 'Burlwick';
/** The middle of its stump, close to the waystone of the Birch Grove, as Becca wants it, with nothing in front that would hide it. Only on the land that has the cook. */
export const SPIRIT_AT = { x: 479, z: 80 } as const;
export const hasSpirit = (map: Pick<WorldMap, 'divided' | 'mountain'>) => hasCook(map);
/** Patches of yellow leaves from the mushroom cook to the spirit, always there. From each one the next is just at the edge of what a computer's screen shows, sometimes left and sometimes right of the way, because Becca wants people to look for them. Every spot was measured: free ground, on the shortest way that can be walked, with no tree in front. */
export const LEAVES_AT: readonly (readonly [x: number, z: number])[] = [[275, 281.5], [280, 270.5], [289, 265], [290, 254.5], [299.5, 246.5], [306, 237.5], [321, 232], [312.5, 221], [325.5, 211], [334, 200], [347.5, 198.5], [359, 200], [370, 188], [380.5, 179.5], [393, 181], [396, 168], [409, 158.5], [418.5, 148.5], [431, 144], [434.5, 131], [446.5, 127], [443, 114], [454, 106.5], [462, 92.5], [477, 89]];
