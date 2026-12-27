// What this browser knows about the Thistle Bow and the Spool Quiver: whose next shot looses many, and which arrows are where. view/features/bow.ts fills it in.
import type { Element } from '../rules/features/build';
import type { Game } from './game';

export interface SeenArrow {
  id: number; by: number; element: Element | null; hot: boolean; /** The slow one of the Silver Bow. */ ray: boolean;
  /** Where it began, which way, how far, and when. */
  x: number; z: number; dir: number; far: number; at: number;
  /** How many more enemies it goes through, and whom it went through already, as this browser sees it. */
  through: number; past: Set<number>;
  /** When it came down, or 0, and when it fades. */
  down: number; until: number;
  /** It is on its way into an enemy: how far that is along its way, and since when this browser waits there for the server's word. */
  meets: { far: number; at: number } | null;
  /** The enemy it is stuck in, or null for one that stands still, and where in it: which way it points from the way that one faces, how high its tip is, how steeply it points down, and how far before the middle it stops. */
  stuck: { imp: number | null; boss: boolean; x: number; z: number; turn: number; high: number; dips: number; deep: number } | null;
  /** Where it fell down when that enemy was beaten. */
  fell: { x: number; y: number; z: number; at: number } | null;
  /** When it was called, or 0, and where it was then. */
  called: number; from: { x: number; y: number; z: number };
}
export interface BowState { readonly nocked: Map<number, { count: number; at: number }>; arrows: SeenArrow[] }
const all = new WeakMap<Game, BowState>();
export const bowOf = (game: Game): BowState => all.get(game) ?? all.set(game, { nocked: new Map(), arrows: [] }).get(game)!;
