// Whether the pages of gear-top.ts are on, for whatever else looks different with them.
import { TEST } from '../address';
import { DEV } from './features/screen';
import { kept } from './pane';

const LAB = TEST === 'gear-on-top', KEY = 'gear-on-top';
/** offered: whether there is a button to change between this page and the one before. */
export const gearTop = { offered: LAB || DEV, on: LAB || (DEV && kept.read<boolean>(KEY) === true) };
export function changePage() { gearTop.on = !gearTop.on; if (!LAB) kept.write(KEY, gearTop.on); }
