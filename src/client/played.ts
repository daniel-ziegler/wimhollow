// What the team's page shows more than a player's. A world that people really play in is the same wherever they opened it: at the plain address, with ?solo, or with friends in the alpha.
// So there this is only for dev mode and for whoever asks for it in the address. tests/same-worlds.test.ts fails when the two kinds of world come apart.
import { OURS, query } from './address';
import { startsInDev } from './ui/dev-mode';

/** Whether this page is only there to try or look at something: nothing in it is saved. */
const TRIES = query.has('alone') || !!__TRY__;
/** The team's helps in looking a world over: dev mode, or ?whole in the address. */
const ASKED = query.has('whole') || startsInDev();
/** The branch `dev`, where Tobias plays as a player does, so its map hides what nobody has seen, on pages for trying too. `?whole` shows all of it. */
const ON_DEV = !__TRY__ && location.hostname.startsWith('dev-wimhollow.');
/** The menus that jump to a stage or a subbiome. */
export const JUMPS = OURS && (TRIES || ASKED);
/** The map shows all of the land from the start with every place marked, every waystone works, and a home can be anywhere. `?explore` hides the land again. */
export const WHOLE = OURS && !query.has('explore') && (query.has('whole') || (!ON_DEV && (TRIES || ASKED)));
