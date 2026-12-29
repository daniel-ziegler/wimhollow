// The dash: how far, how often, what stops it, and that browser and server agree.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS, WALK_SPEED } from '../src/rules/config';
import { combat, healthOf, hurtPlayer } from '../src/rules/features/combat';
import { ITEMS } from '../src/rules/items';
import { Land, type Move } from '../src/rules/land';
import type { WorldMap } from '../src/rules/map';
import { parseClientMessage, type ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const SIZE = 40, MID = 20.5, FAR = DASH.steps.reduce<number>((a, b) => a + b, 0);
const meadow = (water: number[] = []): WorldMap => ({ size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array.from({ length: SIZE * SIZE }, (_, i) => (water.includes(i % SIZE) ? 'water' : 'grass')) });
const BOOTS = ITEMS.leather_boots.dash;
const EAST = DASH.steps.map((_, i): Move => ({ dx: 1, dz: 0, dash: i + 1 }));

function game(map = meadow(), boots = true) {
  let now = 1e12;
  const world = new World(map), told: ServerMessage[] = [], keep = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.99, tell: m => { told.push(m); }, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false);
  const ada = world.join('Ada', 0, { x: MID, z: MID, facing: 0 });
  adventure.joined(ada);
  if (boots) adventure.give(ada, { leather_boots: 1 });
  adventure.step();
  let seq = 0;
  const send = (p: Player, moves: Move[]) => world.receive(p, seq += moves.length, moves);
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); } };
  return { adventure, world, ada, told, send, run };
}

describe('a dash', () => {
  it('goes its whole way in the open, and the browser walks the very same steps', () => {
    const g = game(), here = { x: MID, z: MID, facing: 0 }, land = new Land(meadow());
    g.send(g.ada, EAST); g.run(400);
    for (const move of EAST) land.walk(here, move);
    expect(g.ada.x - MID).toBeCloseTo(FAR, 5);
    expect([g.ada.x, g.ada.z]).toEqual([here.x, here.z]);
    expect(g.told.filter(m => m.t === 'news' && m.feature === 'dash' && 'dash' in (m.news as object))).toHaveLength(1);
  });
  it('comes back after its time and not before', () => {
    const g = game(), step = WALK_SPEED * STEP_MS / 1000;
    g.send(g.ada, EAST); g.run(1000);
    let from = g.ada.x;
    g.send(g.ada, EAST); g.run(1000);
    expect(g.ada.x - from).toBeCloseTo(step * DASH.steps.length, 5); // only walked
    g.run(BOOTS.recharge - 2000);
    from = g.ada.x;
    g.send(g.ada, EAST); g.run(400);
    expect(g.ada.x - from).toBeCloseTo(FAR, 5);
  });
  it('can’t begin in the middle, or make steps longer', () => {
    const g = game();
    g.send(g.ada, [EAST[2]!, EAST[2]!, EAST[3]!]); g.run(400);
    expect(g.ada.x - MID).toBeCloseTo(3 * WALK_SPEED * STEP_MS / 1000, 5);
    const parse = (dash: unknown) => parseClientMessage(JSON.stringify({ t: 'walk', seq: 1, moves: [{ dx: 1, dz: 0, dash }] }));
    expect(parse(1)).toEqual({ t: 'walk', seq: 1, moves: [{ dx: 1, dz: 0, dash: 1 }] });
    for (const bad of [0, 9, 1.5, '1', null]) expect(parse(bad)).toBeNull();
  });
  it('stops at water and at anything solid, however thin', () => {
    const wet = game(meadow([22]));
    wet.send(wet.ada, EAST); wet.run(400);
    expect(wet.ada.x).toBeLessThan(22);
    for (const radius of [0.05, 0.3]) {
      const map: WorldMap = { ...meadow(), scenery: [{ id: 1, kind: 'rock', x: MID + 1.4, z: MID, radius, size: 1 } as WorldMap['scenery'][number]] };
      const land = new Land(map), body = { x: MID, z: MID, facing: 0 };
      for (const move of EAST) { land.walk(body, move); expect(land.isFree(body.x, body.z)).toBe(true); }
      expect(body.x).toBeLessThan(MID + 1.4);
    }
  });
  it('still counts a moment after a blow where pictures are slow, but no longer than that, whatever a browser says', () => {
    const blow = (late: number, after: number | null) => {
      const g = game(); combat.ask!(g.adventure, g.ada, { late }); g.run(200);
      const had = healthOf(g.adventure, g.ada).health; hurtPlayer(g.adventure, g.ada, 1, 0);
      if (after !== null) { g.run(after); g.send(g.ada, EAST); }
      g.run(1000); return had - healthOf(g.adventure, g.ada).health;
    };
    expect([blow(0, 50), blow(3, 50), blow(3, null), blow(1e9, 250)]).toEqual([1, 0, 1, 1]);
  });
});
