// The Bellstilt's poison cloud: when it hurts, whom, and what holds it back.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { PLAYER_RADIUS, STEP_MS } from '../src/rules/config';
import { BELLSTILT, CLOUD_RADIUS, dropCloud, reachAt, shootPetal, stopCloud, type BellstiltNews } from '../src/rules/features/bellstilt-cloud';
import { combat, HERO, densOf, spawnFoe } from '../src/rules/features/combat';
import { IMP_KIND_IDS } from '../src/rules/features/kinds';
import { roomAt } from '../src/rules/features/kinds/roomy';
import { LANDS, type LandName } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import type { ServerMessage } from '../src/rules/protocol';
import { World, type Player } from '../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
const { warns, lasts, damage, every, small } = BELLSTILT.cloud, { petal: PETAL, poison: POISON } = BELLSTILT, steps = (ms: number) => Math.round(ms / STEP_MS);
/** Ada stands in the middle of a tile. */
function start(map: WorldMap = OPEN) {
  const world = new World(map), heard: [BellstiltNews, Player | undefined][] = [], hurts: { who: number; health: number }[] = [], drains: { who: number; health: number; at: number }[] = [], skip = () => {};
  let now = 1e12;
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell: (m: ServerMessage, to) => {
      if (m.t !== 'news') return;
      if (m.feature === 'bellstilt') heard.push([m.news as unknown as BellstiltNews, to]);
      const news = m.news as { bit?: number; drained?: number; health: number };
      if (m.feature === 'combat' && news.bit !== undefined) hurts.push({ who: news.bit, health: news.health });
      if (m.feature === 'combat' && news.drained !== undefined) drains.push({ who: news.drained, health: news.health, at: now });
    },
  }, true);
  const at = { x: Math.floor(map.spawn.x) + 0.5, z: Math.floor(map.spawn.z) + 0.5 }, ada = world.join('Ada', 0, { ...at, facing: 0 });
  let seq = 0;
  const step = (count = 1, move?: { dx: number; dz: number }) => { for (let i = 0; i < count; i++) { now += STEP_MS; if (move) world.receive(ada, ++seq, [move]); world.step(STEP_MS); adventure.step(); } };
  return { world, adventure, ada, at, step, heard, hurts, drains };
}

describe('the poison cloud', () => {
  it('warns first, and then hurts whoever stays in it again and again until it is gone', () => {
    const { adventure, at, step, hurts, heard } = start();
    dropCloud(adventure, at.x, at.z);
    expect(heard[0]![0]).toEqual({ t: 'cloud', id: 1, by: 0, x: at.x, z: at.z, opens: warns, ends: warns + lasts });
    step(steps(warns) - 1); expect(hurts).toEqual([]);
    step(1); expect(hurts.map(h => h.health)).toEqual([HERO.health - damage]);
    step(steps(every) - 1); expect(hurts).toHaveLength(1);
    step(1); expect(hurts).toHaveLength(2);
    step(steps(lasts)); const most = hurts.length;
    expect(most).toBe(Math.ceil(lasts / every));
    step(steps(every) * 3); expect(hurts).toHaveLength(most);
  });
  it('can be walked out of from where it is cast, also right next to it, by whoever reacts in a quarter of a second', () => {
    for (const [away, waits, hits] of [[1.65, warns, 0], [1.35, BELLSTILT.cloud.rushed, 0]] as const) {
      const { adventure, at, step, hurts } = start();
      dropCloud(adventure, at.x - away, at.z, null, waits);
      // A quarter of a second to notice it.
      step(steps(250)); step(steps(1200), { dx: 1, dz: 0 }); step(steps(lasts));
      expect(hurts).toHaveLength(hits);
    }
  });
  it('opens wide and never stops spreading until it is gone', () => {
    const { world, adventure, at, step, hurts } = start(), t0 = adventure.now, first = new Map<number, number>(), ages = [1000, 3000, 6000];
    const there = ages.map(age => world.join(`p${age}`, 0, { x: at.x + reachAt(age), z: at.z, facing: 0 }).id);
    dropCloud(adventure, at.x, at.z);
    for (let i = 0; i < steps(warns + lasts); i++) { step(); for (const h of hurts) if (!first.has(h.who)) first.set(h.who, adventure.now - t0 - warns); }
    for (const [i, age] of ages.entries()) { expect(first.get(there[i]!)).toBeGreaterThan(age - STEP_MS); expect(first.get(there[i]!)).toBeLessThanOrEqual(age + STEP_MS * 2); }
    expect(reachAt(0)).toBe(small);
    for (let age = 100; age <= lasts; age += 100) expect(reachAt(age)).toBeGreaterThan(reachAt(age - 100));
  });
  it('hurts no more where two of them overlap', () => {
    const { adventure, at, step, hurts } = start();
    dropCloud(adventure, at.x - 0.5, at.z); step(3); dropCloud(adventure, at.x + 0.5, at.z);
    step(steps(warns) - 3 + steps(every) * 2);
    expect(hurts).toHaveLength(3);
  });
  it('poisons everyone in it, each in their own time, and nobody outside', () => {
    const { world, adventure, at, step, hurts, ada } = start();
    const ben = world.join('Ben', 0, { x: at.x + CLOUD_RADIUS - 0.1, z: at.z, facing: 0 }), cy = world.join('Cy', 0, { x: at.x - CLOUD_RADIUS - 0.1, z: at.z, facing: 0 });
    dropCloud(adventure, at.x, at.z); step(steps(warns + lasts) - 1);
    expect([...new Set(hurts.map(h => h.who))].sort()).toEqual([ada.id, ben.id].sort());
    adventure.moveTo(cy, at.x + 0.5, at.z + 0.5); dropCloud(adventure, at.x, at.z); step(steps(warns) + 1);
    expect(hurts.map(h => h.who)).toContain(cy.id);
  });
  it('does not go through a wall or a shut door, but through an open one', () => {
    for (const [kind, state, hurt] of [['wall', {}, 0], ['door', { open: false }, 0], ['door', { open: true }, 1]] as const) for (const turn of [0, 1]) {
      const { adventure, at, step, hurts } = start(), dx = turn ? 1 : 0, dz = turn ? 0 : 1;
      adventure.add(kind, at.x + dx * 0.5, at.z + dz * 0.5, { ...state, turn });
      dropCloud(adventure, at.x + dx, at.z + dz); step(steps(warns + 600));
      expect(hurts, `${kind} ${JSON.stringify(state)} ${turn}`).toHaveLength(hurt);
      // It still fills its own side, and goes round the end of a single wall.
      expect(adventure.land.isFree(at.x + dx, at.z + dz)).toBe(true);
    }
  });
  it('never opens when it is stopped in time, and stays when it is open already', () => {
    const { adventure, at, step, hurts, heard } = start();
    const first = dropCloud(adventure, at.x, at.z);
    step(steps(warns) - 1); stopCloud(adventure, first); step(steps(every));
    expect(hurts).toEqual([]);
    expect(heard.at(-1)![0]).toEqual({ t: 'stop', id: first.id, by: 0 });
    const second = dropCloud(adventure, at.x, at.z);
    step(steps(warns)); stopCloud(adventure, second); step(steps(every));
    expect(hurts).toHaveLength(2);
  });
  it('tells someone who arrives later about a cloud, with the time that is left', () => {
    const { world, adventure, at, step, heard } = start();
    dropCloud(adventure, at.x, at.z); step(steps(warns) + 20);
    const ben = world.join('Ben', 0, { ...at, facing: 0 });
    adventure.joined(ben);
    expect(heard.at(-1)).toEqual([{ t: 'cloud', id: 1, by: 0, x: at.x, z: at.z, opens: -20 * STEP_MS, ends: lasts - 20 * STEP_MS }, ben]);
  });
});

describe('the Bellstilt', () => {
  const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  it('comes to someone, drops a cloud where it stands, and backs off', () => {
    const { adventure, ada, at, step, heard } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 4, at.z)!;
    step(steps(7000));
    const clouds = heard.filter(([n]) => n.t === 'cloud');
    expect(clouds.length).toBeGreaterThan(0);
    const first = clouds[0]![0] as { x: number; z: number };
    expect(far(first, ada)).toBeLessThan(BELLSTILT.range + 0.1);
    expect(far(foe, ada)).toBeGreaterThan(small + 0.5);
  });
  it('casts sooner at someone who is close, and no more than one cloud in ten seconds', () => {
    for (const [away, waits] of [[1.35, BELLSTILT.cloud.rushed], [1.65, warns]] as const) {
      const { adventure, at, step, heard } = start(); spawnFoe(adventure, 'bellstilt', at.x + away, at.z);
      const times: number[] = [];
      for (let i = 0, n = 0; i < steps(25_000); i++) { step(); const now = heard.filter(([m]) => m.t === 'cloud' && m.opens > 0); if (now.length > n) { n = now.length; times.push(adventure.now); if (n === 1) expect((now[0]![0] as { opens: number }).opens).toBe(waits); } }
      expect(times.length).toBeGreaterThan(1);
      expect(Math.min(...times.slice(1).map((t, i) => t - times[i]!))).toBeGreaterThanOrEqual(BELLSTILT.again);
    }
  });
  it('loses its cloud when someone hits it during the warning, and tries again later', () => {
    const { adventure, ada, at, step, heard, hurts } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 1.6, at.z)!;
    while (foe.state !== 'wind') step();
    step(3);
    combat.ask!(adventure, ada, { punch: Math.PI / 2, seen: adventure.now });
    expect(foe.state).toBe('hurt');
    step(1); expect(heard.at(-1)![0].t).toBe('stop');
    step(steps(warns)); expect(hurts).toEqual([]);
    const before = heard.length;
    step(steps(BELLSTILT.retry + 1500)); expect(heard.length).toBeGreaterThan(before);
  });
  it('is stopped only right at the start of the warning, and its cloud opens where it was shoved to', () => {
    const { adventure, ada, at, step, heard } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 1.6, at.z)!;
    while (foe.state !== 'wind') step();
    step(steps(warns * BELLSTILT.cloud.stops) + 2);
    const { hp, x, z } = foe;
    combat.ask!(adventure, ada, { punch: Math.PI / 2, seen: adventure.now });
    expect(foe.hp).toBeLessThan(hp); expect(foe.state).toBe('wind');
    while (foe.state === 'wind') step();
    expect(foe.state).toBe('pounce'); expect(far(foe, { x, z })).toBeGreaterThan(0.05);
    const told = heard.map(([m]) => m).filter(m => m.t === 'cloud').at(-1) as { x: number; z: number };
    expect(far(foe, told)).toBeLessThan(0.02); expect(heard.some(([m]) => m.t === 'stop')).toBe(false);
    step(steps(600)); expect(foe.mad).toBe(false);
  });
  it('keeps clear of walls, trees and people, wherever it goes', () => {
    const forest = LANDS['forest-1']();
    for (const angle of [0.4, 1.7, 3.1, 4.6]) {
      const { adventure, ada, at, step, world } = start(forest);
      let foe: ReturnType<typeof spawnFoe> = null;
      for (let r = 3; !foe && r < 12; r += 0.5) foe = spawnFoe(adventure, 'bellstilt', at.x + Math.sin(angle) * r, at.z + Math.cos(angle) * r);
      expect(foe).not.toBeNull();
      for (const [dx, dz, turn] of [[3, 0.5, 1], [3, 1.5, 1], [-2, 2.5, 1], [-1.5, 4, 0]] as const) if (far({ x: Math.floor(at.x) + dx, z: Math.floor(at.z) + dz }, foe!) > 1.8) adventure.add('wall', Math.floor(at.x) + dx, Math.floor(at.z) + dz, { turn });
      Object.assign(foe!, { target: ada.id, state: 'chase' });
      let last = { x: foe!.x, z: foe!.z }, walked = 0;
      for (let i = 0; i < 900 && world.players.size; i++) {
        const way = angle + Math.floor(i / 60) * 1.9;
        step(1, { dx: Math.sin(way) * 0.5, dz: Math.cos(way) * 0.5 });
        walked += far(foe!, last); last = { x: foe!.x, z: foe!.z };
        expect(roomAt(adventure.land, foe!.x, foe!.z), `${angle} step ${i}`).toBeGreaterThan(BELLSTILT.room - 0.01);
      }
      expect(walked).toBeGreaterThan(8);
    }
  });
  it('walks round a wall that stands between', () => {
    const { adventure, ada, at, step } = start(), x = Math.floor(at.x) + 3, z = Math.floor(at.z);
    for (const dz of [-1, 0, 1]) adventure.add('wall', x, z + dz + 0.5, { turn: 1 });
    const foe = spawnFoe(adventure, 'bellstilt', x + 2, at.z)!;
    Object.assign(foe, { target: ada.id, state: 'chase' });
    let nearest = Infinity;
    for (let i = 0; i < steps(12000); i++) { step(); nearest = Math.min(nearest, far(foe, ada)); }
    expect(nearest).toBeLessThan(BELLSTILT.range);
  });
  it('steps out of the way of someone who walks into it', () => {
    const { adventure, ada, at, step } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 2.5, at.z)!;
    step(steps(1000));
    for (let i = 0; i < 40; i++) { step(1, { dx: 1, dz: 0 }); if (foe.state !== 'pounce') expect(far(foe, ada)).toBeGreaterThan(BELLSTILT.radius + PLAYER_RADIUS - 0.01); }
  });
});

describe('its petals', () => {
  const shots = (heard: [BellstiltNews, Player | undefined][]) => heard.filter(([n]) => n.t === 'petal').length;
  it('come one every second and a half at someone in sight, and not through a wall', () => {
    const { adventure, ada, at, step, heard } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 4, at.z)!;
    // The cloud is not ready, so it only shoots.
    Object.assign(foe.memory, { next: Infinity }); Object.assign(foe, { target: ada.id, state: 'chase' });
    const times: number[] = [];
    for (let i = 0; i < steps(9000); i++) { const n = shots(heard); step(); if (shots(heard) > n) times.push(adventure.now); }
    expect(times.length).toBeGreaterThanOrEqual(5);
    for (const [i, t] of times.slice(1).entries()) expect(t - times[i]!).toBe(PETAL.every);
    for (const d of [-1, 0, 1]) for (const [dx, dz, turn] of [[1.5, d + 0.5, 1], [-1.5, d + 0.5, 1], [d + 0.5, 1.5, 0], [d + 0.5, -1.5, 0]] as const) adventure.add('wall', Math.floor(at.x) + dx + (turn ? 0.5 : 0), Math.floor(at.z) + dz + (turn ? 0 : 0.5), { turn });
    step(steps(PETAL.every)); const before = shots(heard); step(steps(6000)); expect(shots(heard)).toBe(before);
  });
  const shoot = () => {
    const all = start(), foe = spawnFoe(all.adventure, 'bellstilt', all.at.x + 4, all.at.z)!;
    foe.home = { x: foe.x, z: foe.z }; shootPetal(all.adventure, foe, all.at);
    // Out of the way, so that only this petal counts.
    Object.assign(foe.memory, { next: Infinity, shot: Infinity });
    return all;
  };
  it('poison for 30 health over 6 seconds, without a push', () => {
    const { step, drains, hurts, ada, at, heard } = shoot();
    step(steps(9000));
    expect(hurts).toEqual([]);
    // Each takes 5, and in between they get a little back.
    expect(drains.map(d => d.health)).toEqual([95, 90, 86, 81, 77, 72]);
    expect(drains.at(-1)!.at - drains[0]!.at).toBe(POISON.every * (POISON.times - 1));
    expect({ x: ada.x, z: ada.z }).toEqual(at);
    expect(heard.filter(([n]) => n.t === 'sick').map(([n]) => (n as { left: number }).left)).toEqual([POISON.every * POISON.times, 0]);
  });
  it('start the poison again when another one hits, and add nothing on top', () => {
    const all = shoot(), { adventure, step, drains, at } = all;
    while (drains.length < 2) step();
    shootPetal(adventure, { id: 99, x: at.x + 2, z: at.z } as never, at);
    step(steps(10_000));
    expect(drains).toHaveLength(2 + POISON.times);
    for (const [i, d] of drains.slice(1).entries()) expect(d.at - drains[i]!.at).toBe(POISON.every);
  });
  it('can be dodged by walking aside, with half a second to notice them, from as near as it likes to stand', () => {
    const { adventure, ada, at, step, drains, heard } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + BELLSTILT.away, at.z)!;
    Object.assign(foe.memory, { next: Infinity }); Object.assign(foe, { target: ada.id, state: 'chase' });
    while (!heard.some(([n]) => n.t === 'aims')) step();
    // It never moves nearer while it aims, and shoots at where they were.
    step(steps(500)); step(steps(200), { dx: 0, dz: 1 }); step(steps(900));
    expect(shots(heard)).toBe(1); expect(drains).toEqual([]);
  });
  it('are shot across a pond at someone it has seen', () => {
    const { adventure, ada, at, step, heard } = start(), foe = spawnFoe(adventure, 'bellstilt', at.x + 4, at.z)!, { land } = adventure;
    const { map } = land, wet = Math.floor(at.x) + 2;
    (land as { map: typeof map }).map = { ...map, tiles: map.tiles.map((t, i) => (i % map.size === wet ? 'water' as const : t)) };
    expect(land.isFree(wet + 0.5, at.z)).toBe(false); expect(land.canShoot(foe, ada, 0.05)).toBe(true);
    shootPetal(adventure, foe, at); step(steps(3000));
    expect(heard.some(([n]) => n.t === 'gone' && n.hit)).toBe(true);
  });
  it('stop at a wall', () => {
    const { adventure, at, step, drains, heard } = start();
    adventure.add('wall', Math.floor(at.x) + 2, at.z, { turn: 1 });
    shootPetal(adventure, { id: 1, x: at.x + 4, z: at.z } as never, at); step(steps(3000));
    expect(drains).toEqual([]);
    const gone = heard.map(([n]) => n).find(n => n.t === 'gone') as { x: number }; expect(gone.x).toBeGreaterThan(at.x + 1.4);
  });
  it('can knock someone out, and then the poison is over', () => {
    const { adventure, ada, at, step, drains, heard } = start();
    for (let i = 0; i < 6; i++) { shootPetal(adventure, { id: 1, x: at.x + 2, z: at.z } as never, at); step(steps(6200)); }
    expect(drains.some(d => d.health === 0)).toBe(true);
    const last = drains.findIndex(d => d.health === 0); expect(drains[last]!.who).toBe(ada.id);
    expect(heard.some(([n]) => n.t === 'sick' && n.left === 0)).toBe(true);
  });
});

describe.each((Object.keys(LANDS) as LandName[]).filter(name => LANDS[name]().wild?.hollow))('Bellstilts in the Hollow on %s', name => {
  it('grow there, wherever it is, with room to stand and away from people', () => {
    const map = LANDS[name](), { hollow } = map.wild!;
    const world = new World(map), skip = () => {}, seen = new Map<number, { x: number; z: number }>();
    let now = 1e12, seed = 7;
    const adventure = new Adventure(world, NEW_ADVENTURE, {
      now: () => now, random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
      tell: m => { if (m.t === 'news' && m.feature === 'combat') for (const row of ((m.news as { imps?: number[][] }).imps ?? [])) if (IMP_KIND_IDS[row[8]!] === 'bellstilt') seen.set(row[0]!, { x: row[1]!, z: row[2]! }); },
    }, true);
    const ada = world.join('Ada', 0, { ...map.spawn, facing: 0 }), homes = densOf(adventure).all, home = homes.find(h => h.kind === 'bellstilt' && h.inHollow)!;
    expect(hollow!(home.x, home.z)).toBe(1);
    for (const h of homes) if (h.kind === 'whirl' || h.kind === 'totter') expect(Math.hypot(h.x - home.x, h.z - home.z)).toBeGreaterThan(13);
    adventure.moveTo(ada, home.x + 15, home.z);
    for (let i = 0; i < steps(1000); i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
    const there = [...seen.values()].filter(at => hollow!(at.x, at.z) > 0.5);
    expect(there.length).toBe(1);
    for (const at of there) expect(adventure.land.isFree(at.x, at.z)).toBe(true);
  });
});
