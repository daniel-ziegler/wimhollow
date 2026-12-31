// What every way of showing damage shares: its colors, and where over an enemy a number begins.
import type { Element } from '../../pack/look';

export const CREAM = '#fff3c0', GOLD = '#ffc93d';
/** The numbers of each element, on any ground. */
export const TINTS: Partial<Record<Element, readonly [usual: string, strong: string]>> = { fire: ['#ffb27a', '#ff7a2e'], lightning: ['#b8f4ff', '#5fe3ff'], life: ['#d3f7b0', '#8fe06a'], wind: ['#dcfbee', '#a5efda'], shadow: ['#dc9cff', '#c565ff'], radiance: ['#fff0a6', '#ffdf5c'] };
/** How far over the head it begins, in tiles, clear of the health bar, and how tall the bosses are. */
export const OVER = 0.32, TALL = { wartlock: 3.9, bellwether: 3.6, seamantis: 3.9, knightshift: 2.5, snufferer: 4.6 } as const;
