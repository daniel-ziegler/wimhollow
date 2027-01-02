// On trial, only in the lab (`&tank=hearts`, client/alone.ts): hearts and the Bluebell answer whatever goes off beside them, so they are worth the most in the middle of a patchwork and hardly anything in a corner.
// Something goes off: a Finisher, a dash, Shift, or any patch of a chain. What they do is in features/ringing.ts, and what each touches is `rings` in `work` (patchwork.ts).
import type { ItemId } from './items';

/** on: the new way. Off, hearts and the Bluebell are as in the game, to compare. bell: how much less harm someone takes for each ring, how long each lasts in milliseconds, and how many there can be. near: nothing rings with no enemy this close, so that nobody heals by dashing about. */
export const RINGS = { on: false, bell: { guards: 0.05, lasts: 4000, most: 6 }, near: 9 };
/** What each kind of heart heals its owner each time. */
export const BEATS: { readonly [I in ItemId]?: number } = { cloth_heart: 4, quilted_heart: 6, gem_heart: 9 };
export const ringsBy = (item: ItemId): boolean => RINGS.on && (item === 'bluebell' || item in BEATS);
