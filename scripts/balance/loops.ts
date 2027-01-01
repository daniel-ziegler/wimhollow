// "npm run balance:loops -- moonsliver,thorn_sword 20": looks for builds that go on forever, because cooldowns that get shorter at a moment have no rest and no least.
// It lays many boards that shorten cooldowns as much as they can, and then presses everything as soon as it goes, for so many seconds, against one enemy and against eight. A person never does it that well.
import '../../src/rules/features/combat';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { rightOf } from '../../src/rules/clicks';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { boardWith, USED, type Row } from '../../src/rules/features/build';
import { spawnFoe, WEAPONS } from '../../src/rules/features/combat';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { cellsOf, inField, work } from '../../src/rules/patchwork';
import type { ItemId } from '../../src/rules/items';
import { LANDS } from '../../src/rules/lands';
import { SPIRIT } from '../../src/rules/spirit';
import { World } from '../../src/rules/world';

SPIRIT.on = true;
const [, , weapons = 'all', seconds = '20', tries = '60'] = process.argv, valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
let seed = 11; const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647, int = (n: number) => Math.floor(luck() * n);
const POOL: readonly ItemId[] = ['cuckoo_clock', 'daisy_chain', 'daisy_chain', 'daisy_chain', 'queen_bee', 'queen_bee', 'queen_bee', 'lucky_penny', 'quick_feather', 'quick_feather', 'hourglass', 'swallow', 'grasshopper', 'stag_beetle', 'spinning_top', 'kettle_drum', 'woodpecker', 'grumpy_stone'];

/** How much a board shortens cooldowns, guessed without a fight. for: what counts double. */
function promise(rows: readonly Row[], most: 'boots' | 'weapon'): number {
  const { cores, daisies, moments } = work(boardWith(rows)), by = (slot: string | null) => (slot === most ? 4 : slot ? 1 : 0);
  return daisies.reduce((n, d) => n + by(d.slot) * d.much, 0) + moments.reduce((n, m) => n + (m.gives === 'sooner' ? by(m.front) * m.much : 0), 0) + (cores.weapon?.ticks ?? 0) * 5 + ((cores[most]?.quicker ?? 1) - 1) * 4 + (cores[most]?.cools ?? 0) * 6 + (cores.weapon?.quicker ?? 1) + (cores.weapon?.drinks ?? 0) * 0.1 + (cores.boots?.drinks ?? 0) * 0.1;
}
function made(weapon: ItemId, pendant: ItemId, boots: ItemId, most: 'boots' | 'weapon'): Row[] {
  const fits = (rows: readonly Row[]) => { const cells = boardWith(rows).pieces.flatMap(cellsOf); return cells.every(inField) && new Set(cells.map(String)).size === cells.length; }, any = (item: ItemId): Row => [item, int(7), int(7), int(4)];
  let rows: Row[] = [];
  do rows = [any(weapon), any(pendant), any(boots)]; while (!fits(rows));
  for (let round = 0; round < 2; round++) for (const item of [...POOL].sort(() => luck() - 0.5)) {
    let best = promise(rows, most) + 0.05, found: Row[] | null = null;
    for (let i = 0; i < 30; i++) { const next = [...rows, any(item)]; if (!fits(next)) continue; const is = promise(next, most); if (is > best) { best = is; found = next; } }
    if (found && found.length < 16) rows = found;
  }
  return rows;
}
interface Rate { dashes: number; rights: number; /** The shortest time between two, in seconds. */ dash: number; right: number }
function press(rows: readonly Row[], many: number): Rate {
  let now = 1e12, seq = 0, side = 1, on = true; const skip = () => {}, dashes: number[] = [], rights: number[] = [], weapon = rows[0]![0];
  const world = new World(OPEN as never), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } } as never, true, true);
  const you = world.join('Ada', 0 as never), { spawn } = OPEN; adventure.joined(you);
  const all: Partial<Record<ItemId, number>> = { needle: 1 }; for (const [item] of rows) all[item] = (all[item] ?? 0) + 1;
  adventure.give(you, all); liftPockets(adventure, you, 40); lay(adventure, you, boardWith(rows)); adventure.moveTo(you, spawn.x, spawn.z);
  const heard = (_: unknown, player: unknown, slot: string) => { if (!on || player !== you) return; if (slot === 'boots') dashes.push(now); if (slot === 'offhand') rights.push(now); }; USED.push(heard as never);
  const foes = Array.from({ length: many }, () => spawnFoe(adventure, 'cub', spawn.x, spawn.z + 1)!), bow = (WEAPONS as unknown as Record<string, { reach: number }>)[weapon]!.reach > 4;
  for (let t = 0; t < 10_000; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  dashes.length = rights.length = 0;
  for (let t = 0; t < +seconds * 1000; t += STEP_MS) {
    now += STEP_MS; foes.forEach((foe, i) => Object.assign(foe, { hp: 1e6, state: 'hurt', x: you.x + (i - (many - 1) / 2) * 0.25, z: you.z + (bow ? 3 : 1.1) }));
    const at = { x: you.x, z: you.z + (bow ? 3 : 1.1) };
    FEATURES.combat.ask!(adventure, you, { punch: 0, seen: now, at: [at.x, at.z] } as never);
    FEATURES.abilities.ask!(adventure, you, { press: 'pendant', dir: 0, ...at });
    if (rightOf(weapon)) { FEATURES.abilities.ask!(adventure, you, { press: 'offhand', dir: 0, ...at }); if (weapon === 'nightglass_daggers') FEATURES.abilities.ask!(adventure, you, { press: 'offhand', dir: 0, ...at, again: true }); }
    if (you.charge >= 1) { side = -side; for (let dash = 1; dash <= 12; dash++) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }]); }
    world.step(STEP_MS); adventure.step();
  }
  on = false;
  const least = (all: readonly number[]) => (all.length < 2 ? Infinity : Math.min(...all.slice(1).map((t, i) => t - all[i]!)) / 1000);
  return { dashes: dashes.length / +seconds * 10, rights: rights.length / +seconds * 10, dash: least(dashes), right: least(rights) };
}
const list = weapons === 'all' ? (Object.keys(WEAPONS) as ItemId[]).filter(id => rightOf(id)) : weapons.split(',') as ItemId[], show = (n: number) => n.toFixed(1).padStart(6);
console.log('                        dashes in 10 s         right clicks in 10 s');
console.log('                        alone: one, eight      alone: one, eight      (alone: without any patch)');
for (const weapon of list) {
  const bare: Row[] = made(weapon, 'yellow_pendant', 'leather_boots', 'boots').slice(0, 3), none = press(bare, 1), top: Record<'boots' | 'weapon', { rate: Rate; rows: Row[] }[]> = { boots: [], weapon: [] };
  for (const many of [1, 8]) for (const most of ['boots', 'weapon'] as const) {
    let best: { rate: Rate; rows: Row[] } | null = null;
    const boards = Array.from({ length: +tries }, (_, i) => made(weapon, i % 2 ? 'blue_pendant' : 'yellow_pendant', 'leather_boots', most)).sort((a, b) => promise(b, most) - promise(a, most)).slice(0, 6);
    for (const rows of boards) { const rate = press(rows, many), of = (r: Rate) => (most === 'boots' ? r.dashes : r.rights); if (!best || of(rate) > of(best.rate)) best = { rate, rows }; }
    top[most].push(best!);
  }
  console.log(`${weapon.padEnd(20)}${show(none.dashes)}:${top.boots.map(b => show(b.rate.dashes)).join('')}    ${show(none.rights)}:${top.weapon.map(b => show(b.rate.rights)).join('')}`);
  if (process.env.SHOW) for (const most of ['boots', 'weapon'] as const) for (const { rows, rate } of top[most]) console.log(`   ${most} ${JSON.stringify(rate)} ${JSON.stringify(rows)}`);
}
