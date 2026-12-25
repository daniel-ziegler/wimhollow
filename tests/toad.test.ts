// The Wartlock: what its claw and fireballs hit, how it is beaten, and what everyone gets for it.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { actName, hitToad, TOAD, toadOf, wakeToad, type ToadNews } from '../src/rules/features/toad';
import { LANDS } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
/** luck picks its attacks: see choose() in toad.ts. */
function start(away: number, luck = 0.5) {
  const world = new World(OPEN), heard: [ToadNews, Player | undefined][] = [], said: string[] = [];
  let now = 1e12;
  const skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => luck, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'toad') heard.push([m.news as unknown as ToadNews, to]); if (m.t === 'say') said.push(m.text); },
  }, true);
  const at = OPEN.spawn, ada = world.join('Ada', 0, { x: at.x, z: at.z + away, facing: 0 });
  wakeToad(adventure, at, true);
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  const until = (act: string) => { for (let i = 0; i < 400; i++) { if (toadOf(adventure)?.act === act) return; step(); } throw new Error(`It never did ${act}`); };
  const news = <T extends ToadNews['t']>(t: T) => heard.map(h => h[0]).filter(m => m.t === t) as Extract<ToadNews, { t: T }>[];
  return { world, adventure, ada, step, until, news, said, ask: (ask: Record<string, unknown>, who = ada) => adventure.receive(who, { t: 'ask', feature: 'toad', ask }) };
}

describe('the Wartlock', () => {
  it('smashes whoever stays in the circle, and misses whoever walks out after it stops aiming', () => {
    const stays = start(2.2);
    stays.until('smash'); stays.step(TOAD.smash.lands * 20 + 1);
    expect(stays.news('hearts')[0]).toMatchObject({ hearts: 5 - TOAD.smash.hearts, ouch: true });
    const walks = start(2.2);
    walks.until('smash'); walks.step(TOAD.smash.aims * 20 + 1);
    walks.step(12, { dx: 1, dz: 0 });
    expect(walks.news('land')).toHaveLength(1);
    expect(walks.news('hearts')).toEqual([]);
  });
  it('sweeps at whoever is close, but not behind it', () => {
    const { world, until, step, news } = start(1.4), at = OPEN.spawn;
    world.join('Ben', 0, { x: at.x, z: at.z - 1.9, facing: 0 });
    until('slash'); step(TOAD.slash.lands * 20 + 1);
    expect(actName(news('land')[0]!.act)).toBe('slash');
    expect(news('hearts')).toHaveLength(1);
  });
  it('throws a fireball that hurts a lot, can be sidestepped, and becomes three when it is weak', () => {
    const stays = start(8, 0.9);
    stays.until('fire'); stays.step(45);
    expect(stays.news('ball')).toHaveLength(1);
    expect(stays.news('hearts')[0]).toMatchObject({ hearts: 5 - TOAD.fire.hearts });
    const walks = start(8, 0.9);
    walks.until('fire'); walks.step(Math.round(TOAD.fire.lands * 20)); walks.step(30, { dx: 1, dz: 0 });
    expect(walks.news('ball')).toHaveLength(1);
    expect(walks.news('hearts')).toEqual([]);
    const weak = start(8, 0.9);
    hitToad(weak.adventure, weak.ada, TOAD.health * 0.55, 1);
    weak.until('fire'); weak.step(TOAD.fire.lands * 20 + 1);
    expect(weak.news('ball')).toHaveLength(3);
  });
  it('leaves burning ground where the fireball lands, which hurts until it burns out', () => {
    const { world, adventure, ada, step, until, news } = start(8, 0.9);
    until('fire'); step(TOAD.fire.lands * 20); step(30, { dx: 1, dz: 0 });
    const [x, z] = news('ball')[0]!.to;
    expect(news('burst')).toMatchObject([{ x, z, hit: 0 }]);
    const eve = world.join('Eve', 0, { x: 2, z: 2, facing: 0 });
    adventure.joined(eve);
    expect(news('burn')).toMatchObject([{ x, z }]);
    adventure.moveTo(ada, x, z); step(2);
    expect(news('hearts')).toMatchObject([{ hearts: 5 - TOAD.burn.hearts, ouch: true }]);
    adventure.moveTo(ada, 2, 2); step(TOAD.burn.lasts * 20);
    const before = news('hearts').filter(h => h.ouch).length;
    adventure.moveTo(ada, x, z); step(1);
    expect(news('hearts').filter(h => h.ouch)).toHaveLength(before);
  });
  it('drops on its face after each third of its health', () => {
    const { adventure, ada, step } = start(6), third = TOAD.health / 3;
    hitToad(adventure, ada, third - 1, 1); expect(toadOf(adventure)!.act).not.toBe('dizzy');
    hitToad(adventure, ada, 1, 1); expect(toadOf(adventure)!.act).toBe('dizzy');
    step(TOAD.dizzy * 20 + 1); expect(toadOf(adventure)!.act).not.toBe('dizzy');
  });
  it('has armor that stops fists but not the sword, and none while it is dizzy', () => {
    const { adventure, ada, news } = start(6), health = () => toadOf(adventure)!.health;
    hitToad(adventure, ada, 1, 0); expect(health()).toBe(TOAD.health - 0.3);
    hitToad(adventure, ada, 2, 1); expect(health()).toBe(TOAD.health - 2.3);
    hitToad(adventure, ada, TOAD.health / 3, 1);
    const before = health();
    hitToad(adventure, ada, 1, 0); expect(health()).toBeCloseTo(before - 1);
    expect(news('hit').map(h => h.blocked)).toEqual([true, false, false, false]);
    for (let i = 0; i < 400 && toadOf(adventure)!.act !== 'beaten'; i++) hitToad(adventure, ada, 1, 0);
    expect(health()).toBe(0);
  });
  it('dashes at you from afar and sweeps twice', () => {
    const { adventure, ada, until, step, news } = start(8, 0.1);
    until('dash');
    const from = toadOf(adventure)!.z;
    until('double');
    expect(toadOf(adventure)!.z - from).toBeGreaterThan(2);
    expect(Math.abs(ada.z - toadOf(adventure)!.z)).toBeLessThan(TOAD.slash.radius);
    step(TOAD.double.lasts * 20);
    expect(news('land').map(l => actName(l.act))).toEqual(['double', 'double']);
  });
  it('rains one small fireball every third of a second for 4 seconds, which hurt where they land', () => {
    const { adventure, ada, until, step, news } = start(5, 0.4);
    toadOf(adventure)!; adventure.moveTo(ada, OPEN.spawn.x, OPEN.spawn.z + 6);
    until('rain'); step((TOAD.rain.starts + TOAD.rain.pours) * 20);
    const drops = news('drop');
    expect(drops).toHaveLength(12);
    for (const d of drops) expect(Math.hypot(d.x - toadOf(adventure)!.x, d.z - toadOf(adventure)!.z)).toBeLessThanOrEqual(TOAD.rain.farthest + 0.02);
  });
  it('gives a spark to everyone who hit it, once, and leaves', () => {
    const { world, adventure, ada, step, news } = start(6), ben = world.join('Ben', 0, { ...OPEN.spawn, facing: 0 }), eve = world.join('Eve', 0, { ...OPEN.spawn, facing: 0 });
    hitToad(adventure, ben, 1, 1); hitToad(adventure, ada, TOAD.health, 1);
    expect(hitToad(adventure, eve, 5, 1)).toBe(false);
    expect([ada, ben, eve].map(p => adventure.bag(p).spark ?? 0)).toEqual([1, 1, 0]);
    step(TOAD.beaten * 20 + 1);
    expect(toadOf(adventure)).toBeNull();
    expect(news('gone')).toHaveLength(1);
  });
  it('knocks someone out without taking anything, and gets its strength back when everyone leaves', () => {
    const { world, adventure, ada, step, said } = start(1.4);
    adventure.give(ada, { branch: 2 }); hitToad(adventure, ada, 5, 1);
    for (let i = 0; i < 1200 && !said.length; i++) { step(); adventure.moveTo(ada, toadOf(adventure)!.x, toadOf(adventure)!.z + 1.4); }
    expect(said[0]).toMatch(/knocked out/);
    expect(adventure.bag(ada)).toEqual({ branch: 2 });
    world.moveTo(ada, 2, 2); step(400);
    expect(toadOf(adventure)!.health).toBe(TOAD.health);
  });
  it('ignores nonsense from a browser', () => {
    const { ask, news, step } = start(6);
    ask({ swing: 'left' }); ask({ swing: null }); ask({ wake: 'yes' }); ask({ arm: 'cannon' }); ask({}); step();
    expect(news('swing')).toEqual([]);
    ask({ swing: 1 }); ask({ swing: 1 });
    expect(news('swing')).toHaveLength(1);
  });
});
