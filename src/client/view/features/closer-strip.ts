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

/** The slam has a circle where it lands. The leap of the imp shows nothing: its crouch says it. */
export function closerStrip(imp: SeenImp): Strip | null {
  if (!closing(imp) || imp.kind === 'imp') return null;
  const C = closerOf(imp.kind)!, { size = 1, reach = 1 } = kindOf(imp).power ?? {}, at = { long: 0, wide: C.wide * reach * size, ahead: wayIn(imp.form), look: 'plain' as const };
  if (imp.state === 'crouch') return { ...at, fill: clamp(imp.t / (C.wind - 60)), show: clamp(imp.t / 110), aims: true };
  return { ...at, fill: 1, show: 1 - wayDone(imp) ** 12, aims: false };
}
