// The Flit of the White Spirit Pendant: for a while the boots hold one more dash and wait much shorter for it, it hurts nobody, and nothing of it is left afterwards.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS } from '../src/rules/config';
import { boardWith, buildOf } from '../src/rules/features/build';
import { spawnFoe } from '../src/rules/features/combat';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { RELEASES, SPIRIT } from '../src/rules/spirit';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;
let was = false;
beforeAll(() => { was = SPIRIT.on; SPIRIT.on = true; });
afterAll(() => { SPIRIT.on = was; });

function meadow() {
  let now = 1e12, seq = 0;
  const world = new World(OPEN), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x: X, z: Z, facing: 0 }); adventure.joined(ada);
  const pieces = [{ item: 'moonsliver', x: 2, y: 2, turn: 0 }, { item: 'white_pendant', x: 6, y: 6, turn: 0 }, { item: 'leather_boots', x: 0, y: 5, turn: 0 }] as const;
  adventure.give(ada, { needle: 1, moonsliver: 1, white_pendant: 1, leather_boots: 1 }); liftPockets(adventure, ada, 30); lay(adventure, ada, { spaces: [], pieces: [...pieces] });
  const foe = spawnFoe(adventure, 'cub', X, Z + 1.2)!; let lost = 0;
  const step = () => { now += STEP_MS; Object.assign(foe, { hp: 1e6, state: 'hurt', x: X, z: Z + 1.2 }); world.step(STEP_MS); adventure.step(); lost += 1e6 - foe.hp; };
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) step(); };
  const dash = () => { ada.x = X; ada.z = Z; step(); lost = 0; for (let i = 1; i <= DASH.steps.length; i++) { world.receive(ada, ++seq, [{ dx: 0, dz: 1, dash: i }], 0); step(); } run(300); return { lost, went: ada.z - Z }; };
  run(12_000);
  return { ada, adventure, run, dash, shift: () => { adventure.receive(ada, { t: 'ask', feature: 'abilities', ask: { press: 'pendant', dir: 0, x: X, z: Z } } as never); } };
}

it('gives the boots one more dash and a shorter wait, and hurts nobody', () => {
  const m = meadow(), { charges, recharge } = m.ada.boots!; m.shift();
  expect(m.ada.charge).toBe(charges + 1);
  expect(m.ada.boots).toMatchObject({ charges: charges + 1, recharge: recharge * (1 - RELEASES.white.sooner) });
  for (let i = 0; i <= charges; i++) { const { went, lost } = m.dash(); expect(went).toBeGreaterThan(2); expect(lost).toBe(0); }
});
it('is over after its time, and nothing of it stays', () => {
  const m = meadow(), before = { ...m.ada.boots! }; m.shift(); m.run(RELEASES.white.lasts + 1000);
  expect(m.ada.boots).toEqual(before); expect(m.ada.charge).toBe(before.charges);
});
it('takes an element from a patch beside it, a greater one counts twice, and only that hurts whoever people dash through', () => {
  for (const [patch, level] of [['fire_patch', 1], ['greater_fire', 2]] as const) {
    const { ada, adventure, shift, dash } = meadow(); adventure.give(ada, { [patch]: 1 });
    lay(adventure, ada, boardWith([['white_pendant', 1, 3, 0], [patch, 1, 4, 0], ['leather_boots', 0, 1, 3]]));
    expect(buildOf(adventure, ada).slots.pendant).toMatchObject({ elements: ['fire'], level });
    expect(dash().lost).toBe(0); shift(); expect(dash().lost).toBeGreaterThan(0);
  }
});
