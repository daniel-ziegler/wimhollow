// The places that goals and Wim lead to in the world that everyone plays in, for the tests and for "npm run ways".
import { signOf } from '../src/rules/cave';
import { NEW_ADVENTURE, Adventure } from '../src/rules/adventure';
import { oldPuzzles } from '../src/rules/features/cave-doors';
import { towardsRiver } from '../src/rules/features/canoe';
import { BEFORE_GATE } from '../src/rules/features/mending';
import { traderSpot } from '../src/rules/features/trader';
import type { Land } from '../src/rules/land';
import type { WorldMap } from '../src/rules/map';
import { ARRIVES, DOOR, fromMarket } from '../src/rules/market';
import { inWest, westBy } from '../src/rules/moved';
import { mountainOf } from '../src/rules/mountain';
import { INSIDE_GATE } from '../src/rules/trader-beach';
import { revivedOn } from '../src/rules/waterfall';
import { World } from '../src/rules/world';

export interface Spot { x: number; z: number }
let adventure: Adventure;
/** That land with everything that a new world has on it, and with the gate at the beach and the moon door open. */
export function landWithDoorsOpen(map: WorldMap): Land {
  const skip = () => {};
  adventure = new Adventure(new World(map), NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell: skip }, false, true, true);
  for (let i = 0; i < 40; i++) adventure.step();
  for (const kind of ['beach_gate', 'moon_door'] as const) for (const thing of adventure.thingsOf(kind)) adventure.change(thing, { open: true });
  return adventure.land;
}
/** Where toMarket in client/market.ts leads: the door, the place behind it, and the round gate. */
export const marketStops = (map: WorldMap) => ({ door: fromMarket(DOOR.r, DOOR.u + 1.3, westBy(map)), arrives: fromMarket(ARRIVES.r, ARRIVES.u, westBy(map)), gate: inWest(map, BEFORE_GATE) });
/** Everywhere else, by name. */
export function goalPlaces(land: Land): Record<string, Spot> {
  const { map } = land, places: Record<string, Spot> = { waterfall: revivedOn(map), Seamantis: map.mantis!, Wartlock: map.boss!, river: towardsRiver(land, map.boss!)!, Ondalo: traderSpot(map)!, 'beach gate': inWest(map, INSIDE_GATE), mountain: mountainOf(map)!.beforeVeil, Tollstorm: map.ram! };
  for (const shrine of adventure.thingsOf('shrine')) places[`shrine ${shrine.state.name}`] = shrine;
  for (const puzzle of oldPuzzles(adventure)) places[`puzzle ${puzzle.id}`] = signOf(puzzle);
  for (const region of map.places?.regions ?? []) places[`${region.name}`] = region;
  return Object.fromEntries(Object.entries(places).map(([name, { x, z }]) => [name, { x, z }]));
}
