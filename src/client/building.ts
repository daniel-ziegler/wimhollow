// The builder's wand in this browser, or the stone walls in hand, which build in the same way: whether it is out, what it would build, and where.
// The screen (ui/features/building.ts) moves it, and the drawing (view/features/building.ts) shows it.
import type { Piece, Plan } from '../rules/features/building-plan';
import type { Thing } from '../rules/things';

export type WandTool = Piece | 'take';
/** What a press would do at the pointer. */
export type Aim = { build: Piece; plan: Plan; allowed: boolean; /** The same piece is there already. */ done: boolean } | { take: Thing };

class Building {
  /** Whether the wand is out, so that the ground is for building. */
  out = false;
  tool: WandTool = 'wall';
  /** What is in hand: the wand, or a stone wall. */
  kit: 'wand' | 'stone' = 'wand';
  /** null when the pointer is elsewhere or too far away. */
  aim: Aim | null = null;
  /** Puts it away. The bag sets it, because it knows what is in hand. */
  stop: () => void = () => {};
}
/** You have one wand in hand, so there is one of these. */
export const wand = new Building();
