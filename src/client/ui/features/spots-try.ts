// The section "Loops for patches" of ?test=feel (/?test=spots): gear with fixed places where patches connect, and as it is now. The rule is in rules/patch-spots.ts.
import { ITEMS, type ItemId } from '../../../rules/items';
import { SPOTS, type SpotsOn } from '../../../rules/patch-spots';
import type { App } from './screen';
import { button, inside, pick, row, type marking } from './try-parts';

const SAYS: readonly (readonly [SpotsOn, string])[] = [['off', 'As now'], ['weapon', 'Loops on weapons'], ['all', 'On boots and pendants too']];
/** Four that are as different as they get. */
const WEAPONS = ['moonsliver', 'bellringer', 'nightglass_daggers', 'ramhorn_bow'] as const satisfies readonly ItemId[];
/** For the address, and nothing if it is as the page began. */
export const spotsText = (usual: SpotsOn) => (SPOTS.on === usual ? '' : `&loops=${SPOTS.on}`);
export const spotsWords = () => (SPOTS.on === 'off' ? [] : [`Patches: ${SAYS.find(([on]) => on === SPOTS.on)![1].toLowerCase()}`]);

export function spotsTry(app: App, { mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void): HTMLElement {
  const soon = () => { changed(); for (const ms of [0, 150, 500]) setTimeout(mark, ms); };
  return inside(
    row('Where patches connect', ...SAYS.map(([on, name]) => pressed(button(name, () => { app.ask('testing', { spots: on }); soon(); }), () => SPOTS.on === on))).part,
    // As in the game: the patchwork follows, and going back brings the old one back.
    row('Change your weapon', ...WEAPONS.map(weapon => { const b = pressed(pick(weapon, () => { app.ask('testing', { wears: weapon }); soon(); }), () => app.game.worn.weapon === weapon); b.title = ITEMS[weapon].name; return b; })).part);
}
