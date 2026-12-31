// What all enemies share in how a hit shows on them. How strong each part of it is comes from rules/features/reacts.ts.
import { reactsOf } from '../../../rules/features/reacts';
import type { SeenImp } from '../../fight';

/** The enemy as its figure sees it: a hit, being dazed and falling can take longer or shorter there. */
export function slower(imp: SeenImp, now: number): SeenImp {
  const { lasts, dazed, fall } = reactsOf(imp.kind);
  if (lasts === 1 && dazed === 1 && fall === 1) return imp;
  return { ...imp, hitAt: now - (now - imp.hitAt) / Math.max(0.1, lasts), t: imp.t / (imp.state === 'hurt' ? Math.max(0.1, dazed) : imp.state === 'dead' ? Math.max(0.1, fall) : 1) };
}
/** How white an enemy is, from about 1.5 down to below 0. sinceHit: in seconds, as `slower` gives it. */
export function whiteAt(kind: SeenImp['kind'], sinceHit: number, from = 1.6): number {
  const { white, lasts } = reactsOf(kind);
  return white > 0 ? from - (sinceHit * Math.max(0.1, lasts) * 11) / white : -1;
}
/** How much taller an enemy is for a moment, below 0 while it is squashed. much: how far a hit presses it together in the game, from 0 to 1. sinceHit: in seconds, as `slower` gives it. */
export const springOf = (kind: SeenImp['kind'], sinceHit: number, much: number): number =>
  (sinceHit < 0.4 ? Math.max(-0.65, Math.min(0.65, -much * reactsOf(kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26))) : 0);
