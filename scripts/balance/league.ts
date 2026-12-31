// "npm run balance:league": groups of four with builds drawn at random from the roster (roster.ts) go through every camp and stronghold, and each fight is one JSON line. league-read.ts says what they mean.
// Half of the fights are against the camp as it is, for how hard it is. The other half are against a stronger or weaker one, so that about every second fight is lost, because only then a better build shows.
// MINUTES=10 PART=0/4 POOL=scripts/balance/roster-boards.json KIND=proto,vary,check STAGE=silver CAMPS=watch,court MUCH=1 (HARDER in kinds/harder.ts: 0 is the game now, 1 the harder enemies on trial) EDGE=1 (only fights that are about even) FROM=0 (begins elsewhere) BEGIN=result.json (of league-read.ts: knows already where fights are even) RANKS=1 (everyone in a camp is one rank higher).
import { readFileSync } from 'node:fs';
import type { Role, Skill } from '../../src/client/allies/roles';
import { HARDER } from '../../src/rules/features/kinds/harder';
import { CAMPS as ISLES_OF } from '../../src/rules/features/isles';
import { SHIELDS } from '../../src/rules/features/shield';
import { setHarder } from '../../src/rules/features/kinds/ranks';
import type { IsleId } from '../../src/rules/isles-land';
import { STAGE_IDS, STAGES, type Build, type StageId } from './roster';
import { random } from './camp-fight';
import { BIGS, CAMP_IDS, trial, type Told } from './trial';

// AIMED=1: each camp of /?test=camps at the level and with as many people as it is meant for (level and group in rules/features/isles/), and only as it is, unless EDGE=0.5 or so says how often it is made even. STAGE=late or SIZE=4 with it: at that level or with so many people instead.
// ROLES='healer,damage,damage,damage;tank,damage,damage,damage' with it: only such groups.
// AGAIN='a line that it printed': the same fight once more, told step by step.
const { MINUTES = '5', PART = '0/1', POOL = 'scripts/balance/roster-boards.json', KIND = 'proto,vary,check', STAGE, CAMPS, MUCH = '0', EDGE, FROM = '0', RANKS = '0', BEGIN, AIMED, AGAIN, SIZE, ROLES } = process.env, [part, parts] = PART.split('/').map(Number) as [number, number];
setHarder(Number(MUCH));
// ARMOR=40,60 tries other armor for the Acorn and the Silver Shield.
if (process.env.ARMOR) { const [acorn, silver] = process.env.ARMOR.split(',').map(Number); SHIELDS.acorn_shield.armor = acorn!; SHIELDS.silver_shield.armor = silver!; }
/** Who goes: mostly one of each role and one more who deals damage, as people do, and now and then something else. */
const SMALLER: { readonly [size: number]: readonly (readonly [number, readonly Role[]])[] } = { 2: [[0.5, ['healer', 'damage']], [0.3, ['tank', 'damage']], [0.2, ['damage', 'damage']]], 3: [[0.7, ['tank', 'healer', 'damage']], [0.3, ['healer', 'damage', 'damage']]] }, MEANT = { 5: 'energy', 7: 'silver', 10: 'late' } as const;
const PARTIES: readonly (readonly [number, readonly Role[]])[] = [[0.76, ['tank', 'healer', 'damage', 'damage']], [0.08, ['tank', 'damage', 'damage', 'damage']], [0.08, ['healer', 'damage', 'damage', 'damage']], [0.08, ['tank', 'healer', 'healer', 'damage']]];
/** One fight. who: the keys of the builds, in the order of falls, lost and healed. edge: it was made to be about even. */
export interface Line extends Told { stage: StageId; camp: string; strength: number; edge: boolean; seed: number; skill: Skill; who: string[]; much: number; /** So many ranks higher than the game has them, only in camps. */ ranks?: number }

const pool = (JSON.parse(readFileSync(POOL, 'utf8')) as Build[]).filter(b => KIND.split(',').includes(b.kind)), stages = STAGE_IDS.filter(s => !STAGE || STAGE.split(',').includes(s)), camps = CAMPS ? CAMPS.split(',') : AIMED ? [...CAMP_IDS] : [...CAMP_IDS, ...Object.keys(BIGS)], evens = Number(EDGE ?? (AIMED ? 0 : 0.5));
if (AGAIN) { const l = JSON.parse(AGAIN) as Line; setHarder(l.much); trial({ camp: l.camp, members: l.who.map(k => pool.find(b => b.key === k)!), skill: l.skill, seed: l.seed, strength: l.strength, danger: STAGES[l.stage].danger, ranks: l.ranks ?? 0, say: true }); process.exit(); }
const rnd = random((part + 1) * 7717 + Number(FROM) * 97), pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!, until = Date.now() + Number(MINUTES) * 60_000;
/** Where fights are about even, by its logarithm. It moves up after a win and down after a loss, in smaller and smaller steps. */
const even = new Map<string, { at: number; n: number }>();
if (BEGIN) for (const s of (JSON.parse(readFileSync(BEGIN, 'utf8')) as { stages: { stage: string; camps: { camp: string; even: number }[] }[] }).stages) for (const c of s.camps) even.set(`${s.stage} ${c.camp}`, { at: Math.max(-2, Math.min(2.3, Math.log(c.even))), n: 4 });
for (let n = 0; Date.now() < until; n++) {
  // Every camp at every stage in turn, so that none gets fewer fights because it takes longer.
  const turns = AIMED && !STAGE ? 1 : stages.length, all = turns * camps.length, at = (n + Math.floor(part * all / parts)) % all, camp = camps[Math.floor(at / turns)]!, meant = AIMED ? ISLES_OF[camp as IsleId] : null, stage = meant && !STAGE ? MEANT[meant.level] : stages[at % turns]!, edge = rnd() < evens, skill: Skill = rnd() < 0.75 ? 'good' : 'average';
  let draw = rnd(); const parties = ROLES ? ROLES.split(';').map((r, _, all) => [1 / all.length, r.split(',') as Role[]] as const) : SMALLER[Number(SIZE ?? meant?.group ?? 4)] ?? PARTIES, [, roles] = parties.find(([much]) => (draw -= much) < 0) ?? parties[0]!;
  const members = roles.map(role => { const mine = pool.filter(b => b.stage === stage && b.role === role), protos = mine.filter(b => b.kind === 'proto'), others = mine.filter(b => b.kind !== 'proto'); return pick(others.length && (!protos.length || rnd() < 0.45) ? others : protos); });
  const key = `${stage} ${camp}`, now = even.get(key) ?? { at: Math.log(HARDER.much ? 1.3 : 2.2), n: 0 }, strength = edge ? Math.round(Math.exp(now.at + (rnd() - 0.5) * 0.5) * 100) / 100 : 1;
  const seed = part * 1_000_000 + Number(FROM) + n + 1, told = trial({ camp, members, skill, seed, strength, danger: STAGES[stage].danger, ranks: Number(RANKS) });
  if (edge && told.end !== 'stuck') { now.n++; now.at = Math.max(-2, Math.min(3, now.at + (told.end === 'won' ? 1 : -1) * 0.7 / Math.sqrt(now.n + 1))); even.set(key, now); }
  console.log(JSON.stringify({ stage, camp, strength, edge, seed, skill, much: HARDER.much, ...(Number(RANKS) && { ranks: Number(RANKS) }), who: members.map(m => m.key), ...told } satisfies Line));
}
