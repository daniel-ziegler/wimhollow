// Where a seed or workbench in hand would go. The screen (ui/features/placing.ts) works it out for each picture,
// the drawing (view/features/placing.ts) shows it there, and adventuring.ts puts it there on a click or tap.
import { USE_REACH } from '../rules/config';
import { cropOf } from '../rules/crops';
import { canoeSpot } from '../rules/features/canoe';
import { chestSpot } from '../rules/features/building-plan';
import { benchSpot } from '../rules/features/crafting';
import { emptyPlanterAt, planterSpot, plotSpot } from '../rules/features/farming';
import { whyNotPlant } from '../rules/features/plants';
import type { ItemId } from '../rules/items';
import type { Spot } from '../rules/spots';
import type { Game } from './game';

export interface Ghost extends Spot { item: ItemId; allowed: boolean; /** How it is turned, in radians, if the place says so. */ way?: number }
/** One item is in hand, so there is one of these. */
export const placing: { ghost: Ghost | null } = { ghost: null };

/** Seeds that grow only in a planter. */
const IN_PLANTERS = ['dewberry_seed', 'bellsquash_seed', 'moonmorel_seed', 'cloudberry_seed', 'starberry_seed'] as const;
/** An empty planter this close is near enough to ask for a seed, in tiles. */
const PLANTER_NEAR = 12;
/** Gem seeds too, in worlds that have planters. */
export const needsPlanter = (item: ItemId, gear: boolean) => (IN_PLANTERS as readonly ItemId[]).includes(item) || (gear && item === 'gem_seed');
/** Whether there is somewhere for it: a seed that needs a planter has to wait until an empty one is near. */
export const hasPlaceFor = ({ land, position, gear }: Game, item: ItemId): boolean => !needsPlanter(item, gear)
  || [...land.things.values()].some(t => t.kind === 'planter' && cropOf(t) === null && Math.hypot(t.x - position.x, t.z - position.z) < PLANTER_NEAR);

const peopleIn = (game: Game) => [...game.people.values()].map(p => (p.id === game.you ? game.position : p.shown));
/** Where each item may go near a spot, by the same rules as on the server, or null. */
const PLACES: { readonly [I in ItemId]?: (game: Game, x: number, z: number) => (Spot & { way?: number }) | null } = {
  canoe: ({ land }, x, z) => canoeSpot(land, x, z),
  gem_seed: ({ land, gear }, x, z) => { const planter = emptyPlanterAt(land, x, z); return planter ? { x: planter.x, z: planter.z } : gear || whyNotPlant(land, x, z) ? null : { x, z }; },
  ...Object.fromEntries(IN_PLANTERS.map(seed => [seed, ({ land }: Game, x: number, z: number) => emptyPlanterAt(land, x, z)])),
  workbench: (game, x, z) => benchSpot(game.land, peopleIn(game), x, z),
  cooking_fire: (game, x, z) => benchSpot(game.land, peopleIn(game), x, z, 'cooking_fire'),
  chopping_table: (game, x, z) => benchSpot(game.land, peopleIn(game), x, z, 'chopping_table'),
  storage_chest: (game, x, z) => chestSpot(game.land, peopleIn(game), x, z),
  planter: (game, x, z) => planterSpot(game.land, peopleIn(game), x, z),
  garden_plot: (game, x, z) => plotSpot(game.land, peopleIn(game), x, z),
};
/** How far in front of you it goes when no mouse points anywhere, in tiles. */
const AHEAD: { readonly [I in ItemId]?: number } = { gem_seed: 1.15, workbench: 1.5, storage_chest: 1.4, planter: 1.3, garden_plot: 1.9, cooking_fire: 1.5, chopping_table: 1.9, canoe: 1.9 };
/** Which ways to try then, from where you look, in radians. */
const ASIDE = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI];
/** A little less than the reach, so that you can still take a step before the server hears of it. */
const REACH = USE_REACH - 0.05;

/** Toward a point on the ground, but never further than you reach. */
export function ghostAt(game: Game, item: ItemId, { x, z }: Spot): Ghost {
  const me = game.position, far = Math.hypot(x - me.x, z - me.z), k = far > REACH ? REACH / far : 1, at = { x: me.x + (x - me.x) * k, z: me.z + (z - me.z) * k };
  const spot = PLACES[item]?.(game, at.x, at.z);
  return { item, ...(spot ?? at), allowed: Boolean(spot) };
}
/** In front of you, or beside you when there is no room. */
export function ghostAhead(game: Game, item: ItemId): Ghost {
  const { x, z, facing } = game.position, far = AHEAD[item] ?? 1.2;
  let first: Ghost | null = null;
  for (const aside of ASIDE) {
    const ghost = ghostAt(game, item, { x: x + Math.sin(facing + aside) * far, z: z + Math.cos(facing + aside) * far });
    if (ghost.allowed) return ghost;
    first ??= ghost;
  }
  return first!;
}
