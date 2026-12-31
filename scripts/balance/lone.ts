// "npm run balance:lone": one person that the computer plays (client/allies/) against an Elite of each kind, alone and with two Grunts, with the builds and the place in the game where people first meet it. Whoever has a fitting build should mostly win.
// STAGE=energy,silver says how far the person is, KIND=cub,imp looks at some, RUNS says how many fights each, RANK=elite whom they meet, and PEOPLE=2 sends two. SCARY=1 sends them as they are in camps, and not as in the wild (kinds/dread.ts).
import { readFileSync } from 'node:fs';
import { FEARED, isWildMild } from '../../src/rules/features/kinds/dread';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf, type TierId } from '../../src/rules/features/kinds/ranks';
import { STAGES, type Build, type StageId } from './roster';
import { trial } from './trial';

const { STAGE = 'energy,silver', KIND, RUNS = '6', RANK = 'elite', PEOPLE = '1' } = process.env, pool = (JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as Build[]).filter(b => b.role === 'damage' && b.kind === 'proto'), rank = rankOf(RANK as TierId);
for (const kind of [...FEARED].filter(k => !KIND || KIND.split(',').includes(k))) for (const stage of STAGE.split(',') as StageId[]) {
  const { danger } = STAGES[stage], mine = pool.filter(b => b.stage === stage), leader = { kind, rank, lasts: lastsAt(kind, danger, rank, false, !process.env.SCARY && isWildMild(kind, rank)) }, imp = { kind: 'imp' as const, rank: 0, lasts: lastsAt('imp', danger, 0) };
  const says = [[leader], [leader, imp, imp]].map((foes, crowd) => {
    const runs = Array.from({ length: Number(RUNS) }, (_, n) => { const members = Array.from({ length: Number(PEOPLE) }, (_, i) => mine[(n + i) % mine.length]!); return trial({ camp: 'open', members, skill: 'good', seed: n * 17 + 3, foes, danger }); }), won = runs.filter(r => r.end === 'won');
    return `${crowd ? 'with two Grunts' : 'alone'} won ${won.length}/${runs.length} ${(won.reduce((s, r) => s + r.seconds, 0) / Math.max(1, won.length)).toFixed(0).padStart(3)} s lost ${(runs.reduce((s, r) => s + r.lost[0]!, 0) / runs.length * 100).toFixed(0).padStart(3)}%`;
  });
  console.log(`${kind.padEnd(10)} ${stage.padEnd(7)} ${says.join('   |   ')}`);
}
