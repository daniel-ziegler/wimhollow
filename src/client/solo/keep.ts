// A world of one's own, as this browser keeps it: the same things that src/server/save.ts, wild-save.ts and adventure-save.ts write
// into a database, here as rows of text under names such as "thing 12". It is all in memory, so the rules can write at any moment.
// solo.ts takes what changed and puts it into the browser's storage. Nothing here knows about that, so tests can run it.
import type { Note, SavedAdventure } from '../../rules/adventure';
import { isGone } from '../../rules/gone-items';
import { isItemId, isRecipeId, type ItemId, type RecipeId } from '../../rules/items';
import type { Changes, Cleared } from '../../rules/land';
import { isLandName, type LandName } from '../../rules/lands';
import { isObjectKind, type PlacedObject } from '../../rules/objects';
import { isThingKind, thingInfo, type Thing, type ThingState } from '../../rules/things';
import type { Kept } from '../../server/room';
import type { AdventureSave } from '../../server/adventure-save';
import type { Database, Save, SavedPlayer } from '../../server/save';
import type { WildSave } from '../../server/wild-save';

/** The world was last saved by a newer version of the game than this page. It must stay as it is. */
export class TooNew extends Error {}

type Sort = 'land' | 'felled' | 'cleared' | 'object' | 'player' | 'thing' | 'bag' | 'recipe' | 'note';

export class Rows {
  private readonly rows: Map<string, string>;
  /** The names of what isn't in the browser's storage yet, or is there and shouldn't be. */
  private changed = new Set<string>();
  /** Hears that something changed. */
  heard: () => void = () => {};

  constructor(rows: Iterable<readonly [string, string]> = []) { this.rows = new Map(rows); }

  /** Written down as text at once, because the rules may go on changing what they gave. */
  set(sort: Sort, id: string | number, value: unknown) {
    const key = `${sort} ${id}`, text = JSON.stringify(value);
    if (this.rows.get(key) === text) return;
    this.rows.set(key, text); this.changed.add(key); this.heard();
  }
  delete(sort: Sort, id: string | number) { const key = `${sort} ${id}`; if (this.rows.delete(key)) { this.changed.add(key); this.heard(); } }
  get<T>(sort: Sort, id: string | number): T | undefined { const text = this.rows.get(`${sort} ${id}`); return text === undefined ? undefined : JSON.parse(text) as T; }
  /** All of one sort, with what comes behind the sort in their names. */
  all<T>(sort: Sort): [string, T][] {
    const first = `${sort} `, found: [string, T][] = [];
    for (const [key, text] of this.rows) if (key.startsWith(first)) found.push([key.slice(first.length), JSON.parse(text) as T]);
    return found;
  }

  get everything(): [string, string][] { return [...this.rows]; }
  get waiting() { return this.changed.size > 0; }
  /** What to put into the storage now. null: take it out. */
  take(): Map<string, string | null> {
    const taken = new Map([...this.changed].map(key => [key, this.rows.get(key) ?? null]));
    this.changed = new Set();
    return taken;
  }
  /** That didn't work, so it has to go with the next. Only the names, because by then something newer may stand there. */
  again(keys: Iterable<string>) { for (const key of keys) this.changed.add(key); }

  /** All of it or none of it. */
  together(work: () => void) {
    const rows = new Map(this.rows), changed = new Set(this.changed);
    try { work(); } catch (error) {
      this.rows.clear(); for (const [key, text] of rows) this.rows.set(key, text);
      this.changed = changed;
      throw error;
    }
  }
}

/**
 * Each entry brings the rows of a saved world from one format to the next. Players have worlds that already ran the earlier ones, and nobody
 * can repair those from here, so only ever add to the end, and never edit or remove an entry that has been merged. A new field in the
 * state of a thing or in a note needs none: the rules already cope with what lacks it.
 */
const UPGRADES: readonly ((rows: Rows) => void)[] = [];
export const FORMAT = UPGRADES.length + 1;
export function upgrade(rows: Rows, from: number, upgrades = UPGRADES) {
  if (from > upgrades.length + 1) throw new TooNew(`This world has format ${from}, and this version of the game knows ${upgrades.length + 1}`);
  rows.together(() => { for (const step of upgrades.slice(from - 1)) step(rows); });
}

const upwards = (a: number, b: number) => a - b;

/** The three saves that Room and moveLand ask for. */
export function keepIn(rows: Rows, fresh: LandName) {
  const stood = rows.get<string>('land', 'name');
  if (stood !== undefined && !isLandName(stood)) throw new TooNew(`This version of the game doesn't know the land "${stood}"`);
  if (stood === undefined) rows.set('land', 'name', fresh);

  const save: Kept<Save> = {
    objects: () => rows.all<PlacedObject>('object').map(([, o]) => o).filter(o => isObjectKind(o.kind)).sort((a, b) => a.id - b.id),
    nextObjectId: () => rows.all('object').reduce((most, [id]) => Math.max(most, Number(id)), 0) + 1,
    addObject: object => rows.set('object', object.id, object),
    deleteObject: id => rows.delete('object', id),
    player: key => rows.get<SavedPlayer>('player', key) ?? null,
    playerKeys: () => rows.all('player').map(([key]) => key),
    playerCount: () => rows.all('player').length,
    putPlayer: (key, { name, look, x, z, facing }) => rows.set('player', key, { name, look: rows.get<SavedPlayer>('player', key)?.look ?? look, x, z, facing }),
  };
  const wild: Kept<WildSave> = {
    land: stood ?? fresh,
    changes: (): Changes => ({ felled: rows.all('felled').map(([id]) => Number(id)).sort(upwards), cleared: rows.all<Cleared>('cleared').map(([, c]) => c).sort((a, b) => a[0] - b[0]) }),
    moveTo(land) { rows.set('land', 'name', land); this.land = land; },
    fell: id => rows.set('felled', id, 1),
    regrow: id => rows.delete('felled', id),
    clear: chunks => { for (const chunk of chunks) rows.set('cleared', chunk[0], chunk); },
  };
  const adventure: Kept<AdventureSave> = {
    // What this version of the game doesn't know is skipped and left in the save, as on the server.
    load(): SavedAdventure {
      const things = rows.all<Thing>('thing'), bags = rows.all<Record<string, number>>('bag');
      return {
        things: things.map(([, t]) => t).filter(t => isThingKind(t.kind)).map(t => ({ ...t, state: { ...thingInfo(t.kind).state, ...t.state } as ThingState })).sort((a, b) => a.id - b.id),
        nextThing: things.reduce((most, [id]) => Math.max(most, Number(id)), 0) + 1,
        bags: bags.flatMap(([player, items]) => Object.entries(items).flatMap(([item, count]): SavedAdventure['bags'] => (isItemId(item) ? [[player, item, count]] : []))),
        gone: bags.flatMap(([player, items]) => Object.entries(items).flatMap(([item, count]): NonNullable<SavedAdventure['gone']> => (isGone(item) ? [[player, item, count]] : []))),
        recipes: rows.all('recipe').map(([id]) => id).filter(isRecipeId),
        notes: rows.all<Note>('note'),
      };
    },
    thing: ({ id, kind, x, z, state }) => rows.set('thing', id, { id, kind, x, z, state }),
    thingGone: id => rows.delete('thing', id),
    bag(player: string, item: ItemId, count: number) {
      const items = rows.get<Record<string, number>>('bag', player) ?? {};
      if (count > 0) items[item] = count; else delete items[item];
      rows.set('bag', player, items);
    },
    recipe: (recipe: RecipeId) => rows.set('recipe', recipe, 1),
    note: (key, value) => rows.set('note', key, value),
  };
  /** moveLand only wants to do everything or nothing. */
  const db: Database = { run: () => { throw new Error('There is no database here'); }, together: work => rows.together(work) };
  return { save, wild, adventure, db };
}
