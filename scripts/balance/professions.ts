// "npm run balance:professions": how long it takes to get to each level of a profession, with nothing picked.
// Two answers for each. "Only this": minutes of doing nothing else on the land that everyone plays on. "On the side": hours of play in which a sixth of the time goes into it, because there are five professions and everything else.
// Nobody has measured how people split their time, so the sixth is a guess. The blows, ways, amounts and growing times are the game's own.
// It also says how far people get by gathering just what every recipe of the workbench and every dish takes once.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { BLOW, givesOf as givesOre, judge, ORES, PICKS, sweetFor, workOf as rockWork, type Ore, type PickId } from '../../src/rules/mining';
import { AXES, gradeOf, HELD, newPace, soonest, windowsOf, WOODS, workOf, type AxeId, type Wood } from '../../src/rules/chopping';
import { WALK_SPEED } from '../../src/rules/config';
import { CROP_IDS, cropInfo, wildCrop } from '../../src/rules/crops';
import { ROUND_MS } from '../../src/rules/daytime';
import { DISH_IDS, DISHES } from '../../src/rules/dishes';
import '../../src/rules/features';
import { finds } from '../../src/rules/features/finds';
import { gathering, RARE_LYING } from '../../src/rules/features/gathering';
import { treesOf } from '../../src/rules/chopping';
import { mining } from '../../src/rules/features/mining';
import { wildCrops } from '../../src/rules/features/wild-crops';
import { listItems, RECIPES, recipesOf, type ItemId } from '../../src/rules/items';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { cropTeaches, FIND_TEACHES, FIRST_OF_KIND, FROM, levelAt, ROCK_TEACHES, TREE_TEACHES, WELL_TEACHES } from '../../src/rules/professions';
import { STATION } from '../../src/rules/station';
import { World } from '../../src/rules/world';
import { quiet, random } from './camp-fight';

const SHARE = 1 / 6, AROUND = 1.3, LOOKS = 1.5, STRAY = 90, WHOLE = 0.5, WELL = 0.5;
/** Someone who has some practice: how far off their blows are, in milliseconds, one time in three further than two in three. */
const luck = random(11), off = () => { const u = Math.max(1e-6, luck()), v = luck(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * STRAY; };
const land = LANDS[WORLDS.divided]();
const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(5), ...quiet() } as never, true, true);
adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('cook:any', true);
gathering.open!(adventure); wildCrops.open!(adventure); mining.open!(adventure);
for (let i = 0; i < 4000; i++) { wildCrops.step!(adventure, 0.1 as never); finds.step!(adventure, 0.1 as never); }

interface Spot { x: number; z: number; kind: string; points: number; seconds: number; back: number }
type Log = { minutes: number; points: number; times: number }[];
/** Always on to whatever is closest and there, from the start of the land. */
function walk(spots: readonly Spot[], more: (spot: Spot) => { seconds: number; points: number }): Log {
  const seen = new Set<string>(), until = new Map<Spot, number>(), log: Log = []; let at: { x: number; z: number } = land.spawn, now = 0, points = 0, times = 0;
  while (points < FROM.at(-1)! && times < 3000) {
    let best: Spot | null = null, least = Infinity;
    for (const s of spots) { const way = Math.hypot(s.x - at.x, s.z - at.z) * AROUND / WALK_SPEED, waits = Math.max(way, (until.get(s) ?? 0) - now); if (waits < least) { least = waits; best = s; } }
    if (!best || least === Infinity) break;
    const did = more(best); now += least + LOOKS + did.seconds; points += did.points + (seen.has(best.kind) ? 0 : FIRST_OF_KIND); times++;
    seen.add(best.kind); until.set(best, best.back ? now + best.back : Infinity); at = best; log.push({ minutes: now / 60, points, times });
  }
  return log;
}
function fell(wood: Wood, axe: AxeId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0, long = newPace(0, luck);
  while (work < 0.995) { const grade = gradeOf(off(), long, wood, axe); work += workOf(grade, long, row, wood, axe); row = grade === 'perfect' ? row + 1 : grade === 'good' ? row : 0; blows++; if (grade === 'perfect') perfects++; ms += Math.max(soonest(long, grade), grade === 'perfect' || grade === 'good' ? HELD.hit : HELD.miss) + long; long = newPace(long, luck); }
  return { seconds: ms / 1000, points: TREE_TEACHES[wood] + (perfects / blows >= WELL ? WELL_TEACHES : 0) };
}
function smash(ore: Ore, pick: PickId) {
  let work = 0, ms = 0, row = 0, blows = 0, perfects = 0;
  while (work < 0.995) { const by = off(), quality = judge(by, ore, pick), good = quality === 'perfect' || quality === 'good'; work += rockWork(by, row, ore, pick); ms += Math.max(BLOW.apart, sweetFor(row) + 180); row = good ? row + 1 : 0; blows++; if (quality === 'perfect') perfects++; }
  return { seconds: ms / 1000, points: ROCK_TEACHES[ore] + (perfects / blows >= WHOLE ? WELL_TEACHES : 0) };
}
const things = [...adventure.things.values()], trees = [...treesOf(adventure.land).values()];
const logs: Record<string, Log> = {
  // A new axe once each kind of tree is there to be cut: the stone one first, then the silver one.
  Woodcutting: walk(trees.map(({ x, z, wood }) => ({ x, z, kind: wood, points: 0, seconds: 0, back: WOODS[wood].back / 1000 })), s => fell(s.kind as Wood, 'axe_silver')),
  Mining: walk(things.filter(t => t.kind === 'ore_rock').map(({ x, z, state }) => ({ x, z, kind: String(state.ore), points: 0, seconds: 0, back: ORES[state.ore as Ore].back / 1000 })), s => smash(s.kind as Ore, 'pick_silver')),
  Gathering: walk(things.flatMap((t): Spot[] => t.kind === 'hideaway' ? [{ x: t.x, z: t.z, kind: 'hideaway', points: FIND_TEACHES.hideaway, seconds: 0, back: ROUND_MS / 1000 }] : t.kind.startsWith('wild_') ? [{ x: t.x, z: t.z, kind: String(wildCrop(t)), points: FIND_TEACHES.plant, seconds: 0, back: 0 }]
    : t.kind === 'pickup' && (RARE_LYING as readonly unknown[]).includes(t.state.item) ? [{ x: t.x, z: t.z, kind: String(t.state.item), points: FIND_TEACHES.rare, seconds: 0, back: 480 }] : t.kind === 'pickup' && (t.state.item === 'glowcap' || t.state.item === 'reed') ? [{ x: t.x, z: t.z, kind: String(t.state.item), points: FIND_TEACHES.common, seconds: 0, back: 480 }] : []), s => ({ seconds: 0.5, points: s.points })),
};
const when = (log: Log, level: number) => log.find(l => l.points >= FROM[level - 1]!);
console.log(`practice: perfect ${Math.round(windowsOf(700, 'oak', 'axe_silver').gold)} ms, off by ${STRAY} ms; axes ${Object.keys(AXES).length}, picks ${Object.keys(PICKS).length}`);
console.log("");
for (const [name, log] of Object.entries(logs)) for (const level of [4, 7, 10]) { const l = when(log, level); console.log(`${name.padEnd(12)} level ${String(level).padStart(2)}: ${l ? `${l.times} times, ${l.minutes.toFixed(0)} minutes of only this, ${(l.minutes / 60 / SHARE).toFixed(1)} hours on the side` : 'never'}`); }

// Farming goes on while people do other things, so what counts is how much grows and how often they come home. Half of the time a ripe plant waits for them.
const ALIVE = 0.5, kinds = CROP_IDS.filter(id => id !== 'gem'), days = (id: typeof kinds[number]) => { const { grows, again = grows } = cropInfo(id); return again / ROUND_MS; };
for (const squares of [4, 8, 16]) {
  const perDay = kinds.reduce((sum, id) => sum + (cropTeaches(days(id) * ROUND_MS, ROUND_MS) + WELL_TEACHES * 0.5) / days(id), 0) / kinds.length * squares * ALIVE;
  console.log(`Farming, ${squares} squares: ${[4, 7, 10].map(level => `level ${level} after ${((Math.max(0, FROM[level - 1]! - Math.min(FROM[level - 1]!, FIRST_OF_KIND * kinds.length * Math.min(1, level / 8))) / perDay) * ROUND_MS / 3_600_000).toFixed(1)} hours`).join(', ')}`);
}
// Cooking is quick, and what goes in is what takes time: three plants a dish, from a garden like that and from the wild.
const fruit = (squares: number) => kinds.reduce((sum, id) => { const { gives: [a, b] } = cropInfo(id); return sum + (a + b) / 2 / days(id); }, 0) / kinds.length * squares * ALIVE, WILD_A_DAY = 12;
for (const squares of [4, 8, 16]) { const a = (fruit(squares) + WILD_A_DAY) / 3; console.log(`Cooking, ${squares} squares: ${a.toFixed(0)} dishes a day, ${[4, 7, 10].map(level => { const from = FROM[level - 1]!, news = Math.min(DISH_IDS.length, Math.ceil(from / 5 * (level === 10 ? 1 : 0.75))), dishes = news + Math.max(0, from - news * 5); return `level ${level} after ${dishes} dishes, ${(dishes / a * ROUND_MS / 3_600_000).toFixed(1)} hours`; }).join(', ')}`); }

// ---- what people need anyway ----
const need: { [I in ItemId]?: number } = {}, add = (item: ItemId, n: number) => { need[item] = (need[item] ?? 0) + n; };
for (const id of recipesOf(true)) for (const [item, n] of listItems(RECIPES[id].needs)) add(item, n);
for (const { needs } of STATION) for (const [item, n] of listItems(needs)) add(item, n);
const wood = (Object.keys(WOODS) as Wood[]).map(id => [Math.ceil((need[WOODS[id].wood] ?? 0) / 3.5), TREE_TEACHES[id] + 0.5] as const), silver = Math.ceil((need.dawnsilver ?? 0) / 2), amber = Math.ceil((need.amber ?? 0) / 2), stone = Math.max(0, Math.ceil(((need.stone ?? 0) - 3 * (silver + amber)) / givesOre('stone', true).stone!));
const says = (name: string, n: number, points: number) => console.log(`${name}: everything once takes ${n}, which is ${Math.round(points)} points, level ${levelAt(points)}`);
says('Woodcutting', wood.reduce((s, [n]) => s + n, 0), wood.reduce((s, [n, p]) => s + n * p, 3 * FIRST_OF_KIND));
says('Mining', silver + amber + stone, silver * (ROCK_TEACHES.dawnsilver + 0.5) + amber * (ROCK_TEACHES.amber + 0.5) + stone * (ROCK_TEACHES.stone + 0.5) + 3 * FIRST_OF_KIND);
const plants = DISH_IDS.reduce((sum, id) => sum + DISHES[id].mix.length, 0);
says('Cooking', DISH_IDS.length, DISH_IDS.length * 5); says('Farming', Math.ceil(plants / 4), plants / 4 * 2.5 + kinds.length * FIRST_OF_KIND);
