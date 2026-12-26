// The attack on the base: a full chest, three waves, losing, trying again and winning.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note, type SavedAdventure } from '../src/rules/adventure';
import { STEP_MS, WALK_SPEED } from '../src/rules/config';
import { IMP } from '../src/rules/features/imps';
import { GARDENS, reachOf } from '../src/rules/features/puzzle-board';
import { countAs, countOf, DEFENDED, EACH_MORE, RAID_AT, WAVES, type WaveNews } from '../src/rules/features/waves';
import { tryRaid } from '../src/rules/features/raid-try';
import { contents } from '../src/rules/features/storage';
import { BASE, Paths, straight, stuffAround } from '../src/rules/features/waves-paths';
import { Land } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import type { Thing, ThingKind, ThingState } from '../src/rules/things';
import { placeOf } from '../src/rules/spots';
import { World, type Player } from '../src/rules/world';

const SIZE = 70, MID = SIZE / 2;
const field: WorldMap = { size: SIZE, scenery: [], spawn: { x: MID, z: MID }, tiles: Array(SIZE * SIZE).fill('grass') };
type Seen = { id: number; x: number; z: number; state: number; kind: number };

function meadow(saved: SavedAdventure = NEW_ADVENTURE, seed = 7) {
  let now = 1e12, roll = seed;
  const world = new World(field), news: { to: Player | undefined; m: WaveNews }[] = [], notes = new Map<string, Note>(), keep = () => {};
  const seen = new Map<number, Seen[]>(), health = new Map<number, number>();
  const adventure = new Adventure(world, saved, {
    now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: keep,
    tell: (message, to) => {
      if (message.t !== 'news') return;
      if (message.feature === 'waves' && (message.news as unknown as WaveNews).t !== 'quiet') news.push({ to, m: message.news as unknown as WaveNews });
      const { bit, health: left } = message.news as { bit?: number; health?: number }, whose = bit ?? to?.id;
      if (message.feature === 'combat' && whose !== undefined && left !== undefined) health.set(whose, left);
      const all = (message.news as { imps?: number[][] }).imps;
      if (message.feature === 'combat' && all && to) seen.set(to.id, all.map(([id, x, z, , state, , , , kind]) => ({ id: id!, x: x!, z: z!, state: state!, kind: kind! })));
    },
    keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: (key, value) => notes.set(key, value) },
  }, false);
  const join = (name: string, x = MID + 3, z = MID + 3) => { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds * 1000; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); each?.(); } };
  /** Plants are fully grown, unless `state` says something else. */
  const put = (kind: ThingKind, x: number, z: number, state: ThingState = kind === 'gem_plant' ? { stage: 3 } : {}) => {
    const { turn, ...at } = placeOf(kind, x, z);
    return adventure.add(kind, at.x, at.z, turn === undefined ? state : { turn, ...state });
  };
  const last = <T extends WaveNews['t']>(t: T) => news.findLast(n => n.m.t === t)?.m as Extract<WaveNews, { t: T }> | undefined;
  const until = (done: () => boolean, most: number, each?: () => void) => { let t = 0; while (!done() && t < most) { run(STEP_MS / 1000, each); t += STEP_MS / 1000; } return t; };
  const aside = new Map<number, number>();
  /** Someone who isn't very quick: walks up to the nearest imp of the wave and punches. */
  const fight = (p: Player, beat: number) => {
    const far = (i: Seen) => Math.hypot(i.x - p.x, i.z - p.z), foe = (seen.get(p.id) ?? []).filter(i => i.state !== 7 && i.state !== 0 && Math.hypot(i.x - MID, i.z - MID) < 14).sort((a, b) => far(a) - far(b))[0];
    if (!foe) return;
    // Out through the doorway, because not every enemy comes in.
    const straightOn = straight(adventure.land, p, foe), next = straightOn ? foe : new Paths(adventure.land, { x: MID, z: MID }, [{ x: Math.floor(foe.x) + 0.5, z: Math.floor(foe.z) + 0.5 }]).next(p);
    const way = Math.atan2(foe.x - p.x, foe.z - p.z), walk = Math.atan2(next.x - p.x, next.z - p.z);
    p.facing = way;
    if (far(foe) > 0.95 || !straightOn) {
      // Steps sideways for a while when something is in the way.
      const around = aside.get(p.id) ?? 0, go = walk + (around > 0 ? 1.7 : 0), body = { x: p.x, z: p.z, facing: 0 };
      adventure.land.walk(body, { dx: Math.sin(go), dz: Math.cos(go) });
      aside.set(p.id, around > 0 ? around - 1 : Math.hypot(body.x - p.x, body.z - p.z) < 0.06 ? 12 : 0);
      p.x = body.x; p.z = body.z;
    } else if (beat % 8 === 0) adventure.receive(p, { t: 'ask', feature: 'combat', ask: { punch: way, seen: now } });
  };
  const seenBy = (name: string) => seen.get([...world.players.values()].find(p => p.name === name)!.id) ?? [];
  return { adventure, news, notes, health, seenBy, time: () => now, join, run, put, last, until, fight, stateOf: () => ({ things: [...adventure.things.values()], notes: [...notes] as [string, Note][] }) };
}
/** A chest with enough in it to bring the raid, all of one kind. */
const FULL = { branch: RAID_AT };
/** A room of 3 by 3 tiles around a plant and a chest, with a gap in one side. */
const smallBase = (m: ReturnType<typeof meadow>, chest: ThingState = FULL) => {
  m.put('storage_chest', MID + 1.5, MID - 0.5, chest);
  m.put('gem_plant', MID + 0.5, MID + 0.5);
  for (const i of [-0.5, 0.5, 1.5]) { m.put('wall', MID + i, MID - 1); m.put('wall', MID - 1, MID + i); m.put('wall', MID + 2, MID + i); if (i !== 0.5) m.put('wall', MID + i, MID + 2); }
};

describe('the attack on the base', () => {
  it('counts who is left in words', () => {
    expect([{ imp: 3 }, { imp: 2, hive: 1 }, { imp: 2, cub: 1, hive: 2 }].map(countOf)).toEqual(['3 imps', '2 imps and 1 Grumblehive', '2 imps, 1 thistle cub and 2 Grumblehives']);
  });

  it('starts a minute after a chest is full enough, and nothing else starts it', () => {
    const m = meadow(); m.join('Ada');
    m.put('gem_plant', MID, MID); m.put('floor', MID + 2.5, MID + 0.5); m.put('wall', MID + 1.5, MID + 0.5);
    const chest = m.put('storage_chest', MID + 0.5, MID + 2.5, { branch: RAID_AT - 1 }); m.run(5);
    expect(m.news).toEqual([]);
    m.adventure.change(chest, { stone: 1 }); m.run(0.1);
    expect(m.last('attack')).toMatchObject({ wave: 1, waves: 3, left: WAVES[0], seconds: 60 });
    const ben = m.join('Ben');
    expect(m.news.at(-1)).toMatchObject({ to: ben, m: { t: 'attack', wave: 1 } });
    m.run(59.5);
    expect(m.last('attack')!.seconds).toBeGreaterThan(0);
    m.run(1);
    expect(m.last('attack')).toMatchObject({ seconds: 0, left: { imp: WAVES[0]!.imp! + EACH_MORE }, whole: 1 });
  });

  it('is called off if everything is taken down before they come', () => {
    const m = meadow(); m.join('Ada');
    const chest = m.put('storage_chest', MID + 0.5, MID + 0.5, FULL); m.run(10);
    m.adventure.remove(chest); m.run(1);
    expect(m.last('over')).toMatchObject({ how: 'off' });
    m.run(70);
    expect(m.last('attack')!.wave).toBe(1); expect(m.last('attack')!.seconds).toBeGreaterThan(0);
  });

  it('chops plants, breaks every wall if nobody helps, and comes back when the chest is full again', () => {
    const m = meadow(), ada = m.join('Ada', MID + 20, MID); smallBase(m);
    m.run(60.5);
    const took = m.until(() => Boolean(m.last('over')), 300);
    expect(m.last('over')).toMatchObject({ how: 'lost' });
    expect(took).toBeGreaterThan(15);
    expect([...m.adventure.things.values()]).toMatchObject([{ kind: 'storage_chest' }, { kind: 'gem_plant', state: { stage: 0 } }]);
    const chest = m.adventure.thingsOf('storage_chest')[0]!;
    expect(contents(chest)).toEqual({});
    const thuds = m.news.flatMap(({ m: n }) => (n.t === 'thud' ? [n] : []));
    expect(thuds.filter(t => t.broke)).toHaveLength(11);
    expect(thuds.some(t => t.leaf && t.x === MID + 0.5 && t.z === MID + 0.5)).toBe(true);
    m.run(125);
    expect(m.news.at(-1)!.m.t).toBe('over');
    expect(m.adventure.thingsOf('gem_plant')[0]!.state.stage).toBe(3);
    m.adventure.change(chest, FULL); m.run(0.1);
    expect(m.last('attack')).toMatchObject({ wave: 1, seconds: 60 });
    expect(ada.x).toBe(MID + 20);
  });

  it('leaves people alone until they hit an imp', () => {
    const m = meadow(), ada = m.join('Ada', MID + 0.5, MID + 4); m.put('storage_chest', MID + 0.5, MID + 0.5, FULL);
    const at = { x: ada.x, z: ada.z };
    m.until(() => Boolean(m.last('over')), 200);
    expect(m.last('over')).toMatchObject({ how: 'lost' });
    // An imp may push past, but never moves someone.
    expect({ x: ada.x, z: ada.z }).toEqual(at);
  });

  it('can be won by three people, is remembered, and never comes again', () => {
    const m = meadow(), group = ['Ada', 'Ben', 'Cas'].map((name, i) => m.join(name, MID + 3, MID + i)); smallBase(m); countAs(m.adventure, 1);
    let beat = 0;
    m.until(() => Boolean(m.last('over')), 600, () => { beat++; group.forEach((p, i) => m.fight(p, beat + i * 3)); });
    expect(m.last('over')).toMatchObject({ how: 'won', left: [] });
    expect([...new Set(m.news.flatMap(({ m: n }) => (n.t === 'attack' ? [n.wave] : [])))]).toEqual([1, 2, 3]);
    expect(m.notes.get(DEFENDED)).toEqual({ x: expect.any(Number), z: expect.any(Number) });
    const count = m.news.length;
    m.put('storage_chest', MID + 5.5, MID + 0.5, FULL); m.run(70);
    expect(m.news).toHaveLength(count);
  });

  it('sends more imps for more people nearby, and not for those far away', () => {
    const m = meadow(); m.join('Ada'); m.join('Ben'); m.join('Cas', 2, 2); m.put('storage_chest', MID + 0.5, MID + 0.5, FULL); m.run(1);
    expect(m.last('attack')).toMatchObject({ left: { imp: WAVES[0]!.imp! + EACH_MORE } });
    countAs(m.adventure, 4); m.run(61);
    expect(m.last('attack')).toMatchObject({ seconds: 0, left: { imp: WAVES[0]!.imp! + EACH_MORE * 3 } });
  });

  /** A chest with walls next to it, and a thief on the run. */
  const robbed = () => {
    const m = meadow(), ada = m.join('Ada', MID + 20, MID), chest = m.put('storage_chest', MID + 0.5, MID + 0.5, FULL);
    for (const x of [2.5, 3.5, 4.5, 5.5]) m.put('wall', MID + x, MID + 0.5);
    m.until(() => Boolean(m.last('loot')), 120);
    expect(m.last('loot')).toMatchObject({ item: 'branch' }); expect(contents(chest)).toEqual({});
    return { m, ada, chest };
  };

  it('has a thief take one kind of item and get away with it', () => {
    const { m } = robbed();
    const before = m.last('attack')!.left.imp!;
    m.until(() => m.last('attack')!.left.imp! < before, 40);
    expect(m.last('attack')!.left.imp).toBe(before - 1);
    expect(m.adventure.thingsOf('loot')).toEqual([]); expect(m.notes.get('waves:stolen')).toEqual([]);
  });

  it('drops the things when the thief is beaten, and whoever walks there gets them', () => {
    const { m, ada } = robbed(), thief = m.last('loot')!.imp;
    let beat = 0;
    m.until(() => m.adventure.bag(ada).branch === RAID_AT, 60, () => {
      const imp = m.seenBy('Ada').find(i => i.id === thief && i.state !== 7), at = imp ?? m.adventure.thingsOf('loot')[0];
      if (at) { ada.x = at.x + 0.6; ada.z = at.z; }
      if (imp && ++beat % 14 === 0) m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: -Math.PI / 2, seen: m.time() } });
    });
    expect(m.adventure.bag(ada).branch).toBe(RAID_AT);
    expect(m.adventure.thingsOf('loot')).toEqual([]); expect(m.notes.get('waves:stolen')).toEqual([]);
  });

  it('puts stolen things back in the chest after a restart', () => {
    const { m } = robbed(), { things, notes } = m.stateOf(), again = meadow({ ...NEW_ADVENTURE, things, notes, nextThing: 100 });
    expect(contents(again.adventure.thingsOf('storage_chest')[0]!)).toEqual(FULL);
    expect(again.notes.get('waves:stolen')).toEqual([]);
  });

  it('goes on to something else when a plant is picked on its way there', () => {
    const m = meadow(); m.join('Ada', MID + 20, MID);
    const plant = m.put('gem_plant', MID + 0.5, MID + 0.5); m.put('storage_chest', MID + 5.5, MID + 0.5, FULL); m.put('wall', MID + 7.5, MID + 0.5);
    m.until(() => m.seenBy('Ada').some(i => i.state === 3), 90);
    m.adventure.remove(plant);
    m.until(() => Boolean(m.last('thud')), 30);
    expect(m.last('thud')).toMatchObject({ leaf: false });
    m.until(() => Boolean(m.last('over')), 60);
    expect(m.last('over')).toMatchObject({ how: 'lost' });
  });

  it('leaves empty chests and seedlings alone', () => {
    const m = meadow(); m.join('Ada', MID + 20, MID);
    m.put('storage_chest', MID + 0.5, MID + 0.5); const wall = m.put('wall', MID + 2.5, MID + 0.5); m.run(1);
    expect(stuffAround(m.adventure.land, wall)).toEqual([wall]);
  });

  /** Ada hits an imp of the wave and then stands somewhere, and walls go up around her. */
  const chased = (walls: readonly (readonly [number, number])[]) => {
    const m = meadow(), ada = m.join('Ada', MID + 20, MID);
    m.put('gem_plant', MID + 6.5, MID + 0.5); m.put('storage_chest', MID + 9.5, MID + 0.5, FULL);
    m.until(() => m.seenBy('Ada').some(i => i.state === 2 && i.kind === 0), 80);
    // One of the wave: those in the forest are not on their way anywhere.
    const foe = () => m.seenBy('Ada').filter(i => i.state === 2 && i.kind === 0).sort((a, b) => Math.hypot(a.x - ada.x, a.z - ada.z) - Math.hypot(b.x - ada.x, b.z - ada.z))[0]!;
    const { id } = foe();
    m.until(() => m.seenBy('Ada').some(i => i.id === id && i.state === 6), 20, () => {
      const f = m.seenBy('Ada').find(i => i.id === id)!; ada.x = f.x + 0.6; ada.z = f.z;
      m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: -Math.PI / 2, seen: m.time() } });
    });
    const at = m.seenBy('Ada').find(i => i.id === id)!;
    ada.x = Math.floor(at.x) + 3.5; ada.z = Math.floor(at.z) + 0.5;
    const placed = walls.map(([x, z]) => m.put('wall', Math.floor(ada.x) + x, Math.floor(ada.z) + z));
    const health = m.health.get(ada.id) ?? 100;
    return { m, placed, hurt: () => (m.health.get(ada.id) ?? 100) < health };
  };
  it('walks around a wall to someone who hit it', () => {
    const { m, placed, hurt } = chased([[0, -0.5], [0, 0.5], [0, 1.5]]);
    m.until(hurt, 12);
    expect(hurt()).toBe(true);
    expect(placed.every(w => m.adventure.things.has(w.id))).toBe(true);
  });
  it('breaks through when someone who hit it is walled in', () => {
    const { m, placed, hurt } = chased([[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1]]);
    m.until(hurt, 40);
    expect(hurt()).toBe(true);
    expect(placed.some(w => !m.adventure.things.has(w.id))).toBe(true);
  });

  it('leaves a base alone without a full chest, however much is built', () => {
    const m = meadow(); smallBase(m, { branch: RAID_AT - 1 });
    m.join('Ada', MID + 20, MID); m.run(130);
    expect(m.news).toEqual([]); expect(m.adventure.things.size).toBe(13);
  });

  it('does not come back after a defeat because of what is far away', () => {
    const m = meadow(); m.join('Ada', MID + 25, MID);
    m.put('storage_chest', MID + 0.5, MID, FULL); m.put('wall', MID + BASE + 6.5, MID);
    m.until(() => Boolean(m.last('over')), 200);
    expect(m.last('over')).toMatchObject({ how: 'lost' });
    m.run(5);
    expect(m.news.at(-1)!.m.t).toBe('over'); expect(m.adventure.thingsOf('wall')).toHaveLength(1);
  });

  it('goes round a fence puzzle to the base, and still gets what stands right beside it', () => {
    const m = meadow(), garden = GARDENS.find(g => g.id === 'pen')!, middle = { x: MID, z: MID }, edge = reachOf(garden);
    m.adventure.add('garden', MID, MID, { board: garden.id });
    m.join('Ada', MID, MID + 14);
    // One plant on the far side for whoever comes from there, one close by the garden.
    const plants = [m.put('gem_plant', MID - edge - 5, MID), m.put('gem_plant', MID + edge + 1.2, MID)];
    m.put('storage_chest', MID + edge + 1, MID + 3.5, FULL);
    let nearest = Infinity;
    m.until(() => Boolean(m.last('over')), 240, () => { for (const i of m.seenBy('Ada')) nearest = Math.min(nearest, Math.hypot(i.x - middle.x, i.z - middle.z)); });
    expect(m.last('over')).toMatchObject({ how: 'lost' });
    expect(plants.map(p => m.adventure.things.get(p.id)!.state.stage)).toEqual([0, 0]);
    expect(nearest).toBeGreaterThan(edge + 0.2);
  });

  it('starts the minute again after a restart', () => {
    const m = meadow(); m.join('Ada'); smallBase(m); m.run(65);
    const { things, notes } = m.stateOf(), again = meadow({ ...NEW_ADVENTURE, things, notes, nextThing: 100 });
    again.join('Ada'); again.run(0.1);
    expect(again.last('attack')).toMatchObject({ wave: 1, seconds: 60 });
  });
});

describe('the way to plants and buildings', () => {
  const chest: Thing = { id: 1, kind: 'storage_chest', x: 20.3, z: 20.6, state: { branch: 3 } }, home = { x: 20.5, z: 20.5 };
  const map: WorldMap = { size: 40, scenery: [], spawn: { x: 20, z: 20 }, tiles: Array(1600).fill('grass') };
  /** A room of 7 by 7 tiles around the chest, shut or with a door on the right. */
  const ring = (door: boolean | null) => {
    const land = new Land(map);
    let id = 2;
    land.putThing(chest);
    for (let i = 17.5; i < 24; i++) for (const [x, z, turn] of [[i, 17, 0], [i, 24, 0], [17, i, 1], [24, i, 1]] as const)
      land.putThing(x === 24 && z === 20.5 && door !== null ? { id: 99, kind: 'door', x, z, state: { turn, open: door } } : { id: id++, kind: 'wall', x, z, state: { turn } });
    return land;
  };
  /** Follows the way from a spot, and returns what it leads to first. */
  const follow = (land: Land, x: number, z: number, around = home) => {
    const paths = new Paths(land, around, stuffAround(land, around)), at = { x, z, facing: 0 };
    for (let i = 0; i < 900; i++) {
      const next = paths.next(at), far = Math.hypot(next.x - at.x, next.z - at.z) || 1;
      if (next.breaks && far < 1.45) return next.breaks;
      land.walk(at, { dx: ((next.x - at.x) / far) * (IMP.speed / WALK_SPEED), dz: ((next.z - at.z) / far) * (IMP.speed / WALK_SPEED) });
    }
    return 'lost';
  };
  it('goes through an open door to the chest, and breaks the door or a wall when all is shut', () => {
    expect(follow(ring(true), 30.5, 22.5)).toBe(chest);
    expect(follow(ring(false), 30.5, 20.5)).toMatchObject({ kind: 'door' });
    expect(follow(ring(null), 10.5, 20.5)).toMatchObject({ kind: 'wall' });
  });
  it('passes a wall for a chest behind it, but not one far away', () => {
    const land = new Land(map), wall: Thing = { id: 5, kind: 'wall', x: 26, z: 20.5, state: { turn: 1 } };
    land.putThing(chest); land.putThing(wall);
    expect(follow(land, 29.5, 21.5)).toBe(chest);
    land.deleteThing(1); land.putThing({ ...chest, x: 14.5 });
    expect(follow(land, 29.5, 21.5)).toBe(wall);
  });
  it('leaves things alone that are far from the first wall', () => {
    const land = new Land(map);
    land.putThing(chest); land.putThing({ ...chest, id: 2, x: home.x + BASE + 1 });
    expect(stuffAround(land, home).map(t => t.id)).toEqual([1]);
  });
  it('stays away from a fence puzzle that lies on the way', () => {
    const land = new Land(map), garden = GARDENS.find(g => g.id === 'pen')!, edge = reachOf(garden);
    land.putThing(chest); land.putThing({ id: 2, kind: 'garden', x: 28, z: 20.5, state: { board: garden.id } });
    const paths = new Paths(land, home, [chest]), at = { x: 35.5, z: 20.5, facing: 0 };
    for (let i = 0; i < 900 && !paths.next(at).breaks; i++) {
      const next = paths.next(at), far = Math.hypot(next.x - at.x, next.z - at.z) || 1;
      land.walk(at, { dx: (next.x - at.x) / far / 2, dz: (next.z - at.z) / far / 2 });
      expect(Math.hypot(at.x - 28, at.z - 20.5)).toBeGreaterThan(edge + 2);
    }
    expect(paths.next(at).breaks).toBe(chest);
  });
  it('walks around water and trees, from everywhere it says it can', () => {
    const land = new Land(LANDS['forest-1']());
    for (const [x, z] of [[64.5, 61.5], [57.5, 60.5], [75.5, 70.5], [84.5, 50.5]] as const) {
      const at = land.nearestFree(x, z), goal: Thing = { id: 1, kind: 'gem_plant', ...at, state: { stage: 3 } };
      land.putThing(goal);
      const spots = new Paths(land, at, [goal]).spots(7.5, 11);
      expect(spots.length).toBeGreaterThan(5);
      for (const spot of spots.filter((_, i) => i % 9 === 0)) expect(follow(land, spot.x, spot.z, at), `from ${spot.x}, ${spot.z}`).toBe(goal);
      land.deleteThing(1);
    }
  });
});

describe('the base for trying it alone', () => {
  it('is built at once, brings the imps in seconds, and can be played again after a win', () => {
    const m = meadow(), ada = m.join('Ada');
    tryRaid(m.adventure, ada); m.run(0.2);
    expect(m.last('attack')).toMatchObject({ wave: 1, seconds: 8, left: WAVES[0] });
    expect(m.adventure.thingsOf('wall')).toHaveLength(11);
    m.run(7);
    const wild = new Set(m.seenBy('Ada').map(i => i.id));
    m.run(3);
    expect(m.last('attack')).toMatchObject({ wave: 1, seconds: 0 });
    const raiders = m.seenBy('Ada').filter(i => !wild.has(i.id)).map(i => i.id);
    expect(raiders.length).toBeGreaterThanOrEqual(WAVES[0]!.imp!);
    m.adventure.remember(DEFENDED, { x: 1, z: 1 });
    tryRaid(m.adventure, ada); m.run(0.2);
    expect(m.last('attack')).toMatchObject({ wave: 1, seconds: 8 });
    expect(m.adventure.thingsOf('wall')).toHaveLength(11); expect(m.adventure.thingsOf('storage_chest')).toHaveLength(1);
    expect(m.seenBy('Ada').filter(i => raiders.includes(i.id)).length).toBeLessThanOrEqual(raiders.length - WAVES[0]!.imp!);
  });
});
