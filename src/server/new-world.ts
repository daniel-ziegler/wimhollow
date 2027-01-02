// What a new world begins with, made ahead by the build like its land (land-file.ts). Working out where a thousand things lie takes about ten seconds online,
// in which whoever opens a world for friends would wait. It is the same for every new world: nothing in it hangs on chance or the time, and tests/lands-ahead.test.ts sees to that.
import type { Note } from '../rules/adventure';
import type { Cleared } from '../rules/land';
import { ADVENTURES, LANDS, WORLDS, type LandName, type WorldName } from '../rules/lands';
import type { WorldMap } from '../rules/map';
import { isThingKind, type Thing } from '../rules/things';
import type { AdventureSave } from './adventure-save';
import { keepBegun } from './begun';
import { Room, type Kept } from './room';
import type { Database } from './save';
import type { WildSave } from './wild-save';

/** Where it lies beside the page, compressed. */
export const newWorldFile = (name: WorldName) => `/lands/new-${name}.gz`;

interface NewWorld { land: LandName; testing: boolean; felled: number[]; cleared: Cleared[]; things: Thing[]; recipes: string[]; notes: [key: string, value: Note][] }

/** Starts the world once without anyone in it, and keeps everything that it saves. */
export function makeNewWorld(name: WorldName, map: WorldMap = LANDS[WORLDS[name]](), random = () => 0.5, now = () => 0, testing = ADVENTURES[name]!.testing): NewWorld {
  const land = WORLDS[name], felled = new Set<number>(), cleared = new Map<number, Cleared>(), things = new Map<number, string>(), recipes = new Set<string>(), notes = new Map<string, string>();
  const never = () => { throw new Error('Nobody is there yet'); };
  // As text, because the rules may go on changing what they gave.
  const adventure = {
    load: () => ({ things: [], nextThing: 1, bags: [], recipes: [], notes: [] }),
    thing: (thing: Thing) => { things.set(thing.id, JSON.stringify(thing)); }, thingGone: (id: number) => { things.delete(id); },
    bag: never, recipe: (recipe: string) => { recipes.add(recipe); }, note: (key: string, value: Note) => { notes.set(key, JSON.stringify(value)); },
  };
  const wild = { land, changes: () => ({ felled: [], cleared: [] }), moveTo: never, fell: (id: number) => { felled.add(id); }, regrow: (id: number) => { felled.delete(id); }, clear: (chunks: readonly Cleared[]) => { for (const [chunk, low, high] of chunks) cleared.set(chunk, [chunk, low, high]); } };
  const save = { objects: () => [], nextObjectId: () => 1, addObject: never, deleteObject: never, player: () => null, playerKeys: () => [], playerCount: () => 0, putPlayer: never };
  new Room(map, save, now, wild, { ...ADVENTURES[name]!, testing, save: adventure, random });
  return { land, testing, felled: [...felled], cleared: [...cleared.values()], things: [...things.values()].map(t => JSON.parse(t) as Thing), recipes: [...recipes], notes: [...notes].map(([key, value]) => [key, JSON.parse(value) as Note]) };
}

/** Whether nothing was ever saved here. */
export const isNew = (db: Database) => db.run("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('wild_land', 'adventure_things', 'players')").length === 0;

const fits = (made: NewWorld, name: WorldName) => { if (made.land !== WORLDS[name] || made.testing !== ADVENTURES[name]?.testing || made.things.some(t => !isThingKind(t.kind))) throw new Error('This file is of another world'); };
/** Whether new worlds on the server keep it together in a few rows. Off until a version that reads them (begun.ts) is online everywhere: code from before would find such a world half empty, so only then can a later version be taken back safely. */
export const TOGETHER_IN_ROWS = false;
/** The same as beginWith in about ten rows instead of 9,000. */
export function beginTogether(made: NewWorld, name: WorldName, db: Database, wild: WildSave, adventure: AdventureSave) {
  fits(made, name);
  const { felled, cleared, things, notes, recipes } = made;
  let kept = false;
  db.together(() => {
    kept = keepBegun(db, { felled, cleared, things, notes });
    if (kept) for (const recipe of recipes) adventure.recipe(recipe as Parameters<AdventureSave['recipe']>[0]);
  });
  if (!kept) { beginWith(made, name, db, wild, adventure); return; }
  wild.begins(); adventure.begins();
}
/** Writes it into a save that has nothing yet. The world then starts from there like one that slept. */
export function beginWith(made: NewWorld, name: WorldName, db: Pick<Database, 'together'>, wild: Kept<WildSave>, adventure: Kept<AdventureSave>) {
  fits(made, name);
  db.together(() => {
    for (const id of made.felled) wild.fell(id);
    wild.clear(made.cleared);
    for (const thing of made.things) adventure.thing(thing);
    for (const recipe of made.recipes) adventure.recipe(recipe as Parameters<AdventureSave['recipe']>[0]);
    for (const [key, value] of made.notes) adventure.note(key, value);
  });
}
export type { NewWorld };
