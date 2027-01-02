// The story with friends, from the Seamantis to the end of the alpha: each of them gets what the next part needs, also whoever left in the middle of a fight, only helped, or came later.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { madeFirst } from '../src/rules/features/levels';
import { inWest, westBy } from '../src/rules/moved';
import { STEP_MS } from '../src/rules/config';
import { fromCave, signOf } from '../src/rules/cave';
import { FEATURES } from '../src/rules/features';
import { oldPuzzles, thingOfOld } from '../src/rules/features/cave-doors';
import { changeStones } from '../src/rules/features/own-puzzles';
import { besideRiver, isForRiver } from '../src/rules/features/canoe';
import { bossesOf, type BossKind } from '../src/rules/features/bosses';
import { hasWon } from '../src/rules/features/ending';
import { isOnOwn, ownStep, ownStepNote } from '../src/rules/features/guide-steps';
import { densOf, impsIn, zap } from '../src/rules/features/combat';
import { marketStage } from '../src/rules/features/market';
import { menderStage } from '../src/rules/features/mender';
import { FAVOR, MENDER_AT, statueSpot, YARN_AT } from '../src/rules/mender';
import { isMistCleared } from '../src/rules/features/mist';
import { hitToad, toadOf } from '../src/rules/features/toad';
import { BEFORE_GATE, GATE, MENDED, mendStage } from '../src/rules/features/mending';
import { traderSpot } from '../src/rules/features/trader';
import { allFences, holds } from '../src/rules/features/puzzle-board';
import { gardensOf } from '../src/rules/features/puzzle-places';
import type { Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { ARRIVES, DOOR, fromMarket, mendedMarket } from '../src/rules/market';
import { mountainOf } from '../src/rules/mountain';
import type { ServerMessage } from '../src/rules/protocol';
import type { Player } from '../src/rules/world';
import { PULL } from '../src/rules/pulling';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { BEACH_GATE, INSIDE_GATE, onTraderBeach, OUTSIDE_GATE } from '../src/rules/trader-beach';
import { WildSave } from '../src/server/wild-save';

const map = LANDS[WORLDS.divided](), gardens = gardensOf(map, true);
const answer = (id: string) => { const { board } = gardens.find(g => g.id === id)!; return [...allFences(board)].find(f => holds(board, f))!; };

function world() {
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  let now = 1e12, seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, talks = new Set<() => void>();
  const room = new Room(map, new Save(db), () => now, new WildSave(db, WORLDS.divided), { save: new AdventureSave(db), testing: true, gear: true, intro: true, random }), adventure = room['adventure']!;
  const wait = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; room.step(); if (now % 10_000 < STEP_MS) for (const say of talks) say(); } };
  const join = (name: string) => {
    const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} }), send = (message: object) => line.message(JSON.stringify(message));
    send({ t: 'hello', name });
    const talk = () => send({ t: 'face', face: 0 }), me = [...adventure.players.values()].find((p: Player) => p.name === name)!;
    talks.add(talk);
    return {
      me, heard, leave() { talks.delete(talk); line.closed(); },
      bag: () => adventure.bag(me),
      ask: (feature: string, ask: object) => send({ t: 'ask', feature, ask }),
      /** And waits as long as pulling a plant takes. */
      use(id: number) { send({ t: 'use', id }); wait(PULL.takes + 500); },
      put: (item: string, x: number, z: number) => send({ t: 'useItem', item, x, z }),
      go: ({ x, z }: { x: number; z: number }, dx = 0, dz = 0) => adventure.moveTo(me, x + dx, z + dz),
      make(recipe: 'thorn_sword' | 'leather_boots') { madeFirst(adventure, me, recipe); this.give({ [recipe]: 1 }); },
      give(items: Items) { adventure.give(me, items); wait(600); },
      /** From its sign to the crystal in its cave. */
      solve(id: string) {
        const old = oldPuzzles(adventure).find(o => o.id === id)!, sign = signOf(old), room = fromCave(old, 0, 0.9);
        adventure.moveTo(me, sign.x + 1, sign.z); this.ask('puzzle', { wake: id }); wait(3000);
        if (old.stones) changeStones(adventure, me, thingOfOld(adventure, old)!, { solved: true }); else this.ask('puzzle', { garden: id, fence: answer(id), done: true });
        wait(13_000);
        adventure.moveTo(me, room.x, room.z); FEATURES.cave.ask!(adventure, me, { read: true }); wait(5000);
      },
      learnTrail() { for (const id of ['dawn', 'pen', 'glen']) this.solve(id); this.make('thorn_sword'); this.make('leather_boots'); },
    };
  };
  const boss = (kind: BossKind) => bossesOf(adventure).find(b => b.kind === kind)!;
  const hurt = (kind: BossKind, by: Player, damage: number) => { boss(kind)['hitBy'].add(by.id); boss(kind)['suffer'](by.id, damage, 0, false); };
  const beat = (kind: BossKind, by: Player) => { for (let i = 0; i < 2000 && boss(kind).act !== 'beaten'; i++) { hurt(kind, by, 50); wait(50); } wait(8000); };
  const beatToad = (by: Player) => { for (let i = 0; i < 2000 && toadOf(adventure)!.act !== 'beaten'; i++) { hitToad(adventure, by, 80, 0); wait(50); } };
  return { adventure, wait, join, boss, hurt, beat, beatToad };
}
type Friend = ReturnType<ReturnType<typeof world>['join']>;

it('brings every friend from the Seamantis to the ending', () => {
  const w = world(), { adventure, wait } = w, ada = w.join('Ada'), cat = w.join('Cat');
  let ben = w.join('Ben');
  const all = () => [ada, ben, cat], far = { x: map.spawn.x, z: map.spawn.z }, has = (friends: Friend[], item: keyof Items) => friends.map(f => f.bag()[item] ?? 0);

  // The Seamantis: Ben loses the connection in the middle of the fight, and Ada and Cat finish it.
  for (const friend of all()) { friend.learnTrail(); friend.go(far); }
  all().forEach((friend, i) => friend.go(map.mantis!, 3 + i, 2)); wait(4000);
  expect(w.boss('seamantis').act).not.toBe('home');
  w.hurt('seamantis', ben.me, 20); ben.leave(); wait(500); w.beat('seamantis', ada.me);
  ben = w.join('Ben'); wait(1000);
  expect(has(all(), 'needle')).toEqual([1, 1, 1]);
  expect(all().map(f => isOnOwn(adventure, f.me))).toEqual([false, false, false]);

  // The stacked stones: each of them gets a Waking Coal for solving their own, and not before.
  for (const f of all()) f.go(far);
  adventure.remember('guide:step', 'done'); for (const f of all()) adventure.remember(`guide:step:${f.me.name.toLowerCase()}`, 'done');
  wait(1000);
  ada.solve('cairns1');
  expect(has(all(), 'waking_coal')).toEqual([1, 0, 0]);
  // Each browser hears of the stones as they are for its own player.
  const stones = (f: Friend) => f.heard.flatMap(m => (m.t === 'thing' && m.thing.kind === 'cairns' && m.thing.state.place === 'cairns1' ? [m.thing.state.solved] : [])).at(-1) === true;
  expect([stones(ada), stones(ben)]).toEqual([true, false]);
  ben.solve('cairns1'); cat.solve('cairns1');
  expect(has(all(), 'waking_coal')).toEqual([1, 1, 1]);

  // The Wartlock: Ben loses the connection again, and Cat only stands by to help the others.
  const lair = map.boss!;
  all().forEach((f, i) => f.go(lair, i - 1, 5)); wait(4000);
  hitToad(adventure, ben.me, 20, 0); ben.leave(); wait(500); w.beatToad(ada.me); wait(8000);
  ben = w.join('Ben'); wait(1000);
  expect(all().map(f => hasWon(adventure, f.me))).toEqual([true, true, true]);
  expect([has(all(), 'ember'), has(all(), 'blue_pendant')]).toEqual([[1, 1, 1], [1, 1, 1]]);
  for (const f of all()) f.ask('outfits', { choose: 'moonmoth' });

  // The old cave has a canoe for each who solves its puzzle.
  for (const f of all()) f.solve('more-2');
  expect(has(all(), 'canoe')).toEqual([1, 1, 1]);
  // All ride at once, each in their own.
  const river = besideRiver(map), ride = (friends: Friend[]) => {
    for (const f of friends) { f.go(river); f.put('canoe', river.x, river.z); const boat = adventure.thingsOf('canoe').find(t => t.state.afloat && !t.state.ridden)!; f.use(boat.id); wait(3000); }
    wait(45_000);
  };
  ride(all());
  const trader = traderSpot(map)!;
  for (const f of all()) { expect(isForRiver(adventure, f.me)).toBe(false); expect(Math.hypot(f.me.x - trader.x, f.me.z - trader.z)).toBeLessThan(12); }
  expect(adventure.thingsOf('canoe')).toHaveLength(3);

  // Ondalo's gift is for each of them, and one piece opens the door for all.
  for (const f of all()) { f.go(trader, 1.5, 0); f.ask('market', { gift: true }); }
  expect(has(all(), 'moon_piece')).toEqual([1, 1, 1]);
  const door = fromMarket(DOOR.r, DOOR.u + 1.3, westBy(map)), inside = fromMarket(ARRIVES.r, ARRIVES.u, westBy(map));
  ada.go(door); ada.ask('market', { place: true });
  for (const f of all()) f.go(inside); wait(500);
  expect(all().map(f => marketStage(adventure, f.me))).toEqual(['seen', 'seen', 'seen']);

  // Dan comes only now. The others are far ahead, and he still goes the whole way.
  const dan = w.join('Dan'); wait(500);
  expect([ownStep(adventure, dan.me), isOnOwn(adventure, dan.me)]).toEqual(['puzzle', true]);
  dan.learnTrail(); wait(5 * 60_000); dan.go(map.mantis!, 3, 2); wait(4000);
  w.beat('seamantis', dan.me); dan.go(far); wait(1000);
  expect([isOnOwn(adventure, dan.me), ...has([dan], 'needle'), ...has([dan], 'waking_coal')]).toEqual([false, 1, 0]);
  dan.solve('cairns1');
  expect(has([dan], 'waking_coal')).toEqual([1]);

  // Wim shows Ada and Ben the broken statue, and the Mender gives Ada her light for what she gathers.
  for (const f of [ada, ben]) { f.ask('market', { remembered: true }); f.go(statueSpot(map), 2, 1); f.ask('mender', { statue: true }); }
  ada.go(MENDER_AT, 2.5, 2); ada.ask('mender', { met: true }); adventure.give(ada.me, FAVOR);
  YARN_AT.forEach((at, yarn) => { ada.go(at); ada.ask('mender', { yarn }); });
  ada.go(MENDER_AT, 2.5, 2); ada.ask('mender', { gives: true });
  expect([ada, ben, cat].map(f => menderStage(adventure, f.me))).toEqual(['done', 'sent', null]);
  // One light clears the mist for everyone.
  const hills = mountainOf(map), { beforeVeil } = hills;
  let deep = beforeVeil;
  for (let i = 0; i < 4000 && hills.veilAt(deep.x, deep.z) < 0.5; i++) { const r = i * 0.01, x = beforeVeil.x + Math.sin(i * 2.4) * r, z = beforeVeil.z + Math.cos(i * 2.4) * r; if (adventure.land.isFree(x, z)) deep = { x, z }; }
  ada.go(deep); wait(500);
  expect(isMistCleared(adventure)).toBe(true);
  // Ben needs no light any more, so she asks him for nothing.
  ben.go(MENDER_AT, 2.5, 2); ben.ask('mender', { met: true });
  expect(menderStage(adventure, ben.me)).toBe('done');
  ben.solve('mole-1'); wait(1000);
  expect(has([...all(), dan], 'sky_bell')).toEqual([0, 1, 0, 0]);

  // The Tollstorm falls to all four. Dan only helps, and isn't called back to the market, because he has never been there.
  dan.go(map.ram!, 2, 4); all().forEach((f, i) => f.go(map.ram!, i - 1, 4)); wait(4000);
  // All of them hit it, because it may send one of them home before it falls.
  for (const f of [ben, cat, dan]) w.hurt('bellwether', f.me, 20);
  w.beat('bellwether', ada.me);
  expect(has([...all(), dan], 'storm_pearl')).toEqual([1, 1, 1, 1]);
  const stages = (...friends: Friend[]) => friends.map(f => mendStage(adventure, f.me));
  expect(stages(...all(), dan)).toEqual(['ready', 'ready', 'ready', null]);

  // Dan is with them as Ada comes to the round gate and half of the city rebuilds itself, and Cat comes later.
  ben.go(inWest(map, GATE), 0, 9); dan.go(inWest(map, GATE), 6, 9); cat.go(far); wait(300);
  expect(adventure.thingsOf('old_city')).toHaveLength(0);
  ada.go(inWest(map, BEFORE_GATE)); wait(300);
  const [city] = adventure.thingsOf('old_city');
  expect([city?.state.done, ...stages(ada, dan)]).toEqual([false, 'ready', null]);
  // Somebody stands where a wall comes, and is moved out of it.
  const { land } = adventure, rebuilt = mendedMarket(westBy(map)), wall = Array.from({ length: 3000 }, (_, i) => fromMarket(Math.sin(i * 2.4) * i * 0.01, Math.cos(i * 2.4) * i * 0.01, westBy(map))).find(p => land.isFree(p.x, p.z) && rebuilt.room(p.x, p.z) < 0.05)!;
  dan.go(wall); wait(MENDED + 500);
  expect([city?.state.done, ...stages(ada, ben, dan, cat)]).toEqual([true, 'done', 'done', 'done', 'ready']);
  for (const f of [ada, ben, dan]) expect(land.isFree(f.me.x, f.me.z)).toBe(true);
  cat.go(inWest(map, BEFORE_GATE)); wait(500);
  expect(stages(cat)).toEqual(['done']);
  // From the way in people still get to the gate.
  const seen = new Set<string>(), todo = [fromMarket(ARRIVES.r, ARRIVES.u, westBy(map))].map(p => [Math.round(p.x * 4), Math.round(p.z * 4)] as const);
  for (let at = todo.pop(); at; at = todo.pop()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = at[0] + a, z = at[1] + b, key = `${x} ${z}`; if (!seen.has(key) && land.inMarket(x / 4, z / 4) && land.isFree(x / 4, z / 4)) { seen.add(key); todo.push([x, z]); } }
  expect(seen.has(`${Math.round(inWest(map, BEFORE_GATE).x * 4)} ${Math.round(inWest(map, BEFORE_GATE).z * 4)}`)).toBe(true);
}, 240_000);

it('keeps the missions before the Seamantis for each friend, whatever the others used up', () => {
  const w = world(), { adventure, wait } = w, [x, z] = map.places!.firstImps, ada = w.join('Ada'), ben = w.join('Ben'), cat = w.join('Cat');
  const imps = () => [...impsIn(adventure).values()].filter(i => i.kind === 'imp' && i.state !== 'dead' && Math.hypot(i.x - x, i.z - z) < 26);
  const beat = (...by: Player[]) => { for (const imp of imps()) for (const p of by) zap(adventure, p, imp, 0, { damage: p === by.at(-1) ? 500 : 1, stagger: 0, push: 0 }); wait(500); };
  const step = (f: Friend, to: string) => adventure.remember(ownStepNote(f.me.name.toLowerCase()), to), tufts = (f: Friend) => f.bag().thistle_tuft ?? 0;
  densOf(adventure);
  for (const f of [ada, ben]) { for (const id of ['dawn', 'pen', 'glen']) f.solve(id); f.make('thorn_sword'); adventure.take(f.me, { thistle_tuft: tufts(f) }); step(f, 'imps'); wait(500); }
  expect([ada, ben, cat].map(f => ownStep(adventure, f.me))).toEqual(['imps', 'imps', 'puzzle']);

  // Ada beats all of them alone, and Ben stands right there with nothing.
  ada.go({ x, z }, 14); ben.go({ x, z }, 15); wait(3000);
  expect(imps()).toHaveLength(2);
  beat(ada.me);
  expect([tufts(ada), tufts(ben), imps().length]).toEqual([2, 0, 0]);
  expect([ownStep(adventure, ada.me), ownStep(adventure, ben.me)]).toEqual(['boots', 'imps']);
  // Others come for him soon, from some way off, and walk to where they live. Every time, wherever he waits.
  for (let i = 0; i < 6; i++) {
    adventure.take(ben.me, { thistle_tuft: tufts(ben) }); step(ben, 'imps');
    ada.go({ x, z }, -1); ben.go({ x, z }, (i % 3) * 2, 1);
    let came: ReturnType<typeof imps> = [];
    for (let t = 0; t < 40_000 && !came.length; t += STEP_MS) { wait(STEP_MS); came = imps(); }
    expect(came).toHaveLength(2);
    for (const imp of came) expect(Math.hypot(imp.x - ben.me.x, imp.z - ben.me.z)).toBeGreaterThan(8);
    // Out of their sight, so that they only walk home.
    ada.go({ x, z }, 30); ben.go({ x, z }, 30); wait(12_000);
    for (const imp of imps()) expect(Math.hypot(imp.x - x, imp.z - z)).toBeLessThan(6);
    // Both fight now, and both have what they beat.
    const had = tufts(ada); beat(ada.me, ben.me);
    expect([tufts(ada) - had, tufts(ben)]).toEqual([2, 2]);
  }
  expect(ownStep(adventure, ben.me)).toBe('boots');

  // Ada took every reed beside them. Some are back soon for Ben.
  const reeds = () => adventure.thingsOf('pickup').filter(t => t.state.item === 'reed' && Math.hypot(t.x - x, t.z - z) < 8), left = () => reeds().filter(t => !t.state.gone).length;
  expect(left()).toBeGreaterThan(1);
  adventure.take(ben.me, { reed: ben.bag().reed ?? 0 });
  for (const reed of reeds()) { ada.go(reed, 0.6); ada.use(reed.id); wait(100); }
  expect(left()).toBe(0);
  wait(25_000);
  expect(left()).toBeGreaterThan(1);

  // The rock on the way up, too.
  const rocks = adventure.thingsOf('ore_rock').filter(t => t.state.ore === 'stone' && Math.hypot(t.x - 95.4, t.z - 77.4) < 6);
  step(cat, 'rock'); for (const rock of rocks) adventure.change(rock, { gone: true, until: adventure.now + 8 * 60_000 });
  wait(25_000);
  expect(rocks.some(rock => !rock.state.gone)).toBe(true);

  // Nobody needs the imps any more, so they take their time: the next ones come a minute after the last was beaten.
  ben.make('leather_boots'); ada.make('leather_boots'); ada.go({ x, z }, 14); wait(65_000); beat(ada.me); ada.go({ x, z }, 14); wait(30_000);
  expect(imps()).toHaveLength(0);
}, 240_000);

it('lets nobody onto the trader’s beach on foot until somebody opens its gate from there, and nobody is ever shut in or out', () => {
  const isOpen = ({ adventure }: ReturnType<typeof world>) => adventure.thingsOf('beach_gate').every(t => t.state.open === true), out = traderSpot(map)!;
  let w = world(), ada = w.join('Ada'), ben = w.join('Ben');
  // Every quarter tile that can be walked or waded to from beside the trader, while the gate is shut.
  const land = w.adventure.land, walks = (x: number, z: number): boolean => land['canWalk'](x, z), seen = new Set<string>(), next: [number, number][] = [[Math.round(out.x) + 2, Math.round(out.z)]];
  const flood = () => { seen.clear(); const todo = [...next]; for (let at = todo.pop(); at && seen.size < 40_000; at = todo.pop()) for (let a = -0.25; a <= 0.25; a += 0.25) for (let b = -0.25; b <= 0.25; b += 0.25) { const x = at[0] + a, z = at[1] + b, key = `${x} ${z}`; if (!seen.has(key) && walks(x, z)) { seen.add(key); todo.push([x, z]); } } return [...seen].map(k => k.split(' ').map(Number) as [number, number]); };
  expect(flood().filter(([x, z]) => !onTraderBeach(x, z, map))).toEqual([]); expect(seen.size).toBeGreaterThan(1000);

  // From the forest it only rattles, and a dash doesn't help.
  ada.go(inWest(map, OUTSIDE_GATE)); ada.ask('beachGate', { push: true }); w.wait(500);
  expect(isOpen(w)).toBe(false);
  const body = { ...inWest(map, OUTSIDE_GATE), facing: 0 }; for (let i = 0; i < 200; i++) land.stride(body, { dx: -1, dz: 0.3 * Math.sin(i), dash: 1 + i % 5 }); expect(body.x).toBeGreaterThan(inWest(map, BEACH_GATE).x);
  // From the beach it opens, for the friend outside too.
  ben.go(inWest(map, INSIDE_GATE)); w.wait(300); expect(isOpen(w)).toBe(false);
  ben.ask('beachGate', { push: true }); w.wait(300); expect(isOpen(w)).toBe(true);
  expect(flood().some(([x]) => x > inWest(map, BEACH_GATE).x + 10)).toBe(true);

  // Whoever leaves in another way finds it open.
  w = world(); ada = w.join('Ada'); ada.go(out, 2); w.wait(300); expect(isOpen(w)).toBe(false);
  ada.go(map.spawn); w.wait(300); expect(isOpen(w)).toBe(true);
}, 60_000);

it('brings a beaten boss back for a friend who waits right where it lives, and says when', () => {
  const w = world(), { adventure, wait } = w, ada = w.join('Ada'), ben = w.join('Ben'), told = () => ben.heard.filter(m => JSON.stringify(m).includes('It comes back in')).length;
  for (const f of [ada, ben]) f.learnTrail();
  ada.go(map.mantis!, 3, 2); w.hurt('seamantis', ada.me, 1); w.beat('seamantis', ada.me); ada.go(map.spawn); wait(1000);
  ben.go(map.mantis!, 0.5); wait(5000);
  expect([bossesOf(adventure).some(b => b.kind === 'seamantis'), told()]).toEqual([false, 1]);
  const isBack = () => bossesOf(adventure).some(b => b.kind === 'seamantis');
  for (let t = 0; t < 5 * 60_000 + 10_000 && !isBack(); t += 100) wait(100);
  expect([isBack(), told()]).toEqual([true, 1]);
  // She is there only for Ben, because Ada has beaten her.
  const sees = (f: Friend) => f.heard.slice(-40).some(m => JSON.stringify(m).includes('"act":"home"') && JSON.stringify(m).includes('"kind":"seamantis"'));
  expect([sees(ada), sees(ben)]).toEqual([false, true]);
  // It isn't on top of him. Looked at right away, because a moment later she may pull him to her.
  wait(100);
  expect(Math.hypot(ben.me.x - map.mantis!.x, ben.me.z - map.mantis!.z)).toBeGreaterThan(1);

  adventure.remember('guide:step', 'done'); for (const f of [ada, ben]) { adventure.remember(ownStepNote(f.me.name.toLowerCase()), 'done'); f.go(map.spawn); f.give({ waking_coal: 1 }); }
  ada.go(map.boss!, 0, 5); wait(4000); w.beatToad(ada.me); wait(6000); ada.go(map.spawn);
  ben.go(map.boss!, 0.5); wait(5000);
  expect([toadOf(adventure), told()]).toEqual([null, 2]);
  wait(5 * 60_000 + 10_000);
  expect(toadOf(adventure)).toBeTruthy();
}, 240_000);
