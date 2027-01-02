// Faults that nobody saw while trying gear, because only the damage or what a patch did was off: a right click, a Surge, a Full Moon, a Hand Mirror, a Rain Barrel and a glow do as much with every weapon.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { cellsOf, inField, PIECES, wornIn, work, type Board, type Placed } from '../src/rules/patchwork';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CLICKS } from '../src/rules/clicks';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe, SWUNG, WEAPONS } from '../src/rules/features/combat';
import { giveGlow, GLOW } from '../src/rules/features/glow';
import { REMADE } from '../src/rules/features/kinds/remade';
import { stacksOn } from '../src/rules/features/stacks';
import { songNow } from '../src/rules/features/harp';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import type { ItemId } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { RELEASES, SPIRIT } from '../src/rules/spirit';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;
const ALL = Object.keys(CLICKS) as ItemId[], /** The Moonwood Harp's right click harms nobody. */ RIGHT = ALL.filter(id => id !== 'moonwood_lantern');
let was = { on: false, remade: false }, swings: number[] = [];
SWUNG.push((_, { move }) => { swings.push(move); });
beforeAll(() => { was = { on: SPIRIT.on, remade: REMADE.on }; SPIRIT.on = true; REMADE.on = false; });
afterAll(() => { SPIRIT.on = was.on; REMADE.on = was.remade; });

const at = (item: ItemId, x: number, y: number, turn: number, over = false): Placed => ({ item, x, y, turn, ...(over && { over: true as const }) });
const board = (pieces: Placed[]): Board => ({ spaces: pieces.filter(p => !wornIn(p.item)).flatMap(cellsOf), pieces });
/** The weapon in the middle, the pendant in a corner, and the patch wherever it works on this slot. */
function sewn(weapon: ItemId, pendant: ItemId, patch?: ItemId, slot: 'weapon' | 'pendant' = 'weapon', over = false): Board | null {
  const gear = [at(weapon, 2, 2, 0), at(pendant, 6, 6, 0)];
  if (!patch) return board(gear);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) for (let turn = 0; turn < 4; turn++) {
    const pieces = [...gear, at(patch, x, y, turn, over)], cells = pieces.flatMap(cellsOf);
    if (!cells.every(inField) || new Set(cells.map(String)).size < cells.length) continue;
    const found = board(pieces);
    if (work(found).cores[slot]?.added.some(a => a.from === 2)) return found;
  }
  return null;
}
function meadow(sews: Board, foes = 1) {
  let now = 1e12;
  const world = new World(OPEN), skip = () => {}, heard: { feature: string; news: Record<string, unknown> }[] = [];
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: m => { if (m.t === 'news') heard.push(m as never); }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); adventure.joined(ada);
  adventure.give(ada, { needle: 1, ...Object.fromEntries(sews.pieces.map(p => [p.item, 1])) }); liftPockets(adventure, ada, 30); lay(adventure, ada, sews);
  const all = Array.from({ length: foes }, () => spawnFoe(adventure, 'cub', X, Z + 1.3)!);
  let lost = 0;
  const run = (ms: number, each = () => {}) => { for (let t = 0; t < ms; t += STEP_MS) {
    now += STEP_MS; ada.x = X; ada.z = Z; for (const foe of all) Object.assign(foe, { hp: 1e6, state: 'hurt', x: X, z: Z + 1.3 });
    each(); world.step(STEP_MS); adventure.step(); for (const foe of all) lost += 1e6 - foe.hp;
  } };
  const press = (slot: 'offhand' | 'pendant') => { adventure.receive(ada, { t: 'ask', feature: 'abilities', ask: { press: slot, dir: 0, x: X, z: Z + 1.3 } } as never); };
  const again = () => { adventure.receive(ada, { t: 'ask', feature: 'abilities', ask: { press: 'offhand', dir: 0, x: X, z: Z + 1.3, again: true } } as never); };
  const punch = () => { adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now, at: [X, Z + 1.3] } } as never); };
  // A pendant fills up first.
  run(10_000);
  return { adventure, ada, all, run, press, again, punch, heard, /** What this costs the enemy. */ harm(act: () => void) { lost = 0; act(); return lost; } };
}
const right = (sews: Board, before: (m: ReturnType<typeof meadow>) => void = () => {}) => {
  const m = meadow(sews); before(m);
  // The figure of the daggers hurts nobody by itself, but copies their blows, and only those count here.
  if (sews.pieces[0]!.item === 'nightglass_daggers') { m.press('offhand'); m.run(600); m.heard.length = 0; m.run(3000, m.punch); return m.heard.reduce((sum, { news }) => sum + (news.hit !== undefined && news.from === 'patch' ? Number(news.did) : 0), 0); }
  return m.harm(() => { m.press('offhand'); m.run(4000); });
};

it.each(RIGHT)('a Surge makes the right click of %s as much stronger as it says, once', weapon => {
  const plain = right(sewn(weapon, 'blue_pendant')!), surge = right(sewn(weapon, 'blue_pendant')!, m => { m.press('pendant'); m.run(200); });
  expect(plain).toBeGreaterThan(0); expect(surge / plain).toBeCloseTo(RELEASES.blue.stronger, 1);
});
it.each(ALL)('an element on the pendant alone reaches an enemy with the Surge of %s, once', weapon => {
  const gear = [at(weapon, 2, 2, 0), at('blue_pendant', 6, 6, 0), at('greater_fire', 5, 5, 0)], m = meadow(board(gear)), much = () => stacksOn(m.adventure, m.all[0]!, 'fire'); let most = 0;
  const watch = (ms: number, each = () => {}) => m.run(ms, () => { each(); most = Math.max(most, much()); });
  m.press('offhand'); m.run(600); m.again(); m.run(1500); m.punch(); m.run(400); expect(much()).toBe(0);
  // The harp's right click plays a song, and the figure of the daggers only stands there: what they do next has it.
  m.run(15_000); m.press('pendant'); m.run(200); m.press('offhand'); watch(700); m.again(); watch(700); watch(1500, m.punch);
  expect(most).toBeGreaterThanOrEqual(RELEASES.blue.stacks * 2 * 0.99);
  m.run(12_000); most = 0; watch(3000, m.punch); expect(most).toBe(0);
});
it.each(RIGHT)('a Full Moon counts for the right click of %s, although that takes energy', weapon => {
  const moon = sewn(weapon, 'blue_pendant', 'full_moon')!;
  expect(right(moon) / right(sewn(weapon, 'blue_pendant')!)).toBeCloseTo(1 + PIECES.full_moon!.change!({} as never).brims!, 1);
});
it.each(RIGHT)('the right click of %s counts as one Finisher, also when it meets nobody', weapon => {
  const m = meadow(sewn(weapon, 'blue_pendant')!, 0), last = WEAPONS[weapon as keyof typeof WEAPONS].moves.length - 1;
  swings = []; m.press('offhand'); m.run(4000);
  // The bolts of the Silver Staff are a move of their own.
  expect(swings.filter(move => move >= last)).toHaveLength(1);
});
it('the right click of the Moonwood Harp only goes on to the next song, and counts as a Finisher once after Shift', () => {
  const m = meadow(sewn('moonwood_lantern', 'blue_pendant')!, 0), last = WEAPONS.moonwood_lantern.moves.length - 1, finishers = () => swings.filter(move => move >= last).length;
  swings = []; m.press('offhand'); m.run(2000);
  expect(songNow(m.adventure, m.ada)).toEqual({ song: 1, ready: false }); expect(finishers()).toBe(0);
  // Nothing waits between two songs.
  m.press('offhand'); m.run(50); m.press('offhand'); m.run(50); m.press('offhand'); m.run(50); expect(songNow(m.adventure, m.ada).song).toBe(0);
  m.press('offhand'); m.run(1500);
  m.press('pendant'); m.run(500); m.press('offhand'); m.run(2000);
  expect(songNow(m.adventure, m.ada)).toEqual({ song: 1, ready: false }); expect(finishers()).toBe(1);
  // The first note of a song keeps them on it for 2 seconds, and the next ones don't.
  m.run(1000, m.punch); m.press('offhand'); expect(songNow(m.adventure, m.ada).song).toBe(1);
  m.run(1500, m.punch); m.press('offhand'); m.press('offhand'); expect(songNow(m.adventure, m.ada).song).toBe(3);
});
it.each(ALL)('the ghost of a Hand Mirror repeats the left click of %s', weapon => {
  const left = (sews: Board) => { const m = meadow(sews); return m.harm(() => { m.run(5000, m.punch); m.run(1500); }); };
  expect(left(sewn(weapon, 'blue_pendant', 'hand_mirror')!) / left(sewn(weapon, 'blue_pendant')!)).toBeGreaterThan(1.1);
});
it('a Rain Barrel works on a pendant and on nothing else, on either side', () => {
  for (const over of [false, true]) { expect(sewn('moonsliver', 'blue_pendant', 'rain_barrel', 'pendant', over)).not.toBeNull(); expect(sewn('moonsliver', 'blue_pendant', 'rain_barrel', 'weapon', over)).toBeNull(); }
});
it('a glow makes the jump of a Kettle Drum stronger, like all other damage', () => {
  const drum = (glows: boolean) => { const m = meadow(sewn('moonsliver', 'blue_pendant', 'kettle_drum', 'pendant')!); if (glows) giveGlow(m.adventure, m.ada, GLOW.lasts); return m.harm(() => { m.press('pendant'); m.run(1500); }); };
  expect(drum(true) / drum(false)).toBeCloseTo(GLOW.stronger, 1);
});
it('whoever loads the page again hears how long their right click and Shift still wait', () => {
  const m = meadow(sewn('ramhorn_bow', 'blue_pendant')!); m.press('pendant'); m.press('offhand'); m.run(1000); m.heard.length = 0;
  m.adventure.joined(m.ada);
  const waits = m.heard.filter(h => h.feature === 'abilities').map(h => h.news as { slot: string; ready: number; every: number });
  expect(waits.map(w => w.slot).sort()).toEqual(['offhand', 'pendant']);
  for (const { ready, every } of waits) { expect(ready).toBeGreaterThan(0); expect(ready).toBeLessThan(every); }
});
it.each(ALL)('a Surge makes one left click of %s as much stronger as it says, and no more than one', weapon => {
  const swings = (surge: boolean, one: boolean) => { const m = meadow(sewn(weapon, 'blue_pendant')!); if (surge) { m.press('pendant'); m.run(200); } return m.harm(() => { if (one) m.punch(); else m.run(4000, m.punch); m.run(3000); }); };
  const plain = swings(false, true), more = swings(true, true) - plain; expect(plain).toBeGreaterThan(0);
  expect(more / plain).toBeCloseTo(RELEASES.blue.stronger - 1, 1);
  // The first one is among the weakest of a combo, so one that is stronger adds no more than this.
  expect((swings(true, false) - swings(false, false)) / more).toBeCloseTo(1, 0);
});
it('a Surge outlives a miss, and ends by itself', () => {
  const m = meadow(sewn('moonsliver', 'blue_pendant')!, 0), ended = () => m.heard.filter(h => h.feature === 'release').map(h => h.news).filter(n => n.ms === 0);
  m.press('pendant'); m.run(200); m.run(3000, m.punch); expect(ended()).toHaveLength(0);
  m.run(RELEASES.blue.lasts); expect(ended()).toMatchObject([{ gone: true }]);
});
