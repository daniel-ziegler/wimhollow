// The section "Where patches lie" of ?test=feel (/?test=likes): two ways for the place of a patch to matter, and as it is now. The rule is in rules/patch-places.ts, the badges in ui/like-text.ts.
import { PLACES, type PlacesOn } from '../../../rules/patch-places';
import type { App } from './screen';
import { button, inside, row, type marking } from './try-parts';

const SAYS: readonly (readonly [PlacesOn, string, string])[] = [
  ['likes', 'Every patch likes something', 'A patch works twice as well while it touches what its small badge shows.'],
  ['gear', 'Close to gear', 'A patch works twice as well beside gear, and three times as well beside two pieces. What its arrow points at doesn’t count.'],
  ['off', 'As now', 'Most patches only need to touch or point at the right gear.'],
];
/** For the address, and nothing if it is as the page began. */
export const placesText = (usual: PlacesOn) => (PLACES.on === usual ? '' : `&places=${PLACES.on}`);
export const placesWords = () => (PLACES.on === 'off' ? [] : [`Where patches lie: ${SAYS.find(([on]) => on === PLACES.on)![1].toLowerCase()}`]);

export function placesTry(app: App, { marks, mark, pressed }: Pick<ReturnType<typeof marking>, 'marks' | 'mark' | 'pressed'>, changed: () => void, boards: HTMLElement): HTMLElement {
  const says = document.createElement('p');
  marks.push(() => { says.textContent = SAYS.find(([on]) => on === PLACES.on)![2]; });
  const asks = (on: PlacesOn) => { app.ask('testing', { places: on }); changed(); for (const ms of [0, 150, 500]) setTimeout(mark, ms); };
  return inside(row('What counts', ...SAYS.map(([on, name]) => pressed(button(name, () => asks(on)), () => PLACES.on === on))).part, says, boards);
}
