// The builder's wand in this browser: whether it is out, what it would build, and where.
// The screen (ui/features/building.ts) moves it, and the drawing (view/features/building.ts) shows it.
import type { Piece, Plan } from '../rules/features/building-plan';
import type { Thing } from '../rules/things';

export type WandTool = Piece | 'take';
/** What a press would do at the pointer. */
export type Aim = { build: Piece; plan: Plan; allowed: boolean } | { take: Thing };

class Building {
  /** Whether the wand is out, so that the ground is for building. */
  out = false;
  tool: WandTool = 'wall';
  /** For a piece that stands alone: 0 along x, 1 along z. Walls and doors next to others line up by themselves. */
  turn: 0 | 1 = 0;
  /** null when the pointer is elsewhere or too far away. */
  aim: Aim | null = null;
}
/** You have one wand in hand, so there is one of these. */
export const wand = new Building();
