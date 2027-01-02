// "npm run balance:hearts -- 12": what one, three and six Cloth Hearts sewn together (CLOTH in rules/patch-places.ts) do for somebody alone in the camps of their level, and for the tank of four people against the Tollstorm.
// The same board without hearts, and hearts as the game has them now, are there to compare.
import { SPIRIT } from '../../src/rules/spirit';
SPIRIT.on = true;
import { boardWith, type Row } from '../../src/rules/features/build';
import { work } from '../../src/rules/patchwork';
import { CLOTH, PLACES, type PlacesOn } from '../../src/rules/patch-places';
import { crewFor, CAMPS, campSize, evenOut } from '../../src/rules/features/camps';
import { MOST_FOR } from '../../src/rules/features/kinds/for-few';
import { dangerAt, ranksAt, SPREAD } from '../../src/rules/features/tier-spread';
import { IMP_KIND_IDS } from '../../src/rules/features/kinds';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import boards from './boards.mjs';
import { fight, mean, random } from './camp-fight';
import { fight as against } from './fight';
import { fitsIn } from './builds';
if (process.env.EACH) CLOTH.each = +process.env.EACH; if (process.env.HEALS) CLOTH.heals = +process.env.HEALS;
const times = +(process.argv[2] ?? 8), HEARTS: [number, number][] = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
/** The gear far enough from the block of hearts that nothing else changes. */
const GEAR: Record<string, { level: number; late: number; rows: Row[] }> = {
  early: { level: 3, late: 0.25, rows: [['thorn_sword', 3, 3, 0], ['acorn_shield', 5, 3, 0], ['leather_boots', 0, 5, 0], ['ladybird', 2, 3, 0]] },
  late: { level: 7, late: 0.85, rows: [['moonsliver', 3, 3, 0], ['silver_shield', 5, 3, 0], ['leather_boots', 0, 5, 0], ['blue_pendant', 5, 0, 0], ['ladybird', 2, 3, 0], ['mosquito', 2, 4, 0], ['turtle', 4, 3, 2], ['bluebell', 4, 5, 0]] },
};
const withHearts = (rows: Row[], n: number): Row[] => [...rows, ...HEARTS.slice(0, n).map(([x, y]): Row => ['cloth_heart', x, y, 0])];
const KINDS = ['imp', 'cub', 'thistlurk', 'hive', 'totter'] as const satisfies readonly (typeof IMP_KIND_IDS)[number][];
for (const [stage, { level, late, rows }] of Object.entries(GEAR)) for (const [n, on] of [[0, 'off'], [1, 'likes'], [3, 'off'], [3, 'likes'], [6, 'off'], [6, 'likes']] as [number, PlacesOn][]) {
  PLACES.on = on;
  const mine = withHearts(rows, n); if (!fitsIn(mine, 11)) { console.log(stage, n, 'does not fit'); continue; }
  const does = work(boardWith(mine)), danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late), cells: string[] = [];
  for (const people of [1, 4]) {
    const all = KINDS.flatMap((kind, k) => Array.from({ length: times }, (_, i) => { const luck = random(level * 1009 + k * 97 + i * 31 + 5), crew = crewFor({ kind, inHollow: false }, CAMPS.from, 99, () => luck() * CAMPS.share) ?? [kind], many = campSize(danger, luck), rolled = ranksAt(danger, people === 1 ? Math.min(MOST_FOR.home, many) : many, luck), ranks = people === 1 ? rolled : evenOut(crew[0]!, rolled);
      return fight(ranks.map((rank, j) => ({ kind: crew[j % crew.length]!, rank, lasts: lastsAt(crew[j % crew.length]!, danger, rank) })), people, mine as never, i + 1, 0.6); }));
    cells.push(`${people}: ${mean(all.map(r => r.seconds)).toFixed(1).padStart(5)} s, loses ${(mean(all.map(r => r.hurt)) * 100).toFixed(0).padStart(3)}%`);
  }
  if (stage === 'late' && process.env.BOSS) { const A = boards as unknown as Record<string, never>, alone = Array.from({ length: +process.env.BOSS }, (_, i) => against([mine as never], { boss: 'bellwether', seed: i + 1, skill: 0.5, walks: 25 } as never)), group = Array.from({ length: +process.env.BOSS }, (_, i) => against([mine as never, A.healer10 ?? A.alone10!, A.alone10!, A.alone10!], { boss: 'bellwether', seed: i + 1, skill: 0.5, walks: 25 } as never)); cells.push(`Tollstorm alone ${alone.filter(r => r.won).length}/${alone.length}, as four ${group.filter(r => r.won).length}/${group.length}, falls ${mean(group.map(r => r.downs)).toFixed(1)}`); }
  console.log(`${stage.padEnd(6)}${n} ${(on === 'off' ? 'now' : 'sewn').padEnd(5)} +${String(does.health).padEnd(4)} heals ${does.knits}   ${cells.join('   ')}`);
}
