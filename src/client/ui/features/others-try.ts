// The section "Busy fights" of ?test=feel, and one line of it beside the camps (/?test=camps, /?test=together): how much shows of what other people do.
import { ELBOW, setElbow } from '../../../rules/features/elbow-room';
import { setShared, SHARED } from '../../../rules/features/kinds/shared-push';
import { legible } from '../../legible';
import { AT_REST, crowd, hurtSign, jolts, OTHERS, others, setOthers, setRest } from '../../others';
import { sliderLine, type Slider } from './feel-knobs';
import { shaking } from '../../shaking';
import { button, inside, row, type marking } from './try-parts';

export const othersSlider: Slider = { part: '', key: 'others', name: 'Effects of others in a fight, next to yours', min: 0, max: 1, step: 0.05, was: OTHERS, get: () => others.fight, set: setOthers };
export const restSlider: Slider = { part: '', key: 'rest', name: 'Outside a fight', min: 0, max: 1, step: 0.05, was: AT_REST, get: () => others.rest, set: setRest };
/** For the address, and nothing if it is as in the game. */
export const othersText = () => (others.fight === OTHERS ? '' : `&others=${others.fight}`) + (others.rest === AT_REST ? '' : `&rest=${others.rest}`) + (jolts.all ? '&jolts=all' : '') + (crowd.few ? '' : '&crowd=all') + (shaking.calm ? '' : '&shake=before');

const STEPS: readonly (readonly [number, string])[] = [[1, 'Like yours, as before'], [0.5, 'Half'], [OTHERS, 'Much less'], [0, 'None']];
/** What shows over friends who are hurt. */
export const allyRow = ({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>) => row('Over a friend who is hurt', ...([[true, true, 'A small green bar'], [true, false, 'Only a heart when it’s low'], [false, false, 'Nothing']] as const).map(([on, bar, name]) => pressed(button(name, () => { Object.assign(hurtSign, { on, bar }); mark(); }), () => hurtSign.on === on && (!on || hurtSign.bar === bar)))).part;
export function othersTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const says = document.createElement('p'), slider = document.createElement('div'); says.className = 'hint'; slider.className = 'feel-knobs';
  says.textContent = 'Swings, shots, hits, light and sounds of everyone but you. Danger from enemies and help for you always show in full. A few seconds after a fight, the others show more again.';
  const again = () => { slider.replaceChildren(...[othersSlider, restSlider].map(s => sliderLine(s, () => { mark(); changed(); }))); };
  again();
  return inside(row('When a friend hits an enemy, its body', ...([[false, 'Stays calm'], [true, 'Jolts, as before']] as const).map(([all, name]) => pressed(button(name, () => { jolts.all = all; mark(); changed(); }), () => jolts.all === all))).part,
    row('How many of your friends’ hits you hear', ...([[true, 'Only the ones that matter'], [false, 'All, as before']] as const).map(([few, name]) => pressed(button(name, () => { crowd.few = few; mark(); changed(); }), () => crowd.few === few))).part,
    row('Shaking of the screen', ...([[true, 'Only for big things'], [false, 'As before']] as const).map(([calm, name]) => pressed(button(name, () => { shaking.calm = calm; mark(); changed(); }), () => shaking.calm === calm))).part,
    row('When several people push the same enemy', ...([[true, 'Less each time'], [false, 'In full, as before']] as const).map(([on, name]) => pressed(button(name, () => { setShared(on); mark(); changed(); }), () => SHARED.on === on))).part,
    row('What others do in a fight', ...STEPS.map(([much, name]) => pressed(button(name, () => { setOthers(much); again(); mark(); changed(); }), () => others.fight === much))).part, slider, says,
    allyRow({ mark, pressed }),
    row('Where you are', ...([[false, 'As in the game now'], [true, 'A ring at your feet']] as const).map(([ring, name]) => pressed(button(name, () => { legible.ring = ring; mark(); changed(); }), () => legible.ring === ring))).part,
    row('Big bosses', ...([[true, 'You and the boss stay clear'], [false, 'As before']] as const).map(([big, name]) => pressed(button(name, () => { legible.big = big; mark(); changed(); }), () => legible.big === big))).part,
    row('Honey on the ground', ...([[false, 'As in the game now'], [true, 'See-through']] as const).map(([calm, name]) => pressed(button(name, () => { legible.honey = calm; mark(); changed(); }), () => legible.honey === calm))).part,
    row('Room between enemies', ...([[0, 'As in the game now'], [0.5, 'A little'], [1, 'More']] as const).map(([much, name]) => pressed(button(name, () => { setElbow(much); mark(); changed(); }), () => ELBOW.much === much))).part);
}
