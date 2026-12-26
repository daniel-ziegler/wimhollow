// Planting gem seeds, waiting, and picking the gem fruit.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { STAGE_MS } from '../src/rules/features/plants';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { tileAt } from '../src/rules/map';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';
import { openStart } from './open-start';

let sqlite: DatabaseSync, now: number, room: Room;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(openStart(LANDS[wild.land]()), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => 0.5 });
};
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; start(); });
const step = (ms = STEP_MS) => { now += ms; room.step(); };

const map = LANDS[WORLDS.prototype](), land = new Land(map);
/** Open grass with room for several plants, away from everything that features add. */
const LAWN = (() => {
  for (let z = 20; z < 45; z += 0.5) for (let x = 40; x < 70; x += 0.5) {
    const around = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + Math.sin(i * 0.785) * 1.6, z + Math.cos(i * 0.785) * 1.6] as const);
    if ([[x, z] as const, ...around].every(([a, b]) => tileAt(map, a, b) === 'grass' && land.isFree(a, b, 0.5))) return { x, z };
  }
  throw new Error('No open grass');
})();

function join(name: string) {
  const heard: ServerMessage[] = [], line = room.connect({ send: text => { heard.push(JSON.parse(text)); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const last = <T extends ServerMessage['t']>(t: T) => heard.findLast(m => m.t === t) as Extract<ServerMessage, { t: T }> | undefined;
  return { say, last, hangUp: () => line.closed(), plants: () => last('welcome')!.adventure!.things.filter(t => t.kind === 'gem_plant'), seeds: (count: number) => { for (let i = 0; i < count; i++) say({ t: 'ask', feature: 'testing', ask: { give: 'gem_seed' } }); } };
}
/** Someone who last stood on the lawn. */
function joinOnLawn(name: string, x = LAWN.x + 0.8, z = LAWN.z) {
  join(name).hangUp();
  db.run('UPDATE players SET x = ?, z = ? WHERE name = ?', x, z, name);
  start();
  return join(name);
}
const plant = (x: number, z: number) => ({ t: 'useItem', item: 'gem_seed', x, z }) as const;

it('a plant is still there after a restart, and grew while nobody played', () => {
  const ada = joinOnLawn('Ada');
  ada.seeds(1);
  ada.say(plant(LAWN.x, LAWN.z));
  now += STAGE_MS * 2 + 10_000;
  start();
  const again = join('Ada');
  step();
  expect(again.last('thing')!.thing).toMatchObject({ kind: 'gem_plant', state: { stage: 2 } });
  // The time that was left over counts too.
  step(STAGE_MS - 10_000);
  expect(again.last('thing')!.thing.state.stage).toBe(3);
  start();
  expect(join('Ada').plants()).toMatchObject([{ x: LAWN.x, z: LAWN.z, state: { stage: 3 } }]);
});

it('a seed stays in the bag when it can’t be planted there', () => {
  const ada = joinOnLawn('Ada'), path = map.tiles.findIndex((t, i) => t === 'path' && i > map.size * 20), [px, pz] = [(path % map.size) + 0.5, Math.floor(path / map.size) + 0.5];
  ada.seeds(3);
  ada.say(plant(LAWN.x, LAWN.z));
  ada.say(plant(LAWN.x + 0.5, LAWN.z));
  expect(ada.last('say')!.text).toContain('too close');
  ada.say(plant(LAWN.x + 30, LAWN.z));
  expect(ada.last('bag')!.bag).toEqual({ gem_seed: 2 });
  ada.say(plant(LAWN.x, LAWN.z + 1.2));
  expect(ada.last('bag')!.bag).toEqual({ gem_seed: 1 });
  const ben = joinOnLawn('Ben', px, pz);
  ben.seeds(1);
  ben.say(plant(px, pz));
  expect(ben.last('say')!.text).toContain('grass');
  expect(ben.last('bag')!.bag).toEqual({ gem_seed: 1 });
});

