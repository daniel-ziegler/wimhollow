// The section "Busy fights" of ?test=feel, and one line of it beside the camps (/?test=camps, /?test=together): how much shows of what other people do.
import { hurtSign, OTHERS, others, setOthers } from '../../others';
import { sliderLine, type Slider } from './feel-knobs';
import { button, inside, row, type marking } from './try-parts';

export const othersSlider: Slider = { part: '', key: 'others', name: 'Effects of others, next to yours', min: 0, max: 1, step: 0.05, was: OTHERS, get: () => others.strength, set: setOthers };
/** For the address, and nothing if it is as in the game. */
export const othersText = () => (others.strength === OTHERS ? '' : String(others.strength));

const STEPS: readonly (readonly [number, string])[] = [[1, 'Like yours, as before'], [0.5, 'Half'], [OTHERS, 'Much less'], [0, 'None']];
export function othersTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const says = document.createElement('p'), slider = document.createElement('div'); says.className = 'hint'; slider.className = 'feel-knobs';
  says.textContent = 'Swings, shots, hits, light and sounds of everyone but you. Danger from enemies and help for you always show in full.';
  const again = () => { slider.replaceChildren(sliderLine(othersSlider, () => { mark(); changed(); })); };
  again();
  return inside(row('What others do', ...STEPS.map(([much, name]) => pressed(button(name, () => { setOthers(much); again(); mark(); changed(); }), () => others.strength === much))).part, slider, says,
    row('A friend with little health left', ...([[true, 'A small heart over them'], [false, 'Nothing']] as const).map(([on, name]) => pressed(button(name, () => { hurtSign.on = on; mark(); }), () => hurtSign.on === on))).part);
}
