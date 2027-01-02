// The maps that lead to weapons: each puzzle is there and teaches its own weapon, also to whoever solved it before it did, and nobody buys one for nothing, from afar, before they found its place or twice.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { CAVE } from '../src/rules/cave';
import { beginStage } from '../src/rules/features/stages';
import { HURT } from '../src/rules/features/combat';
import { gear } from '../src/rules/features/gear';
import { threadsOf } from '../src/rules/features/golden-thread';
import { thread } from '../src/rules/features/thread-sewing';
import { THREAD, threadLevel } from '../src/rules/golden-thread';
import { lift } from '../src/rules/features/levels';
import { openStep } from '../src/rules/features/patch-steps';
import { LATE_TEACHES, lateHome } from '../src/rules/features/late';
import { steed } from '../src/rules/features/steed';
import { stumpSpirit } from '../src/rules/features/stump-spirit';
import { rose, rosesOf } from '../src/rules/features/rose';
import { STEED_PRICE } from '../src/rules/steed';
import { placeForRoom, piecesOf } from '../src/rules/features/first-room';
import { trader, traderSpot, WARES } from '../src/rules/features/trader';
import { SPIRIT_AT } from '../src/rules/stump-spirit';
import { changePuzzle } from '../src/rules/features/own-puzzles';
import { markTaught, teachOwn, trickle } from '../src/rules/features/teaching';
import { hasBeen, weaponMaps } from '../src/rules/features/weapon-maps';
import { RECIPES, recipesOf } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { PATCH_STEPS } from '../src/rules/patch-order';
import { isPatch } from '../src/rules/patchwork';
import type { Thing } from '../src/rules/things';
import { biomeAt, BIOMES, isBiomeId, MAP_IDS, puzzleOf, WEAPON_MAPS } from '../src/rules/weapon-maps';
import { World } from '../src/rules/world';
import { wildCrop } from '../src/rules/crops';
import { isRiddleId, placesOf, RIDDLE_IDS, riddlePlaceAt, type RiddlePlace } from '../src/rules/riddles';

it('leads to a puzzle for each weapon, and sells the way there only to whoever may have it', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), notes = new Map<string, Note>(), things = new Map<number, Thing>();
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: t => { things.set(t.id, structuredClone(t)); }, thingGone: id => { things.delete(id); }, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, value); } },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  // Solved before it taught this weapon: they learn it as soon as the world looks again.
  const old = puzzleOf(adventure.things.values(), 'bellringer')!;
  changePuzzle(adventure, you, old, { solved: true, gone: true, cave: CAVE.left }); markTaught(adventure, you, WEAPON_MAPS.bellringer.puzzle!);
  adventure.remember('cook:any', true);
  beginStage(adventure, you, 'shrine', run);
  adventure.joined(you); run(2000);
  expect(MAP_IDS.filter(id => adventure.hasLearned(you, id))).toEqual(['bellringer']);

  const byPuzzle = MAP_IDS.filter(id => WEAPON_MAPS[id].puzzle), spots = byPuzzle.map(id => { const at = puzzleOf(adventure.things.values(), id)!; expect(at, id).not.toBeNull(); expect(biomeAt(world.land, at.x, at.z), id).toBe(WEAPON_MAPS[id].biome); return `${WEAPON_MAPS[id].puzzle}`; });
  expect(new Set(spots).size).toBe(byPuzzle.length);
  // The others lead to a boss that is there and teaches them.
  for (const id of MAP_IDS) { const { boss } = WEAPON_MAPS[id]; if (boss) { expect(lateHome(world.land.map, boss), id).toBeDefined(); expect(LATE_TEACHES[boss], id).toContain(id); } }

  // What the old spirit says about where rocks and wild things are is true, and leaves no area out.
  run(30_000);
  const found = new Map<string, number>(), lies: string[] = [], put = (item: unknown, { x, z }: Thing) => { const key = `${item} ${riddlePlaceAt(world.land, x, z)}`; found.set(key, (found.get(key) ?? 0) + 1); };
  for (const thing of adventure.things.values()) put(thing.kind === 'ore_rock' ? thing.state.ore : thing.kind === 'pickup' ? thing.state.item : wildCrop(thing), thing);
  for (const id of RIDDLE_IDS) for (const place of placesOf(id)) if (!found.has(`${id} ${place}`)) lies.push(`${id} ${place}`);
  expect(lies).toEqual([]);
  expect([...found].filter(([key, n]) => { const [id, place] = key.split(' ') as [string, RiddlePlace]; return n > 2 && isRiddleId(id) && !placesOf(id).includes(place); })).toEqual([]);

  const buy = (id: string) => { weaponMaps.ask!(adventure, you, { buy: id }); }, own = () => (notes.get(`weapon-maps:${adventure.key(you)}`) as { own?: string[] } | undefined)?.own ?? [], berries = () => adventure.bag(you).starberry ?? 0;
  adventure.give(you, { reed: 60, starberry: 9, bilberry: 9 });
  const had = berries();
  hasBeen(adventure, you, ['woods']);
  buy('harvest_sickle'); expect(own()).toEqual([]);
  adventure.add('mapmaker', you.x + 1, you.z);
  buy('silver_shield'); expect(own()).toEqual([]);
  hasBeen(adventure, you, Object.keys(BIOMES).filter(isBiomeId).filter(id => id !== 'southdoor'));
  buy('bellringer'); expect(own()).toEqual([]);
  buy('harvest_sickle'); buy('harvest_sickle'); expect(own()).toEqual(['harvest_sickle']); expect(berries()).toBe(had - 3);
  buy('silver_shield'); expect(own()).toEqual(['harvest_sickle', 'silver_shield']);

  // One map leads to all that a boss teaches.
  adventure.give(you, { golden_mane: 1, whirl_eye: 1, mountain_heart: 1 });
  buy('nightglass_shield'); expect(own()).not.toContain('nightglass_shield');
  hasBeen(adventure, you, ['southdoor']);
  buy('nightglass_shield'); expect(own()).toEqual(expect.arrayContaining(['nightglass_shield', 'nightglass_daggers']));

  // With or without a map, at any level.
  for (const id of byPuzzle) { teachOwn(adventure, you, WEAPON_MAPS[id].puzzle!); expect(adventure.hasLearned(you, id), id).toBe(true); }

  // A friend learns none of them along with you. The first silver teaches its sword only to whoever has it, and the pickaxe to both.
  const friend = world.join('Friend', 0); adventure.joined(friend); beginStage(adventure, friend, 'shrine', run); run(500);
  adventure.give(you, { dawnsilver: 1 }); run(500);
  expect(MAP_IDS.filter(id => adventure.hasLearned(friend, id))).toEqual([]);
  expect([you, friend].map(p => (['moonsliver', 'pick_silver'] as const).map(id => adventure.hasLearned(p, id)))).toEqual([[true, true], [false, true]]);
  adventure.give(friend, { dawnsilver: 1 }); run(500);
  expect(adventure.hasLearned(friend, 'moonsliver')).toBe(true);

  // What makes a weapon better is used up only when it does.
  const bind = () => { rose.ask!(adventure, you, { bind: true }); return adventure.bag(you).rose_binding ?? 0; };
  adventure.give(you, { rose_binding: 2, thorn_sword: 1, moonsliver: 1 });
  gear.ask!(adventure, you, { wear: 'thorn_sword' }); expect(bind()).toBe(2);
  gear.ask!(adventure, you, { wear: 'moonsliver' }); expect(bind()).toBe(1); expect([...rosesOf(adventure, you)]).toEqual(['moonsliver']);
  expect(bind()).toBe(1);

  // Golden Threads go level by level. Each takes three seconds, and whoever walks off or is hit meanwhile keeps theirs.
  const level = () => threadsOf(adventure, you), sew = (ms: number) => { thread.ask!(adventure, you, { sew: true }); run(ms); };
  adventure.give(you, { golden_thread: 2, golden_thread_3: 1 });
  sew(THREAD.takes / 2); expect(level()).toBe(0); you.x += 1; run(THREAD.takes); expect([level(), adventure.bag(you).golden_thread]).toEqual([0, 2]);
  sew(THREAD.takes / 2); for (const tells of HURT) tells(adventure, you, 1); run(THREAD.takes); expect([level(), adventure.bag(you).golden_thread]).toEqual([0, 2]);
  sew(THREAD.takes + 100); expect([level(), adventure.bag(you).golden_thread]).toEqual([1, 1]);
  sew(THREAD.takes + 100); expect([level(), adventure.bag(you).golden_thread, adventure.bag(you).golden_thread_3]).toEqual([1, 1, 1]);
  adventure.give(you, { golden_thread_2: 1 }); sew(THREAD.takes + 100); sew(THREAD.takes + 100); expect(level()).toBe(3);
  // Everyone sees only the recipe of their next level.
  adventure.learnFor(you, 'golden_thread'); expect(adventure.recipesOf(you).filter(threadLevel)).toEqual(['golden_thread_4']);

  // Fights teach no patches by chance on this land: levels and puzzles bring those that people pick (tests/patch-ways.test.ts).
  lift(adventure, you, 9); for (const { id } of PATCH_STEPS) openStep(adventure, you, id);
  const patches = () => recipesOf(true).filter(id => isPatch(RECIPES[id].makes) && adventure.hasLearned(you, id)).length, before = patches();
  for (let i = 0; i < 200; i++) trickle(adventure, you);
  expect(patches()).toBe(before);
});

it('sells the Homeward Button once, only to whoever brought the soup and has built a home, and the Spirit Mount at Ondalo’s, and lets nobody ride where it can’t go', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), notes = new Map<string, Note>();
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, structuredClone(value)); } },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  const gems = () => adventure.bag(you).glow_gem ?? 0, buy = () => { steed.ask!(adventure, you, { buy: true }); }, rides = (x: number, z: number) => { steed.ask!(adventure, you, { x, z, way: 0 }); };
  adventure.joined(you); beginStage(adventure, you, 'stump-spirit', run); adventure.moveTo(you, SPIRIT_AT.x + 8.6, SPIRIT_AT.z - 0.3); run(100);
  const had = gems(), begins = { x: you.x, z: you.z };
  rides(you.x + 1, you.z); buy(); run(400); expect(you.x).toBeCloseTo(begins.x); expect(gems()).toBe(had);
  stumpSpirit.ask!(adventure, you, { gives: true }); buy(); expect(gems()).toBe(had);
  adventure.moveTo(you, SPIRIT_AT.x + 2, SPIRIT_AT.z + 1.6); stumpSpirit.ask!(adventure, you, { gives: true });
  stumpSpirit.ask!(adventure, you, { told: true }); expect([...notes].find(([key]) => key.startsWith('waystones:'))?.[1]).toMatchObject({ bought: ['birches'] });
  const button = () => { trader.ask!(adventure, you, { trade: 'homeward_button', has: 0 }); };
  button(); buy(); expect(gems()).toBe(had);
  // A room with a floor, walls and a door, far away from here.
  const place = placeForRoom(adventure.land, { x: you.x + 12, z: you.z + 12 })!;
  for (const { kind, x, z, turn } of piecesOf(place).slice(0, -1)) adventure.add(kind, x, z, { turn, by: adventure.key(you) });
  run(2500); button(); expect(gems()).toBe(had);
  const last = piecesOf(place).at(-1)!; adventure.add(last.kind, last.x, last.z, { turn: last.turn, by: adventure.key(you) });
  run(2500); button(); button(); expect(gems()).toBe(had - WARES.homeward_button[0].glow_gem); expect(adventure.bag(you).homeward_button).toBe(1);
  const beach = traderSpot(adventure.land.map)!; adventure.moveTo(you, beach.x + 2, beach.z); buy(); expect(adventure.bag(you).spirit_whistle).toBeUndefined();
  adventure.remember(`canoe:rode:${adventure.key(you)}`, true); buy(); buy(); expect(gems()).toBe(had - WARES.homeward_button[0].glow_gem - STEED_PRICE.glow_gem);
  adventure.moveTo(you, begins.x, begins.z);
  rides(begins.x + 2.4, begins.z); run(500); expect(you.x).toBeCloseTo(begins.x + 2.4, 1);
  // Far ahead, and into the stump.
  rides(begins.x + 60, begins.z); run(400); expect(you.x).toBeCloseTo(begins.x + 2.4, 1);
  adventure.moveTo(you, SPIRIT_AT.x + 2, SPIRIT_AT.z + 1.6); rides(SPIRIT_AT.x, SPIRIT_AT.z); run(400); expect(Math.hypot(you.x - SPIRIT_AT.x, you.z - SPIRIT_AT.z)).toBeGreaterThan(1.7);
});
