// The dash: how far, how often, what stops it, and that browser and server agree.
import { describe, expect, it } from 'vitest';
import { Dash } from '../src/client/dash';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS, WALK_SPEED } from '../src/rules/config';
import { addFoe, HERO, hurtPlayer, WEAPONS } from '../src/rules/features/combat';
import { ITEMS, NOTHING_WORN } from '../src/rules/items';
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
    expect(g.told.filter(m => m.t === 'news' && m.feature === 'dash')).toHaveLength(1);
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
  it('needs boots', () => {
    const g = game(meadow(), false), dash = new Dash({ worn: NOTHING_WORN });
    g.send(g.ada, EAST); g.run(400);
    expect(g.ada.x - MID).toBeCloseTo(DASH.steps.length * WALK_SPEED * STEP_MS / 1000, 5);
    dash.want(1000);
    expect(dash.start(1000, null, 0)).toBe(false);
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
  it('doesn’t keep you from being hurt', () => {
    const g = game();
    g.send(g.ada, EAST); g.run(STEP_MS);
    expect(hurtPlayer(g.adventure, g.ada, 1, 0)).toBe(true);
  });
  it('stops the sword’s charged cut before it lands', () => {
    for (const dashes of [false, true]) {
      const g = game(), landed: number[] = [], foe = { x: MID + 1, z: MID, radius: 3, hit: (_: Player, damage: number) => { landed.push(damage); } };
      addFoe(g.adventure, foe); g.adventure.give(g.ada, { thorn_sword: 1 });
      const { moves } = WEAPONS.thorn_sword, cut = () => g.adventure.receive(g.ada, { t: 'ask', feature: 'combat', ask: { punch: Math.PI / 2, seen: 1e12 } });
      for (const move of moves.slice(0, 2)) { cut(); g.run(move.time); }
      const before = landed.length;
      cut(); g.run(100);
      if (dashes) g.send(g.ada, EAST);
      g.run(1000);
      expect(landed.length - before).toBe(dashes ? 0 : 1);
    }
  });
  it('cuts a punch short, so the next one can begin right after', () => {
    const g = game(), punch = () => g.adventure.receive(g.ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: 1e12 } });
    const swings = () => g.told.flatMap(m => (m.t === 'news' && m.feature === 'combat' && 'swing' in (m.news as object) ? [(m.news as { move: number }).move] : []));
    punch(); g.run(HERO.chain); punch(); g.run(50); punch();
    expect(swings()).toEqual([0, 1]);
    g.send(g.ada, EAST); g.run(50); punch();
    expect(swings()).toEqual([0, 1, 0]);
  });
});

describe('your own browser', () => {
  it('dashes the way you walk, or face, and waits for the charge', () => {
    const dash = new Dash({ worn: { ...NOTHING_WORN, boots: 'leather_boots' } });
    expect(dash.start(1000, null, 0)).toBe(false);
    dash.want(1000);
    expect(dash.start(1000, null, Math.PI / 2)).toBe(true);
    const steps = []; while (dash.active) steps.push(dash.step());
    expect(steps).toEqual(EAST);
    dash.frame(BOOTS.recharge - 100); dash.want(5000);
    expect(dash.start(5000, null, 0)).toBe(false);
    dash.frame(100);
    // Pressed a moment too early still counts.
    expect(dash.start(5100, { dx: 0, dz: -1 }, 0)).toBe(true);
    expect(dash.step()).toEqual({ dx: 0, dz: -1, dash: 1 });
  });
});
