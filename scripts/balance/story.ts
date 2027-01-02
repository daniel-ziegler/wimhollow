// "npm run balance:story": the way through the alpha, from the first imps over the Seamantis and the Wartlock to the Tollstorm, for each role and weapon that people can have by then, alone in a world of their own and as two in a world for friends.
// Each has only patches that were on offer by then, once laid well (searched for, as in roster-make.ts) and once carelessly: any of them, anywhere. So a row that is far off the others is a choice that makes the story a wall or a walkover.
// STEP=imps,seamantis,level2,level4,wartlock,level5,level7,tollstorm looks at some steps, WHO=alone or WHO=two, WEAPON=bloom_staff at some weapons, RUNS says how many fights, SAY=1 how much of the boss was left and what hurt them most, SKILL=average|good how well they play in homes, SEES=0.5 how much of a boss's attacks they see. GROUP=silver_shield+cloud_staff+moonsliver looks at other groups, with WHO=two. SHARED=1 puts somebody alone into the harder fight of a world for friends. PART=0/4 does every fourth row, so that four can run at once.
// Bosses: how many tries it takes, since people come back. Homes: won, seconds for a fight, health lost for each fight, and XP a minute with the rest in between and a way of 6 seconds to the next home. Computer players stand still less than people do, so compare the rows with each other.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { trial, type Foe } from './trial';
import type { Role, Skill } from '../../src/client/allies/roles';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import type { Row } from '../../src/rules/features/build';
import { bossesFor } from '../../src/rules/features/bosses/worlds';
import { densOf } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { powerOf } from '../../src/rules/features/kinds/ranks';
import { XP } from '../../src/rules/features/levels';
import { dangerOf } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { FLICK, SEWN, STORM } from '../../src/rules/features/bosses/bellwether';
import { LACKS, SWINGS } from '../../src/rules/features/bosses/alike';
import { TOAD } from '../../src/rules/features/toad';
import type { ItemId } from '../../src/rules/items';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { FROM_LEVEL, patchesOf, PATCH_PARTS, PATCH_STEPS, type StepId } from '../../src/rules/patch-order';
import { pocketsAt } from '../../src/rules/patch-plan';
import { World } from '../../src/rules/world';
import type { Fight } from './arena';
import { searcher } from './builds';
import { quiet, random } from './camp-fight';
import { fight, type BossName } from './fight';
import { restFor } from './resting';

const { STEP, WHO, WEAPON, RUNS = '12', SKILL = 'average', SEES = '0.5', SIDE, PART = '0/1', TRIES = '60' } = process.env, [part, parts] = PART.split('/').map(Number) as [number, number];
const WOOD: ItemId[] = ['thorn_sword', 'bloom_staff', 'acorn_shield'], MAPS: ItemId[] = ['harvest_sickle', 'acorn_maul', 'greatsword', 'willow_bow'], SILVER: ItemId[] = ['moonsliver', 'bellringer', 'ramhorn_bow', 'silver_shield', 'cloud_staff'];
const roleOf = (weapon: ItemId): Role => (/shield/.test(weapon) ? 'tank' : /staff|sickle/.test(weapon) ? 'healer' : 'damage');
/** kit: the level that people are at, which says what they have sewn on. areas: where they hunt then. days, bosses: how far the world has come. */
interface Step { kit: number; weapons: readonly ItemId[]; boss?: BossName; areas?: readonly [number, number]; days?: number; bosses?: readonly string[]; pairs: readonly (readonly [ItemId, ItemId])[] }
const EARLY = [['acorn_shield', 'thorn_sword'], ['bloom_staff', 'thorn_sword'], ['acorn_shield', 'bloom_staff'], ['thorn_sword', 'thorn_sword']] as const, THEN = [...EARLY, ['harvest_sickle', 'greatsword'], ['willow_bow', 'greatsword']] as const;
const LAST = [['silver_shield', 'moonsliver'], ['cloud_staff', 'moonsliver'], ['silver_shield', 'cloud_staff'], ['moonsliver', 'bellringer'], ['acorn_shield', 'bloom_staff']] as const;
const STEPS: { readonly [id: string]: Step } = {
  imps: { kit: 0, weapons: WOOD, pairs: EARLY }, seamantis: { kit: 1, weapons: WOOD, boss: 'seamantis', pairs: EARLY },
  level2: { kit: 2, weapons: WOOD, areas: [1, 2.5], days: 1, bosses: ['seamantis:back'], pairs: EARLY }, level4: { kit: 4, weapons: [...WOOD, ...MAPS], areas: [2.5, 4], days: 4, bosses: ['seamantis:back'], pairs: THEN },
  wartlock: { kit: 4, weapons: [...WOOD, ...MAPS], boss: 'wartlock', pairs: THEN }, level5: { kit: 5, weapons: [...WOOD, ...MAPS], areas: [4, 5.5], days: 6, bosses: ['seamantis:back'], pairs: THEN },
  level7: { kit: 7, weapons: [...WOOD, ...MAPS, ...SILVER], areas: [5.5, 7], days: 10, bosses: ['seamantis:back'], pairs: LAST }, tollstorm: { kit: 7, weapons: [...WOOD, ...MAPS, ...SILVER], boss: 'bellwether', pairs: LAST },
};
/** What people can have taught a patch with by then. */
const until = (level: number): StepId => (level < 2 ? 'first' : level < 3 ? 'tricks' : level < 5 ? 'price' : level < 6 ? 'neighbours' : level < 7 ? 'collections' : 'benders'), HAS = (level: number): readonly string[] => (level < 5 ? ['living_thread'] : ['living_thread', 'ember']);
const offered = (level: number): ItemId[] => PATCH_STEPS.slice(0, PATCH_STEPS.findIndex(s => s.id === until(level)) + 1).flatMap(s => [...patchesOf(s.id)]).filter(p => level >= (FROM_LEVEL[p] ?? 1) && (!PATCH_PARTS[p] || HAS(level).includes(PATCH_PARTS[p]!)));
const many = (n: number, foe: Fight['foes'][number]) => Array.from({ length: n }, () => foe);
const known = join(tmpdir(), `story-boards-${process.env.TRIES ?? 60}.json`), boards: Record<string, Row[]> = existsSync(known) ? JSON.parse(readFileSync(known, 'utf8')) : {};
const LEAGUE = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as { stage: string; kind: string; rows: Row[] }[], STAGE = { 4: 'first', 5: 'energy', 7: 'silver' } as Record<number, string>;
/** The boards of somebody with this weapon at this level: those of the league (roster.ts) where it has some, which took far longer to find, and at level 7 those of level 5 for whoever still has a wooden weapon. careless: a different one each time. */
function rowsFor(weapon: ItemId, kit: number, careless: number | null, n = 0, fair = 0, alone = false): readonly Row[] {
  if (!kit) return [[weapon, 2, 1, 0]];
  if (kit === 1) return [[weapon, 2, 1, 0], ['leather_boots', 5, 2, 0]];
  const league = (stage: string) => LEAGUE.filter(b => b.stage === stage && b.kind === 'proto' && b.rows[0]![0] === weapon).map(b => b.rows), made = league(STAGE[kit] ?? '');
  if (careless === null && (made.length || kit === 7)) { const all = made.length ? made : league('energy'); if (all.length) return all[n % all.length]!; }
  const key = `${alone ? 'alone ' : ''}${kit} ${weapon} ${careless ?? 'good'}${fair || ''}`; if (boards[key]) return boards[key]!;
  const role: Role = alone ? 'damage' : roleOf(weapon), friend = role !== 'damage' && { friend: true as const }, tier = kit < 5 ? 'grunt' as const : 'veteran' as const, tough = kit / 4;
  const find = searcher(kit, role, (careless ?? 0) + 1, new Set(), { pockets: pocketsAt(kit), patches: offered(kit), weapons: [weapon], pendant: kit < 5 ? '' : 'blue_pendant', boots: 'leather_boots' }, [{ foes: [...many(3, ['imp', tier]), ...many(2, ['cub', tier])], tough }, { foes: [['cub', 'elite']], tough, ...friend }]);
  let { rows } = find.start(weapon);
  if (careless === null) { const from = [1, 2].map(() => find.climb(find.start(weapon), Number(TRIES))).sort((a, b) => b.power - a.power)[0]!; rows = from.made.rows; } else if (fair) rows = find.climb(find.start(weapon), fair).made.rows; else for (let i = 0; i < 12; i++) rows = find.put(rows, find.pick(find.pool), true) ?? rows;
  boards[key] = rows; if (careless === null) writeFileSync(known, JSON.stringify({ ...(existsSync(known) ? JSON.parse(readFileSync(known, 'utf8')) : {}), [key]: rows }));
  return rows;
}
const land = LANDS[WORLDS.divided](), mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
/** Nobody is sent to these alone, and they stand out from far away. */
const RARE_KINDS: readonly string[] = ['huffball', 'prismhorn', 'barkguard'];
interface Home { foes: readonly Foe[]; xp: number }
/** So many changes somebody tried on their patchwork who thinks about it a little. */
const FAIR = 8;
/** Homes as they fill up in the world, the same ones for everybody. */
function homesOf({ areas, days, bosses = [] }: Step): readonly Home[] {
  if (!areas) return [{ foes: many(3, 'imp' as never).map(() => ({ kind: 'imp', rank: 0, lasts: 1 })), xp: 3 * XP.enemy }];
  const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(7004), ...quiet() } as never, true, true);
  adventure.remember('guide:step', 99); for (const note of bosses) adventure.remember(note, 1); adventure.remember('tiers:days', [days!, 0]);
  const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  const all = dens.all.filter(den => { const level = levelThere(adventure.land, den.x, den.z) ?? 1; return level >= areas[0] && level <= areas[1] && !dens.strong(den) && !den.start; }), luck = random(31);
  const filled = all.map(den => { const foes = dens.ranksOf(den, inner.size(den), true).map((rank, i): Foe => { const kind = den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, dangerOf(adventure, den, inner.fromStart(den)), rank) }; }); return { foes, xp: foes.reduce((n, f) => n + Math.round(XP.enemy * powerOf(f.kind, f.rank).worth), 0) }; }).filter(h => !h.foes.some(f => RARE_KINDS.includes(f.kind)));
  return Array.from({ length: Number(RUNS) }, () => filled[Math.floor(luck() * filled.length)]!);
}
// SOLO=1.1,0.6 tries another health and harm of the Tollstorm alone, and TOAD=400,0.25 of the Wartlock. SEWN=0.3,0.2 tries how much harder the Tollstorm for groups gets with the patches they wear (`health`, `hurts`), and LACKS=3:0.2/0.2/0.3,4:0.3/0.3/0.4 its harm for a group of that size without tank and healer, with one and with both.
if (process.env.SOLO) { const [solo, soloHarm] = process.env.SOLO.split(',').map(Number); Object.assign(STORM, { solo, soloHarm }); }
if (process.env.SEWN) { const [health, hurts] = process.env.SEWN.split(',').map(Number); Object.assign(SEWN, { health, hurts }); }
if (process.env.LACKS) for (const one of process.env.LACKS.split(',')) { const [size, harm] = one.split(':') as [string, string]; (LACKS as unknown as Record<string, number[]>)[size] = harm.split('/').map(Number); }
if (process.env.TOAD) { const [solo, soloHarm] = process.env.TOAD.split(',').map(Number); Object.assign(TOAD.gear, { solo, soloHarm }); }
if (process.env.SWING) { const [slower, locks, hurts] = process.env.SWING.split(',').map(Number); Object.assign(SWINGS.bellwether, { slower, locks, ...(hurts ? { hurts } : {}) }); }
if (process.env.FLICKS) { const [lands, hurts] = process.env.FLICKS.split(',').map(Number); Object.assign(FLICK, { lands, hurts }); }
const MANY = Number(process.env.MANY ?? 8);
let row = 0;
for (const [id, step] of Object.entries(STEPS)) {
  if (STEP && !STEP.split(',').includes(id)) continue;
  const groups = [...(WHO === 'two' ? [] : step.weapons.map(w => [w])), ...(WHO === 'alone' ? [] : process.env.GROUP ? process.env.GROUP.split(',').map(g => g.split('+') as ItemId[]) : step.pairs.map(p => [...p]))].filter(g => !WEAPON || g.some(w => WEAPON.split(',').includes(w))), homes = step.boss ? [] : homesOf(step);
  for (const group of groups) for (const how of step.kit < 2 ? ['plain'] : (process.env.HOW ?? 'good,fair,careless').split(',')) {
    if (row++ % parts !== part) continue;
    const wears = (n: number) => group.map((w, i) => rowsFor(w, step.kit, how === 'good' || how === 'plain' ? null : n * 2 + i, n, how === 'fair' ? FAIR : 0, group.length === 1)), name = `${id.padEnd(9)} ${group.join(' + ').padEnd(29)} ${how.padEnd(8)}`;
    if (step.boss) {
      bossesFor(group.length === 1 && !process.env.SHARED);
      // Every try begins anew, with the boss at full health. Nobody goes on after MANY tries.
      const runs = Array.from({ length: Number(RUNS) }, (_, n) => {
        let tries = 0, seconds = 0; const blame: Record<string, number> = {}; let left = 0;
        for (;;) { const r = fight(wears(n) as never, { boss: step.boss!, seed: n * 20 + tries + 1, skill: Number(SEES), walks: 25, rights: true, first: step.boss === 'seamantis' }); tries++; seconds += r.seconds; left += r.left; for (const [act, b] of Object.entries(r.blame)) blame[act] = (blame[act] ?? 0) + b.harm; if (r.won || tries >= MANY) return { won: r.won, blame, left: left / tries, tries, seconds, last: r.seconds, hurt: mean(r.taken) }; }
      }), won = runs.filter(r => r.won), middle = [...runs].sort((a, b) => a.tries - b.tries)[runs.length >> 1]!;
      console.log(`${name} won at once ${String(won.filter(r => r.tries === 1).length).padStart(2)}/${RUNS}, within 3 tries ${String(won.filter(r => r.tries <= 3).length).padStart(2)}, never ${String(runs.length - won.length).padStart(2)}, middle ${middle.tries} tries, last one ${mean(won.map(r => r.last)).toFixed(0)} s, fighting ${mean(runs.map(r => r.seconds)).toFixed(0)} s in all${process.env.SAY ? `, left ${(mean(runs.map(r => r.left)) * 100).toFixed(0)}%, hurt by ${Object.entries(runs.reduce<Record<string, number>>((all, r) => { for (const [act, n] of Object.entries(r.blame)) all[act] = (all[act] ?? 0) + n; return all; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([act, n], _, all) => `${act} ${Math.round(n / all.reduce((t, x) => t + x[1], 0) * 100)}%`).join(', ')}` : ''}`);
    } else {
      const runs = Array.from({ length: Number(RUNS) }, (_, n) => { const home = homes[n % homes.length]!; return { home, r: trial({ camp: id, foes: home.foes, made: 'home', members: wears(n).map((rows, i) => ({ role: roleOf(group[i]!), rows })), skill: SKILL as Skill, seed: n * 17 + 3 }) }; }), won = runs.filter(({ r }) => r.end === 'won');
      // Whoever falls gets nothing for it, and is away for a while.
      const time = runs.reduce((t, { r }) => t + r.seconds + 6 + Math.max(...r.lost.map((l, i) => (r.falls[i] ? 30 : restFor(Math.max(0, 1 - l), 0.9)))), 0), xp = won.reduce((n, { home }) => n + home.xp, 0);
      console.log(`${name} won ${String(won.length).padStart(2)}/${RUNS} in ${mean(won.map(({ r }) => r.seconds)).toFixed(0).padStart(3)} s, falls ${mean(runs.map(({ r }) => r.falls.reduce((a, b) => a + b, 0))).toFixed(1)}, lost each ${(mean(runs.map(({ r }) => mean(r.lost))) * 100).toFixed(0).padStart(3)}%, ${(xp / time * 60).toFixed(0).padStart(3)} XP a minute${process.env.SAY ? ` ${runs.filter(({ r }) => r.end !== 'won').map(({ r, home }) => `${r.end} ${Math.round(r.seconds)} s, left ${r.left}, ${home.foes.map(f => `${f.kind}${f.rank}`).join('+')}, by ${JSON.stringify(r.by)}`).join('; ')}` : ''}`);
    }
  }
}
