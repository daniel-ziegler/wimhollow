// "npm run balance:open": strongholds and usual homes of the open land against groups that the computer plays like people (trial.ts), with what the game takes off for so few (kinds/for-few.ts).
// PEOPLE=1,2,3b,4b,3,4: b is without a tank and a healer, 3 and 4 with both. ONLY=larch,homes looks at some, AT=5|7|10 says whose boards they wear, RUNS how many fights each, SKILL=good plays them better.
import './trial';
import { BOARDS_OF, ROLE_OF } from '../../src/client/allies/builds';
import type { Role, Skill } from '../../src/client/allies/roles';
import { CAMPS, campSize, crewFor, evenOut } from '../../src/rules/features/camps';
import { HUNTS, PEAKS, strongholdAt } from '../../src/rules/features/hunts';
import { MOST_FOR } from '../../src/rules/features/kinds/for-few';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf } from '../../src/rules/features/kinds/ranks';
import { dangerAt, ranksAt, SPREAD } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { random } from './camp-fight';
import { trial, type Foe, type Member } from './trial';

const { ONLY, RUNS = '12', PEOPLE = '1,2,3b,4b', SKILL = 'average', FROM = '0' } = process.env, land = LANDS[WORLDS.divided](), AT = (Number(process.env.AT ?? 7) as 5 | 7 | 10), LATE = { 5: 0.3, 7: 0.5, 10: 0.85 }[AT];
const ROLES: Record<string, readonly Role[]> = { 1: ['damage'], 2: ['damage', 'damage'], 3: ['tank', 'healer', 'damage'], 4: ['tank', 'healer', 'damage', 'damage'], '3b': ['damage', 'damage', 'damage'], '4b': ['damage', 'damage', 'damage', 'damage'] };
const builds = Object.keys(BOARDS_OF) as (keyof typeof BOARDS_OF)[], wears = (role: Role, n: number): Member => { const of = builds.filter(b => ROLE_OF[b] === role); return { role, rows: BOARDS_OF[of[n % of.length]!][AT] }; };
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length), dangerOf = (level: number) => dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, LATE);
function row(name: string, made: 'strong' | 'home', foesFor: (n: number, people: number) => readonly Foe[]) {
  const says = PEOPLE.split(',').map(many => {
    const roles = ROLES[many]!, runs = Array.from({ length: Number(RUNS) }, (_, i) => { const n = i + Number(FROM); return trial({ camp: name, foes: foesFor(n, roles.length), made, members: roles.map((role, k) => wears(role, n + k)), skill: SKILL as Skill, seed: n * 17 + 3 }); }), won = runs.filter(r => r.end === 'won');
    return `${many}: won ${won.length}/${runs.length} in ${mean(won.map(r => r.seconds)).toFixed(0).padStart(3)} s, falls each ${mean(runs.map(r => mean(r.falls))).toFixed(2)}, lost each ${(mean(runs.map(r => mean(r.lost))) * 100).toFixed(0)}%`;
  });
  console.log(`${name.padEnd(10)} ${says.join('   |   ')}`);
}
const places = [...(land.places?.regions ?? []).flatMap(({ id, x, z }) => (HUNTS[id]?.big ? [{ id, x, z, big: HUNTS[id]!.big! }] : [])), ...PEAKS.flatMap(p => (p.big ? [{ id: p.area as string, x: p.x, z: p.z, big: p.big }] : []))];
for (const { id, x, z, big } of places) {
  if (ONLY && !ONLY.split(',').includes(id)) continue;
  const level = levelThere({ map: land } as never, x, z) ?? 1, danger = dangerOf(level), who = strongholdAt(big, danger);
  if (who) row(`${id} ${level}`, 'strong', () => who.map(([kind, tier]) => ({ kind, rank: rankOf(tier), lasts: lastsAt(kind, danger, rankOf(tier), true) })));
}
if (!ONLY || ONLY.includes('homes')) for (const level of [4, 5.5, 7]) { const danger = dangerOf(level); row(`homes ${level}`, 'home', (n, people) => {
  const kind = (['imp', 'cub', 'thistlurk', 'hive', 'totter', 'whirl'] as const)[n % 6]!, luck = random(level * 1009 + n * 31 + 5), crew = crewFor({ kind, inHollow: false }, CAMPS.from, 99, () => luck() * CAMPS.share) ?? [kind], many = campSize(danger, luck), ranks = ranksAt(danger, people === 1 ? Math.min(MOST_FOR.home, many) : many, luck);
  return (people === 1 ? ranks : evenOut(crew[0]!, ranks)).map((rank, i) => ({ kind: crew[i % crew.length]!, rank, lasts: lastsAt(crew[i % crew.length]!, danger, rank) }));
}); }
