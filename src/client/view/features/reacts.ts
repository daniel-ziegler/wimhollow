// What all enemies share in how a hit shows on them. How strong each part of it is comes from rules/features/reacts.ts.
// A large one hardly gives way, and blows that follow each other quickly don't begin its flinch anew: see docs/guide/effects.md.
import type { ImpKind } from '../../../rules/features/kinds';
import { reactsOf, type Reacts } from '../../../rules/features/reacts';
import type { SeenImp } from '../../fight';
import { shareOf } from '../../others';

/** In tiles: up to a thistle imp's height, a body gives way as much as it can. */
const LIGHT = 1.45;
/** How much of a blow moves one this high, from 0 to 1. */
export const softFor = (kind: ImpKind, high: number): number => Math.min(1, LIGHT / Math.max(LIGHT, high)) ** (1.3 * reactsOf(kind).calm);
/** For so many milliseconds after a blow moved it, further ones don't. A small one is moved by nearly all of them. */
export const restOf = (soft: number): number => 140 + 700 * (1 - soft);
/** And for so long after it got white, it doesn't again, or a group would make it flicker. */
export const WHITE_RESTS = 150;

/** The enemy as its figure sees it: a hit, being dazed and falling can take longer or shorter there. movedAt, litAt: the last blow that moved it and that made it white. */
export function slower(imp: SeenImp, now: number, soft: number, movedAt: number, litAt: number, /** Whose blow made it white. */ litBy: number | undefined): SeenImp {
  const { lasts, dazed, fall } = reactsOf(imp.kind);
  return { ...imp, soft, litAt, ...(litBy !== undefined && { hitBy: litBy }), hitAt: now - (now - movedAt) / Math.max(0.1, lasts), t: imp.t / (imp.state === 'hurt' ? Math.max(0.1, dazed) : imp.state === 'dead' ? Math.max(0.1, fall) : 1) };
}
/** How this very one responds to blows: as its kind does, and less the larger it is. Figures ask this and not reactsOf. */
export function reactsFor({ kind, soft = 1 }: SeenImp): Readonly<Reacts> {
  const reacts = reactsOf(kind);
  return soft === 1 ? reacts : { ...reacts, bend: reacts.bend * soft, squash: reacts.squash * soft, jerk: reacts.jerk * soft };
}
/** How white an enemy is, from about 1.5 down to below 0. */
export function whiteAt({ kind, hitAt, litAt = hitAt, hitBy }: SeenImp, now: number, from = 1.6): number {
  const { white } = reactsOf(kind);
  return white > 0 ? from * shareOf(hitBy) - ((now - litAt) / 1000 * 11) / white : -1;
}
/** How much taller an enemy is for a moment, below 0 while it is squashed. much: how far a hit presses it together in the game, from 0 to 1. sinceHit: in seconds, as `slower` gives it. */
export const springOf = (imp: SeenImp, sinceHit: number, much: number): number =>
  (sinceHit < 0.4 ? Math.max(-0.65, Math.min(0.65, -much * reactsFor(imp).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26))) : 0);
