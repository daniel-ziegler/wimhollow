// What people can plant is gone from the wild once somebody picked it. Nobody may get stuck because a friend was faster, and the start calms down after the Seamantis.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { breaks, COOK_AT, LARDER, type FromLarder } from '../src/rules/cook';
import { CROPS, WILD_KINDS } from '../src/rules/crops';
import { COOK_MS } from '../src/rules/dishes';
import '../src/rules/features';
import { notePulling } from '../src/rules/pulling';
import { farmStep } from '../src/rules/features/farm-steps';
import { CALM, isCalmed } from '../src/rules/features/gathering-more';
import { backAt } from '../src/rules/features/bosses/boss';
import { gathering } from '../src/rules/features/gathering';
import { ownStep } from '../src/rules/features/guide-steps';
import type { ItemId } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { far } from '../src/rules/numbers';
import { World, type Player } from '../src/rules/world';

const map = LANDS[WORLDS.divided]();
function start() {
  const skip = () => {}, world = new World(map);
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, true, true);
  notePulling(adventure, false); // Plants come out at once here. tests/pulling.test.ts is about pulling them.
  const at = (player: Player, step: string) => { adventure.remember(`guide:step:${adventure.key(player)}`, step); };
  return {
    adventure, at,
    join(name: string, step?: string) { const player = world.join(name, 0); if (step) at(player, step); adventure.joined(player); return player; },
    wait(ms: number, by = 250) { for (let t = 0; t < ms; t += by) { now += by; adventure.step(); } },
    group(step: string) { adventure.remember('guide:step', step); },
    use(player: Player, id: number) { const t = adventure.things.get(id)!; adventure.moveTo(player, t.x + 0.6, t.z); adventure.receive(player, { t: 'use', id }); },
    lying: (item: ItemId) => [...adventure.thingsOf('pickup')].filter(t => t.state.item === item),
  };
}

it('lets a friend who comes late make the first sword and the first dish when everything is picked', () => {
  const w = start(), { adventure } = w;
  w.group('done'); adventure.remember('cook:any', true);
  const ada = w.join('Ada', 'done');
  adventure.moveTo(ada, map.spawn.x + 100, map.spawn.z);
  w.wait(400_000);
  // Four kinds only stand in old saves.
  expect(WILD_KINDS.filter(kind => !adventure.thingsOf(kind).length)).toEqual(['wild_moonmorel', 'wild_lantern_gourd', 'wild_button_squash', 'wild_moon_truffle']);
  expect(w.lying('gem_seed').length).toBeGreaterThan(0);

  // Each pick gives a seed, the second of a kind too, and all of it stays gone.
  const [one, two] = [...adventure.thingsOf('wild_heartbeet')];
  w.use(ada, one!.id); w.use(ada, two!.id);
  expect(adventure.bag(ada)).toMatchObject({ heartbeet_seed: 2 });
  for (const item of ['gem_seed', 'glowcap', 'edelweiss'] as const) for (const t of w.lying(item)) { adventure.take(ada, adventure.bag(ada)); w.use(ada, t.id); }
  for (const kind of WILD_KINDS) for (const t of [...adventure.thingsOf(kind)]) { adventure.take(ada, adventure.bag(ada)); w.use(ada, t.id); }
  // As if nothing had room to sprout elsewhere (plenty.test.ts), which is the worst for whoever comes late.
  adventure.remember('sprouts:due', []);
  adventure.remember(`cook:${adventure.key(ada)}`, 'done'); adventure.remember('cooking:skill:' + adventure.key(ada), { learned: 0, made: ['dewberry_compote'] });
  adventure.give(ada, { dewberry_seed: 1 });
  w.wait(3 * 3600_000, 30_000);
  const wild = () => WILD_KINDS.flatMap(kind => [...adventure.thingsOf(kind)]);
  expect([wild().length, w.lying('gem_seed').length, w.lying('glowcap').length, w.lying('edelweiss').length]).toEqual([0, 0, 0, 0]);
  expect(w.lying('reed').length + w.lying('moon_moss').length).toBeGreaterThan(50);

  // Ben gets a gem seed, also another if that is lost, and his planter gives what a sword takes.
  const ben = w.join('Ben', 'seed');
  w.wait(1000);
  expect(adventure.bag(ben).gem_seed).toBe(1);
  adventure.take(ben, { gem_seed: 1 }); w.wait(40_000);
  expect(adventure.bag(ben).gem_seed).toBe(1);
  adventure.moveTo(ben, map.spawn.x, map.spawn.z);
  const planter = adventure.add('planter', Math.floor(ben.x) + 1.5, Math.floor(ben.z) + 0.5);
  adventure.receive(ben, { t: 'useItem', item: 'gem_seed', x: planter.x, z: planter.z });
  w.wait(CROPS.gem.grows); w.use(ben, planter.id);
  expect(adventure.bag(ben).glow_gem).toBeGreaterThanOrEqual(6);
  w.wait(60_000);
  expect(adventure.bag(ben).gem_seed ?? 0).toBe(0);

  // The cook has all that its riddle takes. After it dewberries come back for him, a few at a time, until he has cooked.
  w.at(ben, 'done');
  expect(ownStep(adventure, ben)).toBe('done');
  adventure.moveTo(ben, COOK_AT.x + 1, COOK_AT.z + 2);
  const mix = [...LARDER].flatMap(a => LARDER.flatMap(b => LARDER.flatMap(c => LARDER.map(d => [a, b, c, d] as FromLarder[])))).filter(m => new Set(m).size === 4).find(m => breaks(m) < 0)!;
  adventure.receive(ben, { t: 'ask', feature: 'cook', ask: { hear: true } }); adventure.receive(ben, { t: 'ask', feature: 'cook', ask: { mix } });
  expect(farmStep(adventure, ben)).toBe('cook');
  w.wait(10 * 60_000, 1000);
  expect(wild().map(t => t.kind)).toEqual(['wild_dewberry', 'wild_dewberry', 'wild_dewberry']);
  for (const t of wild().slice(0, 2)) w.use(ben, t.id);
  w.wait(10 * 60_000, 1000);
  expect(wild()).toHaveLength(1);
  const fire = adventure.add('cooking_fire', ben.x + 1.2, ben.z);
  adventure.receive(ben, { t: 'ask', feature: 'cooking', ask: { fire: fire.id, mix: ['dewberry', 'dewberry', 'dewberry'] } });
  w.wait(COOK_MS + 1000);
  expect(farmStep(adventure, ben)).toBe('plant');
  const left = wild().length;
  w.wait(30 * 60_000, 1000);
  expect(wild()).toHaveLength(left);
}, 90_000);

it('thins out the sticks and stones around the start after the Seamantis, and still has enough for whoever comes late', () => {
  const w = start(), { adventure } = w, people = ['Ada', 'Ben', 'Cy', 'Di'].map(name => w.join(name, 'mantis')), near = (item: 'branch' | 'stone', reach: number = CALM.reach) => w.lying(item).filter(t => far(t, map.spawn) < reach);
  w.group('mantis');
  for (const p of people) adventure.moveTo(p, map.spawn.x + 100, map.spawn.z);
  w.wait(200_000, 2000);
  const before = [near('branch').length, near('stone').length], extra = (item: 'branch' | 'stone') => w.lying(item).filter(t => Number(t.state.group) > 1 && far(t, map.spawn) > CALM.reach + 40).length, extras = [extra('branch'), extra('stone')], ponds = near('stone').filter(t => t.state.pond && Number(t.state.group) === 1).length;
  // A world from the shorter trail counts as past it before anybody has met her. Nothing goes there.
  w.group('done'); for (const p of people) w.at(p, 'done');
  w.wait(20_000, 2000);
  expect([near('branch').length, near('stone').length]).toEqual(before);
  expect(extra('stone')).toBeGreaterThanOrEqual(extras[1]!);
  adventure.remember(backAt('seamantis'), 0);
  // Never before somebody's eyes.
  adventure.moveTo(people[0]!, map.spawn.x, map.spawn.z);
  const seen = near('branch', 14).length;
  w.wait(200_000, 2000);
  expect(near('branch', 14).length).toBeGreaterThanOrEqual(seen - 2);
  adventure.moveTo(people[0]!, map.spawn.x + 100, map.spawn.z);
  w.wait(200_000, 2000);
  const after = [near('branch').length, near('stone').length];
  for (const i of [0, 1]) expect(after[i]).toBeLessThan(before[i]! / 3);
  expect(near('stone').filter(t => t.state.pond).length).toBe(ponds);
  // Farther away the extra sticks stay, and the extra stones go there too, because Tobias asked for that (`clearExtraStones`).
  expect(extra('branch')).toBeGreaterThanOrEqual(extras[0]!);
  expect(extra('stone')).toBe(0);
  // It stays so, also when the world starts again.
  gathering.open!(adventure); w.wait(60_000, 2000);
  expect([near('branch').length, near('stone').length]).toEqual(after);

  // What is taken is back only after a while, but soon for somebody who still makes their first tools.
  const [stick] = near('branch').filter(t => isCalmed(adventure, t)), lies = () => !adventure.things.get(stick!.id)!.state.gone;
  w.use(people[0]!, stick!.id); w.wait(CALM.back - 5000, 1000);
  expect(lies()).toBe(false);
  w.wait(10_000, 1000);
  expect(lies()).toBe(true);
  w.use(people[0]!, stick!.id); w.join('Eve', 'bench'); w.wait(CALM.onTrail + 5000, 1000);
  expect(lies()).toBe(true);
}, 90_000);
