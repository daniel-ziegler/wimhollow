// What this browser knows about the Wooden Bow: which arrows are where. view/features/bow.ts fills it in.
import type { Vector3 } from 'three';
import type { Element } from './pack/look';
import type { Game } from './game';
import type { Stuck } from './view/features/cores';

export interface SeenArrow {
  /** The server's number for it. Below 0 as long as only this browser knows of it: it leaves the string in the same picture as the string goes, and the server's word comes a moment later. */
  id: number; by: number; element: Element | null; /** The slow one of the Birch Bow. */ ray: boolean; /** The big one of the Wooden Bow, which flies straight on and fades. */ heavy: boolean;
  /** When the server's word came. */
  sure: number;
  /** Where it began, which way, how far, and when. */
  x: number; z: number; dir: number; far: number; at: number;
  /** How far beside that way it still is. It leaves the string, which is not in the middle of whoever shoots, and so nothing jumps. */
  aside: Vector3;
  /** How many more enemies it goes through, and whom it went through already, as this browser sees it. */
  through: number; past: Set<number>;
  /** How long it stays once it came down, when it did, or 0, and when it is gone. */
  /** One of the Emberwood Greatbow. */ great: boolean; /** Of its right click, which looks stronger. */ right?: boolean; /** The third of its combo, with everything they have. */ last?: boolean; lies: number; down: number; until: number;
  /** It is on its way into an enemy: whom, how far that is along its way, since when, and whether the server says so too. */
  meets: { who: number | null; far: number; at: number; sure: boolean } | null;
  /** The enemy it is stuck in, or null for one that stands still, and where in it: how it goes along with the body, and where its tip was in the last picture and which way it pointed. */
  stuck: { imp: number | null; boss: boolean; in: Stuck; at: Vector3; way: Vector3 } | null;
  /** Where it was as it came down and which way it pointed, from where it settles in. */
  came: { at: Vector3; way: Vector3 } | null;
  /** Where it fell down when that enemy was beaten. */
  fell: { x: number; y: number; z: number; at: number } | null;
}
export interface BowState { arrows: SeenArrow[] }
const all = new WeakMap<Game, BowState>();
export const bowOf = (game: Game): BowState => all.get(game) ?? all.set(game, { arrows: [] }).get(game)!;
