// The difficulty of a save: normal is exactly the tuned game, hard kills nobody at one blow, and no browser can change it for a shared world.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { healthOf, hurtPlayer } from '../src/rules/features/combat';
import { difficultyNote, difficultyOf, harmIn, manyIn, type Difficulty } from '../src/rules/features/difficulty';
import { MOST_BLOW } from '../src/rules/features/kinds/strength';
import { LANDS, WORLDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

const keep = () => {}, map = LANDS[WORLDS.prototype]();
function world(difficulty?: Difficulty) {
  let n = 1;
  const made = new World(map), adventure = new Adventure(made, { ...NEW_ADVENTURE, notes: difficulty ? [difficultyNote(difficulty)] : [] }, {
    now: () => 1e12, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
  }, false);
  const ada = made.join('Ada', 0); adventure.joined(ada);
  return { adventure, ada, sum: () => Array.from({ length: 300 }, () => manyIn(adventure, 3)).reduce((a, b) => a + b) / 300 };
}
const lost = (difficulty?: Difficulty) => { const { adventure, ada } = world(difficulty), before = healthOf(adventure, ada).health; hurtPlayer(adventure, ada, 20, 0, 0); return before - healthOf(adventure, ada).health; };

it('a save without a choice is normal, and easy and hard differ from it both ways', () => {
  expect(lost()).toBe(20); expect(lost('normal')).toBe(20);
  expect(lost('easy')).toBeLessThan(20); expect(lost('hard')).toBeGreaterThan(20);
  expect(world().sum()).toBe(3); expect(world('easy').sum()).toBeLessThan(2.5); expect(world('hard').sum()).toBeGreaterThan(3.5);
});
it('hard never makes a blow deadly that wasn’t', () => {
  const { adventure } = world('hard');
  expect(harmIn(adventure, 70)).toBe(MOST_BLOW); expect(harmIn(adventure, 90)).toBe(90);
});
it('no message from a browser changes it', () => {
  const { adventure, ada } = world();
  for (const feature of ['combat', 'testing'] as const) adventure.receive(ada, { t: 'ask', feature, ask: { difficulty: 'hard' } });
  expect(difficultyOf(adventure)).toBe('normal');
});
