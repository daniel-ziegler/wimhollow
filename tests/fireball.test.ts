// The fire pendant's spell: who can throw it, how often, what stops it and what it hurts.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FIREBALL, type FireballNews } from '../src/rules/features/fireball';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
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
});
