// "npm run balance:duel": the same groups against the same camps with one build after the other in one place, so that few fights say which of them is better. This is for a question about a few builds; league.ts compares all of them at once.
// SWAP=silver.healer.light,silver.healer.wand,silver.healer.sickle MINUTES=10 PART=0/4 BEGIN=result.json (of league-read.ts: where fights are even) MUCH=1 FROM=0. What stands behind a * changes that build: a sickle does so much with each hit of its throw, a Silver Hammer or Birch Bow that part of its damage with every swing or arrow, a Wooden Staff gives friends that much with each pulse of its light instead of 2, and a build with a Mosquito drinks at most that part of what it could in a second. Without BEGIN the camps are taken as they are, a little stronger or weaker, and CAMPS=den,quiet:1.4 says which, and how strong. Each line: what everyone in turn made of the same fight.
import { readFileSync } from 'node:fs';
import type { Role, Skill } from '../../src/client/allies/roles';
import { WEAPONS } from '../../src/rules/features/combat';
import { LIFE } from '../../src/rules/features/elements';
import { setHarder } from '../../src/rules/features/kinds/ranks';
import { HELPING } from '../../src/rules/helping';
import { random } from './camp-fight';
import { STAGES, type Build } from './roster';
import { trial } from './trial';

const { MINUTES = '5', PART = '0/1', POOL = 'scripts/balance/roster-boards.json', SWAP = '', BEGIN = '', CAMPS = 'den,harbour,terraces,shields,well,lair', MUCH = '1', FROM = '0' } = process.env, part = Number(PART.split('/')[0]);
setHarder(Number(MUCH));
const pool = JSON.parse(readFileSync(POOL, 'utf8')) as Build[], tried = SWAP.split(',').map(asked => { const [key, much] = asked.split('*') as [string, string?], b = pool.find(p => p.key === key); if (!b) throw new Error(`No build ${key}`); return { ...b, much: much === undefined ? null : Number(much) }; }), { stage, role } = tried[0]!;
type Part = { damage: number };
const thrown = WEAPONS.harvest_sickle.special as Part, swings = (['bellringer', 'ramhorn_bow'] as const).flatMap(of => (WEAPONS[of].moves as readonly Part[]).map(move => ({ of, move, usual: move.damage }))), usual = { thrown: thrown.damage, beam: HELPING.beam, most: LIFE.steal.most };
/** Changes the numbers that this build is about, and puts all others back. */
function set({ much, rows }: (typeof tried)[number]) {
  const has = (item: string) => much !== null && rows.some(row => row[0] === item), sips = has('mosquito');
  thrown.damage = has('harvest_sickle') ? much! : usual.thrown; HELPING.beam = has('bloom_staff') ? much! : usual.beam;
  for (const { of, move, usual: was } of swings) move.damage = was * (has(of) ? much! : 1); (LIFE.steal as { most: number }).most = usual.most * (sips ? much! : 1);
}
const camps = !BEGIN ? CAMPS.split(',').map(c => { const [camp, even = '1'] = c.split(':'); return { camp: camp!, even: Number(even) }; }) : (JSON.parse(readFileSync(BEGIN, 'utf8')) as { stages: { stage: string; camps: { camp: string; even: number }[] }[] }).stages.find(s => s.stage === stage)!.camps.filter(c => c.even < 7 && c.camp !== 'court' && !c.camp.includes(' '));
const rnd = random((part + 1) * 5381 + Number(FROM) * 61), pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!, until = Date.now() + Number(MINUTES) * 60_000;
for (let n = 0; Date.now() < until; n++) {
  const { camp, even } = pick(camps), others = (role === 'damage' ? ['tank', 'healer', 'damage'] : role === 'tank' ? ['healer', 'damage', 'damage'] : ['tank', 'damage', 'damage']) as Role[], friends = others.map(r => pick(pool.filter(b => b.stage === stage && b.role === r && b.kind === 'proto'))), skill: Skill = rnd() < 0.75 ? 'good' : 'average', strength = Math.round(even * Math.exp((rnd() - 0.5) * 0.5) * 100) / 100;
  const told = tried.map(mine => { set(mine); return trial({ camp, members: [mine, ...friends], skill, strength, seed: part * 1_000_000 + Number(FROM) + n + 1, danger: STAGES[stage].danger }); });
  if (told.some(t => t.end === 'stuck')) continue;
  console.log(JSON.stringify({ camp, strength, skill, friends: friends.map(f => f.key), tried: SWAP.split(','), told: told.map(t => ({ end: t.end, seconds: t.seconds, falls: t.falls, healed: t.healed[0], lost: t.lost, left: t.left })) }));
}
