// The cooking station: a fire with a pot that grows in its place, step by step. What each step costs and brings, in one list. How people cook at it is in features/cooking.ts, its shapes in client/view/kitchen.ts.
import type { Items } from './items';

/** Where a dish is made. */
export type How = 'pot' | 'pan' | 'board' | 'oven';
export const MADE: Readonly<Record<How, string>> = { pot: 'in the pot', pan: 'in the pan', board: 'on the board', oven: 'in the oven' };
export interface Step {
  name: string;
  /** What growing to it takes out of the bag, and how many different dishes the recipe book must have by then. */
  needs: Items; dishes: number;
  /** How likely a dish comes out boosted. */
  boost: number;
  /** What is new, in short lines for players. */
  brings: readonly string[];
}
/** The first is the fire as people build it. Every number here is a first guess. */
export const STATION: readonly Step[] = [
  { name: 'Campfire Pot', needs: {}, dishes: 0, boost: 0, brings: ['Soups, stews and puddings'] },
  { name: 'Pan and Board', needs: { birch_wood: 4, stone: 10, beeswax: 2 }, dishes: 3, boost: 0.05, brings: ['A pan for roasts and skewers', 'A board and a flint knife for salads'] },
  { name: 'Stone Kitchen', needs: { oak_wood: 6, amber: 4, stone: 15 }, dishes: 6, boost: 0.1, brings: ['Seasoning: a fourth ingredient', 'An amber knife that needs fewer taps'] },
  // Nine dishes can be made by then. One is left over, so nobody has to find every last page first.
  { name: 'Toadstool Kitchen', needs: { dawnsilver: 8, redwood: 4, iron_nugget: 2, stone: 20 }, dishes: 8, boost: 0.15, brings: ['An oven for pies, the dishes that last longest', 'A ghost that chops for you'] },
];
/** From which step on there is a pan, a board and so on. */
export const SINCE: Readonly<Record<How, number>> = { pot: 1, pan: 2, board: 2, oven: 4 };
/** From which step on a fourth ingredient can go in, see SEASONS in dishes.ts. */
export const SEASONS_FROM = 3;
/** The step of a fire, from 1. Fires from before they could grow have none. */
export const stepOf = ({ state }: { readonly state: Readonly<Record<string, unknown>> }) => Math.min(STATION.length, Math.max(1, Math.floor(Number(state.step) || 1)));
export const can = (step: number, how: How) => step >= SINCE[how];

/** How long the buffs of a dish work, in milliseconds: the better the way it is made, the longer. Those of a raw plant work for 3 minutes. */
export const LASTS: Readonly<Record<How, number>> = { pot: 270_000, pan: 360_000, board: 360_000, oven: 540_000 };
/** How much longer a boosted dish works than a plain one. */
export const LONGER = 2;

/** Which way it stands, in radians: across the picture, so that everything on it shows. */
export const TURN = 0.62;
/** How far it reaches to the left and right of the fire at each step, where nobody can walk through it. */
const REACHES = [[0, 0], [-1.6, 1.15], [-1.75, 1.3], [-1.8, 1.55]] as const;
/** A spot of the station in the world: `across` along its bar, `ahead` toward whoever cooks. */
export const beside = ({ x, z }: { x: number; z: number }, across: number, ahead = 0) => ({ x: x + across * Math.cos(TURN) + ahead * Math.sin(TURN), z: z - across * Math.sin(TURN) + ahead * Math.cos(TURN) });
/** The point of a station that is nearest to a spot. */
export function nearestAlong(at: { x: number; z: number }, step: number, to: { x: number; z: number }) {
  const [least, most] = REACHES[step - 1]!;
  return beside(at, Math.max(least, Math.min(most, (to.x - at.x) * Math.cos(TURN) - (to.z - at.z) * Math.sin(TURN))));
}
/** Points all along it, half a tile apart. */
export function along(at: { x: number; z: number }, step: number) {
  const [least, most] = REACHES[step - 1]!, many = Math.ceil((most - least) / 0.5);
  return Array.from({ length: many + 1 }, (_, i) => beside(at, many ? least + (most - least) * i / many : 0));
}
