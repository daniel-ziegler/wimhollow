// Nobody misses Ondalo at the end of the river: each person has the goal until their own first talk, and Wim comes for whoever walks off.
import { expect, it, vi } from 'vitest';
import { inWest } from '../src/rules/moved';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { FEATURES } from '../src/rules/features';
import { besideRiver } from '../src/rules/features/canoe';
import type { GoalsNews } from '../src/rules/features/goals';
import type { MarketNews } from '../src/rules/features/market';
import { isAroundTrader } from '../src/rules/features/meet-trader';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { IN_THE_WAY, OUTSIDE_GATE } from '../src/rules/trader-beach';
import { World, type Player } from '../src/rules/world';

vi.stubGlobal('__TRY__', '?alone');
for (const name of ['window', 'document']) vi.stubGlobal(name, { addEventListener() {}, querySelector: () => null, getElementById: () => null, documentElement: { classList: { toggle() {} } } });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} })); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
const { Companion } = await import('../src/client/companion'), { Game } = await import('../src/client/game'), { goalsLeft, hearGoals } = await import('../src/client/goals'), { hearMarket, toMarket } = await import('../src/client/market');

const map = LANDS[WORLDS.divided]();
function start() {
  let now = 1e12;
  const keep = () => {}, world = new World(map), heard = new Map<Player, GoalsNews>(), told = new Map<Player, MarketNews>(), adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'goals') heard.set(to!, m.news as unknown as GoalsNews); if (m.t === 'news' && m.feature === 'market') told.set(to!, m.news as unknown as MarketNews); },
  }, false, true, true);
  const join = (name: string, at: { x: number; z: number }) => { const p = world.join(name, 0, { ...at, facing: 0 }); adventure.joined(p); adventure.remember(`guide:step:${adventure.key(p)}`, 'done'); return p; };
  const isSent = (p: Player) => { FEATURES.goals.step!(adventure); return heard.get(p)?.trader === true; };
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; FEATURES.canoe.step!(adventure); } };
  return { adventure, heard, told, join, isSent, run, stands: adventure.thingsOf('trader')[0]! };
}

it('sends each person to Ondalo, whichever way they came, until they have its gift themselves', () => {
  const { adventure, join, isSent, run, stands } = start(), river = besideRiver(map), ada = join('Ada', river), ben = join('Ben', river);
  expect([isSent(ada), isSent(ben)]).toEqual([false, false]);
  adventure.give(ada, { canoe: 1 }); adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z });
  adventure.receive(ada, { t: 'use', id: adventure.thingsOf('canoe')[0]!.id }); run(1000);
  expect(isSent(ada)).toBe(false);
  run(40_000);
  expect([isSent(ada), isSent(ben)]).toEqual([true, false]);
  // Ada gets hers. Ben comes by the waystone without a canoe: no goal, no gift and no trade, also once he has beaten the Wartlock.
  adventure.moveTo(ada, stands.x + 1.5, stands.z); adventure.receive(ada, { t: 'ask', feature: 'market', ask: { gift: true } });
  adventure.moveTo(ben, stands.x + 2, stands.z);
  expect([isSent(ada), isSent(ben)]).toEqual([false, false]);
  const asks = () => adventure.receive(ben, { t: 'ask', feature: 'market', ask: { gift: true } });
  adventure.give(ben, { spark: 1, glow_gem: 3, glowcap: 5 }); adventure.receive(ben, { t: 'ask', feature: 'trader', ask: { trade: 'homeward_button', has: 0 } });
  asks(); expect(isSent(ben)).toBe(false); expect(adventure.bag(ben)).toEqual({ spark: 1, glow_gem: 3, glowcap: 5 });
  adventure.moveTo(ben, river.x, river.z); expect(isSent(ben)).toBe(false);
  // With a canoe of his own a visit is enough, also once he has put it on the river.
  adventure.give(ben, { canoe: 1 }); isSent(ben); adventure.take(ben, { canoe: 1 }); adventure.moveTo(ben, stands.x + 2, stands.z); expect(isSent(ben)).toBe(true);
  adventure.moveTo(ben, river.x, river.z); expect(isSent(ben)).toBe(true);
  adventure.moveTo(ben, stands.x + 2, stands.z); asks(); expect(adventure.bag(ben).moon_piece).toBe(1);
});

it('keeps the market out of the goals of whoever got the moon piece too early, until they ride down the river', () => {
  const { adventure, told, join, run } = start(), river = besideRiver(map), ada = join('Ada', river), ben = join('Ben', river);
  // From before the gift waited for the story.
  for (const p of [ada, ben]) { adventure.remember(`market:${adventure.key(p)}`, p === ada ? 'go' : 'seen'); adventure.joined(p); }
  adventure.give(ada, { moon_piece: 1 });
  expect([told.get(ada), told.get(ben)]).toEqual([{ stage: 'go', early: true, shut: true }, { stage: 'seen', early: true, shut: true }]);
  const game = new Game(WORLDS.divided, () => true, true, true, map);
  for (const thing of adventure.things.values()) game.land.putThing(thing);
  game.bag = { moon_piece: 1 };
  const leads = (p: Player) => { const { stage, early } = told.get(p)!; hearMarket(game, stage, early); return toMarket(game) !== null; };
  expect(leads(ada)).toBe(false);
  // The Wartlock alone isn't enough. With a canoe it goes on for whoever has been in the market, and with only the piece once they have ridden.
  for (const p of [ada, ben]) adventure.give(p, { spark: 1 });
  FEATURES.market.step!(adventure);
  expect([told.get(ada)!.early, told.get(ben)!.early, told.get(ben)!.shut]).toEqual([true, true, true]);
  for (const p of [ada, ben]) adventure.give(p, { canoe: 1 });
  FEATURES.market.step!(adventure);
  expect([leads(ada), told.get(ben)!.early, told.get(ben)!.shut]).toEqual([false, undefined, undefined]);
  adventure.receive(ada, { t: 'useItem', item: 'canoe', x: ada.x, z: ada.z });
  adventure.receive(ada, { t: 'use', id: adventure.thingsOf('canoe')[0]!.id }); run(41_000); FEATURES.market.step!(adventure);
  expect(leads(ada)).toBe(true); expect(adventure.bag(ada).moon_piece).toBe(1);
});

it('has Wim come back for whoever walks away, say so once, and lead them to Ondalo again', () => {
  const { adventure, heard, join, isSent, stands } = start(), ada = join('Ada', { x: stands.x + 2, z: stands.z });
  adventure.give(ada, { spark: 1, canoe: 1 }); isSent(ada);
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
