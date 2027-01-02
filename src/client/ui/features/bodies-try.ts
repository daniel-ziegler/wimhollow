// The section "Elements on enemies" of ?test=feel (/?test=element-bodies): what an enemy looks like with an element on it (client/view/features/element-bodies.ts).
import { BODIES } from '../../view/features/element-bodies';
import { button, inside, row, type marking } from './try-parts';

const GEAR = 'moonsliver,-,yellow_pendant,leather_boots,';
const ELEMENTS = [['Fire', 'board.verbs_fire'], ['Fire and Wind', 'board.verbs_sword'], ['Radiance', 'radiance.weapon'], ['Shadow', 'shadow.weapon']] as const;
/** wears: whether you have this gear on, as an address says it. */
interface Page { wears(gear: string): boolean; wear(gear: string): void }
export function bodiesTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, page: Page): HTMLElement {
  return inside(
    row('Your sword has', ...ELEMENTS.map(([name, has]) => pressed(button(name, () => page.wear(GEAR + has)), () => page.wears(GEAR + has)))).part,
    row('On enemies', ...([[true, 'New'], [false, 'As today']] as const).map(([on, name]) => pressed(button(name, () => { BODIES.on = on; mark(); }), () => BODIES.on === on))).part,
  );
}
