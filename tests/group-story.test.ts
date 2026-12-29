// The story with friends, from the Seamantis to the end of the alpha: each of them gets what the next part needs, also whoever left in the middle of a fight, only helped, or came later.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { fromCave, signOf } from '../src/rules/cave';
import { FEATURES } from '../src/rules/features';
import { oldPuzzles, thingOfOld } from '../src/rules/features/cave-doors';
import { besideRiver, isForRiver } from '../src/rules/features/canoe';
import { bossesOf, type BossKind } from '../src/rules/features/bosses';
import { hasWon } from '../src/rules/features/ending';
import { isOnOwn, ownStep } from '../src/rules/features/guide-steps';
import { marketStage } from '../src/rules/features/market';
import { isMistCleared } from '../src/rules/features/mist';
import { hitToad, toadOf } from '../src/rules/features/toad';
import { towerStage } from '../src/rules/features/tower';
import { traderSpot } from '../src/rules/features/trader';
import { allFences, holds } from '../src/rules/features/puzzle-board';
import { gardensOf } from '../src/rules/features/puzzle-places';
import type { Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { ARRIVES, DOOR, fromMarket, LIGHT_AT, towerSpot } from '../src/rules/market';
import { mountainOf } from '../src/rules/mountain';
import type { ServerMessage } from '../src/rules/protocol';
import type { Player } from '../src/rules/world';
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
      use: (id: number) => send({ t: 'use', id }),
      put: (item: string, x: number, z: number) => send({ t: 'useItem', item, x, z }),
      go: ({ x, z }: { x: number; z: number }, dx = 0, dz = 0) => adventure.moveTo(me, x + dx, z + dz),
      give(items: Items) { adventure.give(me, items); wait(600); },
      /** From its sign to the crystal in its cave, which somebody else may open. */
      solve(id: string, opens?: Player) {
        const old = oldPuzzles(adventure).find(o => o.id === id)!, sign = signOf(old), room = fromCave(old, 0, 0.9);
        adventure.moveTo(me, sign.x + 1, sign.z); this.ask('puzzle', { wake: id }); wait(3000);
        if (old.stones) adventure.change(thingOfOld(adventure, old)!, { solved: true }); else this.ask('puzzle', { garden: id, fence: answer(id), done: true });
        wait(13_000);
        const who = opens ?? me; adventure.moveTo(who, room.x, room.z); FEATURES.cave.ask!(adventure, who, { read: true }); wait(5000);
      },
      learnTrail() { for (const id of ['dawn', 'pen', 'glen']) this.solve(id); this.give({ thorn_sword: 1 }); this.give({ leather_boots: 1 }); },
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

  // The stacked stones, which one of them solves: each gets a Waking Coal.
  for (const f of all()) f.go(far);
  adventure.remember('guide:step', 'done'); for (const f of all()) adventure.remember(`guide:step:${f.me.name.toLowerCase()}`, 'done');
  wait(1000);
  ada.solve('cairns1');
  expect(has(all(), 'waking_coal')).toEqual([1, 1, 1]);

  // The Wartlock: Ben loses the connection again, and Cat only stands by to help the others.
  const lair = map.boss!;
  all().forEach((f, i) => f.go(lair, i - 1, 5)); wait(4000);
  hitToad(adventure, ben.me, 20, 0); ben.leave(); wait(500); w.beatToad(ada.me); wait(8000);
  ben = w.join('Ben'); wait(1000);
  expect(all().map(f => hasWon(adventure, f.me))).toEqual([true, true, true]);
  expect([has(all(), 'ember'), has(all(), 'blue_pendant')]).toEqual([[1, 1, 1], [1, 1, 1]]);
  for (const f of all()) f.ask('outfits', { choose: 'moonmoth' });

  // The old cave: one solves it, another opens it, and all get a canoe.
  ben.solve('more-2', cat.me);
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
  const door = fromMarket(DOOR.r, DOOR.u + 1.3), inside = fromMarket(ARRIVES.r, ARRIVES.u);
  ada.go(door); ada.ask('market', { place: true });
  for (const f of all()) f.go(inside); wait(500);
  expect(all().map(f => marketStage(adventure, f.me))).toEqual(['seen', 'seen', 'seen']);

  // Dan comes only now. The others are far ahead, and he still goes the whole way.
  const dan = w.join('Dan'); wait(500);
  expect([ownStep(adventure, dan.me), isOnOwn(adventure, dan.me)]).toEqual(['puzzle', true]);
  dan.learnTrail(); wait(5 * 60_000); dan.go(map.mantis!, 3, 2); wait(4000);
  w.beat('seamantis', dan.me); dan.go(far); wait(1000);
  expect([isOnOwn(adventure, dan.me), ...has([dan], 'needle'), ...has([dan], 'waking_coal')]).toEqual([false, 1, 1]);

  // One light clears the mist for everyone.
  ada.go(LIGHT_AT); ada.ask('mist', { take: true });
  const hills = mountainOf(map), { beforeVeil } = hills;
  let deep = beforeVeil;
  for (let i = 0; i < 4000 && hills.veilAt(deep.x, deep.z) < 0.5; i++) { const r = i * 0.01, x = beforeVeil.x + Math.sin(i * 2.4) * r, z = beforeVeil.z + Math.cos(i * 2.4) * r; if (adventure.land.isFree(x, z)) deep = { x, z }; }
  ada.go(deep); wait(500);
  expect(isMistCleared(adventure)).toBe(true);
  ben.solve('mole-1'); wait(1000);
  expect(has([...all(), dan], 'sky_bell')).toEqual([1, 1, 1, 1]);

  // The Tollstorm falls to the first three.
  dan.go(far); all().forEach((f, i) => f.go(map.ram!, i - 1, 4)); wait(4000);
  w.beat('bellwether', ada.me);
  expect(has([...all(), dan], 'storm_pearl')).toEqual([1, 1, 1, 0]);
  expect(all().map(f => towerStage(adventure, f.me))).toEqual(['ready', 'ready', 'ready']);

  // Dan is with them as Ada lights the tower, and Cat comes later.
  const at = towerSpot();
  ada.go(at, 2.5, 0); ben.go(at, 0, 4); dan.go(at, 3, 3); cat.go(far); wait(200);
  ada.ask('tower', { light: true }); wait(500);
  expect([ada, ben, dan, cat].map(f => towerStage(adventure, f.me))).toEqual(['lit', 'lit', 'lit', 'ready']);
  cat.go(at, 3, 1); wait(500);
  expect(towerStage(adventure, cat.me)).toBe('lit');
}, 240_000);

it('lets nobody onto the trader’s beach on foot until somebody opens its gate from there, and nobody is ever shut in or out', () => {
  const isOpen = ({ adventure }: ReturnType<typeof world>) => adventure.thingsOf('beach_gate').every(t => t.state.open === true), out = traderSpot(map)!;
  let w = world(), ada = w.join('Ada'), ben = w.join('Ben');
  // Every quarter tile that can be walked or waded to from beside the trader, while the gate is shut.
  const land = w.adventure.land, walks = (x: number, z: number): boolean => land['canWalk'](x, z), seen = new Set<string>(), next: [number, number][] = [[Math.round(out.x) + 2, Math.round(out.z)]];
  const flood = () => { seen.clear(); const todo = [...next]; for (let at = todo.pop(); at && seen.size < 40_000; at = todo.pop()) for (let a = -0.25; a <= 0.25; a += 0.25) for (let b = -0.25; b <= 0.25; b += 0.25) { const x = at[0] + a, z = at[1] + b, key = `${x} ${z}`; if (!seen.has(key) && walks(x, z)) { seen.add(key); todo.push([x, z]); } } return [...seen].map(k => k.split(' ').map(Number) as [number, number]); };
  expect(flood().filter(([x, z]) => !onTraderBeach(x, z))).toEqual([]); expect(seen.size).toBeGreaterThan(1000);

  // From the forest it only rattles, and a dash doesn't help.
  ada.go(OUTSIDE_GATE); ada.ask('beachGate', { push: true }); w.wait(500);
  expect(isOpen(w)).toBe(false);
  const body = { ...OUTSIDE_GATE, facing: 0 }; for (let i = 0; i < 200; i++) land.stride(body, { dx: -1, dz: 0.3 * Math.sin(i), dash: 1 + i % 5 }); expect(body.x).toBeGreaterThan(BEACH_GATE.x);
  // From the beach it opens, for the friend outside too.
  ben.go(INSIDE_GATE); w.wait(300); expect(isOpen(w)).toBe(false);
  ben.ask('beachGate', { push: true }); w.wait(300); expect(isOpen(w)).toBe(true);
  expect(flood().some(([x]) => x > BEACH_GATE.x + 10)).toBe(true);

  // Whoever leaves in another way finds it open.
  w = world(); ada = w.join('Ada'); ada.go(out, 2); w.wait(300); expect(isOpen(w)).toBe(false);
  ada.go(map.spawn); w.wait(300); expect(isOpen(w)).toBe(true);
}, 60_000);
