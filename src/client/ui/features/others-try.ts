// The section "Busy fights" of ?test=feel, and one line of it beside the camps (/?test=camps, /?test=together): how much shows of what other people do.
import { ELBOW, setElbow } from '../../../rules/features/elbow-room';
import { legible } from '../../legible';
import { AT_REST, hurtSign, OTHERS, others, setOthers, setRest } from '../../others';
import { sliderLine, type Slider } from './feel-knobs';
import { button, inside, row, type marking } from './try-parts';

export const othersSlider: Slider = { part: '', key: 'others', name: 'Effects of others in a fight, next to yours', min: 0, max: 1, step: 0.05, was: OTHERS, get: () => others.fight, set: setOthers };
export const restSlider: Slider = { part: '', key: 'rest', name: 'Outside a fight', min: 0, max: 1, step: 0.05, was: AT_REST, get: () => others.rest, set: setRest };
/** For the address, and nothing if it is as in the game. */
export const othersText = () => (others.fight === OTHERS ? '' : `&others=${others.fight}`) + (others.rest === AT_REST ? '' : `&rest=${others.rest}`);

const STEPS: readonly (readonly [number, string])[] = [[1, 'Like yours, as before'], [0.5, 'Half'], [OTHERS, 'Much less'], [0, 'None']];
/** What shows over friends who are hurt. */
export const allyRow = ({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>) => row('Over a friend who is hurt', ...([[true, true, 'A small green bar'], [true, false, 'Only a heart when it’s low'], [false, false, 'Nothing']] as const).map(([on, bar, name]) => pressed(button(name, () => { Object.assign(hurtSign, { on, bar }); mark(); }), () => hurtSign.on === on && (!on || hurtSign.bar === bar)))).part;
export function othersTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const says = document.createElement('p'), slider = document.createElement('div'); says.className = 'hint'; slider.className = 'feel-knobs';
  says.textContent = 'Swings, shots, hits, light and sounds of everyone but you. Danger from enemies and help for you always show in full. A few seconds after a fight, the others show more again.';
  const again = () => { slider.replaceChildren(...[othersSlider, restSlider].map(s => sliderLine(s, () => { mark(); changed(); }))); };
  again();
  return inside(row('What others do in a fight', ...STEPS.map(([much, name]) => pressed(button(name, () => { setOthers(much); again(); mark(); changed(); }), () => others.fight === much))).part, slider, says,
    allyRow({ mark, pressed }),
    row('Where you are', ...([[false, 'As in the game now'], [true, 'A ring at your feet']] as const).map(([ring, name]) => pressed(button(name, () => { legible.ring = ring; mark(); changed(); }), () => legible.ring === ring))).part,
    row('Honey on the ground', ...([[false, 'As in the game now'], [true, 'See-through']] as const).map(([calm, name]) => pressed(button(name, () => { legible.honey = calm; mark(); changed(); }), () => legible.honey === calm))).part,
    row('Room between enemies', ...([[0, 'As in the game now'], [0.5, 'A little'], [1, 'More']] as const).map(([much, name]) => pressed(button(name, () => { setElbow(much); mark(); changed(); }), () => ELBOW.much === much))).part);
}
