// The cooking station: it grows only for its price, keeps its step in the bag, and never loses or doubles what goes into it.
import { setGathering } from '../src/rules/gathers';
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { oddsOf, TEACHES } from '../src/rules/cooks';
import { FROM, levelAt } from '../src/rules/professions';
import { COOK_MS, DISH_IDS, FLIP } from '../src/rules/dishes';
import '../src/rules/features';
import { hasRoom, setSkill, skillOf, writeBook } from '../src/rules/features/cooking';
import { keepPicked, pickedBy, setLearned } from '../src/rules/features/skills';
import { chestsBeside, ghostPace } from '../src/rules/features/ghost-cook';
import { contents, putIn } from '../src/rules/features/storage';
import { seasonsIn, spiceOn } from '../src/rules/features/seasoned';
import { givenBack } from '../src/rules/features/given-back';
import type { Items } from '../src/rules/items';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { beside, STATION } from '../src/rules/station';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.gear](), land = new Land(map);
/** Free ground for the biggest one, and for someone in front of it. */
const SPOT = Array.from({ length: 40 * 24 }, (_, i) => { const far = 3 + Math.floor(i / 24) * 0.5, a = i / 24 * Math.PI * 2; return { x: map.spawn.x + Math.sin(a) * far, z: map.spawn.z + Math.cos(a) * far }; }).find(p => { const front = beside(p, 0, 1.4); return hasRoom(land, p, 4) && land.isFree(front.x, front.z, 0.6); })!;
function at(step: number, bag: Items, dishes = 13) {
  const keep = () => {}, world = new World(map), time = { now: 1e12, luck: 0.99 };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => time.now, random: () => time.luck, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true);
  const front = beside(SPOT, 0, 1.4), ada = world.join('Ada', 0, { ...front, facing: 0 });
  adventure.joined(ada); adventure.take(ada, adventure.bag(ada)); adventure.give(ada, bag);
  adventure.add('cooking_fire', SPOT.x, SPOT.z, { step });
  writeBook(adventure, { made: DISH_IDS.slice(0, dishes), pages: [], tried: [] });
  const fire = () => [...adventure.thingsOf('cooking_fire')][0]!, send = (feature: 'cooking' | 'placing' | 'knacks', ask: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature, ask: ask as never });
  return { adventure, ada, time, fire, send, bag: () => adventure.bag(ada), cook: (mix: string[], season?: string, where?: string) => send('cooking', { fire: fire().id, mix, ...(season && { season }), ...(where && { where }) }), done: () => { time.now += COOK_MS + 1; adventure.step(); } };
}

it('grows a step at a time, once for each price, and only after enough dishes', () => {
  const needs = STATION[1]!.needs, few = at(1, needs, STATION[1]!.dishes - 1);
  few.send('cooking', { grow: few.fire().id }); expect([few.fire().state.step, few.bag()]).toEqual([1, needs]);
  const s = at(1, { ...needs, amber: 1 });
  for (let i = 0; i < 3; i++) s.send('cooking', { grow: s.fire().id });
  expect([s.fire().state.step, s.bag()]).toEqual([2, { amber: 1 }]);
});
it('keeps its step when somebody packs it up and puts it down', () => {
  const s = at(4, {}); s.send('placing', { remove: s.fire().id });
  expect([[...s.adventure.thingsOf('cooking_fire')].length, s.bag()]).toEqual([0, { cooking_fire: 1 }]);
  s.adventure.give(s.ada, { cooking_fire: 1 });
  s.adventure.receive(s.ada, { t: 'useItem', item: 'cooking_fire', ...SPOT } as never);
  expect([s.fire()?.state.step, s.bag()]).toEqual([4, { cooking_fire: 1 }]);
});
it('gives everything back for a mix that gives nothing, the spice too, and when the cook leaves', () => {
  const bag = { dewberry: 1, glowcap: 1, starberry: 1, bellsquash: 1 }, s = at(3, bag);
  s.cook(['dewberry', 'glowcap', 'starberry'], 'bellsquash'); expect(s.bag()).toEqual({}); s.done(); expect(s.bag()).toEqual(bag);
  s.cook(['dewberry', 'glowcap', 'starberry'], 'bellsquash'); s.adventure.left(s.ada); expect(s.bag()).toEqual(bag);
});
it('takes nothing for what this step can’t make: no spice, no pan, no oven, no whole dish in the pot', () => {
  const bag = { bellsquash: 4, dewberry: 3, cloudberry: 4, dewberry_compote: 1 };
  const one = at(1, bag); one.cook(['bellsquash', 'bellsquash', 'bellsquash']); one.cook(['dewberry', 'dewberry', 'dewberry'], 'bellsquash');
  const three = at(3, bag); three.cook(['cloudberry', 'cloudberry', 'cloudberry']); three.cook(['dewberry_compote', 'dewberry', 'dewberry']); three.cook(['dewberry', 'toString', 'dewberry']);
  for (const s of [one, three]) { s.done(); expect(s.bag()).toEqual(bag); }
});
it('takes salt for each dish, gives it back with a failed mix, and never more than there is or fits', () => {
  const one = (salt: unknown, bag: Items, mix = ['dewberry', 'dewberry', 'dewberry']) => { const s = at(4, bag); s.send('cooking', { fire: s.fire().id, mix, salt }); s.done(); return s.bag(); };
  expect(one(4, { dewberry: 3, spirit_salt: 5 })).toEqual({ dewberry_compote: 1, spirit_salt: 1 });
  for (const salt of [11, -1, 1.5, '3', 6]) expect(one(salt, { dewberry: 3, spirit_salt: 5 })).toEqual({ dewberry: 3, spirit_salt: 5 });
  expect(one(2, { dewberry: 1, glowcap: 1, starberry: 1, spirit_salt: 2 }, ['dewberry', 'glowcap', 'starberry'])).toEqual({ dewberry: 1, glowcap: 1, starberry: 1, spirit_salt: 2 });
  for (const step of [1, 2, 3, 4]) for (const from of FROM.cooking) for (const well of [false, true]) for (let salt = 0; salt <= 10; salt++) { const { tasty, delicious } = oddsOf(step, from, true, { well, salt }); expect(tasty + delicious).toBeLessThanOrEqual(1); }
  // The best cook with all of it and no spice never makes a plain dish.
  const best = oddsOf(4, FROM.cooking.at(-1)!, true, { salt: 10 }); expect(best.tasty + best.delicious).toBeCloseTo(1);
});
it('bakes two from a finished dish, and with luck they are tasty or delicious', () => {
  for (const [luck, item] of [[0.99, 'magpie_pie'], [0.1, 'shining_magpie_pie'], [0, 'delicious_magpie_pie']] as const) {
    const s = at(4, { glazed_carrots: 1, acorn_squash: 1, starberry: 1, dewberry: 1 }); s.time.luck = luck;
    s.cook(['glazed_carrots', 'acorn_squash', 'starberry']); s.done(); expect(s.bag()).toEqual({ [item]: 2, dewberry: 1 });
  }
  // The filling of a pie is a whole dish, and what doesn't go with it comes back.
  const pie = at(4, { squash_roast: 1, heartbeet: 1, cloudberry: 1, dewberry: 1 });
  pie.cook(['squash_roast', 'heartbeet', 'dewberry'], undefined, 'oven'); pie.done(); expect(pie.bag()).toEqual({ squash_roast: 1, heartbeet: 1, cloudberry: 1, dewberry: 1 });
  pie.cook(['squash_roast', 'heartbeet', 'cloudberry']); pie.done(); expect(pie.bag()).toEqual({ nutshell_pie: 2, dewberry: 1 });
});
it('teaches each cook, a dish that is new to them the most, and keeps it', () => {
  const s = at(1, { dewberry: 9 }), broth = ['dewberry', 'dewberry', 'dewberry'], learned = () => skillOf(s.adventure, s.ada).learned;
  s.cook(broth); s.done(); expect(learned()).toBe(TEACHES.first);
  s.cook(broth); s.done(); expect(learned()).toBe(TEACHES.first + TEACHES.again);
  // By itself a fire of the first step hardly ever makes a better dish. A better cook does.
  setSkill(s.adventure, s.ada, { learned: FROM.cooking[1]!, made: ['dewberry_compote'] });
  s.time.luck = 0.01; s.cook(broth); s.done(); expect(s.bag()).toEqual({ dewberry_compote: 2, shining_dewberry_compote: 1 });
});
it('leaves nobody from the five older cooking levels with a smaller number', () => {
  [0, 10, 35, 80, 160].forEach((from, i) => expect(levelAt('cooking', from)).toBeGreaterThanOrEqual(i + 1));
});
it('cooks a batch in one go: only as many as the step allows and for all of its price, and gives all of it back when it stops', () => {
  const s = at(3, { dewberry: 20, glowcap: 4 }), broth = ['dewberry', 'dewberry', 'dewberry'], batch = (mix: string[], times: unknown, season?: string) => s.send('cooking', { fire: s.fire().id, mix, times, ...(season && { season }) });
  batch(broth, 9, 'glowcap'); expect(s.bag()).toEqual({ dewberry: 11, glowcap: 1 });
  s.done(); expect(s.bag()).toEqual({ dewberry: 11, glowcap: 1, dewberry_compote: 3 });
  expect(skillOf(s.adventure, s.ada).learned).toBe(TEACHES.first + 2 * TEACHES.again);
  // Not enough for the spice of a second one: nothing goes in.
  batch(broth, 2, 'glowcap'); expect(s.bag().dewberry).toBe(11);
  for (const times of [-2, 1.5, '3', null]) { batch(broth, times); s.done(); }
  expect(s.bag()).toEqual({ dewberry: 2, glowcap: 1, dewberry_compote: 6 });
});
it('gives back what was on two fires when the world stops, and what an older save kept in one list', () => {
  const bag = { dewberry: 3, starberry: 3, cloudberry: 3 }, POT = 'cooking:pot:ada';
  /** Another world with what this one had saved about the pot. */
  const after = (pot: unknown) => { const next = at(1, {}); next.adventure.remember(POT, pot as never); next.adventure.joined(next.ada); next.adventure.joined(next.ada); return next.bag(); };
  const s = at(1, bag), second = s.adventure.add('cooking_fire', SPOT.x, SPOT.z, { step: 1 });
  s.cook(['dewberry', 'dewberry', 'dewberry']); s.time.now += COOK_MS / 2; s.send('cooking', { fire: second.id, mix: ['cloudberry', 'cloudberry', 'starberry'] });
  expect(s.bag()).toEqual({ starberry: 2, cloudberry: 1 });
  expect(after(s.adventure.recall(POT))).toEqual({ dewberry: 3, cloudberry: 2, starberry: 1 });
  // The first one is done, and the second still cooks.
  s.time.now += COOK_MS / 2; s.adventure.step();
  expect(s.bag()).toEqual({ starberry: 2, cloudberry: 1, dewberry_compote: 1 });
  expect(after(s.adventure.recall(POT))).toEqual({ cloudberry: 2, starberry: 1 });
  s.done(); expect(s.adventure.recall(POT)).toBe(null);
  expect(after(['dewberry', 'dewberry', 'cloudberry'])).toEqual({ dewberry: 2, cloudberry: 1 });
});
it('turns the chopping tables of before into their wood and stone, once', () => {
  const s = at(1, {}); s.adventure.add('chopping_table', SPOT.x + 3, SPOT.z);
  const lies = () => [...s.adventure.thingsOf('loot')].map(t => [t.state.item, t.state.count]);
  givenBack.open!(s.adventure); givenBack.open!(s.adventure);
  expect([[...s.adventure.thingsOf('chopping_table')].length, lies()]).toEqual([0, [['branch', 6], ['stone', 2]]]);
});
it('makes a tasty dish likelier for a flip at the right moment only, and by its own cook', () => {
  for (const [wait, item] of [[0, 'glazed_carrots'], [FLIP.at, 'shining_glazed_carrots'], [COOK_MS - 1, 'glazed_carrots']] as const) {
    const s = at(2, { unicorn_carrot: 3 }); s.time.luck = 0.15;
    s.cook(['unicorn_carrot', 'unicorn_carrot', 'unicorn_carrot']); s.time.now += wait; s.send('cooking', { flip: s.fire().id }); s.send('cooking', { flip: 'x' }); s.done();
    expect(s.bag()).toEqual({ [item]: 1 });
  }
});
it('lets people pick one knack at a big level, only once they are there, and takes a Gem fruit for each swap', () => {
  const s = at(1, { glow_gem: 1 }), pick = (id: string) => { s.adventure.receive(s.ada, { t: 'ask', feature: 'knacks', ask: { pick: id } as never }); return [...pickedBy(s.adventure, s.ada)]; };
  setGathering(s.adventure, true);
  expect(pick('tailwind')).toEqual([]);
  setLearned(s.adventure, s.ada, 'gathering', FROM.gathering[3]!);
  expect([pick('tailwind'), pick('full_chain'), pick('tailwind'), s.bag()]).toEqual([['tailwind'], ['tailwind'], ['tailwind'], { glow_gem: 1 }]);
  expect([pick('hot_streak'), s.bag(), pick('marked')]).toEqual([['hot_streak'], {}, ['hot_streak']]);
});

it('lets a cook’s ghost make the last dish again out of the chest, never without everything it needs, and never loses or doubles any of it', () => {
  const s = at(4, { heartbeet: 3, grumble_honey: 1, spirit_salt: 2 }), { adventure, ada, fire, time } = s;
  setSkill(adventure, ada, { learned: FROM.cooking[9]!, made: [] }); keepPicked(adventure, ada, ['ghost_cook']);
  const chest = [2.2, 2.6, 3, -2.2, -2.6, -3].flatMap(a => [0.3, 1, 1.6].map(b => adventure.spotFor('storage_chest', beside(fire(), a, b).x, beside(fire(), a, b).z))).flatMap(spot => (spot ? [adventure.add('storage_chest', spot.x, spot.z)] : [])).find(c => chestsBeside(adventure, fire()).includes(c))!;
  for (const other of [...adventure.thingsOf('storage_chest')]) if (other !== chest) adventure.remove(other);
  putIn(adventure, chest, 'heartbeet', 7); putIn(adventure, chest, 'grumble_honey', 1); putIn(adventure, chest, 'spirit_salt', 9);
  const waits = (ms: number) => { for (let t = 0; t < ms; t += 1000) { time.now += 1000; adventure.step(); } };
  s.send('cooking', { fire: fire().id, mix: ['heartbeet', 'heartbeet', 'heartbeet'], season: ['grumble_honey'], salt: 2 }); s.done();
  waits(3000); expect(fire().state).toMatchObject({ ghost: 'heartbeet_soup', ghostWaits: '' });
  waits(ghostPace.every * 3);
  // One more, and then it waits for honey instead of making a worse one.
  expect([contents(chest), fire().state.ghostWaits]).toEqual([{ heartbeet: 4, spirit_salt: 7, heartbeet_soup: 1 }, 'grumble_honey']);
  // What was on the dish comes out of the chest with it.
  expect(seasonsIn(chest).heartbeet_soup).toHaveLength(1);
  adventure.moveTo(ada, chest.x + 0.8, chest.z + 0.8); adventure.receive(ada, { t: 'ask', feature: 'storage', ask: { chest: chest.id, take: 'heartbeet_soup', count: 1 } as never });
  expect([s.bag().heartbeet_soup, contents(chest).heartbeet_soup ?? 0, seasonsIn(chest).heartbeet_soup ?? []]).toEqual([2, 0, []]);
  expect(spiceOn(adventure, ada, 'heartbeet_soup')).toContain('grumble_honey');
});
it('never makes anyone a worse cook who cooked before there were 16 levels, also after the next dish and at every step', () => {
  // The chances from before, by points: master, fine, good, home cook and beginner.
  const station = [0.05, 0.1, 0.17, 0.25], cooks = [[400, 0.1], [160, 0.1], [80, 0.07], [35, 0.04], [10, 0.02], [5, 0]] as const;
  const s = at(4, {});
  for (const [points, boost] of cooks) for (const ladle of [false, true]) station.forEach((of, i) => {
    s.adventure.remember('cooking:skill:' + s.adventure.key(s.ada), { learned: points, made: ['heartbeet_soup'] });
    for (let dishes = 0; dishes < 3; dishes++) {
      const { learned, made, since } = skillOf(s.adventure, s.ada), now = oddsOf(i + 1, learned, ladle, { since }), tasty = of + boost + (ladle ? 0.1 : 0);
      expect(now.tasty).toBeGreaterThanOrEqual(tasty - 1e-9); expect(now.delicious).toBeGreaterThanOrEqual(0.005 + (tasty - 0.05) * 7 / 60 - 1e-9);
      setSkill(s.adventure, s.ada, { learned: learned + 1, made });
    }
  });
  // Whoever begins now has the new chances from the first dish on.
  const t = at(4, {}); setSkill(t.adventure, t.ada, { learned: 5, made: ['heartbeet_soup'] });
  const { learned, since } = skillOf(t.adventure, t.ada); expect(oddsOf(4, learned, false, { since }).tasty).toBeCloseTo(0.2);
});
it('takes a fourth spice and makes exquisite dishes only for whoever picked that', () => {
  const four = ['grumble_honey', 'edelweiss', 'starberry', 'glowcap'], bag = { heartbeet: 3, grumble_honey: 1, edelweiss: 1, starberry: 1, glowcap: 1 };
  const one = (picks: string[]) => { const s = at(4, bag); s.time.luck = 0; setSkill(s.adventure, s.ada, { learned: FROM.cooking.at(-1)!, made: [] }); keepPicked(s.adventure, s.ada, picks as never); s.send('cooking', { fire: s.fire().id, mix: ['heartbeet', 'heartbeet', 'heartbeet'], season: four }); s.done(); return s.bag(); };
  expect(one(['two_tricks'])).toEqual(bag);
  expect(one(['two_tricks', 'fourth_spice'])).toMatchObject({ delicious_heartbeet_soup: 1 });
  expect(one(['two_tricks', 'fourth_spice', 'exquisite'])).toMatchObject({ exquisite_heartbeet_soup: 1 });
});
it('has one ghost for each cook, or one at each station with a Ghost kitchen, and only one again without it', () => {
  const s = at(4, { heartbeet: 6 }), { adventure, ada, time } = s, steps = () => { time.now += 2000; adventure.step(); };
  const spot = Array.from({ length: 400 }, (_, i) => adventure.spotFor('cooking_fire', SPOT.x + 5 + (i % 20) * 0.5, SPOT.z - 5 + Math.floor(i / 20) * 0.5)).find(p => p)!, two = adventure.add('cooking_fire', spot.x, spot.z, { step: 4 }), ghosts = () => [...adventure.thingsOf('cooking_fire')].filter(f => f.state.ghost).map(f => f.id);
  const soup = (fire: number) => { const f = adventure.things.get(fire)!, to = beside(f, 0, 1.4); adventure.moveTo(ada, to.x, to.z); adventure.give(ada, { heartbeet: 3 }); s.send('cooking', { fire, mix: ['heartbeet', 'heartbeet', 'heartbeet'] }); s.done(); steps(); }, first = s.fire().id;
  setSkill(adventure, ada, { learned: FROM.cooking.at(-1)!, made: [] });
  // Without a Ghost cook it would do nothing, so nobody can pick it by accident.
  s.send('knacks', { pick: 'ghost_kitchen' }); expect(pickedBy(adventure, ada)).toEqual([]);
  keepPicked(adventure, ada, ['ghost_cook']);
  soup(first); soup(two.id); expect(ghosts()).toEqual([two.id]);
  keepPicked(adventure, ada, ['ghost_cook', 'ghost_kitchen']); soup(first); expect(ghosts().sort()).toEqual([first, two.id].sort());
  keepPicked(adventure, ada, ['ghost_cook']); steps(); expect(ghosts()).toEqual([first]);
});
