// The sections "Fire and Wind" and "Fire and Lightning" of ?test=feel (/?test=element-verbs, element-bolts): one element that does something to another. The rules and all numbers are in rules/element-verbs.ts.
import { useBases, WAYS } from '../../../rules/base-elements';
import { FLASH, VERBS } from '../../../rules/element-verbs';
import { button, inside, row, type marking } from './try-parts';

const GROUPS = [['Five that never fall', 'imp.veteran*5,still'], ['One that never falls', 'cub.elite,still'], ['Five that fight', 'imp.veteran*5'], ['Eight small ones', 'imp*8']] as const;
const CROWDS = [['One that never falls', 'cub.elite,still'], ['One strong enemy', 'cub.elite'], ['A crowd', 'imp*8']] as const;
/** For the three base elements: a long fight against one, and groups. */
const LONG = [['A boss', 'seamantis'], ['Five that fight', 'imp.veteran*5'], ['Ten that fight', 'imp.veteran*10'], ['One that never falls', 'cub.elite,still']] as const;
/** The versions of each element, and what turns each of them on. */
const FORMS = [
  { name: 'Fire', ways: [['Grows by itself', () => { WAYS.fire = 'grows'; }], ['A place you hold', () => { WAYS.fire = 'bonfire'; }], ['Throw the heat', () => { WAYS.fire = 'torch'; }]] },
  { name: 'Shadow', ways: [['Your clone copies you', () => { WAYS.shadow = 'copies'; }], ['Dash through', () => { WAYS.shadow = 'through'; }], ['Strike from the open side', () => { WAYS.shadow = 'side'; }]] },
  { name: 'Radiance', ways: [['Rings', () => { WAYS.radiance = 'rings'; }], ['Lights to fetch', () => { WAYS.radiance = 'lights'; }], ['One burst of all light', () => { WAYS.radiance = 'dawn'; }]] },
] as const;
const ORDER = { Fire: ['grows', 'bonfire', 'torch'], Shadow: ['copies', 'through', 'side'], Radiance: ['rings', 'lights', 'dawn'] } as const;
const chosen = (name: keyof typeof ORDER) => { const now: string = { Fire: WAYS.fire, Shadow: WAYS.shadow, Radiance: WAYS.radiance }[name]; return FORMS.find(f => f.name === name)!.ways[(ORDER[name] as readonly string[]).indexOf(now)]![1]; };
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
/** The section "Fire, Shadow, Radiance" of the same page (/?test=element-bases), whose rules are in rules/base-elements.ts. */
export function basesTry({ mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, page: Page, ...boards: HTMLElement[]): HTMLElement {
  const use = (on: boolean) => { VERBS.on = FLASH.on = on; useBases(on); page.again(); page.meets(page.foes()); mark(); };
  return inside(
    ...boards,
    ...FORMS.map(({ name, ways }) => row(name, ...ways.map(([way, set]) => pressed(button(way, () => { set(); use(true); }), () => VERBS.on && set === chosen(name)))).part),
    row('All three', pressed(button('As today', () => use(false)), () => !VERBS.on)).part,
    row('Who you fight', ...LONG.map(([name, foes]) => pressed(button(name, () => page.meets(foes)), () => page.foes() === foes))).part,
  );
}
