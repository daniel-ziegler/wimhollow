// The section "Busy fights" of ?test=feel, and one line of it beside the camps (/?test=camps, /?test=together): how much shows of what other people do.
import { isClear, setClear } from '../../legible';
import { AT_REST, crowd, hurtSign, jolts, OTHERS, others, setOthers, setRest } from '../../others';
import { sliderLine, type Slider } from './feel-knobs';
import { shaking } from '../../shaking';
import { onFoes, onFoesText } from '../../on-foes';
import { button, inside, row, type marking } from './try-parts';

export const othersSlider: Slider = { part: '', key: 'others', name: 'Effects of others in a fight, next to yours', min: 0, max: 1, step: 0.05, was: OTHERS, get: () => others.fight, set: setOthers };
export const restSlider: Slider = { part: '', key: 'rest', name: 'Outside a fight', min: 0, max: 1, step: 0.05, was: AT_REST, get: () => others.rest, set: setRest };
/** For the address, and nothing if it is as in the game. */
export const othersText = () => (others.fight === OTHERS ? '' : `&others=${others.fight}`) + (others.rest === AT_REST ? '' : `&rest=${others.rest}`) + (jolts.all ? '&jolts=all' : '') + (crowd.few ? '' : '&crowd=all') + (shaking.calm ? '' : '&shake=before') + onFoesText();

const STEPS: readonly (readonly [number, string])[] = [[1, 'Like yours, as before'], [0.5, 'Half'], [OTHERS, 'Much less'], [0, 'None']];
/** What shows over friends who are hurt. */
export const allyRow = ({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>) => row('Over a friend who is hurt', ...([[true, true, 'A small green bar'], [true, false, 'Only a heart when it’s low'], [false, false, 'Nothing']] as const).map(([on, bar, name]) => pressed(button(name, () => { Object.assign(hurtSign, { on, bar }); mark(); }), () => hurtSign.on === on && (!on || hurtSign.bar === bar)))).part;
/** What shows on enemies, whoever does it. */
export const foesRow = ({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void) => row('On enemies', ...([[true, 'Almost nothing'], [false, 'As before']] as const).map(([few, name]) => pressed(button(name, () => { onFoes.few = few; mark(); changed(); }), () => onFoes.few === few))).part;
export function othersTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const says = document.createElement('p'), slider = document.createElement('div'); says.className = 'hint'; slider.className = 'feel-knobs';
  says.textContent = 'Swings, shots, hits, light and sounds of everyone but you. Danger from enemies and help for you always show in full. A few seconds after a fight, the others show more again.';
  const again = () => { slider.replaceChildren(...[othersSlider, restSlider].map(s => sliderLine(s, () => { mark(); changed(); }))); };
  again();
  return inside(foesRow({ mark, pressed }, changed), row('Busy fights', ...([[true, 'As they are now'], [false, 'As before']] as const).map(([on, name]) => pressed(button(name, () => { setClear(on); mark(); changed(); }), () => isClear() === on))).part,
    row('What others do in a fight', ...STEPS.map(([much, name]) => pressed(button(name, () => { setOthers(much); again(); mark(); changed(); }), () => others.fight === much))).part, slider, says,
    allyRow({ mark, pressed }));
}
