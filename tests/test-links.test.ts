// Links that open right in the thing to test, such as ?test=knives.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { healthOf, isDown } from '../src/rules/features/combat';
import { Endless } from '../src/rules/features/endless';
import { impsIn } from '../src/rules/features/combat';
import { Situation } from '../src/rules/features/situation';
import { LANDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { World } from '../src/rules/world';

it('goes on with the fight after someone was knocked out', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS['meadow-1']());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, true, true);
  const you = world.join('You', 0), situation = new Situation(adventure, you, new URLSearchParams('wear=moonsliver&foes=imp*5'), true);
  situation.prepare(); adventure.joined(you); situation.begin();
  const until = (happens: () => boolean) => { for (let i = 0; i < 2400 && !happens(); i++) { now += 50; world.step(50); adventure.step(); situation.step(); } return happens(); };
  for (let round = 0; round < 2; round++) {
    expect(until(() => isDown(adventure, you))).toBe(true);
    expect(until(() => !isDown(adventure, you) && healthOf(adventure, you).health === healthOf(adventure, you).most)).toBe(true);
  }
});

it('sends endless waves until you fall, and then you stand on an empty field', () => {
  let now = 1e12, wave = 0, ends = '';
  const skip = () => {}, world = new World(LANDS['meadow-1']());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip,
    tell: m => { const news = m.t === 'news' && (m.news as { endless?: { wave: number; ends?: string } }).endless; if (news) { wave = news.wave; ends = news.ends ?? ''; } },
  }, true, true);
  const you = world.join('You', 0); adventure.joined(you);
  const waves = new Endless(adventure, you, 7), go = (happens: () => boolean) => { for (let i = 0; i < 2400 && !happens(); i++) { now += 50; world.step(50); adventure.step(); waves.step(); } return happens(); };
  // Whoever comes is beaten, wherever it stands, and the next wave follows.
  expect(go(() => { if (wave < 3) for (const imp of impsIn(adventure).values()) if (imp.state !== 'sprout' && imp.state !== 'dead') { imp.hp = 0; imp.state = 'dead'; imp.since = now; } return wave === 3; })).toBe(true);
  expect(go(() => waves.over)).toBe(true);
  expect([ends, isDown(adventure, you), healthOf(adventure, you).health, impsIn(adventure).size]).toEqual(['fell', false, healthOf(adventure, you).most, 0]);
});
