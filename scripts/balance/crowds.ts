// "npm run balance:crowds": each camp of the world against one person, two and four that the computer plays (client/allies/), with the gear of the level it is for, to see that a friend never makes one harder.
// ONLY=supper,watch looks at some, RUNS says how many fights each, SKILL=average plays them less well, and PEOPLE=1,2 only so many. PEOPLE=3b,4b,5b are three, four and five without a tank or healer, 3t and 4t have only a tank, 3h and 4h only a healer, and 5 and 6 are a tank, a healer and everyone else does damage. AT=5, 7 or 10 gives them the boards of another level (with PLAY=1). SAME=1 with AT makes them that level in every camp, which is how the tally marks on the horns were measured (rules/features/camp-grounds/hardness.ts). PLAY=1 gives them the ready-made builds of the page /?test=together. FROM=12 begins at the 13th fight, so that several runs beside each other add up. SAY=1 tells what happens on the way. PAUSE=0.9 has them get well between fights, as REST says (resting.ts).
import { readFileSync } from 'node:fs';
import { CAMPS } from '../../src/rules/features/camp-grounds';
import type { GameIsle } from '../../src/rules/isles-land';
import type { Skill } from '../../src/client/allies/roles';
import type { Build, StageId } from './roster';
import { trial } from './trial';
import { BOARDS_OF, ROLE_OF } from '../../src/client/allies/builds';
import { kitFor } from '../../src/client/allies/kits';

const { ONLY, RUNS = '8', PEOPLE = '1,2,4', SKILL = 'good' } = process.env, pool = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as Build[];
const stageFor = (level: number): StageId => (level < 8 ? 'energy' : level < 12 ? 'silver' : 'late'), ROLES: Record<string, readonly string[]> = { 1: ['damage'], 2: ['damage', 'damage'], 3: ['tank', 'healer', 'damage'], 4: ['tank', 'healer', 'damage', 'damage'], 5: ['tank', 'healer', 'damage', 'damage', 'damage'], 6: ['tank', 'healer', 'damage', 'damage', 'damage', 'damage'], '3t': ['tank', 'damage', 'damage'], '3h': ['healer', 'damage', 'damage'], '4t': ['tank', 'damage', 'damage', 'damage'], '4h': ['healer', 'damage', 'damage', 'damage'], '3b': ['damage', 'damage', 'damage'], '4b': ['damage', 'damage', 'damage', 'damage'], '5b': ['damage', 'damage', 'damage', 'damage', 'damage'] };
for (const camp of Object.keys(CAMPS) as GameIsle[]) {
  if (ONLY && !ONLY.split(',').includes(camp)) continue;
  const { level, people } = CAMPS[camp], stage = stageFor(process.env.SAME ? Number(process.env.AT) : level), at = process.env.AT ? (Number(process.env.AT) as 5) : kitFor(level), protos = pool.filter(b => b.stage === stage && b.kind === 'proto'), here = process.env.PLAY ? (Object.keys(BOARDS_OF) as (keyof typeof BOARDS_OF)[]).map((name): Build => ({ ...protos[0]!, key: `play.${name}`, role: ROLE_OF[name], rows: [...BOARDS_OF[name][at]] })) : protos, of = (role: string) => here.filter(b => b.role === role);
  const says = PEOPLE.split(',').map(many => {
    const roles = ROLES[many]!, runs = Array.from({ length: Number(RUNS) }, (_, n) => trial({ camp, members: roles.map((role, i) => of(role)[(n + Number(process.env.FROM ?? 0) + i) % of(role).length]!), skill: SKILL as Skill, seed: (n + Number(process.env.FROM ?? 0)) * 17 + 3, say: !!process.env.SAY })), won = runs.filter(r => r.end === 'won'), mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
    const stuck = runs.filter(r => r.end === 'stuck').length;
    return `${many}: won ${won.length}/${runs.length} in ${mean(won.map(r => r.seconds)).toFixed(0).padStart(3)} s${process.env.PAUSE ? ` (${mean(won.map(r => r.paused)).toFixed(0)} s of it resting, ${mean(won.map(r => r.berries)).toFixed(1)} berries each)` : ''}, falls each ${mean(runs.map(r => mean(r.falls))).toFixed(1)}, left ${Math.round(mean(runs.map(r => r.left)) * 100)}%${stuck ? `, ${stuck} stuck` : ''}`;
  });
  console.log(`${camp.padEnd(9)} level ${String(level).padEnd(2)} ${people.padEnd(22).slice(0, 22)} ${says.join('   |   ')}`);
}
