// Moves a saved world to newer land. This happens once, when a world starts whose land in lands.ts has changed.
// Going back to older code doesn't undo it.
import { Land } from '../rules/land';
import { LANDS, type LandName } from '../rules/lands';
import { thingInfo } from '../rules/things';
import type { AdventureSave } from './adventure-save';
import type { Database, Save } from './save';
import type { WildSave } from './wild-save';

/** Which land may follow which. The new one has to keep the numbers of every tree, bush and rock that it shares with the old one. */
const MOVES: { readonly [From in LandName]?: readonly LandName[] } = { 'forest-1': ['forest-2', 'forest-3'], 'forest-2': ['forest-3'] };
const AROUND = 1.2; // tiles kept free of trees and bushes around what people built

/**
 * Nothing that people made is lost. What they built stays where it is, and new trees and bushes in its way are felled.
 * Loose things that would end up in water or inside something solid go to the nearest free spot.
 */
export function moveLand(db: Database, to: LandName, wild: WildSave, save: Save, adventure?: AdventureSave) {
  const from = wild.land;
  if (from === to || !MOVES[from]?.includes(to)) return;
  try {
    db.together(() => {
      const before = LANDS[from](), map = LANDS[to](), objects = save.objects(), things = adventure?.load().things ?? [], shared = new Set(before.scenery.map(s => s.id));
      const old = new Land(before, objects, wild.changes());
      const built = [...objects.map(o => ({ x: o.x + 0.5, z: o.z + 0.5 })), ...things.filter(t => t.kind !== 'pickup')];
      for (const s of map.scenery)
        if (!shared.has(s.id) && (s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'bush') && built.some(b => Math.hypot(b.x - s.x, b.z - s.z) < s.radius + AROUND)) wild.fell(s.id);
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
