// The puzzles that lie in the ground (rules/cave.ts), as this browser knows them: which there are, and how each stands for you.
import { caveIn, isInside, risesOn, type Old } from '../rules/cave';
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
/** What it says to whoever stands in a cave. */
export const OUT = 'step outside first';
/** Whether you stand inside one of their caves, where nothing can be put down. */
export function inCave(game: Game): boolean {
  const at = oldOn(game.land.map).find(o => isInside(o, game.position));
  return at !== undefined && caveIn(oldStates(game).get(at.id)) > 0;
}
/** Why something can't go there, for this person. The ground of an old puzzle stays free for its cave, also once nobody sees either of them any more. */
export function whyHere(game: Game, why: string, at: { readonly x: number; readonly z: number }): string {
  if (!/^too close to a puzzle/i.test(why)) return why;
  const states = oldStates(game), far = (o: Old) => Math.hypot(o.x - at.x, o.z - at.z), old = [...oldOn(game.land.map)].sort((a, b) => far(a) - far(b))[0], state = old && states.get(old.id);
  if (!old || !(state?.gone === true || caveIn(state) > 0)) return why;
  const words = caveIn(state) > 0 && isInside(old, game.position) ? OUT : 'an old cave lies below';
  return why.startsWith('T') ? words[0]!.toUpperCase() + words.slice(1) : words;
}
