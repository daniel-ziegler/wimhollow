// The ground that shows where a strong enemy will be when it comes for someone who shoots from afar (rules/features/kinds/closers.ts).
import { closerOf, flightOf, wayIn } from '../../../rules/features/kinds/closers';
import { clamp } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import type { Strip } from './figures';
import { kindOf } from '../../../rules/features/kinds';

/** It winds up, or is on its way. */
export const closing = (imp: SeenImp) => (imp.state === 'crouch' || imp.state === 'spring') && wayIn(imp.form) > 0;
/** How far along it is on its way, from 0 to 1. */
export const wayDone = (imp: SeenImp) => clamp(imp.t / flightOf(closerOf(imp.kind)!, imp.form));

/** The Blarebell turns around first, and the ground would swing around with it. */
const TURNS = 200;
/** The leap has a circle where it lands, and the others the whole way. */
export function closerStrip(imp: SeenImp): Strip | null {
  if (!closing(imp)) return null;
  const C = closerOf(imp.kind)!, { size = 1, reach = 1 } = kindOf(imp).power ?? {}, long = wayIn(imp.form), lands = imp.kind === 'imp', wide = C.wide * reach * (lands ? size : 1);
  const at = { long: lands ? 0 : long, wide, ahead: lands ? long : 0, back: imp.kind === 'oompaw', look: imp.kind === 'thistlurk' ? 'whirl' as const : 'plain' as const };
  return imp.state === 'crouch' ? { ...at, fill: clamp(imp.t / (C.wind - 60)), show: clamp((imp.t - (at.back ? TURNS : 0)) / 110), aims: true } : { ...at, fill: 1, show: 1 - wayDone(imp) ** 3, aims: false };
}
