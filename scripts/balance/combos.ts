// "npm run balance:combos -- 8 moonsliver,frostfang": builds that somebody would make on purpose around one idea, each laid out well by itself, with all pockets that there are.
// The number behind a name is how much faster a fight is over than without any patch. COMBOS='shadow_patch+acorn_cup;fire_patch+bramble_thorn*2' tries others.
import './tries';
import { arena, type Fight, type Habit, type Outcome } from './arena';
import { fitsIn } from './builds';
import { buildFrom, boardWith, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { sewnBoard } from '../../src/rules/features/feel-try';
import { wornOn } from '../../src/rules/patchwork';

const many = (n: number, foe: Fight['foes'][number]): Fight['foes'][number][] => Array.from({ length: n }, () => foe);
const FIGHTS: Record<string, Fight> = { one: { foes: [['cub', 'champion']], tough: 3 }, group: { foes: [...many(6, ['imp', 'elite']), ...many(3, ['cub', 'elite'])], tough: 2 }, boss: { foes: [['cub', 'champion']], tough: 12 }, 'four, one': { foes: [['cub', 'champion']], tough: 9, team: 4 }, 'four, group': { foes: [...many(9, ['imp', 'elite']), ...many(5, ['cub', 'elite'])], tough: 3, team: 4 } };
const OWN = (process.env.COMBOS ?? '').split(';').filter(Boolean);
const BIG = ['fire', 'lightning', 'life', 'shadow', 'radiance'] as const, REST = 'bramble_thorn*2+quick_feather';
const COMBOS: readonly string[] = OWN.length ? OWN : [
  `${REST}`, 'bramble_thorn*4+quick_feather*2', 'grumpy_stone+bramble_thorn*2+hand_mirror+quick_feather',
  ...BIG.flatMap(e => [`${e}_patch+${REST}`, `${e}_patch+acorn_cup+${REST}`, `${e}_patch+friendship_braid+wind_patch+${REST}`, `${e}_patch+friendship_braid+wind_patch+acorn_cup+bramble_thorn`]),
  `shadow_patch+night_owl+${REST}`, `shadow_patch+acorn_cup+night_owl+${REST}`, 'shadow_patch+friendship_braid+wind_patch+acorn_cup+night_owl+bramble_thorn', `fire_patch+tinderbox+${REST}`, `fire_patch+tinderbox+acorn_cup+${REST}`,
  ...['fire+lightning', 'fire+shadow', 'fire+radiance', 'lightning+shadow', 'shadow+radiance'].map(two => { const [a, b] = two.split('+'); return `${a}_patch+friendship_braid+${b}_patch+${REST}`; }),
];
const read = (combo: string) => combo.split('+').flatMap(part => { const [item, n = '1'] = part.split('*') as [ItemId, string?]; return Array.from({ length: +n }, () => item); });
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, int = (n: number) => Math.floor(rnd() * n);
const strong = (rows: Row[]) => { const board = boardWith(rows), { slots: { weapon }, bends } = buildFrom(board, wornOn(board)); return weapon!.stronger * weapon!.quicker * (weapon!.twice ? 1.5 : 1) * (1 + 0.3 * weapon!.elements.length) * (1 + bends.length * 0.1); };
/** What a board does, without the bonuses that its tags bring: a patch that only counts for those isn't in its place. */
const works = (rows: Row[]) => { const board = boardWith(rows), { slots, health, guards, clings, pricks, moments, chains, bends } = buildFrom(board, wornOn(board)); return JSON.stringify([slots, health, guards, clings, pricks, moments.length, chains.length, bends]); };
/** Of many random ways to lay them, the few that promise the most, with everything on them doing something. Fewer patches left out comes first. */
export function layOuts(weapon: ItemId, patches: readonly ItemId[], tries = 120, keep = 4): { rows: Row[]; left: ItemId[] }[] {
  const all: { rows: Row[]; left: ItemId[]; score: number }[] = [];
  for (let t = 0; t < tries; t++) {
    let rows: Row[] = [[weapon, 1 + int(3), 1 + int(3), int(4)], ['blue_pendant', 0, 0, 0], ['leather_boots', 5, 6, 0]]; const left: ItemId[] = [];
    if (!fitsIn(rows, 99)) continue;
    let was = works(rows);
    for (const item of patches) {
      let next: Row[] | null = null;
      // A braid does nothing until the next element is there, so it lies wherever it fits, and what comes after it shows whether that was right.
      for (let i = 0; i < 90 && !next; i++) { const to: Row[] = [...rows, [item, int(7), int(7), int(4)]]; if (fitsIn(to, 11) && (item === 'friendship_braid' || works(to) !== was)) next = to; }
      if (next) { rows = next; was = works(rows); } else left.push(item);
    }
    const board = boardWith(rows), on = buildFrom(board, wornOn(board)).slots.weapon!.elements as readonly string[], lacks = patches.filter(p => ELEMENT.has(p) && !on.includes(p.replace('_patch', ''))).length;
    all.push({ rows, left, score: strong(rows) - (left.length + lacks) * 5 });
  }
  return all.sort((a, b) => b.score - a.score).slice(0, keep);
}
const ELEMENT = new Set<ItemId>(['fire_patch', 'lightning_patch', 'life_patch', 'wind_patch', 'shadow_patch', 'radiance_patch']);
/** Whole boards from the combat lab, by their names there: BOARDS=clocks,swallow. */
const BOARDS = (process.env.BOARDS ?? '').split(',').filter(Boolean);
const sewn = (name: string): Row[] => sewnBoard(name as never).pieces.map(({ item, x, y, turn }) => [item, x, y, turn]);
const [, , fights = '6', weapons = 'moonsliver,frostfang,harvest_sickle,ramhorn_bow'] = process.argv, HABITS: readonly Habit[] = process.env.ASIS ? [{ right: 'often', dash: 'away', charge: true }] : [{ right: 'often', dash: 'away', charge: true }, { right: 'surge', dash: 'into', charge: true }, { right: 'never', dash: 'into', charge: true }];
interface Way { rows: Row[]; habit: Habit }
const of = (all: readonly Outcome[], get: (o: Outcome) => number) => all.reduce((n, o) => n + get(o), 0) / all.length, mean = (all: readonly Outcome[]) => of(all, o => o.seconds), runs = ({ rows, habit }: Way, fight: Fight) => Array.from({ length: +fights }, (_, i) => arena(rows, fight, habit, i + 1)), run = (way: Way, fight: Fight) => mean(runs(way, fight));
/** HEALTH=1 adds how much of a life each fight costs, less what came back. */
const HEALTH = !!process.env.HEALTH, kinds = Object.entries(FIGHTS).filter(([name]) => !process.env.ONLY || process.env.ONLY.split('|').includes(name));
/** The layout and the way of playing that go best together, because people play the way that their build asks for. */
const best = (made: readonly { rows: Row[] }[], fight: Fight): Way => made.flatMap(({ rows }) => HABITS.map(habit => ({ rows, habit, s: mean([91, 92].map(seed => arena(rows, fight, habit, seed))) }))).sort((a, b) => a.s - b.s)[0]!;
for (const name of BOARDS) { const rows = sewn(name); console.log(kinds.map(([kind, fight]) => { const all = runs(best([{ rows }], fight), fight); return `${kind} ${mean(all).toFixed(1).padStart(5)} s, lost ${of(all, o => o.lost - o.healed).toFixed(2)}`; }).join('   ') + `   ${name}`); }
if (!BOARDS.length) for (const weapon of weapons.split(',') as ItemId[]) {
  const bare = kinds.map(([, fight]) => run(best(layOuts(weapon, [], 5, 1), fight), fight));
  console.log(`\n${weapon}: ${kinds.map(([name], i) => `${name} ${bare[i]!.toFixed(1)} s`).join(', ')}`);
  for (const combo of COMBOS) { const made = layOuts(weapon, read(combo)), { left } = made[0]!; console.log(kinds.map(([, fight], i) => { const all = runs(best(made, fight), fight); return (bare[i]! / mean(all)).toFixed(2).padStart(8) + (HEALTH ? of(all, o => o.lost - o.healed).toFixed(2).padStart(6) : ''); }).join('') + `   ${combo}${left.length ? `   without ${left.join(' ')}` : ''}`); }
}
