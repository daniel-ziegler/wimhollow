// The Bellstilt's poison cloud: when it hurts, whom, and what holds it back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { BELLSTILT, dropCloud, stopCloud, type BellstiltNews } from '../src/rules/features/bellstilt';
import { HERO } from '../src/rules/features/combat';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
const { warns, lasts, damage, every, radius } = BELLSTILT.cloud, steps = (ms: number) => Math.round(ms / STEP_MS);
/** Ada stands in the middle of a tile. */
function start() {
  const world = new World(OPEN), heard: [BellstiltNews, Player | undefined][] = [], hurts: { who: number; health: number }[] = [], skip = () => {};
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
  const at = { x: Math.floor(OPEN.spawn.x) + 0.5, z: Math.floor(OPEN.spawn.z) + 0.5 }, ada = world.join('Ada', 0, { ...at, facing: 0 });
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
