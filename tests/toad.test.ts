// The Wartlock: what its claw and fireballs hit, how it is beaten, and what everyone gets for it.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { growHealth, HERO, hurtPlayer } from '../src/rules/features/combat';
import { actName, endToad, hitToad, TOAD, toadOf, wakeToad, type ToadNews } from '../src/rules/features/toad';
import { LANDS, WORLDS, type LandName } from '../src/rules/lands';
import type { ServerMessage } from '../src/rules/protocol';
import { planFor } from '../src/rules/features/building-plan';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
/** luck picks its attacks: see choose() in toad.ts. */
function start(away: number, luck = 0.5) {
  const world = new World(OPEN), heard: [ToadNews, Player | undefined][] = [], said: string[] = [], hurts: number[] = [];
  let now = 1e12;
  const skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => luck, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => { if (m.t === 'news' && m.feature === 'toad') heard.push([m.news as unknown as ToadNews, to]); if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push((m.news as { health: number }).health); if (m.t === 'say') said.push(m.text); },
  }, true);
  const at = OPEN.spawn, ada = world.join('Ada', 0, { x: at.x, z: at.z + away, facing: 0 });
  adventure.give(ada, { leather_boots: 1 });
  wakeToad(adventure, at, true);
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number; dash?: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  const until = (act: string) => { for (let i = 0; i < 400; i++) { if (toadOf(adventure)?.act === act) return; step(); } throw new Error(`It never did ${act}`); };
  const news = <T extends ToadNews['t']>(t: T) => heard.map(h => h[0]).filter(m => m.t === t) as Extract<ToadNews, { t: T }>[];
  return { world, adventure, ada, step, until, news, said, hurts, ask: (ask: Record<string, unknown>, who = ada) => adventure.receive(who, { t: 'ask', feature: 'toad', ask }) };
}

describe('the Wartlock', () => {
  it('smashes whoever stays in the circle, catches whoever walks out with its shockwave, and misses whoever dashes out', () => {
    const stays = start(2.2);
    stays.until('smash'); stays.step(TOAD.smash.lands * 20 + 1);
    expect(stays.hurts[0]).toBe(HERO.health - TOAD.smash.damage);
    stays.step(20); expect(stays.hurts).toHaveLength(1);
    // Up close only a dash gets you out in time. From further away walking does, but not away from the wave.
    const walks = start(3.3);
    Object.assign(toadOf(walks.adventure)!, { act: 'smash', age: 0, target: walks.ada.id }); walks.step(TOAD.smash.aims * 20 + 1);
    walks.step(24, { dx: 0, dz: 1 });
    expect(walks.news('land')).toHaveLength(1);
    expect(walks.hurts).toEqual([HERO.health - TOAD.shock.damage]);
    const dashes = start(2.2);
    dashes.until('smash'); dashes.step(TOAD.smash.aims * 20 + 4);
    for (const dash of [1, 2, 3, 4]) dashes.step(1, { dx: 1, dz: 0, dash });
    dashes.step(20, { dx: 1, dz: 0 });
    expect(dashes.news('land')).toHaveLength(1);
    expect(dashes.hurts).toEqual([]);
  });
  it('lets nobody walk into it, and shoves along whoever it comes at', () => {
    const { adventure, ada, step } = start(4), b = toadOf(adventure)!, away = () => Math.hypot(ada.x - b.x, ada.z - b.z);
    for (let i = 0; i < 30; i++) { Object.assign(b, { act: 'wait', rest: 99, bored: 0 }); step(1, { dx: 0, dz: -1 }); expect(away()).toBeGreaterThan(TOAD.body + 0.2); }
    expect(away()).toBeLessThan(TOAD.body + 0.6);
    Object.assign(b, { x: ada.x, z: ada.z - 0.5 }); step(); expect(away()).toBeGreaterThan(TOAD.body + 0.2);
    endToad(adventure); expect(adventure.land.bodies).toEqual([]);
  });
  it('sweeps at whoever is close, but not behind it', () => {
    const { world, until, step, news, hurts } = start(1.4, 0.1), at = OPEN.spawn;
    world.join('Ben', 0, { x: at.x, z: at.z - 1.9, facing: 0 });
    until('slash'); step(TOAD.slash.lands * 20 + 1);
    expect(actName(news('land')[0]!.act)).toBe('slash');
    expect(hurts).toEqual([HERO.health - TOAD.slash.damage]);
  });
  it('throws a fireball that hurts a lot, can be sidestepped, and becomes three when it is weak', () => {
    const stays = start(8, 0.9);
    stays.until('fire'); stays.step(45);
    expect(stays.news('ball')).toHaveLength(1);
    expect(stays.hurts[0]).toBe(HERO.health - TOAD.fire.damage);
    const walks = start(8, 0.9);
    walks.until('fire'); walks.step(Math.round(TOAD.fire.aims * 20) + 3); walks.step(38, { dx: 1, dz: 0 });
    expect(walks.news('ball')).toHaveLength(1);
    expect(walks.hurts).toEqual([]);
    const weak = start(8, 0.9);
    hitToad(weak.adventure, weak.ada, TOAD.health * 0.55, 1);
    weak.until('fire'); weak.step(TOAD.fire.lands * 20 + 1);
    expect(weak.news('ball')).toHaveLength(3);
  });
  it('burns whoever stays in the fire about once a second, although other blows can follow sooner', () => {
    const { adventure, ada, step, until, news, hurts } = start(8, 0.9), burn = Math.round(TOAD.burn.every * 1000 / STEP_MS);
    until('fire'); step(Math.round(TOAD.fire.aims * 20)); step(38, { dx: 1, dz: 0 });
    const [x, z] = news('ball')[0]!.to;
    // The toad itself keeps out of it.
    Object.assign(toadOf(adventure)!, { act: 'wait', age: 0, rest: 1000 });
    adventure.moveTo(ada, x, z); step(1); expect(hurts).toHaveLength(1);
    step(burn - 1); expect(hurts).toHaveLength(1);
    step(1); expect(hurts).toHaveLength(2);
    step(HERO.safe / STEP_MS); expect(hurtPlayer(adventure, ada, 1, 0, 0)).toBe(true);
    expect(hurtPlayer(adventure, ada, 1, 0, 0)).toBe(false);
  });
  it('leaves burning ground where the fireball lands, which hurts until it burns out', () => {
    const { world, adventure, ada, step, until, news, hurts } = start(8, 0.9);
    until('fire'); step(Math.round(TOAD.fire.aims * 20)); step(38, { dx: 1, dz: 0 });
    const [x, z] = news('ball')[0]!.to;
    expect(news('burst')).toMatchObject([{ x, z, hit: 0 }]);
    const eve = world.join('Eve', 0, { x: 2, z: 2, facing: 0 });
    adventure.joined(eve);
    expect(news('burn')).toMatchObject([{ x, z }]);
    adventure.moveTo(ada, x, z); step(2);
    expect(hurts).toEqual([HERO.health - TOAD.burn.damage]);
    adventure.moveTo(ada, 2, 2); step(TOAD.burn.lasts * 20);
    const before = hurts.length;
    adventure.moveTo(ada, x, z); step(1);
    expect(hurts).toHaveLength(before);
  });
  it('is stunned when its stagger bar is full, and then every blow does 1 more until it gets up', () => {
    const { adventure, ada, step } = start(6), boss = () => toadOf(adventure)!, blows = TOAD.stagger / 5, lost = blows * 5;
    for (let i = 0; i < blows - 1; i++) hitToad(adventure, ada, 6, 5);
    expect(boss()).toMatchObject({ health: TOAD.health - lost + 5, stagger: TOAD.stagger - 5 }); expect(boss().act).not.toBe('dizzy');
    hitToad(adventure, ada, 6, 5); expect(boss().act).toBe('dizzy');
    hitToad(adventure, ada, 6, 5); expect(boss().health).toBe(TOAD.health - lost - 7);
    step(TOAD.dizzy * 20 + 1); expect(boss().act).not.toBe('dizzy'); expect(boss().stagger).toBe(0);
    hitToad(adventure, ada, 2, 1); expect(boss()).toMatchObject({ health: TOAD.health - lost - 8, stagger: 1 });
  });
  it('loses its stagger slowly when nobody hits it for 5 seconds, and counts down while it is stunned', () => {
    const { adventure, ada, step, news } = start(6), boss = () => toadOf(adventure)!, bar = () => news('toad').at(-1)!.stagger;
    for (let i = 0; i < 6; i++) hitToad(adventure, ada, 6, 5);
    step(TOAD.calms.waits * 20 - 1); expect(boss().stagger).toBe(30);
    step(41); expect(boss().stagger).toBeCloseTo(30 - 40 * TOAD.stagger / (TOAD.calms.lasts * 20), 0);
    step(TOAD.calms.lasts * 20); expect(boss().stagger).toBe(0);
    Object.assign(boss(), { act: 'wait', rest: 99 }); // in a cast it is only stunned right after
    for (let i = 0; i < TOAD.stagger / 5; i++) hitToad(adventure, ada, 6, 5);
    expect(bar()).toBe(1);
    step(TOAD.dizzy * 10); expect(boss().act).toBe('dizzy'); expect(bar()).toBeCloseTo(0.5, 1);
  });
  it('dashes at you from afar and sweeps twice', () => {
    const { adventure, ada, until, step, news } = start(8, 0.1);
    Object.assign(toadOf(adventure)!, { dashAt: 0 });
    until('dash');
    const from = toadOf(adventure)!.z;
    until('double');
    expect(toadOf(adventure)!.z - from).toBeGreaterThan(2);
    expect(Math.abs(ada.z - toadOf(adventure)!.z)).toBeLessThan(TOAD.slash.radius);
    step(TOAD.double.lasts * 20);
    expect(news('land').map(l => actName(l.act))).toEqual(['double', 'double']);
  });
  it('knocks you back only with the second sweep after its dash, and both hit whoever stays', () => {
    const { adventure, ada, step, hurts } = start(2.2), { lands, damage } = TOAD.double, from = { x: ada.x, z: ada.z }, away = () => Math.hypot(ada.x - from.x, ada.z - from.z);
    Object.assign(toadOf(adventure)!, { act: 'double', age: 0, target: ada.id });
    step(lands[0] * 20 + 1); expect(hurts).toEqual([HERO.health - damage]); expect(away()).toBeLessThan(0.6);
    const before = away();
    step(Math.round((lands[1] - lands[0]) * 20)); expect(hurts).toEqual([HERO.health - damage, HERO.health - damage * 2]); expect(away() - before).toBeGreaterThan(1);
  });
  it('jumps back before it throws a fireball at whoever fights it up close', () => {
    for (const roll of [0.05, 0.3, 0.5, 0.7, 0.95]) {
      const { adventure, ada, step, news } = start(2.5, roll);
      let was = 0;
      for (let i = 0; i < 600; i++) {
        const b = toadOf(adventure)!, balls = news('ball').length;
        if (balls > was) expect(Math.hypot(ada.x - b.x, ada.z - b.z)).toBeGreaterThan(TOAD.shoots);
        was = balls;
        if (b.act !== 'fire') adventure.moveTo(ada, b.x, b.z + 2.5);
        growHealth(adventure, ada, 1); step();
      }
      expect(was).toBeGreaterThan(0);
    }
  });
  it('rains two small fireballs every 0.2 seconds for 4 seconds, and each leaves fire for a second', () => {
    const { adventure, step, news } = start(8);
    Object.assign(toadOf(adventure)!, { act: 'rain', age: 0 }); step((TOAD.rain.starts + TOAD.rain.pours) * 20);
    const drops = news('drop');
    expect(drops).toHaveLength(40);
    for (const d of drops) expect(Math.hypot(d.x - toadOf(adventure)!.x, d.z - toadOf(adventure)!.z)).toBeLessThan(TOAD.rain.farthest + 1);
  });
  it('drops some of the rain right on someone who stands near, and the rest anywhere', () => {
    const { adventure, step, news, ada } = start(6);
    Object.assign(toadOf(adventure)!, { act: 'rain', age: 0 });
    const near: number[] = [];
    for (let i = 0, seen = 0; i < (TOAD.rain.starts + TOAD.rain.pours) * 20; i++) { const { x, z } = ada; step(1); for (const d of news('drop').slice(seen)) near.push(Math.hypot(d.x - x, d.z - z)); seen = news('drop').length; }
    const aimed = near.filter(d => d < 0.6).length;
    expect(aimed).toBeGreaterThanOrEqual(3);
    expect(aimed).toBeLessThan(near.length / 2);
  });
  it('sends a shockwave all around from a smash, which misses whoever is out of its reach', () => {
    const { world, until, step, adventure } = start(1.4), { hurts } = start(1.4);
    until('smash'); step(TOAD.smash.lands * 20 - 1);
    const { aim } = toadOf(adventure)!, by = (away: number) => world.join(`P${away}`, 0, { x: aim.x - away, z: aim.z, facing: 0 });
    const near = by(3), safe = by(TOAD.shock.reach + 0.4), before = { near: near.x, safe: safe.x };
    step(12);
    expect(near.x).toBeLessThan(before.near - 0.3);
    expect(safe.x).toBeCloseTo(before.safe);
    expect(hurts).toEqual([]);
  });
  it('hurts someone who dashes too late to get away, with the claw or with a fireball', () => {
    const slam = start(2.2);
    slam.until('smash'); slam.step(TOAD.smash.lands * 20 - 2);
    slam.step(1, { dx: 1, dz: 0, dash: 1 }); slam.step(2);
    expect(slam.news('land')).toHaveLength(1);
    expect(slam.hurts).toEqual([HERO.health - TOAD.smash.damage]);
    const ball = start(8, 0.9);
    ball.until('fire');
    for (let i = 0; i < 60 && !ball.news('ball').length; i++) ball.step();
    const { x, z, to } = ball.news('ball')[0]!, flies = Math.hypot(to[0] - x, to[1] - z) / TOAD.fire.speed;
    ball.step(Math.floor((flies - 0.15) * 20)); ball.step(1, { dx: 0, dz: -1, dash: 1 }); ball.step(4);
    expect(ball.hurts).toHaveLength(1);
  });
  it('gives a pendant to everyone who hit it, gems to whoever has one, and leaves', () => {
    const { world, adventure, ada, step, news } = start(6), ben = world.join('Ben', 0, { ...OPEN.spawn, facing: 0 }), eve = world.join('Eve', 0, { ...OPEN.spawn, facing: 0 });
    adventure.give(ben, { fire_pendant: 1 });
    hitToad(adventure, ben, 1, 1); hitToad(adventure, ada, TOAD.health + 1, 1);
    expect(hitToad(adventure, eve, 5, 1)).toBe(false);
    expect([ada, ben, eve].map(p => { const { fire_pendant = 0, glow_gem = 0 } = adventure.bag(p); return [fire_pendant, glow_gem]; })).toEqual([[1, 0], [1, TOAD.gems], [0, 0]]);
    step(TOAD.beaten * 20 + 1);
    expect(toadOf(adventure)).toBeNull();
    expect(news('gone')).toHaveLength(1);
  });
  it('gets its strength back when everyone leaves', () => {
    const { world, adventure, ada, step } = start(6);
    hitToad(adventure, ada, 5, 1);
    world.moveTo(ada, 2, 2); step(400);
    expect(toadOf(adventure)!.health).toBe(TOAD.health);
  });
  it('is made for as many players as are near, and keeps its share of health when one joins', () => {
    const { world, adventure, ada, step } = start(6), boss = () => toadOf(adventure)!;
    expect(boss()).toMatchObject({ crowd: 1, health: TOAD.health });
    hitToad(adventure, ada, TOAD.health / 4 + TOAD.armor, 30);
    const ben = world.join('Ben', 1, { x: 2, z: 2, facing: 0 });
    step(); expect(boss().crowd).toBe(1);
    world.moveTo(ben, boss().x + 5, boss().z); step();
    expect(boss()).toMatchObject({ crowd: 2, stagger: 60 }); expect(boss().health).toBeCloseTo(TOAD.health * 0.75 * (1 + TOAD.group.more), 0);
    world.leave(ben.id); step(20);
    expect(boss().crowd).toBe(2); expect(boss().health).toBeCloseTo(TOAD.health * 0.75 * (1 + TOAD.group.more), 0);
  });
  it('goes away when it was only called for a test and everyone left', () => {
    const { world, adventure, ada, step } = start(1.4), testing = (who: Player) => adventure.receive(who, { t: 'ask', feature: 'testing', ask: { boss: true } });
    endToad(adventure); testing(ada);
    expect(toadOf(adventure)).not.toBeNull();
    world.leave(ada.id); step(Math.round((TOAD.leaves * 1000) / STEP_MS) + 60);
    expect(toadOf(adventure)).toBeNull();
  });
  it('can be hit with fists and with the sword, through the shared fighting', () => {
    const { adventure, ada, step, news } = start(1.4), now = () => adventure.now;
    adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: Math.PI, seen: now() } });
    expect(toadOf(adventure)!.health).toBe(TOAD.health - 1);
    adventure.give(ada, { thorn_sword: 1 }); step(8);
    adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: Math.PI, seen: now() } });
    expect(toadOf(adventure)!.health).toBe(TOAD.health - 6);
    expect(news('hit')).toHaveLength(2);
  });
});

// On every land that is played and has a place for it, wherever that is.
const LIVES = [...new Set<LandName>(Object.values(WORLDS))].filter(name => LANDS[name]().boss);
it('has a place where people play', () => { expect(LIVES).toContain(WORLDS.prototype); });
/** Ada takes a sword to it, and it is out of its shell. */
function fight(adventure: Adventure, ada: Player, step: (count: number) => void) { adventure.give(ada, { thorn_sword: 1 }); step(TOAD.rise.lasts * 20 + 3); }
describe.each(LIVES)('the Wartlock at home on %s', name => {
  const land = LANDS[name](), HOME = land.boss!, far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  /** Ada stands this far from the middle of its ground, toward the way in. */
  function visit(away: number, saved = NEW_ADVENTURE, start = 1e12) {
    const world = new World(land), heard: ToadNews[] = [], hurts: number[] = [], notes = new Map<string, unknown>(), skip = () => {};
    let now = start, seq = 0;
    const adventure = new Adventure(world, saved, {
      now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (k, v) => { notes.set(k, v); } },
      tell: m => { if (m.t === 'news' && m.feature === 'toad') heard.push(m.news as unknown as ToadNews); if (m.t === 'news' && m.feature === 'combat' && 'bit' in (m.news as object)) hurts.push((m.news as { health: number }).health); },
    }, true);
    const ada = world.join('Ada', 0, { x: HOME.x, z: HOME.z - away, facing: 0 });
    const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
    return { world, adventure, ada, step, heard, hurts, notes, skip: (ms: number) => { now += ms; }, get now() { return now; } };
  }
  it('is only a shell for people without a sword, which grumbles when they come near or hit it', () => {
    const { adventure, step, ada, heard } = visit(12), acts = () => heard.flatMap(m => (m.t === 'toad' ? [actName(m.act)] : []));
    step(200);
    expect(toadOf(adventure)).toMatchObject({ x: HOME.x, z: HOME.z, act: 'shell' });
    // Nobody is with it, so it sends little.
    expect(heard.length).toBeLessThan(20);
    adventure.moveTo(ada, HOME.x, HOME.z - 2.5); step(5);
    expect(toadOf(adventure)!.act).toBe('grumble');
    step(TOAD.grumble.lasts * 20 + 2); expect(toadOf(adventure)!.act).toBe('shell');
    hitToad(adventure, ada, 5, 5); expect(toadOf(adventure)).toMatchObject({ act: 'grumble', health: TOAD.health, stagger: 0 });
    step(600);
    expect(new Set(acts())).toEqual(new Set(['shell', 'grumble']));
  });
  it('bursts out for someone with a sword, pushes them back without harm, and then fights', () => {
    const { adventure, step, ada, hurts } = visit(12), { near, bursts, lasts } = TOAD.rise;
    adventure.give(ada, { thorn_sword: 1 }); step(20);
    expect(toadOf(adventure)!.act).toBe('shell');
    adventure.moveTo(ada, HOME.x, HOME.z - near + 0.3); step(1);
    expect(toadOf(adventure)!.act).toBe('rise');
    adventure.moveTo(ada, HOME.x, HOME.z - 1.5); step(bursts * 20 + 1);
    expect(far(ada, toadOf(adventure)!)).toBeGreaterThan(2.5); expect(hurts).toEqual([]);
    hitToad(adventure, ada, 50, 50); expect(toadOf(adventure)).toMatchObject({ act: 'rise', health: TOAD.health, stagger: 0 });
    step(Math.ceil((lasts - bursts) * 20) + 1); expect(toadOf(adventure)).toMatchObject({ angry: true });
    hitToad(adventure, ada, 11, 1); expect(toadOf(adventure)!.health).toBe(TOAD.health - 10);
  });
  it('chases whoever it fights far from home, but not without end', () => {
    const { adventure, step, ada } = visit(4), { reach } = TOAD.chase, last = { x: ada.x, z: ada.z };
    fight(adventure, ada, step);
    let furthest = 0;
    // Ada backs off toward the way in, only as fast as it follows.
    for (let i = 0; i < 1200; i++) {
      const boss = toadOf(adventure)!;
      if (far(ada, boss) < 6) { const free = adventure.land.nearestFree(HOME.x, ada.z - 0.5); if (free.z < last.z) { last.z = free.z; adventure.moveTo(ada, free.x, free.z); } }
      growHealth(adventure, ada, 1); step();
      furthest = Math.max(furthest, far(toadOf(adventure)!, HOME));
    }
    expect(furthest).toBeGreaterThan(15); expect(furthest).toBeLessThanOrEqual(reach + 0.01);
    adventure.moveTo(ada, HOME.x, HOME.z - reach - 20); step(20 * 40);
    expect(toadOf(adventure)).toMatchObject({ act: 'shell', angry: false }); expect(far(toadOf(adventure)!, HOME)).toBeLessThan(0.2);
  });
  it('looks around, walks home and heals bit by bit when they are gone, and turns on whoever hits it on the way', () => {
    const { adventure, step, ada } = visit(4), boss = () => toadOf(adventure)!, { looks, heals } = TOAD.chase;
    fight(adventure, ada, step); hitToad(adventure, ada, TOAD.health / 2 + TOAD.armor, 1);
    adventure.moveTo(ada, HOME.x, HOME.z - TOAD.chase.reach - 10);
    while (!boss().bored) step();
    step(looks * 20 - 5); expect(boss().health).toBe(TOAD.health / 2);
    step(5 + heals * 5); expect(boss().health).toBeGreaterThan(TOAD.health * 0.66); expect(boss().health).toBeLessThan(TOAD.health * 0.84);
    hitToad(adventure, ada, 11, 1); expect(boss().angry).toBe(true);
    step((looks + heals + 8) * 20);
    expect(boss()).toMatchObject({ act: 'shell', health: TOAD.health, angry: false }); expect(boss().hitBy.size).toBe(0);
  });
  it('is back five minutes after it was beaten, also after a restart, but not under anyone', () => {
    const { adventure, step, ada, notes, skip, now } = visit(4);
    fight(adventure, ada, step); hitToad(adventure, ada, 10_000, 0); step(TOAD.beaten * 20 + 1);
    expect(toadOf(adventure)).toBeNull(); expect(adventure.bag(ada).fire_pendant).toBe(1);
    const later = visit(12, { ...NEW_ADVENTURE, notes: [...notes] as never }, now + 60_000); later.step(5);
    expect(toadOf(later.adventure)).toBeNull();
    skip(TOAD.home.returns * 60_000); adventure.moveTo(ada, HOME.x, HOME.z + 1); step(5);
    expect(toadOf(adventure)).toBeNull();
    adventure.moveTo(ada, HOME.x, HOME.z - 12); step(5);
    expect(toadOf(adventure)?.home).toBeTruthy();
  });
  it('comes when it is called and goes home afterwards, but not out of a fight', () => {
    const { adventure, step, ada } = visit(30);
    step(5); expect(wakeToad(adventure, ada)).toBe(true);
    expect(toadOf(adventure)!.home).toBeNull(); expect(far(toadOf(adventure)!, HOME)).toBeGreaterThan(8);
    expect(wakeToad(adventure, ada)).toBe(false);
    endToad(adventure); step(2); expect(far(toadOf(adventure)!, HOME)).toBeLessThan(0.1);
    adventure.moveTo(ada, HOME.x, HOME.z - 5); fight(adventure, ada, step); expect(wakeToad(adventure, ada)).toBe(false);
  });
  it('has nothing built on its ground', () => {
    const { adventure } = visit(12);
    expect(planFor(adventure.land, [], 'wall', HOME.x + 2, HOME.z)).toBeNull();
    expect(planFor(adventure.land, [], 'floor', HOME.x - 3, HOME.z + 1)).toBeNull();
  });
});
