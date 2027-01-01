// The section "Where patches connect" of ?test=feel (/?test=spots): gear with fixed places for patches, two ways to draw them, and as it is now. The rule is in rules/patch-spots.ts, the drawing in patchwork-loops.ts.
import { ITEMS, type ItemId } from '../../../rules/items';
import { SPOTS, type SpotsOn } from '../../../rules/patch-spots';
import { isJoins, JOINS, type Joins } from './patchwork-loops';
import type { App } from './screen';
import { button, inside, pick, row, type marking } from './try-parts';

const SAYS: readonly (readonly [SpotsOn, string])[] = [['weapon', 'On weapons'], ['all', 'On boots and pendants too'], ['off', 'As now, with dots']];
const LOOKS: readonly (readonly [Joins, string])[] = [['fits', 'Patches plug in'], ['cloth', 'One piece of cloth']];
/** Four that are as different as they get. */
const WEAPONS = ['moonsliver', 'bellringer', 'nightglass_daggers', 'ramhorn_bow'] as const satisfies readonly ItemId[];
/** For the address, and nothing if it is as the page began. */
export const spotsText = (usual: SpotsOn) => `${SPOTS.on === usual ? '' : `&loops=${SPOTS.on}`}${JOINS.as === 'fits' ? '' : `&joins=${JOINS.as}`}`;
export const joinsFrom = (query: URLSearchParams) => { const joins = query.get('joins'); JOINS.as = isJoins(joins) ? joins : 'fits'; };
export const spotsWords = () => (SPOTS.on === 'off' ? [] : [`Patches connect: ${SAYS.find(([on]) => on === SPOTS.on)![1].toLowerCase()}, ${LOOKS.find(([as]) => as === JOINS.as)![1].toLowerCase()}`]);

export function spotsTry(app: App, { mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const soon = () => { changed(); for (const ms of [0, 150, 500]) setTimeout(mark, ms); }, asks = (on: SpotsOn) => { app.ask('testing', { spots: on }); soon(); };
  return inside(
    // Asking for what is on already draws the patchwork again.
    row('How it looks', ...LOOKS.map(([as, name]) => pressed(button(name, () => { JOINS.as = as; asks(SPOTS.on === 'off' ? 'weapon' : SPOTS.on); }), () => SPOTS.on !== 'off' && JOINS.as === as))).part,
    // As in the game: the patchwork follows, and going back brings the old one back.
    row('Change your weapon', ...WEAPONS.map(weapon => { const b = pressed(pick(weapon, () => { app.ask('testing', { wears: weapon }); soon(); }), () => app.game.worn.weapon === weapon); b.title = ITEMS[weapon].name; return b; })).part,
    row('Where', ...SAYS.map(([on, name]) => pressed(button(name, () => asks(on)), () => SPOTS.on === on))).part);
}
