// What is shut stays shut, and nobody gets stuck at a cliff.
import { expect, it } from 'vitest';
import { isHeld, treesOf } from '../src/rules/chopping';
import { Land as Playing } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { fromMountain, GATE, mountainOf } from '../src/rules/mountain';
import { reached, started } from './all-lands';

it('no closed place opens when people cut every tree that they can', () => {
  // The small boulders of the land lie anywhere, also between trees, and hold nothing back.
  const { world: { land }, adventure } = started('wide'), things = [...adventure.things.values()].filter(t => !(t.kind === 'ore_rock' && t.state.loose)), shut = () => { const canReach = reached(land); return things.filter(t => !canReach(t, 1)).map(t => `${t.kind} ${t.x} ${t.z}`); };
  const before = shut(), trees = [...treesOf(land).values()].filter(t => !isHeld(land, t));
  expect(before.length).toBeGreaterThan(0); expect(trees.length).toBeGreaterThan(5000);
  for (const tree of trees) land.felled.add(tree.id);
  // Something may be easier to get at from the side of a tree, but nothing behind brambles.
  const after = new Set(shut()), opened = before.filter(t => !after.has(t));
  expect(opened).toEqual([]);
});

it('lets nobody shake at the cliffs of the mountain, and people slide along them onto the bridge', () => {
  const land = new Playing(LANDS[WORLDS.wide]());
  // Up the screen, against the cliff beside the bridge, from places a little apart: the shaking depended on where a step ended.
  for (let i = 0; i < 40; i++) {
    const at = fromMountain(GATE.u - 5 + i * 0.05, GATE.v + 1 + i * 0.013), body = { ...at, facing: 0 };
    for (let step = 0; step < 40; step++) land.stride(body, { dx: -0.707, dz: -0.707 });
    const { x, z } = body;
    for (let step = 0; step < 10; step++) { land.stride(body, { dx: -0.707, dz: -0.707 }); expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.02 * (step + 1)); }
  }
  const body = { ...fromMountain(GATE.u - 2.5, GATE.v + 1), facing: 0 };
  for (let step = 0; step < 40; step++) land.stride(body, { dx: 0, dz: -1 });
  expect(mountainOf({ mountain: true }).isBeyond(body.x, body.z)).toBe(true);
});
