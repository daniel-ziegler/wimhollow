// The Grumblehive's honey: whom it can reach, what it does where it lands, and how it slows people on both sides.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS, STICKY, WALK_SPEED } from '../src/rules/config';
import { HERO, hurtPlayer } from '../src/rules/features/combat';
import { flingHoney, HONEY, honeyTarget, type HoneyNews } from '../src/rules/features/honey';
import { GARDENS } from '../src/rules/features/puzzle-board';
import { Land, type Move } from '../src/rules/land';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';

const MID = 20, map: WorldMap = { size: 40, scenery: [], spawn: { x: 2, z: 2 }, tiles: Array(1600).fill('grass') };
const STEP = WALK_SPEED * STEP_MS / 1000, EAST: Move = { dx: 1, dz: 0 };

function meadow() {
  let now = 1e12, seq = 0;
  const world = new World(map), keep = () => {}, news: { m: HoneyNews; to: Player | undefined }[] = [], hurts: number[] = [];
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
    tell: (m, to) => { if (m.t !== 'news') return; if (m.feature === 'honey') news.push({ m: m.news as unknown as HoneyNews, to }); if (m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push((m.news as { health: number }).health); },
  }, false);
  const join = (name: string, x: number, z = MID) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (ms: number, who?: Player, move?: Move) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; if (who && move) world.receive(who, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  return { adventure, world, news, hurts, join, run };
}

describe('honey', () => {
  it('flies over a wall, hurts whoever stays on the spot, and leaves a puddle that dries', () => {
    const m = meadow(), ada = m.join('Ada', MID + 5);
    for (const z of [-1, 0, 1]) m.adventure.add('wall', MID + 3, MID + z + 0.5, { turn: 1 });
    flingHoney(m.adventure, { x: MID, z: MID }, ada);
    m.run(HONEY.flies - STEP_MS);
    expect(m.hurts).toEqual([]); expect(m.adventure.land.puddles.size).toBe(0);
    m.run(STEP_MS);
    expect(m.hurts).toEqual([HERO.health - HONEY.damage]);
    expect(m.adventure.land.isSticky(ada)).toBe(true);
    m.run(HONEY.lasts);
    expect(m.adventure.land.puddles.size).toBe(0);
    expect(m.news.map(n => n.m.t)).toEqual(['fling', 'puddle', 'dry']);
    // The puddle itself doesn't hurt.
    expect(m.hurts).toHaveLength(1);
  });

  it('misses someone who walks away in time', () => {
    const m = meadow(), ada = m.join('Ada', MID + 5);
    flingHoney(m.adventure, { x: MID, z: MID }, ada);
    m.run(HONEY.flies, ada, EAST);
    expect(m.hurts).toEqual([]);
  });

  it('slows walking but not a dash, and the browser takes the very same steps', () => {
    const m = meadow(), ada = m.join('Ada', MID), browser = new Land(map), here = { x: MID, z: MID, facing: 0 };
    m.adventure.give(ada, { leather_boots: 1 });
    m.adventure.land.puddles.set(1, { x: MID, z: MID, radius: HONEY.radius }); browser.puddles.set(1, { x: MID, z: MID, radius: HONEY.radius });
    m.run(STEP_MS, ada, EAST); browser.stride(here, EAST);
    expect(ada.x - MID).toBeCloseTo(STEP * STICKY, 6);
    // A changed browser gets no more out of a longer step.
    m.run(STEP_MS, ada, { dx: 9, dz: 0 }); browser.stride(here, EAST);
    expect(ada.x).toBeCloseTo(here.x, 6);
    const dash = { ...EAST, dash: 1 };
    m.run(STEP_MS, ada, dash); browser.stride(here, dash);
    expect(ada.x - MID).toBeCloseTo(STEP * STICKY * 2 + DASH.steps[0], 6);
    for (let i = 0; i < 20; i++) { m.run(STEP_MS, ada, EAST); browser.stride(here, EAST); }
    expect([ada.x, ada.z]).toEqual([here.x, here.z]);
  });

  it('goes for the closest person in reach, but not someone too near, knocked out or at a puzzle', () => {
    const m = meadow(), from = { x: MID, z: MID }, ada = m.join('Ada', MID + 4), ben = m.join('Ben', MID - 6);
    m.join('Cas', MID + 1); m.join('Dot', MID, MID + HONEY.farthest + 1);
    expect(honeyTarget(m.adventure, from)).toBe(ada);
    hurtPlayer(m.adventure, ada, 1000, 0, 0);
    expect(honeyTarget(m.adventure, from)).toBe(ben);
    const cairns = m.adventure.add('cairns', ben.x, ben.z, {});
    expect(honeyTarget(m.adventure, from)).toBeNull();
    m.adventure.remove(cairns);
    expect(honeyTarget(m.adventure, from)).toBe(ben);
    m.adventure.add('garden', ben.x, ben.z, { board: GARDENS[0]!.id });
    expect(honeyTarget(m.adventure, from)).toBeNull();
  });

  it('shows puddles to someone who arrives later, and never keeps too many', () => {
    const m = meadow(); m.join('Ada', 2);
    for (let i = 0; i < HONEY.most + 2; i++) flingHoney(m.adventure, { x: 5, z: 5 }, { x: 8 + i, z: 8 });
    m.run(HONEY.flies);
    expect(m.adventure.land.puddles.size).toBe(HONEY.most);
    m.run(1000);
    const ben = m.join('Ben', 3), told = m.news.filter(n => n.to === ben);
    expect(told).toHaveLength(HONEY.most);
    expect(told[0]!.m).toMatchObject({ t: 'puddle', splat: false, left: HONEY.lasts - 1000 });
  });
});
