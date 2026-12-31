// Nobody misses Ondalo at the end of the river: each person has the goal until their own first talk, and Wim comes for whoever walks off.
import { expect, it, vi } from 'vitest';
import { inWest } from '../src/rules/moved';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { besideRiver } from '../src/rules/features/canoe';
import type { GoalsNews } from '../src/rules/features/goals';
import { isAroundTrader } from '../src/rules/features/meet-trader';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { IN_THE_WAY, OUTSIDE_GATE } from '../src/rules/trader-beach';
import { World, type Player } from '../src/rules/world';

vi.stubGlobal('__TRY__', '?alone');
for (const name of ['window', 'document']) vi.stubGlobal(name, { addEventListener() {}, querySelector: () => null, getElementById: () => null, documentElement: { classList: { toggle() {} } } });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} })); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
const { Companion } = await import('../src/client/companion'), { Game } = await import('../src/client/game'), { goalsLeft, hearGoals } = await import('../src/client/goals'), { hearMarket } = await import('../src/client/market');

const map = LANDS[WORLDS.divided]();
function start() {
  let now = 1e12;
  const keep = () => {}, world = new World(map), heard = new Map<Player, GoalsNews>(), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'goals') heard.set(to!, m.news as unknown as GoalsNews); },
  }, false, true, true);
  const join = (name: string, at: { x: number; z: number }) => { const p = world.join(name, 0, { ...at, facing: 0 }); adventure.joined(p); adventure.remember(`guide:step:${adventure.key(p)}`, 'done'); return p; };
  const isSent = (p: Player) => { FEATURES.goals.step!(adventure); return heard.get(p)?.trader === true; };
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.canoe.step!(adventure); } };
  return { adventure, heard, join, isSent, run, stands: adventure.thingsOf('trader')[0]! };
}

it('sends each person to Ondalo, whichever way they came, until they have its gift themselves', () => {
  const { adventure, join, isSent, run, stands } = start(), river = besideRiver(map), ada = join('Ada', river), ben = join('Ben', river);
  expect([isSent(ada), isSent(ben)]).toEqual([false, false]);
  adventure.give(ada, { canoe: 1 }); adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z });
  adventure.receive(ada, { t: 'use', id: adventure.thingsOf('canoe')[0]!.id }); run(1000);
  expect(isSent(ada)).toBe(false);
  run(40_000);
  expect([isSent(ada), isSent(ben)]).toEqual([true, false]);
  // Ada gets hers. Ben comes by the waystone, and only looks in, because the Wartlock still sleeps for him.
  adventure.moveTo(ada, stands.x + 1.5, stands.z); adventure.receive(ada, { t: 'ask', feature: 'market', ask: { gift: true } });
  adventure.moveTo(ben, stands.x + 2, stands.z);
  expect([isSent(ada), isSent(ben)]).toEqual([false, true]);
  adventure.moveTo(ben, river.x, river.z); expect(isSent(ben)).toBe(false);
  // Once he has beaten it, a visit is enough.
  adventure.give(ben, { spark: 1 }); adventure.moveTo(ben, stands.x + 2, stands.z); expect(isSent(ben)).toBe(true);
  adventure.moveTo(ben, river.x, river.z); expect(isSent(ben)).toBe(true);
});

it('has Wim come back for whoever walks away, say so once, and lead them to Ondalo again', () => {
  const { adventure, heard, join, isSent, stands } = start(), ada = join('Ada', { x: stands.x + 2, z: stands.z });
  adventure.give(ada, { spark: 1 }); isSent(ada);
  for (const post of adventure.thingsOf('beach_gate')) adventure.change(post, { open: true });
  let now = 1000;
  vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.spyOn(performance, 'now').mockImplementation(() => now);
  const game = new Game(WORLDS.divided, () => true, true, true, map), me = { x: ada.x, z: ada.z, facing: 0 }, wim = new Companion(game), said: string[] = [];
  for (const thing of adventure.things.values()) game.land.putThing(thing);
  for (const id of IN_THE_WAY) game.land.felled.add(id);
  game.you = 1; game.people.set(1, { shown: me } as never); (game as unknown as { body: typeof me }).body = me;
  hearGoals(game, heard.get(ada)!); hearMarket(game, null);
  expect(goalsLeft(game)[0]).toMatchObject({ id: 'trader' });
  const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), around = () => isAroundTrader(map, stands, me);
  /** One picture. to: where they walk. */
  const frame = (to?: { x: number; z: number }) => {
    now += STEP_MS;
    if (to && far(to, me) > 0.2) game.land.walk(me, { dx: (to.x - me.x) / far(to, me), dz: (to.z - me.z) / far(to, me) }, true);
    wim.inView = far(wim.at, me) < 10;
    const before = wim.words; wim.frame(now, STEP_MS, false, false);
    if (wim.words && wim.words !== before) said.push(wim.words.text);
  };
  for (let i = 0; i < 900; i++) frame();
  // On the beach it shows where to go, without a word and without calling.
  expect(far(wim.at, stands)).toBeLessThan(4); expect(said).toEqual([]); expect(wim.call).toBeNull();
  const way = [{ x: 26, z: 219.3 }, OUTSIDE_GATE, { x: 38.5, z: 221.6 }, { x: 43, z: 224.6 }].map(at => inWest(map, at));
  for (const to of way) for (let i = 0; i < 400 && far(to, me) > 0.3; i++) frame(to);
  expect(around(), `Ada at ${me.x} ${me.z}`).toBe(false);
  for (let i = 0; i < 60; i++) frame();
  expect(far(wim.at, me)).toBeLessThan(8); expect(said).toHaveLength(1);
  // They go where Wim is, whenever it waits.
  let widest = 0, i = 0;
  for (; i < 3000 && far(me, stands) > 4; i++) { frame(far(wim.at, me) > 1.5 ? wim.at : undefined); widest = Math.max(widest, far(wim.at, me)); }
  expect(far(me, stands), `Ada at ${me.x} ${me.z}, Wim at ${wim.at.x} ${wim.at.z}`).toBeLessThanOrEqual(4);
  expect(widest).toBeLessThan(11); expect(said).toHaveLength(1);
  // With the gift it is over.
  game.bag = { moon_piece: 1 };
  expect(goalsLeft(game).some(goal => goal.id === 'trader')).toBe(false);
});
