// "npm run balance:professions": how long it takes to get to each level of gathering, how long the first tools take, and what each pick is worth.
// "Only this": minutes of doing nothing else on the land that everyone plays on, a tree, a rock and a find in turn. "On the side": hours of play in which a quarter of the time goes into it. Nobody has measured how people split their time, so the quarter is a guess. The blows, ways and amounts are the game's own.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { AXE_IDS, gradeOf, HELD, newPace, cuts, oddsOf as treeOdds, soonest, treesOf, WOOD_IDS, WOODS, workOf, type AxeId, type Wood } from '../../src/rules/chopping';
import { WALK_SPEED } from '../../src/rules/config';
import { ROUND_MS } from '../../src/rules/daytime';
import '../../src/rules/features';
import { finds } from '../../src/rules/features/finds';
import { gathering, RARE_LYING } from '../../src/rules/features/gathering';
import { mining } from '../../src/rules/features/mining';
import { wildCrops } from '../../src/rules/features/wild-crops';
import { isItemId, listItems, type ItemId } from '../../src/rules/items';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { BLOW, breaks, givesOf as givesOre, judge, oddsOf as rockOdds, ORES, PICK_IDS, rowAfter, sweetFor, workOf as rockWork, type Ore, type PickId } from '../../src/rules/mining';
import { armsFrom, FIND_TEACHES, FIRST_OF_KIND, FROM, KNACK, landed, levelAt, luckFrom, NO_FLOW, ROCK_TEACHES, TREE_TEACHES, WELL_TEACHES, wideFrom, yieldFrom, type KnackId } from '../../src/rules/professions';
import { World } from '../../src/rules/world';
import { quiet, random } from './camp-fight';

const SHARE = 1 / 4, AROUND = 1.3, LOOKS = 1.5, STRAY = 90, WELL = 0.5, MASTER = FROM.gathering.at(-1)!;
/** How far off the blows of someone with some practice are, in milliseconds. */
const luck = random(11), off = () => { const u = Math.max(1e-6, luck()), v = luck(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * STRAY; };
const land = LANDS[WORLDS.divided]();
const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(5), ...quiet() } as never, true, true);
adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('cook:any', true);
gathering.open!(adventure); wildCrops.open!(adventure); mining.open!(adventure);
for (let i = 0; i < 4000; i++) { wildCrops.step!(adventure, 0.1 as never); finds.step!(adventure, 0.1 as never); }

function fell(wood: Wood, axe: AxeId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0, long = newPace(0, luck);
  while (work < 0.995) { const grade = gradeOf(off(), long, wood, axe); work += workOf(grade, long, row, wood, axe); row = grade === 'perfect' ? row + 1 : grade === 'good' ? row : 0; blows++; if (grade === 'perfect') perfects++; ms += Math.max(soonest(long, grade), grade === 'perfect' || grade === 'good' ? HELD.hit : HELD.miss) + long; long = newPace(long, luck); }
  return { blows, seconds: ms / 1000, points: TREE_TEACHES[wood] + (perfects / blows >= WELL ? WELL_TEACHES : 0) };
}
function smash(ore: Ore, pick: PickId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0;
  while (work < 0.995) { const by = off(), quality = judge(by, ore, pick), good = quality === 'perfect' || quality === 'good'; work += rockWork(by, row, ore, pick); ms += Math.max(BLOW.apart, sweetFor(row) + 180); row = rowAfter(row, good); blows++; if (quality === 'perfect') perfects++; }
  return { blows, seconds: ms / 1000, points: ROCK_TEACHES[ore] + (perfects / blows >= WELL ? WELL_TEACHES : 0) };
}
const mean = (does: () => { blows: number; seconds: number; points: number }) => { const all = Array.from({ length: 400 }, does), of = (key: 'blows' | 'seconds' | 'points') => all.reduce((s, a) => s + a[key], 0) / all.length; return { blows: of('blows'), seconds: of('seconds'), points: of('points') }; };

// ---- how long each takes ----
for (const wood of WOOD_IDS) console.log(`${wood}: ${AXE_IDS.map(axe => (cuts(axe, wood) ? `${mean(() => fell(wood, axe)).seconds.toFixed(0)} s` : 'bounces')).join(', ')}`);
for (const ore of Object.keys(ORES) as Ore[]) console.log(`${ore}: ${PICK_IDS.map(pick => (breaks(pick, ore) ? `${mean(() => smash(ore, pick)).seconds.toFixed(0)} s` : 'bounces')).join(', ')}`);

// ---- to Master ----
/** The levels at which people have about got their next tools. */
const TOOLS_AT = [1, 4, 7, 10, 13];
interface Spot { of: 'tree' | 'rock' | 'find'; x: number; z: number; kind: string; points: number; back: number }
const TURN = ['tree', 'find', 'rock'] as const, trees = [...treesOf(adventure.land).values()];
const spots: Spot[] = [
  ...trees.map(({ x, z, wood }): Spot => ({ of: 'tree', x, z, kind: wood, points: 0, back: WOODS[wood].back / 1000 })),
  ...[...adventure.things.values()].flatMap(({ x, z, kind, state }): Spot[] => { const find = (name: string, points: number, back: number): Spot[] => [{ of: 'find', x, z, kind: name, points, back }], { item } = state;
    return kind === 'ore_rock' ? [{ of: 'rock', x, z, kind: String(state.ore), points: 0, back: ORES[state.ore as Ore].back / 1000 }] : kind === 'hideaway' ? find('hideaway', FIND_TEACHES.hideaway, ROUND_MS / 1000) : kind.startsWith('wild_') ? find(kind, FIND_TEACHES.plant, 0)
      : kind !== 'pickup' || !isItemId(item) ? [] : RARE_LYING.has(item) ? find(item, FIND_TEACHES.rare, 480) : item === 'glowcap' || item === 'reed' ? find(item, FIND_TEACHES.common, 480) : []; }),
];
{
  const seen = new Set<string>(), until = new Map<Spot, number>(), reached: string[] = []; let at: { x: number; z: number } = land.spawn, now = 0, points = 0, times = 0;
  while (points < MASTER && times < 3000) {
    const tool = TOOLS_AT.filter(from => levelAt('gathering', points) >= from).length - 1, axe = AXE_IDS[tool]!, pick = PICK_IDS[tool]!;
    let best: Spot | null = null, least = Infinity;
    for (const s of spots) { if (s.of !== TURN[times % 3] || s.of === 'tree' && !cuts(axe, s.kind as Wood) || s.of === 'rock' && !breaks(pick, s.kind as Ore)) continue; const waits = Math.max(Math.hypot(s.x - at.x, s.z - at.z) * AROUND / WALK_SPEED, (until.get(s) ?? 0) - now); if (waits < least) { least = waits; best = s; } }
    if (!best) break;
    const did = best.of === 'tree' ? fell(best.kind as Wood, axe) : best.of === 'rock' ? smash(best.kind as Ore, pick) : { seconds: 0.5, points: best.points }, was = levelAt('gathering', points);
    now += least + LOOKS + did.seconds; points += did.points + (seen.has(best.kind) ? 0 : FIRST_OF_KIND); times++;
    seen.add(best.kind); until.set(best, best.back ? now + best.back : Infinity); at = best;
    const level = levelAt('gathering', points); if (level > was && level % 3 === 1) reached.push(`level ${level}: ${times} things, ${(now / 60).toFixed(0)} minutes of only this, ${(now / 3600 / SHARE).toFixed(1)} hours on the side`);
  }
  console.log(reached.join('\n'));
}

// ---- the beginning ----
// How many trees and rocks the first things take with all of what they give, as before there were levels, and with what someone gets by their level. A few seconds lead to the next one. Branches and stones that lie around come one at a time as ever, and the first axe and pickaxe are made of those.
const NEXT = 6, START: [string, { [I in ItemId]?: number }][] = [['planter, wand, chest and sword', { branch: 16, stone: 6 }], ['a first small home', { branch: 16 }], ['three more planters and a shield', { branch: 16, stone: 8, amber: 1 }], ['the kitchen’s first step', { birch_wood: 4, stone: 10 }], ['Amber axe and pickaxe', { birch_wood: 6, amber: 11 }]];
const TREE = mean(() => fell('birch', 'axe_stone')), ROCKS: { [K in Ore]?: ReturnType<typeof mean> } = { stone: mean(() => smash('stone', 'pick_stone')), amber: mean(() => smash('amber', 'pick_stone')) };
for (const [name, share] of [['before', () => 1], ['with levels', yieldFrom]] as const) {
  const bag: { [I in ItemId]?: number } = {}, seen = new Set<string>(), says: string[] = []; let points = 0, seconds = 0, times = 0;
  const get = (kind: string, gives: object, did: { seconds: number; points: number }) => { for (const [item, n] of Object.entries(gives) as [ItemId, number][]) bag[item] = (bag[item] ?? 0) + n * share(points); points += did.points + (seen.has(kind) ? 0 : FIRST_OF_KIND); seen.add(kind); seconds += did.seconds + NEXT; times++; };
  for (const [what, needs] of START) {
    for (const [item, n] of listItems(needs)) { while ((bag[item] ?? 0) < n - 1e-6) if (item === 'branch' || item === 'birch_wood') get('birch', WOODS.birch.gives, TREE); else get(item, givesOre(item as Ore, true), ROCKS[item as Ore]!); bag[item]! -= n; }
    says.push(`${what} after ${times} trees and rocks, ${(seconds / 60).toFixed(1)} minutes`);
  }
  console.log(`The beginning ${name}: ${says.join('; ')}; level ${levelAt('gathering', points)}`);
}

// ---- picks ----
// An hour of nothing but cutting wood in a dense wood and where trees stand apart, for people who time their blows more or less well. Trees that a Shockwave has hit are begun, so whoever goes there needs less.
const near = trees.map(t => ({ t, n: trees.filter(o => Math.hypot(o.x - t.x, o.z - t.z) < 8).length })).sort((a, b) => a.n - b.n), PLACES = { 'dense wood': near[Math.floor(near.length * 0.9)]!.t, 'open wood': near[Math.floor(near.length * 0.25)]!.t };
const PICKS: KnackId[][] = [[], ['strong_arms'], ['shockwave'], ['shockwave', 'safety_net'], ['hot_streak'], ['hot_streak', 'safety_net'], ['hot_streak', 'safety_net', 'shockwave'], ['hot_streak', 'safety_net', 'strong_arms']];
for (const [place, from] of Object.entries(PLACES)) for (const stray of [60, 90, 130]) {
  const says = PICKS.map(picks => {
    const has = (id: KnackId) => picks.includes(id), learned = FROM.gathering[12]!, left = new Map(trees.filter(t => Math.hypot(t.x - from.x, t.z - from.z) < 45).map(t => [t, 0])), long = 900, arms = armsFrom(has);
    let at: { x: number; z: number } = from, now = 0, felled = 0, rare = 0, flow = NO_FLOW, perfects = 0, blows = 0;
    while (now < 1200 && left.size) {
      const next = [...left].reduce((a, b) => (Math.hypot(a[0].x - at.x, a[0].z - at.z) - a[1] * 3 <= Math.hypot(b[0].x - at.x, b[0].z - at.z) - b[1] * 3 ? a : b))[0];
      now += Math.hypot(next.x - at.x, next.z - at.z) * AROUND / WALK_SPEED + LOOKS; at = next; let row = 0;
      while ((left.get(next) ?? 1) < 0.995) {
        const is = landed(flow, gradeOf(off() * stray / STRAY, long, next.wood, 'axe_silver', wideFrom(learned)), has), good = is.blow === 'perfect' || is.blow === 'good'; flow = is.flow; blows++; if (is.blow === 'perfect') perfects++;
        const hit = (t: typeof next, adds: number, blow: typeof is.blow) => { const was = left.get(t)!, work = Math.min(1, was + adds); rare += treeOdds(work - was, blow, t.wood, 'axe_silver', false, luckFrom(learned, has, flow)).rare; left.set(t, work); };
        hit(next, workOf(is.blow, long, row, next.wood, 'axe_silver') * arms, is.blow); row = is.blow === 'perfect' ? row + 1 : good ? row : 0;
        now += (Math.max(soonest(long, is.blow), good ? HELD.hit : HELD.miss) + long) / 1000;
        if (is.wave) for (const t of [...left.keys()]) if (t !== next && Math.hypot(t.x - at.x, t.z - at.z) <= KNACK.wave.reach) { hit(t, workOf('perfect', 700, 0, t.wood, 'axe_silver') * KNACK.wave.hits, 'perfect'); if (left.get(t)! >= 0.995) { left.delete(t); felled++; } }
      }
      left.delete(next); felled++;
    }
    return { name: picks.join(' + ') || 'nothing', felled: felled / now * 3600, rare: rare / now * 3600, perfect: perfects / blows };
  });
  console.log(`${place}, ${Math.round(says[0]!.perfect * 100)}% perfect: ${says.map(s => `${s.name} ${Math.round(s.felled / says[0]!.felled * 100)}% trees ${Math.round(s.rare / says[0]!.rare * 100)}% finds`).join(' | ')}`);
}
