// The hiding places out in the wild that people look into, see features/finds.ts.
import { ROUND_MS } from './daytime';

/** How each looks, and how far from its middle it stops people. Saved by name, so never rename one. The first three are the older ones, and each of the others belongs to one area. */
export const HIDEAWAY = {
  looks: {
    bud: 0.6, log: 0.7, cap: 0.65,
    root: 0.8, giantacorn: 0.62, birchstump: 0.62, leafpile: 1, bell: 0.7, seedpod: 0.66, nook: 0.85, comb: 0.65, honeyjar: 0.68, downnest: 0.75, burrow: 0.9, spiralshell: 0.5, barrel: 0.68,
    trumpet: 0.65, lampod: 0.6, glowstone: 0.7, shelfstump: 0.75, fallenshelf: 0.7, crackedpuff: 0.75, puffnest: 0.8,
    cairnniche: 0.8, cloudnest: 0.85, needleheap: 1, nest: 0.75, steamcone: 0.75, warmbowl: 0.8, snowhole: 0.95, bigcone: 0.6, geode: 0.85, crystalnook: 0.9, iceblock: 0.9, icehole: 0.95,
  },
  /** Until there is something in it again: two days in the game, because Becca found one too quick. */
  back: 2 * ROUND_MS,
} as const;
export type HideawayLook = keyof typeof HIDEAWAY.looks;
