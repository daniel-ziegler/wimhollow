// What this browser knows about the Thistle Bow: which arrows are where. view/features/bow.ts fills it in.
import type { Vector3 } from 'three';
import type { Element } from '../rules/features/build';
import type { Game } from './game';
import type { Stuck } from './view/features/cores';

export interface SeenArrow {
  id: number; by: number; element: Element | null; /** The slow one of the Silver Bow. */ ray: boolean;
  /** Where it began, which way, how far, and when. */
  x: number; z: number; dir: number; far: number; at: number;
  /** How many more enemies it goes through, and whom it went through already, as this browser sees it. */
  through: number; past: Set<number>;
  /** When it came down, or 0, and when it fades. */
  down: number; until: number;
  /** It is on its way into an enemy: how far that is along its way, and since when this browser waits there for the server's word. */
  meets: { far: number; at: number } | null;
  /** The enemy it is stuck in, or null for one that stands still, and where in it: how it goes along with the body, and where its tip was in the last picture and which way it pointed. */
  stuck: { imp: number | null; boss: boolean; in: Stuck; at: Vector3; way: Vector3 } | null;
  /** Where it fell down when that enemy was beaten. */
  fell: { x: number; y: number; z: number; at: number } | null;
}
export interface BowState { arrows: SeenArrow[] }
const all = new WeakMap<Game, BowState>();
export const bowOf = (game: Game): BowState => all.get(game) ?? all.set(game, { arrows: [] }).get(game)!;
