// How much harder all ordinary enemies are, in the section "Enemies" of ?test=feel and in one of its own while its entry is tried. The rule is in rules/features/kinds/harder.ts.
import { HARDER } from '../../../rules/features/kinds/harder';
import { setHarder } from '../../../rules/features/kinds/ranks';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

/** What the entry begins with, which counts as unchanged. */
let begun = 0;
const knob = (): Slider => ({ part: 'All ordinary enemies', key: 'harder', name: 'Harder (0: as in the game now, 1: proposed)', min: 0, max: 2, step: 0.1, was: begun, get: () => HARDER.much, set: setHarder });
export function harderFor(f: Fresh | null) { begun = f?.harder ? 1 : 0; setHarder(begun); }
export const harderMoved = () => [knob()].filter(isMoved);
export const harderWords = () => inWords('', [knob()]);
/** For the address, or nothing when it is as the entry has it. */
export const harderText = () => (harderMoved().length ? String(Number(HARDER.much.toFixed(2))) : '');
export function readHarder(text: string | null) { const much = Number(text); if (text && Number.isFinite(much)) setHarder(Math.min(2, Math.max(0, much))); }
/** changed: after each move, also of the buttons. draw: call it when something else has changed it. */
export function harderKnob(changed: () => void) {
  const element = document.createElement('div'); element.className = 'feel-knobs';
  const draw = () => element.replaceChildren(sliderLine(knob(), changed));
  draw();
  return { element, draw };
}
