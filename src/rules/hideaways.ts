// The hiding places out in the wild that people look into, see features/finds.ts.
import { ROUND_MS } from './daytime';

/** How each looks, and how far from its middle it stops people. Saved by name, so never rename one. */
export const HIDEAWAY = { looks: { bud: 0.6, log: 0.7, cap: 0.65 }, /** Until there is something in it again: a day in the game. */ back: ROUND_MS } as const;
export type HideawayLook = keyof typeof HIDEAWAY.looks;
export const AREAS_WITH_BUDS = ['flowers'] as const;
