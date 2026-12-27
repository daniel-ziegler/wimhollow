// The draft in rules/features/between.ts: patches that trigger each other in a circle must never go on by themselves.
import { afterAll, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { MOMENT, prepareBetween, RULES, setRules } from '../src/rules/features/between';
import { buildOf, USED } from '../src/rules/features/build';
import { spawnFoe } from '../src/rules/features/combat';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import type { ItemId, WearSlot } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

afterAll(() => { setRules({ ...RULES, between: false }); });

type Row = readonly [item: ItemId, x: number, y: number, turn: number];
/** Sword, boots and pendant, each of which triggers the next one. */
const RING: readonly Row[] = [['thorn_sword', 2, 1, 2], ['leather_boots', 4, 0, 1], ['lightning_pendant', 4, 3, 0], ['acorn_shield', 6, 3, 1], ['queen_bee', 3, 1, 0], ['queen_bee', 4, 2, 1], ['firefly', 3, 3, 2]];

it('patches in a circle stop after one step, and keep to their limit', () => {
  const valley = LANDS['valley-1'](), land = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
  let now = 1e12, triggers = 0;
  const world = new World(land), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared() {}, keep: { thing() {}, thingGone() {}, bag() {}, recipe() {}, note() {} },
    tell: message => { if (message.t === 'news' && message.feature === 'between' && 'moment' in (message.news as object)) triggers++; },
  }, true, true);
  const you = world.join('Ada', 0, { x: 87.5, z: 93.5, facing: 0 });
  prepareBetween(adventure, you); adventure.joined(you); liftPockets(adventure, you, 7);
  const pieces = RING.map(([item, x, y, turn]) => ({ item, x, y, turn }));
  lay(adventure, you, { patch: { x: 7, y: 6, turn: 0 }, spaces: pieces.slice(4).map(p => [p.x, p.y] as const), pieces });
  expect(buildOf(adventure, you).moments.map(m => `${m.back}>${m.front}`).sort()).toEqual(['boots>pendant', 'pendant>weapon', 'weapon>boots']);

  const uses: Record<WearSlot, number> = { weapon: 0, offhand: 0, boots: 0, pendant: 0 };
  USED.push((_adventure, player, slot) => { if (player === you) uses[slot]++; });
  const cub = spawnFoe(adventure, 'cub', you.x, you.z + 1)!;
  const run = (ms: number, each = () => {}) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; Object.assign(cub, { hp: 1e6, state: 'hurt', x: you.x, z: you.z + 1 }); each(); world.step(STEP_MS); adventure.step(); } };
  const throws = () => { adventure.receive(you, { t: 'ask', feature: 'abilities', ask: { press: 'pendant', dir: 0, x: cub.x, z: cub.z } }); };
  // One press, then nothing: the pendant triggers the sword, and that is all.
  throws(); run(20_000);
  expect(uses).toEqual({ weapon: 0, offhand: 0, boots: 0, pendant: 1 });
  expect(triggers).toBe(1);

  // Every button as fast as it goes, for a minute.
  const long = 60_000; triggers = 0; let seq = 0, side = 1, next = 0;
  run(long, () => {
    if (now < next) return;
    next = now + 100;
    throws(); adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } });
    if (you.charge >= 1) { side = -side; for (let dash = 1; dash <= 12; dash++) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }]); }
  });
  expect(uses.weapon).toBeGreaterThan(10); expect(uses.boots).toBeGreaterThan(10);
  expect(triggers).toBeLessThanOrEqual(3 * (long / MOMENT.every + 1));
});
