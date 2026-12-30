// Whether the pages of gear-top.ts are on, for whatever else looks different with them.
import { TEST } from '../address';
import { kept } from './pane';

const LAB = TEST === 'gear-on-top', KEY = 'gear-on-top';
/** offered: whether there is a button to change between this page and the one before. */
export const gearTop = { offered: LAB, on: LAB };
/** In dev mode people can turn it on in any world. gear-top.ts asks for that, because the tests read what item pictures need without the screens. */
export function offerTop() { if (!LAB) { gearTop.offered = true; gearTop.on = kept.read<boolean>(KEY) === true; } }
export function changePage() { gearTop.on = !gearTop.on; if (!LAB) kept.write(KEY, gearTop.on); }
