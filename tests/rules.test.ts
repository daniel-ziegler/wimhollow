import { describe, expect, it } from 'vitest';
import { REACH, STEP_MS, WALK_SPEED } from '../src/rules/config';
import { Land } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import { tileAt, valley, type Tile, type WorldMap } from '../src/rules/map';
import { cleanName, parseClientMessage } from '../src/rules/protocol';
import { World } from '../src/rules/world';

const field = (water: [number, number][] = []): WorldMap => ({
  size: 20, scenery: [], spawn: { x: 10, z: 10 },
  tiles: Array.from({ length: 400 }, (_, i): Tile => (water.some(([x, z]) => z * 20 + x === i) ? 'water' : 'grass')),
});
const right = { dx: 1, dz: 0 };

describe('the valley', () => {
  it('is the same every time, so server and browsers agree', () => expect(valley()).toEqual(valley()));
  it('can be walked from the start to nearly everywhere dry', () => {
    const map = valley(), land = new Land(map), seen = new Set<string>(), queue = [[Math.floor(map.spawn.x), Math.floor(map.spawn.z)]];
    expect(land.isFree(map.spawn.x, map.spawn.z)).toBe(true);
    while (queue.length) {
      const [x, z] = queue.pop()!;
      if (seen.has(`${x},${z}`) || !land.isFree(x! + 0.5, z! + 0.5)) continue;
      seen.add(`${x},${z}`);
      queue.push([x! + 1, z!], [x! - 1, z!], [x!, z! + 1], [x!, z! - 1]);
    }
    let free = 0;
    for (let z = 0; z < map.size; z++) for (let x = 0; x < map.size; x++) if (land.isFree(x + 0.5, z + 0.5)) free++;
    expect(map.tiles).toContain('bridge');
    expect(tileAt(map, map.spawn.x, map.spawn.z)).toBe('path');
    expect(seen.size / free).toBeGreaterThan(0.95);
  });
});

describe('walking', () => {
  it('stops at water, the edge and solid things, but slides along them', () => {
    const land = new Land(field([[12, 10]]), [{ id: 1, kind: 'crate', x: 10, z: 13, by: '' }]);
    const wet = { x: 10.5, z: 10.5, facing: 0 };
    for (let i = 0; i < 60; i++) land.walk(wet, right);
    expect(wet.x).toBeLessThan(12);
    const slide = { ...wet };
    for (let i = 0; i < 60; i++) land.walk(slide, { dx: 0.7, dz: 0.7 });
    expect(slide.z).toBeGreaterThan(12);
    const crate = { x: 10.5, z: 11, facing: 0 };
    for (let i = 0; i < 30; i++) { land.walk(crate, { dx: 0, dz: 1 }); expect(land.isFree(crate.x, crate.z)).toBe(true); }
    expect(crate.z).toBeLessThan(13);
    const edge = { x: 1, z: 5, facing: 0 };
    for (let i = 0; i < 60; i++) land.walk(edge, { dx: -1, dz: 0 });
    expect(edge.x).toBeGreaterThan(0);
  });
});

describe('the world', () => {
  it('does not let a changed browser walk faster', () => {
    const world = new World(field()), p = world.join('Ada', 0, { x: 2, z: 10, facing: 0 });
    let seq = 0;
    for (let tick = 0; tick < 40; tick++) {
      for (let n = 0; n < 5; n++) world.receive(p, (seq += 6), Array(6).fill(right));
      world.step(STEP_MS);
    }
    const honest = (40 * STEP_MS / 1000) * WALK_SPEED, burst = (10 * STEP_MS / 1000) * WALK_SPEED;
    expect(p.x - 2).toBeLessThanOrEqual(honest + burst + 0.01);
  });
  it('ignores steps it has already seen and reports the last one taken', () => {
    const world = new World(field()), p = world.join('Ada', 0);
    world.receive(p, 2, [right, right]);
    world.receive(p, 2, [right, right]);
    for (let i = 0; i < 5; i++) world.step(STEP_MS);
    expect(p.ack).toBe(2);
    expect(p.x).toBeCloseTo(10 + 2 * WALK_SPEED * STEP_MS / 1000);
  });
  it('checks reach, water, people and what is already there', () => {
    const world = new World(field([[12, 10]])), p = world.join('Ada', 0, { x: 10.5, z: 10.5, facing: 0 });
    expect(world.place(p, 'crate', 12, 10)).toBe('water');
    expect(world.place(p, 'crate', 10, 10)).toBe('someone');
    expect(world.place(p, 'crate', 10 + REACH + 1, 10)).toBe('far');
    expect(world.place(p, 'crate', -1, 10)).toBe('water');
    const crate = world.place(p, 'crate', 8, 10);
    expect(crate).toMatchObject({ kind: 'crate', by: 'Ada' });
    expect(world.place(p, 'lantern', 8, 10)).toBe('taken');
    expect(world.remove(p, 999)).toBe('gone');
    expect(world.remove(p, (crate as { id: number }).id)).toBe(crate);
    expect(world.land.objectAt(8, 10)).toBeUndefined();
  });
  it('moves you beside something that was put where you left', () => {
    const world = new World(field(), [{ id: 1, kind: 'crate', x: 4, z: 4, by: '' }]);
    const p = world.join('Ada', 0, { x: 4.5, z: 4.5, facing: 0 });
    expect(world.land.isFree(p.x, p.z)).toBe(true);
  });
});

describe('messages from browsers', () => {
  it('lets good ones through, without extras', () => {
    expect(parseClientMessage('{"t":"place","kind":"crate","x":1,"z":2,"by":"x"}')).toEqual({ t: 'place', kind: 'crate', x: 1, z: 2 });
    expect(parseClientMessage('{"t":"walk","seq":1,"moves":[{"dx":1,"dz":0}]}')).toEqual({ t: 'walk', seq: 1, moves: [right] });
  });
  it.each([
    'x', 'null', '[]', '{}', '{"t":"fly"}', '{"t":"walk","seq":1,"moves":[]}', '{"t":"walk","seq":-1,"moves":[{"dx":1,"dz":0}]}',
    '{"t":"walk","seq":1,"moves":[{"dx":9,"dz":0}]}', '{"t":"walk","seq":1,"moves":[{"dx":null,"dz":0}]}', '{"t":"walk","seq":1,"moves":[null]}',
    `{"t":"walk","seq":1,"moves":${JSON.stringify(Array(7).fill(right))}}`, '{"t":"place","kind":"constructor","x":1,"z":1}',
    '{"t":"place","kind":"crate","x":1.5,"z":1}', '{"t":"remove","id":"1"}', '{"t":"hello","name":" "}', '{"t":"hello"}', `"${'a'.repeat(2000)}"`,
  ])('turns away %.60s', text => expect(parseClientMessage(text)).toBeNull());
  it('tidies names', () => {
    expect(cleanName('  Zoë  <b>O’Neil</b> ')).toBe('Zoë bONeilb');
    expect(cleanName('Ada-Lou')).toBe('Ada-Lou');
    expect(cleanName('李小龍')).toBe('李小龍');
    expect(cleanName('a'.repeat(17))).toBeNull();
    expect(cleanName('...')).toBeNull();
  });
});

describe('the forest', () => {
  const map = LANDS['forest-1'](), here = (x: number, z: number) => ({ x, z, facing: 0 });
  const oak = map.scenery.find(s => s.kind === 'oak' && s.x > 60 && s.z > 60)!;

  it('never changes what it grows, because saved worlds stand on it', () => {
    // If this fails, put forest() back as it was and add the new land under a new name in lands.ts.
    let sum = 0;
    for (const s of map.scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length) | 0;
    for (const t of map.tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
    expect(sum).toBe(-149458698);
  });
  it('gives everything its own number, and grows each chunk alone the same way', () => {
    expect(new Set(map.scenery.map(s => s.id)).size).toBe(map.scenery.length);
    const chunk = map.wild!.scenery(8, 9);
    expect(chunk).toEqual(map.scenery.filter(s => Math.floor(s.x / 8) === 8 && Math.floor(s.z / 8) === 9));
    expect(new Land(map).isFree(map.spawn.x, map.spawn.z)).toBe(true);
  });
  it('lets you fell a tree in reach once, and walk where it stood', () => {
    const world = new World(map), near = world.join('Ada', 0, here(oak.x + 1, oak.z)), far = world.join('Ben', 0, here(64, 64));
    far.x = oak.x + 9;
    expect(world.land.isFree(oak.x, oak.z)).toBe(false);
    expect(world.fell(far, oak.id)).toBe('far');
    expect(world.fell(near, oak.id)).toBe(null);
    expect(world.fell(near, oak.id)).toBe('gone');
    expect(world.land.isFree(oak.x, oak.z)).toBe(true);
    expect(world.fell(near, map.scenery.find(s => s.kind === 'rock')!.id)).toBe('gone');
    expect(world.fell(near, -5)).toBe('gone');
  });
  it('clears brush around a tile, across chunks, and carries it over exactly', () => {
    const land = new Land(field()), wide = new Land({ ...field(), size: 24, tiles: Array(576).fill('grass') });
    expect(land.isCleared(5, 5)).toBe(false);
    expect(wide.clear(8, 16)).toHaveLength(4);
    expect(wide.clear(8, 16)).toHaveLength(0);
    const again = new Land(wide.map, [], { felled: [], cleared: [...wide.cleared.values()] });
    for (let z = 0; z < 24; z++) for (let x = 0; x < 24; x++) expect(again.isCleared(x, z)).toBe(Math.abs(x - 8) <= 1 && Math.abs(z - 16) <= 1);
  });
  it('leaves tame land alone', () => {
    const world = new World(valley()), ada = world.join('Ada', 0);
    for (const s of world.land.map.scenery) expect(world.fell(ada, s.id)).toBe('gone');
    expect(world.clear(ada, Math.floor(ada.x), Math.floor(ada.z))).toBe('gone');
  });
});
