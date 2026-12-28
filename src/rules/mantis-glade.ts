// The glade in the forest where the Seamantis hangs, beside the stone path to the Hollow. It was almost open before: only what stood in the way of the fight is gone.
// Nothing new stands here, so nothing can end up in the way of what people built.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import type { Wild } from './forest';
import { seenFrom } from './hollow';
import type { Scenery, WorldMap } from './map';

/** Where she hangs, and how far the ground is open to every side. */
const GLADE = { x: 86, z: 98, radius: 12 };
interface Glade { readonly x: number; readonly z: number; readonly radius: number; /** The glade ends at a line through this spot. `toX` and `toZ` point from it into the glade. */ readonly edge?: { readonly x: number; readonly z: number; readonly toX: number; readonly toZ: number } }
/** How far up the screen a treetop hides what is behind it, and how far to the sides. */
const HIDES = 6, CROWN = 1.6;
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** The same land with her glade in it. Everything that stays keeps its place and number. */
export function withGlade(land: WorldMap, { edge, ...glade }: Glade = GLADE): WorldMap {
  const old = land.wild!, { radius } = glade;
  /** How far past that line a spot is, on the side away from her. */
  const beyond = (x: number, z: number) => (edge ? (edge.x - x) * edge.toX + (edge.z - z) * edge.toZ : -99);
  const stays = (s: Scenery) => {
    if (beyond(s.x, s.z) > 1) return true;
    const [right, up] = seenFrom(glade, s.x, s.z);
    if (s.kind !== 'oak' && s.kind !== 'hollowtree') return length(right, up) >= radius;
    // The nearest that any part of the tree comes, from its foot to its top.
    return length(right, up > 0 ? up : Math.min(0, up + HIDES)) >= radius + CROWN;
  };
  const scenery = land.scenery.filter(stays), left = new Set(scenery.map(s => s.id));
  const wild: Wild = {
    ...old,
    // Flowers in it, and the woods as they were a little further out.
    woods: (x, z) => { const out = Math.min(1, Math.max(0, Math.max(length(x - glade.x, z - glade.z) - radius, beyond(x, z)) / 4)); return old.woods(x, z) * out; },
    scenery: (cx, cz) => old.scenery(cx, cz).filter(stays),
  };
  return { ...land, scenery, ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || left.has(s.of)) }), wild, mantis: { ...glade } };
}
