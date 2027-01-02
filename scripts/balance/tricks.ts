// "npm run balance:tricks": the new forms of the elements that are on trial in the lab (rules/element-tricks.ts), against the same boards without an element and with the old forms.
// A fast, a middle and a slow weapon, as one, two and four people with the same board, against one tough enemy, a tight group, a spread-out one and a boss. It prints how much faster a fight is over than without an element, in percent, and under it the seconds without one.
// FORMS=shadow,shadow-old,fire chooses, ONLY='one|boss' the fights, WEAPONS and PEOPLE=1,4 the rest, BOARDS=plain,chain. GLOOM='copies=0.3,fades=0.3' tries other numbers. The first number is how many fights of each.
import './trick-numbers';
import { arena, type Fight, type Habit } from './arena';
import { fight } from './fight';
import type { Row } from '../../src/rules/features/build';
import { TRICK_BOARDS, TRICKS, useTricks, type Arm } from '../../src/rules/element-tricks';
import type { ItemId } from '../../src/rules/items';
import { useTank } from '../../src/rules/tank-trial';

const { env } = process, list = (name: string, all: string) => (env[name] ?? all).split(',');
useTank(); useTricks();
const many = (n: number, foe: Fight['foes'][number]): Fight['foes'][number][] => Array.from({ length: n }, () => foe);
/** Enemies last longer with more people. The spread-out ones keep their distance, each on another side. */
const FIGHTS: Record<string, (people: number) => Fight | number> = {
  one: n => ({ foes: [['cub', 5]], tough: 3 * n, team: n }),
  tight: n => ({ foes: [...many(4, ['imp', 'elite']), ...many(2, ['cub', 'elite'])], tough: n, team: n }),
  spread: n => ({ foes: [...many(3, ['netter', 'elite']), ...many(2, ['hive', 'elite'])], tough: n, team: n }),
  boss: n => 800 * n,
};
/** Which patch takes the place of Shadow on the board, and whether Shadow works in its new form. */
const FORMS: Record<string, [ItemId | null, boolean]> = { none: [null, true], shadow: ['shadow_patch', true], 'shadow-old': ['shadow_patch', false], fire: ['fire_patch', true], 'fire-old': ['fire_patch', false], radiance: ['radiance_patch', true] };
const habit: Habit = { right: 'often', dash: 'away', charge: true }, runs = Number(process.argv[2] ?? 8), forms = list('FORMS', 'shadow,shadow-old,fire,radiance');
function seconds(rows: readonly Row[], foe: Fight | number, people: number): number {
  let sum = 0;
  // A boss who is still there at the end counts by what it lost until then.
  for (let i = 1; i <= runs; i++) if (typeof foe === 'number') { const r = fight(Array.from({ length: people }, () => rows as never), { boss: 'bellwether', health: foe, skill: 0.9, seed: i, rights: true, most: 240 }); sum += r.seconds / Math.max(0.02, 1 - r.left); } else sum += arena(rows, foe, habit, i).seconds;
  return sum / runs;
}
for (const [name, foe] of Object.entries(FIGHTS)) {
  if (env.ONLY && !env.ONLY.split('|').includes(name)) continue;
  for (const board of list('BOARDS', 'plain,chain') as ('plain' | 'chain')[]) for (const people of list('PEOPLE', '1,2,4').map(Number)) {
    const cells = (list('WEAPONS', 'moonsliver,harvest_sickle,bellringer') as Arm[]).map(weapon => {
      const of = (form: string) => { const [patch, is] = FORMS[form]!; TRICKS.base = is; return seconds(TRICK_BOARDS[weapon][board].flatMap(([item, ...at]) => (item !== 'shadow_patch' ? [[item, ...at] as Row] : patch ? [[patch, ...at] as Row] : [])), foe(people), people); };
      const bare = of('none'); return `${weapon} ${bare.toFixed(0)}s: ${forms.map(f => `${f} ${Math.round((bare / of(f) - 1) * 100)}`.padEnd(f.length + 5)).join(' ')}`;
    });
    console.log(`${name.padEnd(7)}${board.padEnd(6)}${people}  ${cells.join(' | ')}`);
  }
}
process.exit(0);
