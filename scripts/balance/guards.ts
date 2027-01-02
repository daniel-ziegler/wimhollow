// "npm run balance:guards": those who guard the puzzles of the weapon maps (rules/features/map-guards.ts) against one person, two and four that the computer plays (client/allies/), with the gear that people have when the map is for them.
// GUARD=storm_staff,ember_clogs looks at some, RUNS says how many fights each.
import { readFileSync } from 'node:fs';
import { GUARD_IDS, GUARDS } from '../../src/rules/features/map-guards';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf } from '../../src/rules/features/kinds/ranks';
import { WEAPON_MAPS, type MapId } from '../../src/rules/weapon-maps';
import { STAGES, type Build, type StageId } from './roster';
import { trial } from './trial';

const { GUARD, RUNS = '10' } = process.env, pool = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as Build[];
const stageFor = (level: number): StageId => (level < 5 ? 'first' : level < 8 ? 'energy' : level < 11 ? 'silver' : 'late');
for (const id of GUARD_IDS.filter((one: MapId) => !GUARD || GUARD.split(',').includes(one))) {
  const { level } = WEAPON_MAPS[id], stage = stageFor(level), { danger } = STAGES[stage], here = pool.filter(b => b.stage === stage && b.kind === 'proto'), of = (role: string) => here.filter(b => b.role === role);
  const foes = GUARDS[id]!.who.map(([kind, tier]) => ({ kind, rank: rankOf(tier), lasts: lastsAt(kind, danger, rankOf(tier), true) }));
  const says = [['damage'], ['damage', 'damage'], ['tank', 'healer', 'damage', 'damage']].map(roles => {
    const runs = Array.from({ length: Number(RUNS) }, (_, n) => trial({ camp: 'open', members: roles.map((role, i) => of(role)[(n + i) % of(role).length]!), skill: 'good', seed: n * 17 + 3, foes, made: 'strong', danger })), won = runs.filter(r => r.end === 'won');
    return `${roles.length}: won ${won.length}/${runs.length} in ${(won.reduce((s, r) => s + r.seconds, 0) / Math.max(1, won.length)).toFixed(0).padStart(3)} s, falls ${(runs.reduce((s, r) => s + r.falls.reduce((a, b) => a + b, 0), 0) / runs.length).toFixed(1)}, first try ${runs.filter(r => r.end === 'won' && !r.falls.some(Boolean)).length}`;
  });
  console.log(`${id.padEnd(16)} level ${level} ${stage.padEnd(7)} ${says.join('   |   ')}`);
}
