// The attack on the lantern: lighting it, three waves, losing, trying again and winning.
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { DEFENDED, WAVES, type WaveNews } from '../src/rules/features/waves';
import { Paths } from '../src/rules/features/waves-paths';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ClientMessage, ServerMessage } from '../src/rules/protocol';
import type { Thing } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

let sqlite: DatabaseSync, now: number, room: Room, roll: number;
const db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
const start = () => {
  const wild = new WildSave(db, WORLDS.prototype);
  room = new Room(LANDS[wild.land](), new Save(db), () => now, wild, { save: new AdventureSave(db), testing: true, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647 });
};
beforeEach(() => { sqlite = new DatabaseSync(':memory:'); now = 1e12; roll = 7; start(); });

const steps = (count: number, each = () => {}) => { for (let i = 0; i < count; i++) { now += STEP_MS; room.step(); each(); } };
function join(name: string) {
  const heard: ServerMessage[] = [], news: WaveNews[] = [];
  const line = room.connect({ send: text => { const m = JSON.parse(text) as ServerMessage; heard.push(m); if (m.t === 'news' && m.feature === 'waves') news.push(m.news as unknown as WaveNews); }, close: () => {} });
  const say = (message: ClientMessage) => line.message(JSON.stringify(message));
  say({ t: 'hello', name });
  const welcome = heard.find(m => m.t === 'welcome')!, me = welcome.players.at(-1)!, at = { x: me.x, z: me.z };
  let seq = 0;
  const lately = <T extends WaveNews['t']>(t: T) => news.findLast(n => n.t === t) as Extract<WaveNews, { t: T }> | undefined;
  /** Goes to the nearest imp and swings, like someone who isn't very quick. */
  const fight = (beat: number) => {
    const tick = heard.findLast(m => m.t === 'tick' && m.moved.some(([id]) => id === me.id));
    if (tick?.t === 'tick') { const [, x, z] = tick.moved.find(([id]) => id === me.id)!; Object.assign(at, { x, z }); }
    const far = ([, x, z]: [number, number, number, ...number[]]) => Math.hypot(x - at.x, z - at.z);
    const goal = [...(news.at(-1)?.t === 'over' ? [] : lately('imps')?.imps ?? [])].sort((a, b) => far(a) - far(b))[0];
    if (!goal) return;
    const gap = far(goal) || 1, dx = (goal[1] - at.x) / gap, dz = (goal[2] - at.z) / gap;
    if (gap > 1.2) say({ t: 'walk', seq: ++seq, moves: [{ dx, dz }] });
    else if (beat % 12 === 0) say({ t: 'ask', feature: 'waves', ask: { swing: Math.atan2(dx, dz) } });
  };
  return { heard, news, say, lately, fight, at, test: (ask: Record<string, unknown>) => say({ t: 'ask', feature: 'testing', ask }), hangUp: () => line.closed() };
}
type Guest = ReturnType<typeof join>;
const things = (guest: Guest) => guest.heard.filter(m => m.t === 'thing').map(m => m.thing);
function light(guest: Guest): Thing {
  guest.test({ put: 'ember_lantern' });
  const lantern = things(guest).findLast(t => t.kind === 'ember_lantern')!;
  guest.say({ t: 'use', id: lantern.id });
  return lantern;
}
const stateOf = (guest: Guest, id: number) => things(guest).findLast(t => t.id === id)!.state;

describe('the attack on the lantern', () => {
  it('goes out when nobody helps, tells everyone, and can be lit again', () => {
    const ada = join('Ada'), ben = join('Ben'), lantern = light(ada);
    expect(ben.lately('attack')).toMatchObject({ wave: 1, waves: 3, left: 3, seconds: 5 });
    expect(stateOf(ben, lantern.id)).toMatchObject({ lit: true, safe: false });
    steps(102);
    expect(ben.lately('imps')!.imps).toHaveLength(WAVES[0]);
    const before = now;
    while (!ben.lately('over') && now - before < 120_000) steps(1);
    expect(ben.lately('over')).toEqual({ t: 'over', won: false });
    expect((now - before) / 1000).toBeGreaterThan(10);
    expect(stateOf(ben, lantern.id).lit).toBe(false);
    ben.say({ t: 'use', id: lantern.id });
    expect(ada.lately('attack')).toMatchObject({ wave: 1, light: 20, seconds: 5 });
  });

  it('is won by a pair that beats all three waves, is remembered once, and the lantern stays lit', () => {
    const ada = join('Ada'), ben = join('Ben'), lantern = light(ada);
    let beat = 0;
    for (; beat < 20 * 240 && !ada.lately('over'); beat++) { ada.fight(beat); ben.fight(beat + 5); steps(1); }
    expect(ada.lately('over')).toEqual({ t: 'over', won: true });
    expect([...new Set(ada.news.filter(n => n.t === 'attack').map(n => n.wave))]).toEqual([1, 2, 3]);
    expect(ada.news.filter(n => n.t === 'hit' && n.down)).toHaveLength(12);
    const note = new AdventureSave(db).load().notes.find(([key]) => key === DEFENDED);
    expect(note![1]).toEqual({ x: expect.any(Number), z: expect.any(Number) });
    start();
    const again = join('Ada').heard.find(m => m.t === 'welcome')!.adventure!.things.find(t => t.id === lantern.id)!;
    expect(again.state).toMatchObject({ lit: true, safe: true });
  });

  it('puts the lantern out after a restart, so nobody is stuck in half an attack', () => {
    const ada = join('Ada'), lantern = light(ada);
    steps(200);
    start();
    const back = join('Ada');
    expect(back.heard.find(m => m.t === 'welcome')!.adventure!.things.find(t => t.id === lantern.id)!.state.lit).toBe(false);
    expect(back.news).toEqual([]);
    back.say({ t: 'use', id: lantern.id });
    expect(back.lately('attack')).toMatchObject({ wave: 1 });
  });

  it('shows someone who joins later how it is going, allows one attack at a time, and ends if the lantern is taken away', () => {
    const ada = join('Ada');
    light(ada); steps(120);
    const ben = join('Ben');
    expect(ben.lately('attack')).toMatchObject({ wave: 1, left: 3, seconds: 0 });
    ben.say({ t: 'walk', seq: 1, moves: Array(6).fill({ dx: -1, dz: 0 }) }); steps(8);
    light(ben);
    expect(ben.heard.filter(m => m.t === 'say').at(-1)!.text).toContain('Another lantern');
    ada.test({ remove: true }); steps(1);
    expect(ben.lately('over')).toEqual({ t: 'over', won: false });
    for (const swing of [null, 'x', undefined, {}]) ada.say({ t: 'ask', feature: 'waves', ask: { swing } });
  });

  it('breaks through walls all around, one at a time, and leaves the rest', () => {
    const ada = join('Ada'), lantern = light(ada), { adventure } = room as unknown as { adventure: import('../src/rules/adventure').Adventure };
    const tx = Math.floor(lantern.x), tz = Math.floor(lantern.z), walls: Thing[] = [];
    for (let z = tz - 3; z <= tz + 3; z++) for (let x = tx - 3; x <= tx + 3; x++)
      if (Math.max(Math.abs(x - tx), Math.abs(z - tz)) === 3) { const spot = adventure.spotFor('wall', x, z); if (spot) walls.push(adventure.add('wall', spot.x, spot.z)); }
    expect(walls.length).toBeGreaterThan(20);
    for (let i = 0; i < 20 * 120 && !ada.lately('over'); i++) steps(1);
    const gone = ada.heard.filter(m => m.t === 'thingGone').length;
    expect(ada.lately('over')).toEqual({ t: 'over', won: false });
    expect(gone).toBeGreaterThanOrEqual(1); expect(gone).toBeLessThanOrEqual(3);
    expect(ada.news.filter(n => n.t === 'thud' && n.broke)).toHaveLength(gone);
  });
});

describe('the way to the lantern', () => {
  const map = { size: 40, scenery: [], spawn: { x: 20, z: 20 }, tiles: Array(1600).fill('grass') };
  const lantern: Thing = { id: 1, kind: 'ember_lantern', x: 20.5, z: 20.5, state: {} };
  const ring = (land: Land, door: boolean) => {
    let id = 2;
    for (let z = 17; z <= 23; z++) for (let x = 17; x <= 23; x++) if (Math.max(Math.abs(x - 20), Math.abs(z - 20)) === 3)
      land.putThing(x === 23 && z === 20 ? { id: 99, kind: 'door', x: 23.5, z: 20.5, state: { open: door } } : { id: id++, kind: 'wall', x: x + 0.5, z: z + 0.5, state: {} });
  };
  /** Follows the way from a spot. Returns what stops it, or null at the lantern. */
  const follow = (land: Land, x: number, z: number) => {
    const paths = new Paths(land, lantern), at = { x, z, facing: 0 };
    for (let i = 0; i < 400; i++) {
      if (Math.hypot(at.x - 20.5, at.z - 20.5) < 1.1) return null;
      const next = paths.next(at), far = Math.hypot(next.x - at.x, next.z - at.z) || 1;
      if (next.breaks && Math.hypot(next.breaks.x - at.x, next.breaks.z - at.z) < 1.05) return next.breaks;
      land.walk(at, { dx: ((next.x - at.x) / far) * 0.5, dz: ((next.z - at.z) / far) * 0.5 });
    }
    return 'lost';
  };
  it('goes through an open door nearby, and through the wall when all is shut', () => {
    const open = new Land(map), shut = new Land(map);
    open.putThing(lantern); shut.putThing(lantern); ring(open, true); ring(shut, false);
    expect(follow(open, 30.5, 22.5)).toBeNull();
    expect(follow(shut, 30.5, 20.5)).toMatchObject({ kind: 'door' });
    expect(follow(shut, 10.5, 20.5)).toMatchObject({ kind: 'wall' });
  });
  it('walks around water and trees, and finds the lantern from everywhere it says it can', () => {
    const land = new Land(LANDS['forest-1']());
    for (const [x, z] of [[64.5, 61.5], [57.5, 60.5], [75.5, 70.5], [84.5, 50.5]] as const) {
      const at = land.nearestFree(x, z), goal: Thing = { id: 1, kind: 'ember_lantern', ...at, state: {} };
      land.putThing(goal);
      const paths = new Paths(land, goal), spots = paths.spots(8.5, 11.5);
      expect(spots.length).toBeGreaterThan(5);
      for (const spot of spots.filter((_, i) => i % 7 === 0)) {
        const body = { ...spot, facing: 0 };
        let left = 1200;
        while (left-- && Math.hypot(body.x - at.x, body.z - at.z) >= 1.1) {
          const next = paths.next(body), far = Math.hypot(next.x - body.x, next.z - body.z) || 1;
          land.walk(body, { dx: ((next.x - body.x) / far) * 0.52, dz: ((next.z - body.z) / far) * 0.52 });
        }
        expect(left, `from ${spot.x}, ${spot.z} to ${at.x}, ${at.z}`).toBeGreaterThan(0);
      }
      land.deleteThing(1);
    }
  });
});
