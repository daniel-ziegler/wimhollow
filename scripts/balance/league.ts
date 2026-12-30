// "npm run balance:league": groups of four with builds drawn at random from the roster (roster.ts) go through every camp and stronghold, and each fight is one JSON line. league-read.ts says what they mean.
// Half of the fights are against the camp as it is, for how hard it is. The other half are against a stronger or weaker one, so that about every second fight is lost, because only then a better build shows.
// MINUTES=10 PART=0/4 POOL=scripts/balance/roster-boards.json KIND=proto,vary STAGE=silver CAMPS=watch,court MUCH=1 (HARDER in kinds/harder.ts: 0 is the game now, 1 the harder enemies on trial) EDGE=1 (only fights that are about even) FROM=0 (begins elsewhere).
import { readFileSync } from 'node:fs';
import type { Role, Skill } from '../../src/client/allies/roles';
import { HARDER } from '../../src/rules/features/kinds/harder';
import { STAGE_IDS, STAGES, type Build, type StageId } from './roster';
import { random } from './camp-fight';
import { BIGS, CAMP_IDS, trial, type Told } from './trial';

const { MINUTES = '5', PART = '0/1', POOL = 'scripts/balance/roster-boards.json', KIND = 'proto,vary', STAGE, CAMPS, MUCH = '0', EDGE, FROM = '0' } = process.env, [part] = PART.split('/').map(Number) as [number];
HARDER.much = Number(MUCH);
/** Who goes: mostly one of each role and one more who deals damage, as people do, and now and then something else. */
const PARTIES: readonly (readonly [number, readonly Role[]])[] = [[0.76, ['tank', 'healer', 'damage', 'damage']], [0.08, ['tank', 'damage', 'damage', 'damage']], [0.08, ['healer', 'damage', 'damage', 'damage']], [0.08, ['tank', 'healer', 'healer', 'damage']]];
/** One fight. who: the keys of the builds, in the order of falls, lost and healed. edge: it was made to be about even. */
export interface Line extends Told { stage: StageId; camp: string; strength: number; edge: boolean; skill: Skill; who: string[]; much: number }

const pool = (JSON.parse(readFileSync(POOL, 'utf8')) as Build[]).filter(b => KIND.split(',').includes(b.kind)), stages = STAGE_IDS.filter(s => !STAGE || STAGE.split(',').includes(s)), camps = CAMPS ? CAMPS.split(',') : [...CAMP_IDS, ...Object.keys(BIGS)];
const rnd = random((part + 1) * 7717 + Number(FROM) * 97), pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!, until = Date.now() + Number(MINUTES) * 60_000;
/** Where fights are about even, by its logarithm. It moves up after a win and down after a loss, in smaller and smaller steps. */
const even = new Map<string, { at: number; n: number }>();
for (let n = 0; Date.now() < until; n++) {
  // Every camp at every stage in turn, so that none gets fewer fights because it takes longer.
  const at = (n * 4 + part) % (stages.length * camps.length), stage = stages[at % stages.length]!, camp = camps[Math.floor(at / stages.length)]!, edge = !!EDGE || rnd() < 0.5, skill: Skill = rnd() < 0.75 ? 'good' : 'average';
  let draw = rnd(); const [, roles] = PARTIES.find(([much]) => (draw -= much) < 0) ?? PARTIES[0]!;
  const members = roles.map(role => { const mine = pool.filter(b => b.stage === stage && b.role === role), protos = mine.filter(b => b.kind === 'proto'), others = mine.filter(b => b.kind !== 'proto'); return pick(others.length && (!protos.length || rnd() < 0.45) ? others : protos); });
  const key = `${stage} ${camp}`, now = even.get(key) ?? { at: Math.log(HARDER.much ? 1.3 : 2.2), n: 0 }, strength = edge ? Math.round(Math.exp(now.at + (rnd() - 0.5) * 0.5) * 100) / 100 : 1;
  const told = trial({ camp, members, skill, seed: part * 1_000_000 + Number(FROM) + n + 1, strength, danger: STAGES[stage].danger });
  if (edge && told.end !== 'stuck') { now.n++; now.at = Math.max(-2, Math.min(3, now.at + (told.end === 'won' ? 1 : -1) * 0.7 / Math.sqrt(now.n + 1))); even.set(key, now); }
  console.log(JSON.stringify({ stage, camp, strength, edge, skill, much: HARDER.much, who: members.map(m => m.key), ...told } satisfies Line));
}
