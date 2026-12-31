// "npm run balance:professions": how long it takes to get to each level of a profession, with nothing picked.
// Two answers for gathering. "Only this": minutes of doing nothing else on the land that everyone plays on, a tree, a rock and a find in turn. "On the side": hours of play in which a quarter of the time goes into it.
// Nobody has measured how people split their time, so the quarter is a guess. The blows, ways, amounts and growing times are the game's own.
// It then says how long chains get for people who time their blows more or less well.
// It also says how far people get by gathering just what every recipe of the workbench and every dish takes once.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { BLOW, givesOf as givesOre, judge, oddsOf as rockOdds, ORES, sweetFor, workOf as rockWork, type Ore, type PickId } from '../../src/rules/mining';
import { gradeOf, HELD, newPace, oddsOf as treeOdds, soonest, WOODS, workOf, type AxeId, type Wood } from '../../src/rules/chopping';
import { WALK_SPEED } from '../../src/rules/config';
import { CROP_IDS, cropInfo } from '../../src/rules/crops';
import { ROUND_MS } from '../../src/rules/daytime';
import { DISH_IDS, DISHES } from '../../src/rules/dishes';
import '../../src/rules/features';
import { finds } from '../../src/rules/features/finds';
import { gathering, RARE_LYING } from '../../src/rules/features/gathering';
import { treesOf } from '../../src/rules/chopping';
import { mining } from '../../src/rules/features/mining';
import { wildCrops } from '../../src/rules/features/wild-crops';
import { listItems, RECIPES, recipesOf, type ItemId } from '../../src/rules/items';
import { setGathering } from '../../src/rules/gathers';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { cropTeaches, FIND_TEACHES, FIRST_OF_KIND, FROM, beatOf, chainAfter, flies, KNACK, levelAt, luckFrom, paceFrom, ROCK_TEACHES, TREE_TEACHES, WELL_TEACHES, wideFrom, yieldFrom, type Craft, type KnackId } from '../../src/rules/professions';
import { STATION } from '../../src/rules/station';
import { World } from '../../src/rules/world';
import { quiet, random } from './camp-fight';

const SHARE = 1 / 4, AROUND = 1.3, LOOKS = 1.5, STRAY = 90, WHOLE = 0.5, WELL = 0.5;
/** Someone who has some practice: how far off their blows are, in milliseconds, one time in three further than two in three. */
const luck = random(11), off = () => { const u = Math.max(1e-6, luck()), v = luck(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * STRAY; };
const land = LANDS[WORLDS.divided]();
const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(5), ...quiet() } as never, true, true);
setGathering(adventure, true); adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('cook:any', true);
gathering.open!(adventure); wildCrops.open!(adventure); mining.open!(adventure);
for (let i = 0; i < 4000; i++) { wildCrops.step!(adventure, 0.1 as never); finds.step!(adventure, 0.1 as never); }

interface Spot { of: 'tree' | 'rock' | 'find'; x: number; z: number; kind: string; points: number; seconds: number; back: number }
type Log = { minutes: number; points: number; times: number }[];
const TURN = ['tree', 'find', 'rock'] as const;
/** Always on to whatever of the next sort is closest and there, from the start of the land. */
function walk(spots: readonly Spot[], more: (spot: Spot) => { seconds: number; points: number }): Log {
  const seen = new Set<string>(), until = new Map<Spot, number>(), log: Log = []; let at: { x: number; z: number } = land.spawn, now = 0, points = 0, times = 0;
  while (points < FROM.gathering.at(-1)! && times < 3000) {
    let best: Spot | null = null, least = Infinity;
    for (const s of spots) { if (s.of !== TURN[times % 3]) continue; const way = Math.hypot(s.x - at.x, s.z - at.z) * AROUND / WALK_SPEED, waits = Math.max(way, (until.get(s) ?? 0) - now); if (waits < least) { least = waits; best = s; } }
    if (!best || least === Infinity) break;
    const did = more(best); now += least + LOOKS + did.seconds; points += did.points + (seen.has(best.kind) ? 0 : FIRST_OF_KIND); times++;
    seen.add(best.kind); until.set(best, best.back ? now + best.back : Infinity); at = best; log.push({ minutes: now / 60, points, times });
  }
  return log;
}
function fell(wood: Wood, axe: AxeId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0, long = newPace(0, luck);
  while (work < 0.995) { const grade = gradeOf(off(), long, wood, axe); work += workOf(grade, long, row, wood, axe, true); row = grade === 'perfect' ? row + 1 : grade === 'good' ? row : 0; blows++; if (grade === 'perfect') perfects++; ms += Math.max(soonest(long, grade), grade === 'perfect' || grade === 'good' ? HELD.hit : HELD.miss) + long; long = newPace(long, luck); }
  return { seconds: ms / 1000, points: TREE_TEACHES[wood] + (perfects / blows >= WELL ? WELL_TEACHES : 0) };
}
function smash(ore: Ore, pick: PickId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0;
  while (work < 0.995) { const by = off(), quality = judge(by, ore, pick), good = quality === 'perfect' || quality === 'good'; work += rockWork(by, row, ore, pick, true); ms += Math.max(BLOW.apart, sweetFor(row) + 180); row = good ? row + 1 : 0; blows++; if (quality === 'perfect') perfects++; }
  return { seconds: ms / 1000, points: ROCK_TEACHES[ore] + (perfects / blows >= WHOLE ? WELL_TEACHES : 0) };
}
const things = [...adventure.things.values()], trees = [...treesOf(adventure.land).values()];
const spots: Spot[] = [
  ...trees.map(({ x, z, wood }): Spot => ({ of: 'tree', x, z, kind: wood, points: 0, seconds: 0, back: WOODS[wood].back / 1000 })),
  ...things.flatMap(({ x, z, kind, state }): Spot[] => { const find = (name: string, points: number, back: number): Spot[] => [{ of: 'find', x, z, kind: name, points, seconds: 0, back }];
    return kind === 'ore_rock' ? [{ of: 'rock', x, z, kind: String(state.ore), points: 0, seconds: 0, back: ORES[state.ore as Ore].back / 1000 }] : kind === 'hideaway' ? find('hideaway', FIND_TEACHES.hideaway, ROUND_MS / 1000) : kind.startsWith('wild_') ? find(kind, FIND_TEACHES.plant, 0)
      : kind !== 'pickup' ? [] : (RARE_LYING as readonly unknown[]).includes(state.item) ? find(String(state.item), FIND_TEACHES.rare, 480) : state.item === 'glowcap' || state.item === 'reed' ? find(String(state.item), FIND_TEACHES.common, 480) : []; }),
];
const log = walk(spots, s => (s.of === 'tree' ? fell(s.kind as Wood, 'axe_silver') : s.of === 'rock' ? smash(s.kind as Ore, 'pick_silver') : { seconds: 0.5, points: s.points }));
for (const level of [4, 7, 10, 13, 16]) { const l = log.find(one => one.points >= FROM.gathering[level - 1]!); console.log(`Gathering, level ${String(level).padStart(2)}: ${l ? `${l.times} things, ${l.minutes.toFixed(0)} minutes of only this, ${(l.minutes / 60 / SHARE).toFixed(1)} hours on the side` : 'never'}`); }
// ---- chains ----
const HANDS: Record<string, KnackId[]> = { 'no knack': [], 'In the flow': ['in_flow'], 'Unbroken': ['unbroken'], 'both': ['in_flow', 'unbroken'] };
for (const stray of [60, 90, 130]) for (const [name, picks] of Object.entries(HANDS)) {
  const has = (id: KnackId) => picks.includes(id), blows = 20_000; let chain = 0, since = 0, sum = 0, full = 0, long = 700, perfects = 0, finds = 0;
  for (let i = 0; i < blows; i++) {
    const grade = gradeOf(off() * stray / STRAY, long, 'oak', 'axe_amber', wideFrom(FROM.gathering[15]!, has, { chain, run: 0, kinds: 0, out: 0 }));
    chain = chainAfter(chain, grade, has); since = chainAfter(since, grade, has); if (since >= KNACK.chain.finds) { since = 0; finds++; }
    if (grade === 'perfect') perfects++; sum += Math.min(chain, KNACK.chain.most); if (chain >= KNACK.chain.most) full++; long = newPace(long, luck);
  }
  console.log(`Off by ${stray} ms, ${name}: ${Math.round(perfects / blows * 100)}% perfect, ${(sum / blows).toFixed(1)} of ${KNACK.chain.most} on average, full ${Math.round(full / blows * 100)}% of the time, a sure find every ${finds ? Math.round(blows / finds) : 'never'} blows`);
}

// Farming goes on while people do other things, so what counts is how much grows and how often they come home. Half of the time a ripe plant waits for them.
const ALIVE = 0.5, kinds = CROP_IDS.filter(id => id !== 'gem'), days = (id: typeof kinds[number]) => { const { grows, again = grows } = cropInfo(id); return again / ROUND_MS; };
for (const squares of [4, 8, 16]) {
  const perDay = kinds.reduce((sum, id) => sum + (cropTeaches(days(id) * ROUND_MS, ROUND_MS) + WELL_TEACHES * 0.5) / days(id), 0) / kinds.length * squares * ALIVE;
  console.log(`Farming, ${squares} squares: ${[4, 7, 10].map(level => `level ${level} after ${((Math.max(0, FROM.farming[level - 1]! - Math.min(FROM.farming[level - 1]!, FIRST_OF_KIND * kinds.length * Math.min(1, level / 8))) / perDay) * ROUND_MS / 3_600_000).toFixed(1)} hours`).join(', ')}`);
}
// Cooking is quick, and what goes in is what takes time: three plants a dish, from a garden like that and from the wild.
const fruit = (squares: number) => kinds.reduce((sum, id) => { const { gives: [a, b] } = cropInfo(id); return sum + (a + b) / 2 / days(id); }, 0) / kinds.length * squares * ALIVE, WILD_A_DAY = 12;
for (const squares of [4, 8, 16]) { const a = (fruit(squares) + WILD_A_DAY) / 3; console.log(`Cooking, ${squares} squares: ${a.toFixed(0)} dishes a day, ${[4, 7, 10, 13, 16].map(level => { const from = FROM.cooking[level - 1]!, news = Math.min(DISH_IDS.length, Math.ceil(from / 5 * (level >= 10 ? 1 : 0.75))), dishes = news + Math.max(0, from - news * 5); return `level ${level} after ${dishes} dishes, ${(dishes / a * ROUND_MS / 3_600_000).toFixed(1)} hours`; }).join(', ')}`); }

// ---- the four ways at level 16 ----
// An hour of play with a quarter of it spent gathering, in stints of five minutes, and home once an hour, or every two hours for whoever stays out. Silver tools. How many rare finds of the usual luck, how many sure ones, and how much more of everything.
const WAYS: Record<string, { picks: KnackId[]; hours: number }> = {
  'nothing picked': { picks: [], hours: 1 }, 'chains': { picks: ['hot_streak', 'in_flow', 'unbroken', 'fifth_beat', 'full_chain'], hours: 1 }, 'runs': { picks: ['tailwind', 'flying_start', 'on_the_go', 'lucky_run', 'wind_walker'], hours: 1 },
  'the hunt': { picks: ['marked', 'treasure_map', 'sixth_sense', 'collector', 'long_trail'], hours: 1 }, 'staying out, home each hour': { picks: ['big_bundles', 'trail_snack', 'new_ground', 'full_pack', 'grand_tour'], hours: 1 }, 'staying out, home every two hours': { picks: ['big_bundles', 'trail_snack', 'new_ground', 'full_pack', 'grand_tour'], hours: 2 },
};
const STINT = 300, STINTS = 3, HOURS = 40;
for (const stray of [90, 130]) for (const [name, { picks, hours }] of Object.entries(WAYS)) {
  const has = (id: KnackId) => picks.includes(id), learned = FROM.gathering[15]!, sums: Record<string, number> = { usual: 0, chain: 0, run: 0, mark: 0, kinds: 0, out: 0, things: 0, pieces: 0 };
  let out = 0, marks = 0, at = 0;
  for (let hour = 0; hour < HOURS; hour++) { if (hour % hours === 0) out = 0;
    for (let stint = 0; stint < STINTS; stint++) {
      const until = new Map<Spot, number>(); let now = 0, chain = 0, since = 0, run = 0, kinds: string[] = [], goal: { x: number; z: number } | null = null, here: { x: number; z: number } = spots[Math.floor(luck() * spots.length)]!;
      while (now < STINT) {
        const flow = () => ({ chain, run, kinds: kinds.length, out }), pace = WALK_SPEED * paceFrom(learned, has, flow());
        // A hunter goes for the mark, and takes two things close by between two marks. Everyone else takes whatever of the next sort is closest, and a collector what isn't on the list yet.
        goal = null; if (has('long_trail') && at % 3 === 0) { const able = spots.filter(s => { const d = Math.hypot(s.x - here.x, s.z - here.z); return d >= KNACK.mark.near && d <= KNACK.mark.far; }); goal = able[Math.floor(luck() * able.length)] ?? null; }
        let best = goal as Spot | null, least = best ? Math.hypot(best.x - here.x, best.z - here.z) : Infinity;
        if (!best) for (const s of spots) { if ((!has('collector') && s.of !== TURN[at % 3]) || until.has(s)) continue; const d = Math.hypot(s.x - here.x, s.z - here.z) * (has('collector') && kinds.includes(s.kind) ? 3 : 1); if (d < least) { least = d; best = s; } }
        if (!best) break;
        least = Math.hypot(best.x - here.x, best.z - here.z);
        const way = least * AROUND / pace; if (way > KNACK.run.within / 1000) run = 0;
        now += way + LOOKS; at++; until.set(best, 1);
        if (best.of !== 'find') {
          let work = 0, row = 0, blows = 0; const wood = best.kind as Wood, ore = best.kind as Ore, tree = best.of === 'tree'; let long = newPace(0, luck);
          while (work < 0.995) {
            const by = off() * stray / STRAY, wide = wideFrom(learned, has, flow()), timed = tree ? gradeOf(by, long, wood, 'axe_silver', wide) : judge(by, ore, 'pick_silver', wide), grade = !blows && flies(has, flow()) ? 'perfect' : timed;
            const luckNow = luckFrom(learned, has, flow()), was = work;
            chain = chainAfter(chain, grade, has); since = chainAfter(since, grade, has); if (since >= KNACK.chain.finds) { since = 0; if (has('full_chain')) sums.chain!++; }
            work = Math.min(1, work + (tree ? workOf(grade, long, row, wood, 'axe_silver', true) : rockWork(by, row, ore, 'pick_silver', true, grade)) * beatOf(chain, grade, has));
            sums.usual! += tree ? treeOdds(work - was, grade, wood, 'axe_silver', false, luckNow).rare : (work - was) * rockOdds(ore, 'pick_silver', false, Number(grade === 'perfect'), luckNow).rare;
            row = grade === 'perfect' || (!tree && grade === 'good') ? row + 1 : grade === 'good' ? row : 0; blows++; now += tree ? (Math.max(soonest(long, grade), grade === 'perfect' || grade === 'good' ? HELD.hit : HELD.miss) + long) / 1000 : Math.max(BLOW.apart, sweetFor(row) + 180) / 1000; long = newPace(long, luck);
          }
        } else now += 0.5;
        out++; run++; sums.things!++; kinds = kinds.includes(best.kind) ? [best.kind] : [...kinds, best.kind];
        sums.pieces! += goal && has('marked') ? 1 + (KNACK.mark.gives - 1) * Math.min(1, (way + 8) * 1000 / KNACK.mark.again) : 1;
        if (kinds.length >= KNACK.kinds) { kinds = []; if (has('collector')) sums.kinds!++; }
        if (run % KNACK.run.finds === 0 && has('wind_walker')) sums.run!++;
        if (goal && ++marks % KNACK.mark.finds === 0) sums.mark!++;
        if (out > KNACK.out.from && (out - KNACK.out.from) % KNACK.out.finds === 0 && has('grand_tour')) sums.out!++;
        here = best;
      }
    }
  }
  const per = (key: string) => (sums[key]! / HOURS).toFixed(1);
  console.log(`Off by ${stray} ms, ${name}: ${per('things')} things an hour, ${per('usual')} rare finds by luck, sure ones: ${['chain', 'run', 'mark', 'kinds', 'out'].filter(k => sums[k]).map(k => `${per(k)} (${k})`).join(', ') || 'none'}`);
}

// ---- the first hour ----
// How many trees and rocks the beginning takes with all of what they give, as before there were levels of yield, and with what someone gets by their level. It counts the time at the tree or rock and a few seconds to the next one. Branches and stones that lie around come one at a time as ever, and the first axe and pickaxe are made of those.
const NEXT = 6, mean = (does: () => { seconds: number; points: number }) => { const all = Array.from({ length: 400 }, does); return { seconds: all.reduce((s, a) => s + a.seconds, 0) / 400, points: all.reduce((s, a) => s + a.points, 0) / 400 }; };
const START: [string, { [I in ItemId]?: number }][] = [
  ['Planter, wand, chest and sword', { branch: 16, stone: 6 }], ['A first small home', { branch: 16 }], ['Three more planters and a shield', { branch: 16, stone: 8, amber: 1 }], ['The kitchen’s first step', { birch_wood: 4, stone: 10 }], ['Amber axe and pickaxe', { birch_wood: 6, amber: 11 }],
];
const TREE = mean(() => fell('birch', 'axe_stone')), ROCKS = { stone: mean(() => smash('stone', 'pick_stone')), amber: mean(() => smash('amber', 'pick_stone')) };
for (const [name, share] of [['today', () => 1], ['with levels of yield', yieldFrom]] as const) {
  const bag: { [I in ItemId]?: number } = {}; let points = 0, seconds = 0, times = 0; const seen = new Set<string>(), says: string[] = [];
  const get = (kind: string, gives: object, did: { seconds: number; points: number }) => { for (const [item, n] of Object.entries(gives) as [ItemId, number][]) bag[item] = (bag[item] ?? 0) + n * share(points); points += did.points + (seen.has(kind) ? 0 : FIRST_OF_KIND); seen.add(kind); seconds += did.seconds + NEXT; times++; };
  for (const [what, needs] of START) {
    for (const [item, n] of listItems(needs)) { while ((bag[item] ?? 0) < n - 1e-6) if (item === 'branch' || item === 'birch_wood') get('birch', WOODS.birch.gives, TREE); else get(item, givesOre(item as Ore, true), ROCKS[item as Ore & keyof typeof ROCKS]); bag[item]! -= n; }
    says.push(`${what} after ${times} trees and rocks, ${(seconds / 60).toFixed(1)} minutes`);
  }
  console.log(`The beginning ${name}: ${says.join('; ')}; level ${levelAt('gathering', points)}`);
}

// ---- what people need anyway ----
const need: { [I in ItemId]?: number } = {}, add = (item: ItemId, n: number) => { need[item] = (need[item] ?? 0) + n; };
for (const id of recipesOf(true)) for (const [item, n] of listItems(RECIPES[id].needs)) add(item, n);
for (const { needs } of STATION) for (const [item, n] of listItems(needs)) add(item, n);
const wood = (Object.keys(WOODS) as Wood[]).map(id => [Math.ceil((need[WOODS[id].wood] ?? 0) / 3.5), TREE_TEACHES[id] + 0.5] as const), silver = Math.ceil((need.dawnsilver ?? 0) / 2), amber = Math.ceil((need.amber ?? 0) / 2), stone = Math.max(0, Math.ceil(((need.stone ?? 0) - 3 * (silver + amber)) / givesOre('stone', true).stone!));
const says = (name: string, craft: Craft, n: number, points: number) => console.log(`${name}: everything once takes ${n}, which is ${Math.round(points)} points, level ${levelAt(craft, points)}`);
says('Wood', 'gathering', wood.reduce((s, [n]) => s + n, 0), wood.reduce((s, [n, p]) => s + n * p, 3 * FIRST_OF_KIND));
says('Rocks', 'gathering', silver + amber + stone, silver * (ROCK_TEACHES.dawnsilver + 0.5) + amber * (ROCK_TEACHES.amber + 0.5) + stone * (ROCK_TEACHES.stone + 0.5) + 3 * FIRST_OF_KIND);
const plants = DISH_IDS.reduce((sum, id) => sum + DISHES[id].mix.length, 0);
says('Cooking', 'cooking', DISH_IDS.length, DISH_IDS.length * 5); says('Farming', 'farming', Math.ceil(plants / 4), plants / 4 * 2.5 + kinds.length * FIRST_OF_KIND);
