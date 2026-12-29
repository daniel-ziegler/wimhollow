// The puzzles that lie in the ground (rules/cave.ts), as this browser knows them: which there are, and how each stands for you.
import { risesOn, type Old } from '../rules/cave';
import { oldCairns, placeOf } from '../rules/features/cairns';
import { gardensOf } from '../rules/features/puzzle-places';
import type { WorldMap } from '../rules/map';
import type { ThingState } from '../rules/things';
import type { Game } from './game';

const lists = new WeakMap<WorldMap, readonly Old[]>();
export function oldOn(map: WorldMap): readonly Old[] {
  let all = lists.get(map);
  if (!all) lists.set(map, all = risesOn(map) ? [...gardensOf(map, true).filter((g): g is typeof g & Old => g.cave !== undefined), ...oldCairns(map)] : []);
  return all;
}
/** The state of each, by its id. */
export function oldStates({ land }: Pick<Game, 'land'>): ReadonlyMap<string, ThingState> {
  const states = new Map<string, ThingState>();
  for (const { state } of land.ofKind('garden')) states.set(String(state.board), state);
  for (const thing of land.ofKind('cairns')) states.set(placeOf(thing), thing.state);
  return states;
}
