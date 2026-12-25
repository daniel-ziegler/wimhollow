// The Bellstilt's poison cloud: when it hurts, whom, and what holds it back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { PLAYER_RADIUS, STEP_MS } from '../src/rules/config';
import { BELLSTILT, dropCloud, stopCloud, type BellstiltNews } from '../src/rules/features/bellstilt-cloud';
import { combat, HERO, spawnFoe } from '../src/rules/features/combat';
import { roomAt } from '../src/rules/features/kinds/roomy';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
const { warns, lasts, damage, every, radius } = BELLSTILT.cloud, steps = (ms: number) => Math.round(ms / STEP_MS);
/** Ada stands in the middle of a tile. */
function start(map: WorldMap = OPEN) {
  const world = new World(map), heard: [BellstiltNews, Player | undefined][] = [], hurts: { who: number; health: number }[] = [], skip = () => {};
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => {
      if (m.t !== 'news') return;
      if (m.feature === 'bellstilt') heard.push([m.news as unknown as BellstiltNews, to]);
      const news = m.news as { bit?: number; health: number };
      if (m.feature === 'combat' && news.bit !== undefined) hurts.push({ who: news.bit, health: news.health });
    },
  }, true);
  const at = { x: Math.floor(map.spawn.x) + 0.5, z: Math.floor(map.spawn.z) + 0.5 }, ada = world.join('Ada', 0, { ...at, facing: 0 });
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  return { world, adventure, ada, at, step, heard, hurts };
}

describe('the poison cloud', () => {
  it('warns first, and then hurts whoever stays in it again and again until it is gone', () => {
    const { adventure, at, step, hurts, heard } = start();
    dropCloud(adventure, at.x, at.z);
    expect(heard[0]![0]).toEqual({ t: 'cloud', id: 1, x: at.x, z: at.z, opens: warns, ends: warns + lasts });
    step(steps(warns) - 1); expect(hurts).toEqual([]);
    step(1); expect(hurts.map(h => h.health)).toEqual([HERO.health - damage]);
    step(steps(every) - 1); expect(hurts).toHaveLength(1);
    step(1); expect(hurts).toHaveLength(2);
    step(steps(lasts)); const most = hurts.length;
    expect(most).toBe(Math.ceil(lasts / every));
    step(steps(every) * 3); expect(hurts).toHaveLength(most);
  });
  it('can be walked out of from its very middle, with time to spare to notice it', () => {
    const { adventure, at, step, hurts } = start();
    dropCloud(adventure, at.x, at.z);
    step(steps(450)); step(steps(warns - 450), { dx: 1, dz: 0 }); step(steps(lasts));
    expect(hurts).toEqual([]);
  });
  it('hurts no more where two of them overlap', () => {
    const { adventure, at, step, hurts } = start();
    dropCloud(adventure, at.x - 0.5, at.z); step(3); dropCloud(adventure, at.x + 0.5, at.z);
    step(steps(warns) - 3 + steps(every) * 2);
    expect(hurts).toHaveLength(3);
  });
  it('poisons everyone in it, each in their own time, and nobody outside', () => {
    const { world, adventure, at, step, hurts, ada } = start();
    const ben = world.join('Ben', 0, { x: at.x + radius - 0.1, z: at.z, facing: 0 }), cy = world.join('Cy', 0, { x: at.x - radius - 0.1, z: at.z, facing: 0 });
    dropCloud(adventure, at.x, at.z); step(steps(warns));
    expect(hurts.map(h => h.who).sort()).toEqual([ada.id, ben.id].sort());
    adventure.moveTo(cy, at.x + 0.5, at.z + 0.5); step(2);
    expect(hurts.map(h => h.who)).toContain(cy.id);
  });
  it('does not go through a wall or a shut door, but through an open one', () => {
    for (const [kind, state, hurt] of [['wall', {}, 0], ['door', { open: false }, 0], ['door', { open: true }, 1]] as const) for (const turn of [0, 1]) {
      const { adventure, at, step, hurts } = start(), dx = turn ? 1 : 0, dz = turn ? 0 : 1;
      adventure.add(kind, at.x + dx * 0.5, at.z + dz * 0.5, { ...state, turn });
      dropCloud(adventure, at.x + dx, at.z + dz); step(steps(warns));
      expect(hurts, `${kind} ${JSON.stringify(state)} ${turn}`).toHaveLength(hurt);
      // It still fills its own side, and goes round the end of a single wall.
      expect(adventure.land.isFree(at.x + dx, at.z + dz)).toBe(true);
    }
  });
  it('never opens when it is stopped in time, and stays when it is open already', () => {
    const { adventure, at, step, hurts, heard } = start();
    const first = dropCloud(adventure, at.x, at.z);
    step(steps(warns) - 1); stopCloud(adventure, first); step(steps(every));
    expect(hurts).toEqual([]);
    expect(heard.at(-1)![0]).toEqual({ t: 'stop', id: first.id });
    const second = dropCloud(adventure, at.x, at.z);
    step(steps(warns)); stopCloud(adventure, second); step(steps(every));
    expect(hurts).toHaveLength(2);
  });
  it('tells someone who arrives later about a cloud, with the time that is left', () => {
    const { world, adventure, at, step, heard } = start();
    dropCloud(adventure, at.x, at.z); step(steps(warns) + 20);
    const ben = world.join('Ben', 0, { ...at, facing: 0 });
    adventure.joined(ben);
    expect(heard.at(-1)).toEqual([{ t: 'cloud', id: 1, x: at.x, z: at.z, opens: -20 * STEP_MS, ends: lasts - 20 * STEP_MS }, ben]);
  });
});

describe('the Bellstilt', () => {
  const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  it('comes to someone, drops a cloud where it stands, and backs off', () => {
    const { adventure, ada, at, step, heard, hurts } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 4, at.z)!;
    step(steps(6000));
    const clouds = heard.filter(([n]) => n.t === 'cloud');
    expect(clouds.length).toBeGreaterThan(0);
    const first = clouds[0]![0] as { x: number; z: number };
    expect(far(first, ada)).toBeLessThan(BELLSTILT.range + 0.1);
    expect(hurts.length).toBeGreaterThan(0);
    expect(far(foe, ada)).toBeGreaterThan(radius);
  });
  it('hurts nobody except with its cloud', () => {
    const { adventure, at, step, hurts, heard } = start();
    spawnFoe(adventure, 'bellstilt', at.x + 3, at.z);
    for (let i = 0; i < steps(8000); i++) { step(); if (hurts.length) break; }
    expect(heard.some(([n]) => n.t === 'cloud')).toBe(true);
    expect(hurts[0]!.health).toBe(HERO.health - damage);
  });
  it('loses its cloud when someone hits it during the warning, and tries again later', () => {
    const { adventure, ada, at, step, heard, hurts } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 1.6, at.z)!;
    while (foe.state !== 'wind') step();
    step(5);
    combat.ask!(adventure, ada, { punch: Math.PI / 2, seen: adventure.now });
    expect(foe.state).toBe('hurt');
    step(1); expect(heard.at(-1)![0].t).toBe('stop');
    step(steps(warns)); expect(hurts).toEqual([]);
    const before = heard.length;
    step(steps(BELLSTILT.retry + 1500)); expect(heard.length).toBeGreaterThan(before);
  });
  it('keeps clear of walls, trees and people, wherever it goes', () => {
    const forest = LANDS['forest-1']();
    for (const angle of [0.4, 1.7, 3.1, 4.6]) {
      const { adventure, ada, at, step, world } = start(forest);
      let foe: ReturnType<typeof spawnFoe> = null;
      for (let r = 3; !foe && r < 12; r += 0.5) foe = spawnFoe(adventure, 'bellstilt', at.x + Math.sin(angle) * r, at.z + Math.cos(angle) * r);
      expect(foe).not.toBeNull();
      for (const [dx, dz, turn] of [[3, 0.5, 1], [3, 1.5, 1], [-2, 2.5, 1], [-1.5, 4, 0]] as const) if (far({ x: Math.floor(at.x) + dx, z: Math.floor(at.z) + dz }, foe!) > 1.8) adventure.add('wall', Math.floor(at.x) + dx, Math.floor(at.z) + dz, { turn });
      Object.assign(foe!, { target: ada.id, state: 'chase' });
      let last = { x: foe!.x, z: foe!.z }, walked = 0;
      for (let i = 0; i < 900 && world.players.size; i++) {
        const way = angle + Math.floor(i / 60) * 1.9;
        step(1, { dx: Math.sin(way) * 0.5, dz: Math.cos(way) * 0.5 });
        walked += far(foe!, last); last = { x: foe!.x, z: foe!.z };
        expect(roomAt(adventure.land, foe!.x, foe!.z), `${angle} step ${i}`).toBeGreaterThan(BELLSTILT.room - 0.01);
      }
      expect(walked).toBeGreaterThan(8);
    }
  });
  it('walks round a wall that stands between', () => {
    const { adventure, ada, at, step } = start(), x = Math.floor(at.x) + 3, z = Math.floor(at.z);
    for (const dz of [-1, 0, 1]) adventure.add('wall', x, z + dz + 0.5, { turn: 1 });
    const foe = spawnFoe(adventure, 'bellstilt', x + 2, at.z)!;
    Object.assign(foe, { target: ada.id, state: 'chase' });
    let nearest = Infinity;
    for (let i = 0; i < steps(12000); i++) { step(); nearest = Math.min(nearest, far(foe, ada)); }
    expect(nearest).toBeLessThan(BELLSTILT.range);
  });
  it('steps out of the way of someone who walks into it', () => {
    const { adventure, ada, at, step } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 2.5, at.z)!;
    step(steps(1000));
    for (let i = 0; i < 40; i++) { step(1, { dx: 1, dz: 0 }); if (foe.state !== 'pounce') expect(far(foe, ada)).toBeGreaterThan(BELLSTILT.radius + PLAYER_RADIUS - 0.01); }
  });
});
