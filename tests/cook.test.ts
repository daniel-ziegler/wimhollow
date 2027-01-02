// The riddle of the mushroom cook has exactly one answer, and needs every one of its lines. Everyone solves it themselves, and nobody can cook because a friend can.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { breaks, COOK_AT, isMix, LARDER, RIDDLE, type FromLarder } from '../src/rules/cook';
import { COOK_MS } from '../src/rules/dishes';
import '../src/rules/features';
import { knowsCooking, setCookStage } from '../src/rules/features/cook-stage';
import { spiritStage } from '../src/rules/features/stump-spirit-stage';
import { findPage, hasBook } from '../src/rules/features/cooking';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { traderSpot } from '../src/rules/features/trader';
import { World, type Player } from '../src/rules/world';

const all = LARDER.flatMap(a => LARDER.flatMap(b => LARDER.flatMap(c => LARDER.map(d => [a, b, c, d] as FromLarder[])))).filter(isMix);
it('has one answer', () => { expect(all.filter(mix => breaks(mix) < 0)).toHaveLength(1); });
it('needs every line', () => { for (const left of RIDDLE) expect(all.filter(mix => RIDDLE.every(line => line === left || line.fits(mix))).length, left.says).toBeGreaterThan(1); });

it('is everyone’s own: a friend who can cook unlocks nothing for the others, who can still do it', () => {
  const map = LANDS[WORLDS.divided](), skip = () => {}, notes = new Map<string, unknown>(), right = all.find(mix => breaks(mix) < 0)!, told: [ServerMessage, Player | undefined][] = [];
  let now = 1e12;
  const world = new World(map), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: (message, to) => { told.push([message, to]); }, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, value); } } }, false, true, true);
  const join = (name: string) => { const player = world.join(name, 0); adventure.remember(`guide:step:${adventure.key(player)}`, 'done'); adventure.joined(player); return player; };
  adventure.remember('guide:step', 'done');
  const ask = (player: Player, feature: 'cook' | 'cooking' | 'slicing' | 'requests', what: object) => adventure.receive(player, { t: 'ask', feature, ask: what as never });
  /** What someone hears about cooking from now on, but for the book, which shows nothing by itself. */
  const hears = (player: Player, act: () => void) => { told.length = 0; act(); return told.flatMap(([m, to]) => (m.t === 'news' && m.feature === 'cooking' && (!to || to === player) && !('book' in (m.news as object)) ? [Object.keys(m.news as object)[0]] : [])); };
  const has = (player: Player) => [knowsCooking(adventure, player), hasBook(adventure, player), adventure.hasLearned(player, 'cooking_fire'), adventure.hasLearned(player, 'pail'), adventure.bag(player).recipe_book ?? 0, adventure.bag(player).cooking_fire ?? 0];
  const nothing = [false, false, false, false, 0, 0], ada = join('Ada'), ben = join('Ben');
  for (const one of [ada, ben]) adventure.moveTo(one, COOK_AT.x + 1, COOK_AT.z + 2);

  // Ada finishes it while Ben is in the middle of the riddle.
  ask(ada, 'cook', { hear: true }); ask(ben, 'cook', { hear: true });
  expect(hears(ben, () => ask(ada, 'cook', { mix: right }))).toEqual([]);
  adventure.step();
  expect([has(ada), has(ben)]).toEqual([[true, true, true, false, 1, 1], nothing]);

  // The soup for the cook's friend is hers at once, without hearing him out, and his comes with his own riddle. Whoever solved it before that was so has it when they come back.
  expect([spiritStage(adventure, ada), spiritStage(adventure, ben)]).toEqual(['sent', null]);
  const dan = join('Dan'); setCookStage(adventure, dan, 'done'); adventure.joined(dan);
  expect(spiritStage(adventure, dan)).toBe('sent');

  // Her station doesn't work for him, and neither do its board, new pages, its upgrades or Ondalo.
  const at = { x: ben.x, z: ben.z + 1.2 }, fire = adventure.add('cooking_fire', at.x, at.z, { step: 2 }), berries = { dewberry: 3, starberry: 3 }, compote = { fire: fire.id, mix: ['dewberry', 'dewberry', 'dewberry'] };
  adventure.moveTo(ada, ben.x, ben.z); adventure.give(ada, berries); adventure.give(ben, berries);
  expect(hears(ben, () => { adventure.receive(ben, { t: 'use', id: fire.id }); ask(ben, 'cooking', compote); ask(ben, 'slicing', { open: fire.id }); ask(ben, 'slicing', { begin: fire.id }); now += COOK_MS + 1; adventure.step(); })).toEqual([]);
  expect(adventure.bag(ben)).toMatchObject(berries);
  expect(findPage(adventure, 'forest', ben)).toBeNull();
  expect(hears(ben, () => { expect(findPage(adventure, 'forest', ada)).not.toBeNull(); findPage(adventure, 'wartlock'); })).toEqual([]);
  expect(hears(ada, () => { adventure.receive(ada, { t: 'use', id: fire.id }); ask(ada, 'cooking', compote); now += COOK_MS + 1; adventure.step(); })).toContain('done');
  adventure.step();
  expect([adventure.hasLearned(ada, 'pail'), has(ben)]).toEqual([true, nothing]);
  adventure.remember(`canoe:rode:${adventure.key(ben)}`, true);
  adventure.moveTo(ben, traderSpot(map)!.x + 1.7, traderSpot(map)!.z - 1.1); ask(ben, 'requests', { hear: true });
  expect([notes.has(`requests:${adventure.key(ben)}`), has(ben)]).toEqual([true, nothing]);

  // Ben and Cat, who comes later, do it too, and then everything works.
  const cat = join('Cat');
  expect(has(cat)).toEqual(nothing);
  adventure.joined(ben);
  for (const one of [ben, cat]) { adventure.moveTo(one, COOK_AT.x + 1, COOK_AT.z + 2); ask(one, 'cook', { hear: true }); ask(one, 'cook', { mix: right }); expect(has(one)).toEqual([true, true, true, false, 1, 1]); }
  adventure.moveTo(ben, at.x, at.z - 1.2);
  expect(hears(ben, () => adventure.receive(ben, { t: 'use', id: fire.id }))).toEqual(['open']);
});
