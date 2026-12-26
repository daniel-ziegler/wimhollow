// Moves a saved world to newer land. This happens once, when a world starts whose land in lands.ts has changed.
// Going back to older code doesn't undo it.
import { beside, cairnsSpot } from '../rules/features/cairns';
import { HOLLOW_FIRST } from '../rules/hollow';
import { partsOf } from '../rules/hollow-wide';
import { Land } from '../rules/land';
import { LANDS, type LandName } from '../rules/lands';
import type { WorldMap } from '../rules/map';
import { thingInfo, type Thing } from '../rules/things';
import type { AdventureSave } from './adventure-save';
import type { Database, Save } from './save';
import type { WildSave } from './wild-save';

/** Which land may follow which. The new one has to keep the numbers of every tree, bush and rock that it shares with the old one. */
const MOVES: { readonly [From in LandName]?: readonly LandName[] } = { 'forest-1': ['forest-2', 'forest-3', 'forest-4', 'forest-5', 'forest-6', 'forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-2': ['forest-3', 'forest-4', 'forest-5', 'forest-6', 'forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-3': ['forest-4', 'forest-5', 'forest-6', 'forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-4': ['forest-5', 'forest-6', 'forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-5': ['forest-6', 'forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-6': ['forest-7', 'forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-7': ['forest-8', 'forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-8': ['forest-9', 'forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-9': ['forest-10', 'forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-10': ['forest-11', 'forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-11': ['forest-12', 'forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-12': ['forest-13', 'forest-14', 'forest-15', 'forest-16'], 'forest-13': ['forest-14', 'forest-15', 'forest-16', 'gear-1', 'gear-2'], 'forest-14': ['forest-15', 'forest-16'], 'forest-15': ['forest-16'], 'gear-1': ['gear-2'] };
const AROUND = 1.2; // tiles kept free of trees, bushes and rocks around what people built

/** What belongs to the Hollow itself: the cairn puzzle, the chest that needs the key, and glowcaps that grow there. */
const ofHollow = ({ kind, state }: Thing) => kind === 'cairns' || kind === 'cairn_slab' || (kind === 'chest' && state.recipe === 'thorn_sword');
/** Takes that along when the Hollow is somewhere else now, just as far as the Hollow went. Returns whether it is. */
function moveHollow({ wild: was }: WorldMap, map: WorldMap, shared: ReadonlySet<number>, wild: WildSave, adventure?: AdventureSave) {
  const from = was?.hollowAt, to = map.wild?.hollowAt;
  if (!from || !to || (from.x === to.x && from.z === to.z)) return false;
  // Trees and plants there grow again. Their numbers may mean others now.
  for (const id of wild.changes().felled) if (id >= HOLLOW_FIRST && !shared.has(id)) wild.regrow(id);
  if (!adventure) return true;
  const land = new Land(map, [], wild.changes()), clear = (x: number, z: number) => wild.clear(land.clear(Math.floor(x), Math.floor(z)));
  for (const thing of adventure.load().things) {
    if (ofHollow(thing)) { const x = thing.x - from.x + to.x, z = thing.z - from.z + to.z; adventure.thing({ ...thing, x, z }); clear(x, z); }
    // These grow at their new spots when the world starts. One that somebody dropped elsewhere stays.
    else if (thing.kind === 'pickup' && (thing.state.item === 'glowcap' || thing.state.item === 'rose_truffle') && was.hollow!(thing.x, thing.z) > 0) adventure.thingGone(thing.id);
  }
  adventure.note('gathering:glowcap', false); adventure.note('gathering:rose_truffle', false);
  const cairns = cairnsSpot(map)!;
  for (let across = -4; across <= 4; across++) for (let down = -4; down <= 2; down++) { const { x, z } = beside(cairns, across, down); clear(x, z); }
  return true;
}

/**
 * Nothing that people made is lost. What they built stays where it is, and new trees, bushes and rocks in its way are taken away.
 * Loose things that would end up in water or inside something solid go to the nearest free spot.
 */
export function moveLand(db: Database, to: LandName, wild: WildSave, save: Save, adventure?: AdventureSave) {
  const from = wild.land;
  if (from === to || !MOVES[from]?.includes(to)) return;
  try {
    db.together(() => {
      const before = LANDS[from](), map = LANDS[to](), objects = save.objects(), were = new Map(before.scenery.map(s => [s.id, s]));
      // Numbers that still mean the same tree, bush or rock.
      const shared = new Set(map.scenery.filter(({ id, x, z }) => { const was = were.get(id); return was?.x === x && was.z === z; }).map(s => s.id)), hollowMoved = moveHollow(before, map, shared, wild, adventure);
      // Glowcaps grow again in all of it, also in a part that is new.
      if (adventure && !hollowMoved && before.wild?.hollow && partsOf(map.wild).length > partsOf(before.wild).length) {
        for (const { id, kind, state, x, z } of adventure.load().things) if (kind === 'pickup' && state.item === 'glowcap' && before.wild.hollow(x, z) > 0) adventure.thingGone(id);
        adventure.note('gathering:glowcap', false);
      }
      const things = adventure?.load().things ?? [];
      const old = new Land(before, objects, wild.changes());
      const built = [...objects.map(o => ({ x: o.x + 0.5, z: o.z + 0.5 })), ...things.filter(t => t.kind !== 'pickup' && t.kind !== 'loot' && !ofHollow(t))];
      for (const s of map.scenery)
        if (!shared.has(s.id) && (s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'bush' || s.kind === 'rock') && built.some(b => Math.hypot(b.x - s.x, b.z - s.z) < s.radius + AROUND)) wild.fell(s.id);
      const land = new Land(map, objects, wild.changes());
      for (const thing of things)
        // What stood close to a tree already stays there. Only what the new land gets in the way of has to go.
        if (!thingInfo(thing.kind).grid && old.isFree(thing.x, thing.z) && !land.isFree(thing.x, thing.z)) adventure!.thing({ ...thing, ...land.nearestFree(thing.x, thing.z) });
      wild.moveTo(to);
    });
  } catch (error) {
    // Better the old land than no world at all.
    wild.land = from;
    console.error(`Couldn't move this world from ${from} to ${to}`, error);
  }
}
