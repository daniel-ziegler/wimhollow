// Whether the game begins as it does for someone new: Wim's call, then the screen for your look (ui/waking.ts, ui/colors.ts).
// That is for the worlds people really play in. Whoever tries something out goes straight into the game instead, because Becca asked for it.
import { prototypeOf } from '../rules/notes';
import { FIRST_STAGE } from '../rules/features/stages';
import { KEEPS, query, SKIPS, STAGE } from './address';

const shows = query.get('show');
/** The address asks for the beginning, also for someone who has a look: ?wake. */
export const WAKES = query.has('wake') || shows === 'waking';
/** A branch's test copy is only ever there to try something. */
const COPY = prototypeOf(location.hostname) !== null;
/** False: nobody is called or asked for a look. They have the one they picked before in this browser, or a plain one. Whoever opens a window at the first stage (`open=`) wants to see that. */
export const BEGINS = WAKES || shows === 'colors' || (STAGE === FIRST_STAGE && !query.has('open')) || (KEEPS && !SKIPS) || !(query.has('alone') || COPY || SKIPS);
