// The sections "Fire and Wind" and "Fire and Lightning" of ?test=feel (/?test=element-verbs, element-bolts): one element that does something to another. The rules and all numbers are in rules/element-verbs.ts.
import { VERBS } from '../../../rules/element-verbs';
import { button, inside, row, type marking } from './try-parts';

const GROUPS = [['Five that never fall', 'imp.veteran*5,still'], ['One that never falls', 'cub.elite,still'], ['Five that fight', 'imp.veteran*5'], ['Eight small ones', 'imp*8']] as const;
const CROWDS = [['One that never falls', 'cub.elite,still'], ['One strong enemy', 'cub.elite'], ['A crowd', 'imp*8']] as const;
/** again: puts the same gear on once more, because how many elements it can have depends on the rule. */
interface Page { foes(): string; meets(foes: string): void; again(): void }
export function verbsTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, page: Page, boards: HTMLElement, group = false, ...others: HTMLElement[]): HTMLElement {
  return inside(
    boards,
    row('Who you fight', ...(group ? GROUPS : CROWDS).map(([name, foes]) => pressed(button(name, () => page.meets(foes)), () => page.foes() === foes))).part,
    row('How elements work', ...([[true, 'New'], [false, 'As today']] as const).map(([on, name]) => pressed(button(name, () => { VERBS.on = on; page.again(); page.meets(page.foes()); mark(); }), () => VERBS.on === on))).part,
    ...others,
  );
}
