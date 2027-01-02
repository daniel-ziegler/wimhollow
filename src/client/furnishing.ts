// Furnishing in this browser: which packs you have and what you have put away, as the rules last told (rules/features/furnishing.ts), what you are holding, and whether it fits there.
// The screen (ui/features/furnishing.ts) moves it, the drawing (view/features/furnishing.ts) shows it, and Ondalo's wares ask for the packs.
import type { Furnished } from '../rules/features/furnishing';
import type { PieceId, Stands } from '../rules/furniture';
import type { Thing } from '../rules/things';

/** A piece in your hands. from: the number of the one that you picked up, or 0 for one from the list. */
export interface Held { piece: PieceId; way: number; from: number }

class Furnishing {
  has: Furnished = { packs: [], kept: {} };
  /** Whether you are furnishing right now. */
  out = false;
  held: Held | null = null;
  /** Whether the last piece in hand hangs on a wall. */
  hung = false;
  /** Whether you work on what hangs on walls, also while your hands are empty to move the next one. Then the walls of a house stand whole, as for windows (view/things.ts). */
  get hanging(): boolean { return this.out && this.hung; }
  /** Where what you hold would stand, and why it can't, if it can't. */
  at: Stands | null = null;
  why: string | null = null;
  /** It would hang on the side of a wall that you don't see. */
  behind = false;
  /** The piece under the pointer while your hands are empty. */
  over: Stands | null = null;
  /** The next press takes that piece back, so its mark is red. */
  taking = false;
  /** These don't show, because you hold them, or because they are on their way to where you set them down. */
  readonly away = new Set<number>();
  /** Puts away whatever is in hand. folds: closes the inventory above the bar too. The bag sets it. */
  empties: (folds?: boolean) => void = () => {};
  /** What the tray (ui/features/tray.ts) asks of its screen, which sets these. */
  hands: { start(): void; stop(): void; take(piece: PieceId): void; canMake(piece: PieceId): boolean; drop(): void; turn(by: number): void; set(): void; putAway(id?: number): void; pieceAt(point: { x: number; y: number }): Thing | null } | null = null;
  /** Something in it changed. The tray sets it. */
  shown: () => void = () => {};
  /** Ondalo's list draws itself again when you have a new pack. */
  heard: () => void = () => {};
}
/** You have one pair of hands, so there is one of these. */
export const furnishing = new Furnishing();
