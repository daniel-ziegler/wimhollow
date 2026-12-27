// What the prototype's features remember. Like wild-save.ts, these tables are only made in worlds that need them, so the
// first valley and its save version stay as they are. Items, recipes and kinds that this version of the game doesn't
// know are skipped and left in the save, so going back to older code is safe.
import type { Host, Note, SavedAdventure } from '../rules/adventure';
import { isGone } from '../rules/gone-items';
import { isItemId, isRecipeId, type ItemId, type RecipeId } from '../rules/items';
import { isThingKind, thingInfo, type Thing, type ThingState } from '../rules/things';
import type { Database } from './save';

type Keep = Host['keep'];

export class AdventureSave implements Keep {
  constructor(private readonly db: Database) {
    db.run('CREATE TABLE IF NOT EXISTS adventure_things (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL, state TEXT NOT NULL)');
    db.run('CREATE TABLE IF NOT EXISTS adventure_bags (player TEXT NOT NULL, item TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (player, item)) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS adventure_recipes (recipe TEXT PRIMARY KEY) WITHOUT ROWID');
    db.run('CREATE TABLE IF NOT EXISTS adventure_notes (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID');
  }

  load(): SavedAdventure {
    const { db } = this, bags = db.run('SELECT player, item, count FROM adventure_bags');
    return {
      things: db.run('SELECT id, kind, x, z, state FROM adventure_things ORDER BY id').flatMap(({ id, kind, x, z, state }) =>
        isThingKind(kind) ? [{ id: Number(id), kind, x: Number(x), z: Number(z), state: { ...thingInfo(kind).state, ...(JSON.parse(String(state)) as ThingState) } }] : []),
      nextThing: Number(db.run('SELECT max(id) AS id FROM adventure_things')[0]?.id ?? 0) + 1,
      bags: bags.flatMap(({ player, item, count }): SavedAdventure['bags'] => (isItemId(item) ? [[String(player), item, Number(count)]] : [])),
      gone: bags.flatMap(({ player, item, count }): NonNullable<SavedAdventure['gone']> => (isGone(item) ? [[String(player), item, Number(count)]] : [])),
      recipes: db.run('SELECT recipe FROM adventure_recipes').map(row => row.recipe).filter(isRecipeId),
      notes: db.run('SELECT key, value FROM adventure_notes').map(({ key, value }) => [String(key), JSON.parse(String(value)) as Note]),
    };
  }

  thing({ id, kind, x, z, state }: Thing) {
    this.db.run('INSERT INTO adventure_things (id, kind, x, z, state) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET x = excluded.x, z = excluded.z, state = excluded.state',
      id, kind, x, z, JSON.stringify(state));
  }
  thingGone(id: number) { this.db.run('DELETE FROM adventure_things WHERE id = ?', id); }
  bag(player: string, item: ItemId, count: number) {
    if (count > 0) this.db.run('INSERT INTO adventure_bags (player, item, count) VALUES (?, ?, ?) ON CONFLICT (player, item) DO UPDATE SET count = excluded.count', player, item, count);
    else this.db.run('DELETE FROM adventure_bags WHERE player = ? AND item = ?', player, item);
  }
  recipe(recipe: RecipeId) { this.db.run('INSERT OR IGNORE INTO adventure_recipes (recipe) VALUES (?)', recipe); }
  note(key: string, value: Note) {
    this.db.run('INSERT INTO adventure_notes (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
  }
}
