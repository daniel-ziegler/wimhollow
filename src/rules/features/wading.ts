// The low pools of the Hot Springs, which people climb into (../pools.ts). Walking in is all there is to it, so this only says what nobody does in one.
import type { Feature } from './feature';

/** What a browser can ask for that is fighting, gathering or riding. Using things is stopped by `Land.reaches`. */
const DRY: ReadonlySet<string> = new Set(['combat', 'abilities', 'bow', 'fireball', 'healing', 'harp', 'spear', 'rightClicks', 'moreRightClicks', 'storm', 'chopping', 'mining', 'building', 'placing', 'furnishing', 'steed']);
export const isDry = (feature: string) => DRY.has(feature);
export const wading: Feature = {};
