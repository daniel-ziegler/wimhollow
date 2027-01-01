// What the build makes ahead is the same as what the game makes by itself.
import { DatabaseSync } from 'node:sqlite';
import { expect, it, vi } from 'vitest';
import { landOf } from '../src/client/land-ahead';
import { drawnWild, mapsOf, readMaps, writeMaps } from '../src/client/view/forest/land-maps';
import { CHUNK } from '../src/rules/forest';
import { ADVENTURES, HOME, LANDS, WORLDS } from '../src/rules/lands';
import { seeded, tileAt, type WorldMap } from '../src/rules/map';
import { AdventureSave } from '../src/server/adventure-save';
import { writeLand } from '../src/server/land-file';
import { beginWith, isNew, makeNewWorld, type NewWorld } from '../src/server/new-world';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

// The first is what everyone plays on. Most other tests stand on these four too, each read from such a file (setup.ts).
it.each([WORLDS[HOME], WORLDS.intro, WORLDS.gear, WORLDS.prototype])('starts the server on the same land from the file that the build makes (%s)', async name => {
  const file = writeLand(name), whole = LANDS[name]();
  // As in a server that has just started: layers keep what they made once, which would hide what is missing in the file.
  vi.resetModules();
  const quick = (await import('../src/server/land-file')).readLand(name, file), edge: string[] = [];
  for (let z = -60; z < whole.size + 60; z++) for (let x = -60; x < whole.size + 60; x++) if (tileAt(whole, x + 0.5, z + 0.5) !== tileAt(quick, x + 0.5, z + 0.5)) edge.push(`${x} ${z}`);
  expect(edge).toEqual([]);
  for (const part of ['size', 'spawn', 'tiles', 'scenery', 'solids', 'boss', 'arena', 'places'] as const) expect(JSON.stringify((quick as WorldMap)[part]), part).toBe(JSON.stringify((whole as WorldMap)[part]));
  const random = seeded(1), spots = Array.from({ length: 20_000 }, () => [random() * 800 - 40, random() * 800 - 40] as const);
  const same = (a: object, b: object, path: string) => {
    for (const [key, one] of Object.entries(a)) {
      const other = (b as Record<string, unknown>)[key], here = `${path}.${key}`;
      if (here === 'wild.scenery') continue; // only drawing asks for it
      if (here === 'wild.apron') continue; // only asked past the edges, as above
      if (typeof one === 'function') expect(spots.find(([x, z]) => !Object.is(one(x, z), (other as typeof one)(x, z))), here).toBeUndefined();
      else if (one && typeof one === 'object') same(one, other as object, here); else expect(other, here).toBe(one);
    }
  };
  same(whole.wild!, quick.wild!, 'wild');
}, 60_000);

it('gives the page the same land from that file, with everything in the chunk where it stands', () => {
  const name = WORLDS[HOME], whole = LANDS[name](), quick = landOf(name, writeLand(name)), chunks = Math.ceil(whole.size / CHUNK);
  // Also past every edge, because the page draws there too.
  const all = ({ wild }: WorldMap) => { const found: string[] = []; for (let cz = -30; cz < chunks + 30; cz++) for (let cx = -30; cx < chunks + 30; cx++) { const here = wild!.scenery(cx, cz); if (here.length) found.push(`${cx} ${cz} ${JSON.stringify(here)}`); } return found; };
  expect(all(quick)).toEqual(all(whole));
}, 60_000);

it('draws paths, stones, the Hollow and the sea the same from the file that the build makes', () => {
  const name = WORLDS[HOME], map = landOf(name, writeLand(name)), here = mapsOf(map, drawnWild(map.wild!)), made = readMaps(name, writeMaps(name));
  expect(made.moons).toEqual(here.moons);
  for (const which of ['place', 'sea'] as const) expect(Buffer.compare(made[which]!, here[which]!), which).toBe(0);
}, 60_000);

it('starts a new world the same way from the file that the build makes, whatever the time and chance', () => {
  const name = HOME, land = WORLDS[name], map = LANDS[land](), random = seeded(5);
  const saved = (made?: NewWorld) => {
    const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
    expect(isNew(db)).toBe(true);
    const save = new Save(db), wild = new WildSave(db, land), adventure = new AdventureSave(db);
    if (made) beginWith(made, name, db, wild, adventure);
    // One that worked it out by itself is opened twice, because the other goes on like a world that slept.
    for (let opened = made ? 1 : 0; opened < 2; opened++) new Room(map, save, () => 1.8e12, wild, { ...ADVENTURES[name]!, save: adventure, random });
    expect(isNew(db)).toBe(false);
    return ['wild_land', 'wild_felled', 'wild_cleared', 'adventure_things', 'adventure_recipes', 'adventure_notes'].map(table => sqlite.prepare(`SELECT * FROM ${table} ORDER BY 1`).all());
  };
  expect(saved(JSON.parse(JSON.stringify(makeNewWorld(name, map))) as NewWorld)).toEqual(saved());
}, 60_000);

