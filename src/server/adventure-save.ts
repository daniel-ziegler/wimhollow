// What the prototype's features remember. Like wild-save.ts, these tables are only made in worlds that need them, so the
// first valley and its save version stay as they are. Items, recipes and kinds that this version of the game doesn't
// know are skipped and left in the save, so going back to older code is safe.
import type { Host, Note, SavedAdventure } from '../rules/adventure';
import { isGone } from '../rules/gone-items';
import { isItemId, isRecipeId, type ItemId, type RecipeId } from '../rules/items';
import { isThingKind, thingInfo, type Thing, type ThingState } from '../rules/things';
import { begun } from './begun';
import type { Database } from './save';

type Keep = Host['keep'];

/** In place of its kind: a thing that the world began with (begun.ts) and that is gone. Code from before that skips it, like any kind it doesn't know. */
const GONE = 'gone';

export class AdventureSave implements Keep {
  /** The numbers of the things that the world began with. */
  private first = new Set<number>();

  constructor(private readonly db: Database) {
    db.run('CREATE TABLE IF NOT EXISTS adventure_things (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL, state TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS adventure_bags (player TEXT NOT NULL, item TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (player, item)) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS adventure_recipes (recipe TEXT PRIMARY KEY) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS adventure_notes (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID');
    this.begins();
  }
  /** Again once more was kept in begun.ts. */
  begins() { this.first = new Set(begun<Thing>(this.db, 'things').map(thing => thing.id)); }

  load(): SavedAdventure {
    const { db } = this, things = new Map<number, { kind: unknown; x: number; z: number; state: ThingState }>(), notes = new Map(begun<[string, Note]>(db, 'notes'));
    for (const { id, kind, x, z, state } of begun<Thing>(db, 'things')) things.set(id, { kind, x, z, state });
    for (const { id, kind, x, z, state } of db.run('SELECT id, kind, x, z, state FROM adventure_things')) things.set(Number(id), { kind, x: Number(x), z: Number(z), state: JSON.parse(String(state)) as ThingState });
    for (const { key, value } of db.run('SELECT key, value FROM adventure_notes')) notes.set(String(key), JSON.parse(String(value)) as Note);
    const ids = [...things.keys()].sort((a, b) => a - b), bags = db.run('SELECT player, item, count FROM adventure_bags');
    return {
      things: ids.flatMap(id => { const { kind, x, z, state } = things.get(id)!; return isThingKind(kind) ? [{ id, kind, x, z, state: { ...thingInfo(kind).state, ...state } }] : []; }),
      nextThing: (ids.at(-1) ?? 0) + 1,
      bags: bags.flatMap(({ player, item, count }): SavedAdventure['bags'] => (isItemId(item) ? [[String(player), item, Number(count)]] : [])),
      gone: bags.flatMap(({ player, item, count }): NonNullable<SavedAdventure['gone']> => (isGone(item) ? [[String(player), item, Number(count)]] : [])),
      recipes: db.run('SELECT recipe FROM adventure_recipes').map(row => row.recipe).filter(isRecipeId),
      // In the order in which the table has them, wherever they came from.
      notes: [...notes].sort(([a], [b]) => (a < b ? -1 : 1)),
    };
  }

  thing({ id, kind, x, z, state }: Thing) {
    this.db.run('INSERT INTO adventure_things (id, kind, x, z, state) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, x = excluded.x, z = excluded.z, state = excluded.state',
      id, kind, x, z, JSON.stringify(state));
  }
  thingGone(id: number) {
    if (this.first.has(id)) this.db.run("INSERT INTO adventure_things (id, kind, x, z, state) VALUES (?, ?, 0, 0, '{}') ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, state = excluded.state", id, GONE);
    else this.db.run('DELETE FROM adventure_things WHERE id = ?', id);
  }
  bag(player: string, item: ItemId, count: number) {
    if (count > 0) this.db.run('INSERT INTO adventure_bags (player, item, count) VALUES (?, ?, ?) ON CONFLICT (player, item) DO UPDATE SET count = excluded.count', player, item, count);
    else this.db.run('DELETE FROM adventure_bags WHERE player = ? AND item = ?', player, item);
  }
  recipe(recipe: RecipeId) { this.db.run('INSERT OR IGNORE INTO adventure_recipes (recipe) VALUES (?)', recipe); }
  note(key: string, value: Note) {
    this.db.run('INSERT INTO adventure_notes (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
  }
}
