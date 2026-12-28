// The Bellstilt's poison cloud: when it hurts, whom, and what holds it back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { BELLSTILT, dropCloud, shootPetal, type BellstiltNews } from '../src/rules/features/bellstilt-cloud';
import { spawnFoe } from '../src/rules/features/combat';
import { roomAt } from '../src/rules/features/kinds/roomy';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
const { warns, lasts } = BELLSTILT.cloud, steps = (ms: number) => Math.round(ms / STEP_MS);
/** Ada stands in the middle of a tile. */
function start(map: WorldMap = OPEN) {
  const world = new World(map), heard: [BellstiltNews, Player | undefined][] = [], hurts: { who: number; health: number }[] = [], drains: { who: number; health: number; at: number }[] = [], skip = () => {};
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => {
      if (m.t !== 'news') return;
      if (m.feature === 'bellstilt') heard.push([m.news as unknown as BellstiltNews, to]);
      const news = m.news as { bit?: number; drained?: number; health: number };
      if (m.feature === 'combat' && news.bit !== undefined) hurts.push({ who: news.bit, health: news.health });
      if (m.feature === 'combat' && news.drained !== undefined) drains.push({ who: news.drained, health: news.health, at: now });
    },
  }, true);
  const at = { x: Math.floor(map.spawn.x) + 0.5, z: Math.floor(map.spawn.z) + 0.5 }, ada = world.join('Ada', 0, { ...at, facing: 0 });
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  return { world, adventure, ada, at, step, heard, hurts, drains };
}

describe('the poison cloud', () => {
  it('does not go through a wall or a shut door, but through an open one', () => {
    for (const [kind, state, hurt] of [['wall', {}, 0], ['door', { open: false }, 0], ['door', { open: true }, 1]] as const) for (const turn of [0, 1]) {
      const { adventure, at, step, hurts } = start(), dx = turn ? 1 : 0, dz = turn ? 0 : 1;
      adventure.add(kind, at.x + dx * 0.5, at.z + dz * 0.5, { ...state, turn });
      dropCloud(adventure, at.x + dx, at.z + dz); step(steps(warns + 600));
      expect(hurts, `${kind} ${JSON.stringify(state)} ${turn}`).toHaveLength(hurt);
      // It still fills its own side, and goes round the end of a single wall.
      expect(adventure.land.isFree(at.x + dx, at.z + dz)).toBe(true);
    }
  });
  it('tells someone who arrives later about a cloud, with the time that is left', () => {
    const { world, adventure, at, step, heard } = start();
    dropCloud(adventure, at.x, at.z); step(steps(warns) + 20);
    const ben = world.join('Ben', 0, { ...at, facing: 0 });
    adventure.joined(ben);
    expect(heard.at(-1)).toEqual([{ t: 'cloud', id: 1, by: 0, x: at.x, z: at.z, opens: -20 * STEP_MS, ends: lasts - 20 * STEP_MS, size: 1 }, ben]);
  });
});

describe('the Bellstilt', () => {
  const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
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
});

describe('its petals', () => {
  it('can knock someone out, and then the poison is over', () => {
    const { adventure, ada, at, step, drains, heard } = start();
    for (let i = 0; i < 6; i++) { shootPetal(adventure, { id: 1, x: at.x + 2, z: at.z } as never, at); step(steps(6200)); }
    expect(drains.some(d => d.health === 0)).toBe(true);
    const last = drains.findIndex(d => d.health === 0); expect(drains[last]!.who).toBe(ada.id);
    expect(heard.some(([n]) => n.t === 'sick' && n.left === 0)).toBe(true);
  });
});

