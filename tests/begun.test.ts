// A world whose beginning is kept together in a few rows (server/begun.ts) is the same as one with a row for everything, whatever happens in it.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import type { Note } from '../src/rules/adventure';
import { HOME, LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import type { Thing } from '../src/rules/things';
import { AdventureSave } from '../src/server/adventure-save';
import { beginTogether, beginWith, makeNewWorld, type NewWorld } from '../src/server/new-world';
import { Save, type Database, type Row } from '../src/server/save';
import { bringBack, startOver } from '../src/server/start-over';
import { WildSave } from '../src/server/wild-save';

const land = WORLDS[HOME], text = JSON.stringify(makeNewWorld(HOME, LANDS[land]())), made = () => JSON.parse(text) as NewWorld;
function world(begin?: typeof beginTogether) {
  const sqlite = new DatabaseSync(':memory:');
  const db: Database = {
    run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[],
    together(work) { sqlite.exec('BEGIN'); try { work(); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
  };
  const open = () => { new Save(db); return { db, wild: new WildSave(db, land), adventure: new AdventureSave(db), open }; }, first = open();
  begin?.(made(), HOME, db, first.wild, first.adventure);
  return first;
}
type World = ReturnType<typeof world>;
const all = ({ wild, adventure }: Pick<World, 'wild' | 'adventure'>) => { const { notes, ...rest } = adventure.load(); return { ...wild.changes(), ...rest, notes: Object.fromEntries(notes) }; };
const rows = ({ db }: World) => db.run("SELECT name FROM sqlite_master WHERE type = 'table'").reduce((sum, { name }) => sum + Number(db.run(`SELECT count(*) AS n FROM "${name}"`)[0]!.n), 0);

/** Much of what play does to a save, the same for the same number. */
function plays({ wild, adventure }: Pick<World, 'wild' | 'adventure'>, seed: number) {
  const random = seeded(seed), { things, nextThing, notes } = adventure.load(), { felled, cleared } = wild.changes(), one = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  for (let i = 0; i < 400; i++) {
    const thing = one(things);
    [() => adventure.thing({ ...thing, x: thing.x + 1, state: { ...thing.state, until: i } }), () => adventure.thingGone(thing.id), () => adventure.thing({ id: nextThing + i, kind: 'pickup', x: i, z: 2, state: { item: 'branch' } } as Thing),
      () => adventure.thingGone(nextThing + Math.floor(random() * i)), () => wild.regrow(one(felled)), () => wild.fell(one(felled)), () => wild.fell(900_000 + i), () => wild.regrow(900_000 + Math.floor(random() * i)),
      () => wild.clear([[one(cleared)[0], i, 7], [800_000 + i, 1, i]]), () => adventure.note(one(notes)[0], i as Note), () => adventure.note(`test:${i}`, [i])][Math.floor(random() * 11)]!();
  }
}

it('is the same world as one with a row for everything, also after play and after it slept', () => {
  const few = world(beginTogether), many = world(beginWith);
  expect(rows(few)).toBeLessThan(20);
  // Code from before could still open one of these.
  expect(many.db.run("SELECT name FROM sqlite_master WHERE name IN ('begun', 'wild_regrown')")).toEqual([]);
  expect(all(few)).toEqual(all(many));
  for (let seed = 1; seed < 6; seed++) {
    const [a, b] = [few.open(), many.open()];
    plays(a, seed); plays(b, seed);
    expect(all(a)).toEqual(all(b));
    expect(all(few.open())).toEqual(all(b));
  }
});

it('comes back whole after a reset, whichever way each of the two worlds is kept', () => {
  for (const [before, after] of [[beginTogether, beginTogether], [beginTogether, beginWith], [beginWith, beginTogether]] as const) {
    const it = world(before); plays(it, 3);
    const was = all(it.open());
    startOver(it.db, 1);
    const empty = it.open();
    expect(empty.adventure.load()).toMatchObject({ things: [], notes: [], nextThing: 1 });
    expect(empty.wild.changes()).toEqual({ felled: [], cleared: [] });
    after(made(), HOME, it.db, empty.wild, empty.adventure);
    plays(empty, 4);
    const next = all(it.open());
    expect(bringBack(it.db, 2)).toBeNull();
    expect(all(it.open())).toEqual(was);
    expect(bringBack(it.db, 3)).toBeNull();
    expect(all(it.open())).toEqual(next);
  }
});
