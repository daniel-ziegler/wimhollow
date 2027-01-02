// "npm run balance:elements": every weapon with every element, in the fights that people have: one strong enemy or a group, short or long, one person or four. By the real rules (arena.ts).
// It prints how much faster a fight is over than with the same weapon without an element, in percent, and how much less of a life it costs. Numbers below about 10 mean nothing.
// "npm run balance:elements -- 12 greater" does 12 fights of each, with greater element patches. TRY='shadow.marks.part=0.005' tries other numbers for what an element does.
import './tries';
import { arena, type Fight, type Habit, type Outcome } from './arena';
import { does, fitsIn } from './builds';
import { finisherNote } from './finishers';
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { ELEMENT_IDS, elementOf, wornOn, type Element } from '../../src/rules/patchwork';

const WEAPONS: ItemId[] = (process.env.WEAPONS?.split(',') ?? ['thorn_sword', 'greatsword', 'acorn_maul', 'willow_bow', 'harvest_sickle', 'bloom_staff', 'acorn_shield', 'moonsliver', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff', 'silver_shield']) as ItemId[];
const many = (n: number, foe: Fight['foes'][number]): Fight['foes'][number][] => Array.from({ length: n }, () => foe);
export const FIGHTS: Record<string, Fight> = {
  'one, short': { foes: [['cub', 'champion']] }, 'one, long': { foes: [['cub', 5]], tough: 3 },
  'group, short': { foes: [...many(5, ['imp', 'grunt']), ...many(2, ['cub', 'grunt'])] }, 'group, long': { foes: [...many(5, ['imp', 'elite']), ...many(3, ['cub', 'elite'])] },
  'four, one': { foes: [['cub', 5]], tough: 9, team: 4 }, 'four, group': { foes: [...many(9, ['imp', 'elite']), ...many(5, ['cub', 'elite'])], team: 4 },
};
/** An element patch beside the boots would only be for the dash. */
const onWeapon = (rows: Row[], e: Element) => { const { slots } = buildFrom(boardWith(rows), wornOn(boardWith(rows))), { elements = [], embers = [] } = slots.weapon ?? {}; return elements.includes(e) || embers.includes(e); };
/** Puts these on one after the other where they do something, the first beside the weapon. */
function board(weapon: ItemId, patches: readonly ItemId[]): Row[] {
  let rows: Row[] = [[weapon, 2, 2, 0], ['blue_pendant', 6, 6, 0], ['leather_boots', 0, 0, 0]];
  for (const item of patches) {
    const was = does(rows); let found: Row[] | null = null;
    for (let i = 0; i < 196 && !found; i++) { const next: Row[] = [...rows, [item, i % 7, Math.floor(i / 7) % 7, Math.floor(i / 49)]]; if (fitsIn(next, 11) && does(next) !== was && (!elementOf(item) || onWeapon(next, elementOf(item)!))) found = next; }
    if (!found) throw new Error(`no room for ${item} at ${weapon}`);
    rows = found;
  }
  return rows;
}
const [, , fights = '10', ...more] = process.argv, habit: Habit = { right: 'often', dash: 'away', charge: true }, extra = more.filter(m => m !== 'greater') as ItemId[];
const mean = (all: readonly Outcome[], get: (o: Outcome) => number) => all.reduce((n, o) => n + get(o), 0) / all.length, run = (rows: Row[], fight: Fight) => Array.from({ length: +fights }, (_, i) => arena(rows, fight, habit, i + 1));
for (const [name, fight] of Object.entries(FIGHTS)) {
  if (process.env.ONLY && !process.env.ONLY.split('|').includes(name)) continue;
  console.log(`\n${name}\n${'weapon'.padEnd(17)}${'plain s'.padStart(9)}${ELEMENT_IDS.map(e => e.padStart(11)).join('')}   (% faster / % of a life saved)`);
  const sums = ELEMENT_IDS.map(() => 0);
  for (const weapon of WEAPONS) {
    const plain = run(board(weapon, extra), fight), s = mean(plain, o => o.seconds), lost = mean(plain, o => Math.max(0, o.lost - o.healed));
    const cells = ELEMENT_IDS.map((e, i) => { const all = run(board(weapon, [(more.includes('greater') ? `greater_${e}` : `${e}_patch`) as ItemId, ...extra]), fight), faster = s / mean(all, o => o.seconds) - 1; sums[i]! += faster; return `${Math.round(faster * 100)}/${Math.round((lost - mean(all, o => Math.max(0, o.lost - o.healed))) * 100)}`; });
    console.log(weapon.padEnd(17) + s.toFixed(1).padStart(9) + cells.map(c => c.padStart(11)).join('') + `   ${finisherNote(weapon)}`);
  }
  console.log('mean'.padEnd(26) + sums.map(n => `${Math.round(n / WEAPONS.length * 100)}`.padStart(11)).join(''));
}
