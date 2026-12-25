// The fire pendant's spell: who can throw it, how often, what stops it and what it hurts.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnImp } from '../src/rules/features/combat';
import { FIREBALL, type FireballNews } from '../src/rules/features/fireball';
import { IMP_KINDS } from '../src/rules/features/kinds';
import { hitToad, TOAD, toadOf, wakeToad } from '../src/rules/features/toad';
import { LANDS } from '../src/rules/lands';
import type { Scenery, WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
function start(map: WorldMap = OPEN) {
  const world = new World(map), heard: FireballNews[] = [], hurts: unknown[] = [], skip = () => {};
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage) => { if (m.t === 'news' && m.feature === 'fireball') heard.push(m.news as unknown as FireballNews); if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push(m.news); },
  }, true);
  const { x, z } = OPEN.spawn, ada = world.join('Ada', 0, { x, z, facing: 0 });
  const step = (count = 1) => { for (let i = 0; i < count; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); } };
  const cast = (way: unknown = 0, who = ada) => adventure.receive(who, { t: 'ask', feature: 'fireball', ask: { cast: way } });
  return { world, adventure, ada, x, z, step, cast, hurts, news: <T extends FireballNews['t']>(t: T) => heard.filter(m => m.t === t) as Extract<FireballNews, { t: T }>[] };
}

describe('the fireball', () => {
  it('is only for whoever wears the pendant, not for whoever keeps it in the bag', () => {
    const { adventure, ada, cast, news } = start(), gear = (ask: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature: 'gear', ask });
    adventure.give(ada, { fire_pendant: 1 }); gear({ off: 'pendant' });
    cast(); expect(news('ball')).toHaveLength(0);
    gear({ wear: 'fire_pendant' });
    cast(); expect(news('ball')).toHaveLength(1);
  });
  it('is only for someone with the pendant, and takes a while to come back', () => {
    const { adventure, ada, step, cast, news } = start();
    cast(); expect(news('ball')).toHaveLength(0);
    adventure.give(ada, { fire_pendant: 1 });
    for (const wrong of ['north', NaN, Infinity, null, {}]) cast(wrong);
    expect(news('ball')).toHaveLength(0);
    cast(); cast(); expect(news('ball')).toHaveLength(1);
    step(FIREBALL.every / STEP_MS / 2); cast(); expect(news('ball')).toHaveLength(1);
    step(FIREBALL.every / STEP_MS / 2); cast(); expect(news('ball')).toHaveLength(2);
  });
  it('flies as far as it can and goes off there, and a wall stops it', () => {
    const { adventure, ada, x, z, step, cast, news } = start();
    adventure.give(ada, { fire_pendant: 1 });
    cast(); step(30);
    expect(news('burst')).toHaveLength(1);
    expect(Math.hypot(news('burst')[0]!.x - x, news('burst')[0]!.z - z)).toBeCloseTo(FIREBALL.range, 1);
    step(60);
    const spot = adventure.spotFor('wall', x, z + 3)!;
    adventure.add('wall', spot.x, spot.z, { turn: 0 });
    cast(); step(30);
    expect(news('burst')[1]!.z).toBeLessThan(spot.z);
    expect(news('burst')[1]!.z).toBeGreaterThan(z + 1.5);
  });
  it('flies over ponds, bushes and small stones, and only trunks and large rocks stop it', () => {
    const stops = (thing: Partial<Scenery> | 'pond') => {
      const pond = thing === 'pond', { x, z } = OPEN.spawn, map: WorldMap = { ...OPEN,
        tiles: OPEN.tiles.map((t, i) => (pond && Math.abs(Math.floor(i / OPEN.size) - z - 4) < 2 ? 'water' as const : t)),
        scenery: pond ? [] : [{ id: 1, kind: 'rock', x, z: z + 4, radius: 0.5, size: 1, ...thing }] };
      const { adventure, ada, step, cast, news } = start(map);
      adventure.give(ada, { fire_pendant: 1 }); cast(); step(30);
      return news('burst')[0]!.z < z + 4;
    };
    expect(stops('pond')).toBe(false);
    for (const kind of ['bush', 'mushroom', 'odd', 'vine', 'well'] as const) expect(stops({ kind }), kind).toBe(false);
    expect(stops({ kind: 'rock', radius: 0.38 })).toBe(false);
    for (const kind of ['oak', 'pine', 'hollowtree', 'rock'] as const) expect(stops({ kind }), kind).toBe(true);
  });
  it('hurts the enemy it hits most and those around it less, but no people', () => {
    const { world, adventure, ada, x, z, step, cast, hurts } = start(), { hp } = IMP_KINDS.imp;
    adventure.give(ada, { fire_pendant: 1 });
    world.join('Ben', 0, { x: x + 0.8, z: z + 3.2, facing: 0 });
    const hit = spawnImp(adventure, x, z + 4)!, beside = spawnImp(adventure, x + 1.4, z + 4.6)!, away = spawnImp(adventure, x - 4, z + 4)!;
    step(16); cast();
    for (let i = 0; i < 12 && hit.hp === hp; i++) step();
    expect([hit.hp, beside.hp, away.hp]).toEqual([hp - FIREBALL.damage, hp - FIREBALL.near, hp]);
    expect(hurts).toEqual([]);
    expect(hit.hitBy.size).toBe(1);
  });
  it('goes off at the Wartlock\'s edge, and counts for its pendant', () => {
    const { adventure, ada, x, z, step, cast, news } = start();
    adventure.give(ada, { fire_pendant: 1 });
    wakeToad(adventure, { x, z: z + 7 }, true);
    cast(); step(12);
    expect(news('burst')).toHaveLength(1);
    expect(toadOf(adventure)!.health).toBe(TOAD.health - FIREBALL.damage + TOAD.armor);
    expect(toadOf(adventure)!.hitBy.has(ada.id)).toBe(true);
    adventure.take(ada, { fire_pendant: 1 });
    hitToad(adventure, ada, TOAD.health, 0);
    expect(adventure.bag(ada)).toEqual({ fire_pendant: 1 });
  });
});
