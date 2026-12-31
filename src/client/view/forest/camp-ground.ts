// The ground of the enemy camps takes on the area that they lie in: its grass, its plants and its bushes, only a little lighter, so that a camp still shows from afar.
// Only the drawing knows this. The land itself is the same as before.
import { inCamp } from '../../../rules/camps-land';
import type { Wild } from '../../../rules/forest';
import type { Scenery, WorldMap } from '../../../rules/map';

/** What the light on the grass is multiplied by in the middle of a camp, and over how many tiles from its edge it gets there. */
const LIGHTER = 1.3, OVER = 3.5;
/** The same on violet ground, which is darker, so that less of a change would show. */
const VIOLET = 1.5;
/** How many colors the bushes of the Mushroom Hollow come in. */
const BUSHES = 3;

/** The same land for drawing: the islands of the lab grow what the camps' own areas grow, and bushes on violet ground are violet. */
export function inItsArea(wild: Wild): Wild {
  const { homes, hollow, scenery } = wild, known = new Map<number, readonly Scenery[]>();
  return {
    ...wild, ...(homes && { area: homes }),
    ...(hollow && { scenery: (cx: number, cz: number) => {
      const key = (cz + 50) * 1000 + cx, before = known.get(key);
      if (before) return before as Scenery[];
      const all = scenery(cx, cz), green = (s: Scenery) => s.kind === 'bush' && s.look === undefined && hollow(s.x, s.z) > 0.5, own = all.some(green) ? all.map(s => (green(s) ? { ...s, look: 1 + s.id % BUSHES } : s)) : all;
      known.set(key, own);
      return own;
    } }),
  };
}

/** How much lighter the grass is at a spot than in the area around, 1 for no change. */
export function campLight(map: Pick<WorldMap, 'camps' | 'wild'>): (x: number, z: number) => number {
  const { camps = [], wild } = map;
  const full = (x: number, z: number) => ((wild?.hollow?.(x, z) ?? 0) > 0.5 ? VIOLET : LIGHTER);
  if (wild?.homes) return full;
  return (x, z) => { let most = 0; for (const site of camps) most = Math.max(most, inCamp(site, x, z)); return most > 0 ? 1 + (full(x, z) - 1) * Math.min(1, most / OVER) : 1; };
}
