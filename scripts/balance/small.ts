// "npm run balance:small": people alone, in pairs, in threes and in fours, with builds from the roster, against the usual homes of the world that everyone plays in, at the level of their area. Each fight is one JSON line, and small-read.ts puts them together.
// The homes are those of dens.ts, filled as the game fills them once a group has come as far as people of that level have. Camps to be cleared and strongholds are in league.ts.
// MINUTES=10 PART=0/4 STAGE=silver MUCH=0,1 (HARDER in kinds/harder.ts) SKILL=good,average SIZE=1,2,3,4 FROM=0 LEAD=bellstilt,oompaw (only homes of these kinds) TOP=3 (their leader has this rank, from 0 for a Grunt to 5) TRY=now,blast24 (numbers on trial in TRIALS, in place of MUCH)
import { readFileSync } from 'node:fs';
import type { Role, Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { densOf } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { useDread } from '../../src/rules/features/kinds/dread';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf, setHarder } from '../../src/rules/features/kinds/ranks';
import type { ImpKind } from '../../src/rules/features/kinds';
import { dangerAt, ranksAt, SPREAD } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import { BLARE } from '../../src/rules/features/kinds/blarebell';
import { quiet, random } from './camp-fight';
import { STAGE_IDS, type Build, type StageId } from './roster';
import { trial, type Foe, type Told } from './trial';

const { MINUTES = '5', PART = '0/1', POOL = 'scripts/balance/roster-boards.json', STAGE, MUCH = '0,1', SKILL = 'good,average', SIZE = '1,2,3,4', FROM = '0', DUEL, LEAD, TOP, TRY } = process.env, [part, parts] = PART.split('/').map(Number) as [number, number];
/** level: of the area where people of that stage are. late: how far a group has come then, from 0 to 1, as lateIn in tier-spread.ts counts it. */
const WHERE: { readonly [S in StageId]: { level: number; late: number } } = { first: { level: 3, late: 0.15 }, energy: { level: 5, late: 0.4 }, silver: { level: 7, late: 0.6 }, late: { level: 7, late: 0.95 } };
/** With so many people there is one of these. */
const PARTIES: readonly (readonly (readonly Role[])[])[] = [[], [['damage'], ['damage'], ['tank'], ['healer']], [['damage', 'damage'], ['damage', 'healer'], ['damage', 'tank'], ['tank', 'healer']], [['damage', 'tank', 'healer'], ['damage', 'damage', 'healer'], ['damage', 'damage', 'tank']], [['tank', 'healer', 'damage', 'damage']]];
export interface SmallLine extends Told { stage: StageId; much: number; trying?: string; size: number; skill: Skill; who: string[]; foes: string[] }

const rnd = random((part + 1) * 6101 + Number(FROM) * 89), pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
const pool = (JSON.parse(readFileSync(POOL, 'utf8')) as Build[]).filter(b => b.kind === 'proto'), stages = STAGE_IDS.filter(s => !STAGE || STAGE.split(',').includes(s)), sizes = SIZE.split(',').map(Number), muches = MUCH.split(',').map(Number), skills = SKILL.split(',') as Skill[];
const land = LANDS[WORLDS.divided](), adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: rnd, ...quiet() } as never, true, true);
adventure.remember('guide:step', 99);
const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number };
useDread(true);
const homes = Object.fromEntries(stages.map(s => [s, dens.all.filter(d => !d.start && !d.big && levelThere(adventure.land, d.x, d.z) === WHERE[s].level && (!LEAD || LEAD.split(',').includes(d.kind)))])) as Record<StageId, Den[]>;
console.error(stages.map(s => `${s}: ${homes[s].length} homes`).join(', '));
/** Who is in a home of that level, by the same rules as in the game. */
function fill(stage: StageId): Foe[] {
  const { level, late } = WHERE[stage], den = pick(homes[stage]), danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late), ranks = ranksAt(danger, inner.size(den), rnd); if (TOP) ranks[0] = Number(TOP);
  return ranks.map((rank, i) => { const kind = den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, danger, rank) }; });
}
/** One of a kind and rank by itself, to compare what each does to people: "DUEL=imp,cub". */
function duel(stage: StageId): Foe[] { const { level, late } = WHERE[stage], danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late), kind = pick(DUEL!.split(',')) as ImpKind, rank = rankOf(pick(['grunt', 'veteran', 'elite'] as const)); return [{ kind, rank, lasts: lastsAt(kind, danger, rank) }]; }
/** Numbers on trial, always on top of the harder enemies. Each sets everything back first. */
const BLAST = BLARE.hits!, usual = BLAST.damage, less = (kind: ImpKind, times: number, below = 9) => (foes: Foe[]) => foes.map(f => (f.kind === kind && f.rank < below ? { ...f, lasts: f.lasts * times } : f));
const TRIALS: { readonly [name: string]: (foes: Foe[]) => Foe[] } = {
  now: foes => foes, blast28: foes => { BLAST.damage = 28; return foes; }, blast24: foes => { BLAST.damage = 24; return foes; }, blast20: foes => { BLAST.damage = 20; return foes; }, blast16: foes => { BLAST.damage = 16; return foes; },
  bells80: less('bellstilt', 0.8), bells65: less('bellstilt', 0.65), bells50: less('bellstilt', 0.5),
};
const until = Date.now() + Number(MINUTES) * 60_000;
for (let n = 0; Date.now() < until; n++) {
  const stage = stages[n % stages.length]!, size = pick(sizes), skill = pick(skills), foes = DUEL ? duel(stage) : fill(stage);
  const members = pick(PARTIES[size]!).map(role => pick(pool.filter(b => b.stage === stage && b.role === role)));
  // The same people against the same home with and without the harder enemies, so that few fights say much.
  for (const [much, trying] of TRY ? TRY.split(',').map(t => [1, t] as const) : muches.map(m => [m, 'now'] as const)) {
    setHarder(much); BLAST.damage = usual;
    const them = TRIALS[trying]!(foes);
    const told = trial({ camp: 'home', members, skill, seed: part * 1_000_000 + Number(FROM) + n + 1, foes: them });
    console.log(JSON.stringify({ stage, much, ...(TRY && { trying }), size, skill, who: members.map(m => m.key), foes: foes.map(f => `${f.kind} ${f.rank}`), ...told } satisfies SmallLine));
  }
}
