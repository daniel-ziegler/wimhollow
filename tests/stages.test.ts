// A stage of ?stages begins with what its entry says: nothing left on the ground for want of room, and no patch that didn't fit.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { wornBy } from '../src/rules/features/gear';
import { boardOf } from '../src/rules/features/patchwork';
import { beginStage, STAGES, upTo } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

it('begins at a stage with all of its things', () => {
  const map = LANDS[WORLDS.wide]();
  // Those that change the patches, and the last, which has the most. All of them would take a minute.
  for (const { id } of STAGES.filter((stage, i) => stage.sewn || i === STAGES.length - 1)) {
    let now = 1e12;
    const skip = () => {}, world = new World(map);
    const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
      now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
      failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
    }, false, true, true);
    const you = world.join('You', 0), all = upTo(id);
    beginStage(adventure, you, id, ms => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } });
    adventure.joined(you);
    expect([id, adventure.bag(you), adventure.thingsOf('loot').length]).toEqual([id, { ...all.bag, ...all.own }, 0]);
    expect([id, wornBy(adventure, you)]).toMatchObject([id, all.wears]);
    expect([id, boardOf(adventure, you).pieces.map(p => p.item)]).toEqual([id, expect.arrayContaining((all.sewn?.patches ?? []).map(([item]) => item))]);
  }
}, 120_000);
