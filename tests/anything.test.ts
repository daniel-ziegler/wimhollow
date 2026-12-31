// A browser can send anything. Here three of them send a lot of it, half sense and half nonsense, to the worlds that people play in.
// Nothing may throw, everything has to stay a number that makes sense, and the save has to open again as the world was.
// What each feature listens to is read from its own file, so a new one is tried here by itself.
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { STEP_MS } from '../src/rules/config';
import { FEATURES, type FeatureName } from '../src/rules/features';
import { healthOf } from '../src/rules/features/combat';
import { ITEMS, RECIPES } from '../src/rules/items';
import { ADVENTURES, HOME, LANDS, WORLDS } from '../src/rules/lands';
import { THINGS } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

const FOLDER = new URL('../src/rules/features/', import.meta.url);
/** The words that any feature's `ask` takes out of a message, and every short text in the features, which are the ids they know. */
const code = readdirSync(FOLDER).filter(f => f.endsWith('.ts')).map(f => readFileSync(new URL(f, FOLDER), 'utf8'));
const FIELDS = [...new Set(code.flatMap(text => [...text.matchAll(/ask\(\w+, \w+, \{([^}]*)\}/g)].flatMap(m => m[1]!.split(',').map(part => part.trim().split(/[ :=]/)[0]!).filter(Boolean))))];
const IDS = [...new Set([...Object.keys(ITEMS), ...Object.keys(RECIPES), ...Object.keys(THINGS), ...code.flatMap(text => [...text.matchAll(/'([a-z][a-z_0-9]{2,19})'/g)].map(m => m[1]!))])];
const ODD = [null, true, false, 0, 1, -1, 2, 0.5, 7, 1e9, -1e9, 1e300, 2 ** 53, '', 'x', '__proto__', 'constructor', [], {}, [[]], [null], [0, 0], [1, 2, 3], ['a'], { x: 1 }, 'a'.repeat(300)];
const MESSAGES = 4000;
/** The newest land goes on past the edge of its map: Ondalo stands at x = -4.8, and branches lie at -47. */
const PAST = 100;

it.each([[WORLDS.prototype, 'prototype', 1], [WORLDS[HOME], HOME, 2], [WORLDS.gear, 'gear', 3], [WORLDS.gear, 'gear', 4], [WORLDS.wide, 'wide', 5], [WORLDS.intro, 'intro', 6]] as const)('on %s nothing that is sent breaks the world (%s, chance %i)', (land, name, seed) => {
  let roll = seed * 7919, now = 1e12;
  const random = () => (roll = (roll * 16807) % 2147483647) / 2147483647, pick = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!, map = LANDS[land]();
  const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
  const open = () => { const wild = new WildSave(db, land); return new Room(map, new Save(db), () => now, wild, { save: new AdventureSave(db), ...ADVENTURES[name]!, random }); };
  let room = open();
  /** Who was sent away for a message that no browser of ours sends. They come back at once. */
  const shut = new Set<ReturnType<Room['connect']>>();
  const join = (who: string) => { const line = room.connect({ send: () => {}, close: () => { shut.add(line); } }); line.message(JSON.stringify({ t: 'hello', name: who })); return line; };
  const NAMES = ['Ada', 'Ben', 'Cy'], lines = NAMES.map(join), features = Object.keys(FEATURES) as FeatureName[];
  const world = () => room['world'], adventure = () => room['adventure']!;
  const id = () => (random() < 0.8 ? pick([...world().land.things.keys()]) : Math.floor(random() * 400)), number = () => pick([random() * 10 - 5, random() * map.size, Math.floor(random() * 12)]);
  const value = (deep = 0): unknown => pick([() => pick(IDS), () => pick(IDS), id, number, number, () => pick([true, false, null]), () => pick(ODD), () => (deep > 2 ? 1 : Array.from({ length: Math.floor(random() * 5) }, () => value(deep + 1)))])();
  const message = (): unknown => {
    const near = pick([...world().players.values()]), at = near ? { x: near.x + random() * 4 - 2, z: near.z + random() * 4 - 2 } : { x: 1, z: 1 }, item = pick(Object.keys(ITEMS));
    return pick<() => unknown>([
      () => ({ t: 'use', id: id() }), () => ({ t: 'useItem', item, ...at }), () => ({ t: 'walk', seq: Math.floor(random() * 1e5), moves: [{ dx: random() * 2 - 1, dz: random() * 2 - 1, ...(random() < 0.2 && { dash: 1 }) }] }),
      () => ({ t: 'ask', feature: 'testing', ask: { give: item } }), () => ({ t: 'ask', feature: 'combat', ask: { punch: random() * 6 - 3, seen: now, at: [at.x, at.z] } }),
      ...Array.from({ length: 8 }, () => () => ({ t: 'ask', feature: pick(features), ask: Object.fromEntries(Array.from({ length: 1 + Math.floor(random() * 5) }, () => [pick(FIELDS), value()])) })),
      () => ({ t: pick(['hello', 'walk', 'face', 'place', 'remove', 'fell', 'clear', 'use', 'useItem', 'ask', 'here', 'x']), [pick(['x', 'z', 'id', 'item', 'moves', 'feature', 'ask', 'name', 'seq', 'face'])]: value() }),
      () => value(),
    ])();
  };
  for (let i = 0; i < MESSAGES; i++) {
    const text = JSON.stringify(message());
    try {
      const line = lines[i % 3]!;
      line.message(text);
      if (shut.has(line)) { line.closed(); lines[i % 3] = join(NAMES[i % 3]!); }
      now += STEP_MS; room.step();
      // To somewhere with something to do.
      if (i % 40 === 0) { const to = pick([...world().land.things.values()]), who = pick([...world().players.values()]); if (to && who && (to.x >= -1 || world().land.beyond(to.x + 1, to.z))) world().moveTo(who, to.x + 1, to.z); }
      if (i % 700 === 699) { lines[i % 3]!.closed(); lines[i % 3] = join(NAMES[i % 3]!); }
    } catch (error) { throw new Error(`Message ${i}: ${text}`, { cause: error }); }
  }
  const bags = NAMES.map((_, i) => { const player = [...world().players.values()].find(p => p.name === NAMES[i]); expect(player, NAMES[i]).toBeDefined(); return { ...adventure().bag(player!) }; });
  for (const bag of bags) for (const [item, count] of Object.entries(bag)) { expect(Object.hasOwn(ITEMS, item), item).toBe(true); expect(Number.isSafeInteger(count) && count > 0, `${count} of ${item}`).toBe(true); }
  for (const p of world().players.values()) { const { health, most } = healthOf(adventure(), p); for (const n of [p.x, p.z, p.facing, health, most]) expect(Number.isFinite(n)).toBe(true); expect(world().land.beyond(p.x, p.z) || [p.x, p.z].every(n => n >= -PAST && n <= map.size + PAST)).toBe(true); expect(health).toBeLessThanOrEqual(most); }
  const things = [...world().land.things.values()].map(t => ({ ...t, state: { ...t.state } })).sort((a, b) => a.id - b.id);
  for (const t of things) expect(Number.isFinite(t.x) && Number.isFinite(t.z), t.kind).toBe(true);

  for (const line of lines) line.closed();
  const saved = new AdventureSave(db).load();
  expect([...saved.things].sort((a, b) => a.id - b.id)).toEqual(things);
  room = open();
  NAMES.forEach(join);
  NAMES.forEach((who, i) => expect(adventure().bag([...world().players.values()].find(p => p.name === who)!)).toEqual(bags[i]));
}, 60_000);
