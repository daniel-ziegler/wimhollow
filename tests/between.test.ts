// The draft in rules/features/between.ts: patches that trigger each other in a circle must never go on by themselves.
import { afterAll, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { boardOfWay, liesWell, MOMENT, prepareBetween, RULES, setRules } from '../src/rules/features/between';
import { ABILITIES } from '../src/rules/features/abilities';
import { buildOf, USED } from '../src/rules/features/build';
import { spawnFoe } from '../src/rules/features/combat';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import type { ItemId, WearSlot } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import { work, wornIn } from '../src/rules/patchwork';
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

  // Doubled bees from two sides, and the pendant still waits at least half as long as by itself.
  liftPockets(adventure, you, 11); lay(adventure, you, boardOfWay('bugs'));
  const casts: number[] = []; let was = uses.pendant, seq = 0, side = 1, next = 0;
  const flatOut = () => {
    if (uses.pendant > was) { was = uses.pendant; casts.push(now); }
    if (now < next) return;
    next = now + 100;
    throws(); adventure.receive(you, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: now } });
    if (you.charge >= 1) { side = -side; for (let dash = 1; dash <= 12; dash++) world.receive(you, ++seq, [{ dx: side, dz: 0, dash }]); }
  };
  run(30_000, flatOut);
  const gaps = casts.slice(1).map((t, i) => t - casts[i]!), alone = ABILITIES.lightning_pendant!.wait;
  expect(Math.min(...gaps)).toBeLessThan(alone * 0.9);
  // A press may come a little early, which the next wait makes up for.
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(alone / 2 - 200);
  expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeGreaterThanOrEqual(alone / 2);
  lay(adventure, you, { patch: { x: 7, y: 6, turn: 0 }, spaces: pieces.slice(4).map(p => [p.x, p.y] as const), pieces }); run(10_000);

  // Every button as fast as it goes, for a minute.
  const long = 60_000; triggers = 0; Object.assign(uses, { weapon: 0, offhand: 0, boots: 0, pendant: 0 }); was = 0;
  run(long, flatOut);
  expect(uses.weapon).toBeGreaterThan(10); expect(uses.boots).toBeGreaterThan(10);
  expect(triggers).toBeLessThanOrEqual(3 * (long / MOMENT.every + 1));
});

const boardWith = (rows: readonly Row[]) => ({ patch: { x: 0, y: 6, turn: 0 }, spaces: [], pieces: rows.map(([item, x, y, turn]) => ({ item, x, y, turn })) });

it('what stops patches goes by where they lie, never round in circles', () => {
  setRules({ ...RULES, between: true });
  // The Coal stops the Thorn beside it, so that one can't stop the Coal, nor the Firefly.
  const { off, cores } = work(boardWith([['thorn_sword', 0, 0, 0], ['waking_coal', 1, 1, 0], ['bramble_thorn', 1, 3, 0], ['firefly', 5, 5, 0]]));
  expect([...off]).toEqual([[2, 1]]);
  expect(cores.weapon!.stronger).toBe(1.3);
  // Two Thorns whose sharp sides face each other both keep working.
  expect(work(boardWith([['bramble_thorn', 2, 3, 0], ['bramble_thorn', 2, 2, 2]])).off.size).toBe(0);
});

it('every ready board has room for its pieces, and all of its patches work', () => {
  for (const way of ['bugs', 'coal', 'blocks', 'dodges', 'behind'] as const) {
    setRules({ ...RULES, between: true });
    const board = boardOfWay(way), { off, arrows, areas } = work(board);
    expect(liesWell(board), way).toBe(true);
    expect(off.size, way).toBe(0);
    board.pieces.forEach((p, id) => { if (!wornIn(p.item)) expect(arrows.some(a => a.from === id && a.state === 'on' && !a.back) || areas.some(a => a.from === id), `${way}: ${p.item}`).toBe(true); });
  }
});
