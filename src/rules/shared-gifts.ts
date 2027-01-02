// What patches can give to somebody else, in a few plain numbers: for Radiance's light (a third of it) and for a banner that somebody plants (all of it). Who has what right now is in features/gifts.ts.
import { type ItemId } from './items';
import { cellsOf, type Placed } from './patchwork';

/** Harder or faster blows, critical hits, less harm, as a part, and health for each second. */
export interface Gift { readonly stronger?: number; readonly quicker?: number; readonly crits?: number; readonly guards?: number; readonly heals?: number }
/** What each patch does for others. A heart gives its health back over a few seconds. Whatever isn't here works at one moment, or changes how a weapon is used, so there is nothing to hand on. */
export const SHARED: { readonly [I in ItemId]?: Gift } = { cloth_heart: { heals: 7 }, lucky_penny: { crits: 0.15 }, ladybird: { stronger: 0.15 }, quick_feather: { quicker: 0.35 }, bluebell: { guards: 0.1 } };
const three = (n: number) => Math.round(n * 1000) / 1000;
/** Two gifts together, the second one only in part. They add up. Less harm does so as two shields do, one behind the other, so that it never comes to nothing at all. */
export const plus = (a: Gift, b: Gift, part = 1): Gift => { const out: { [K in keyof Gift]: number } = { ...a }; for (const [what, much] of Object.entries(b) as [keyof Gift, number][]) { const had = out[what] ?? 0, more = much * part; (out as Record<string, number>)[what] = three(what === 'guards' ? 1 - (1 - had) * (1 - more) : had + more); } return out; };
/** What all patches that touch these pieces give together, each so much of what it does. Several patches add up. */
export function giftBeside(pieces: readonly Placed[], around: readonly Placed[], part: number): Gift {
  const at = around.flatMap(cellsOf);
  return pieces.filter(p => SHARED[p.item] && !around.includes(p) && cellsOf(p).some(([x, y]) => at.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1))).reduce((all, p) => plus(all, SHARED[p.item]!, part), {} as Gift);
}
