// The builder's wand in this browser, or the stone walls in hand, which build in the same way: whether it is out, what it would build, and where.
// The screen (ui/features/building.ts) moves it, and the drawing (view/features/building.ts) shows it.
import { TRY } from './address';
import type { Piece, Plan, RoofSwap } from '../rules/features/building-plan';
import type { Items } from '../rules/items';
import type { Thing } from '../rules/things';
import { PLAIN, type Finish } from '../rules/house';
import { STRAIGHT, type Form } from '../rules/wall-forms';

/** The page for trying the building screen (/?test=tray): the tray is open from the beginning, beside houses to build on. */
export const TRIES_TRAY = TRY.includes('show=tray');
export type WandTool = Piece | 'take';
/** What a press would do at the pointer. */
export type Aim = { build: Piece; plan: Plan; finish: Finish; /** What was chosen for it, without what is there already: for a window in a wall, only the window. */ asked: Finish; /** The story that you build on. */ story: number; allowed: boolean; /** Why it can't stand here, in words, and what the bag lacks for it. */ why: string | null; lacks: string | null; /** The same piece is there already. */ done: boolean; /** It would fit here if it were rotated. */ misfit?: boolean; /** A roof window or a chimney that isn't on a roof that fits: which way it looks, in eighths, and how far the roof under it is from its edge. */ loose?: { way: number; away: number }; /** What it takes from the bag. */ cost: Items; /** The other half of a slanting piece (long-walls.ts). allowed, why and lacks are for both. */ also?: Built; /** Over a roof that stands: all of it becomes this kind. */ swap?: RoofSwap } | { take: Thing; why: string | null; also?: Thing };
export type Built = Extract<Aim, { build: Piece }>;

class Building {
  /** Whether the wand is out, so that the ground is for building. */
  out = false;
  tool: WandTool = 'wall';
  /** How a wall, floor or door is to stand (rules/wall-forms.ts, formFor in building-plan.ts). It turns only when someone rotates it. */
  form: Form = STRAIGHT;
  turn = 0;
  /** The finish that was in hand when someone last rotated it. A roof that stands turns its ridge only for a piece that was rotated since it was chosen. */
  rotated: Finish | null = null;
  /** Whether a press puts up, or would here, a slanting piece of two halves (long-walls.ts), which takes twice as much. */
  long = false;
  /** Its style, whether a wall has a window and whether a floor is raised. */
  finish: Finish = PLAIN;
  /** What is in hand: the wand, or a stone wall. */
  kit: 'wand' | 'stone' = 'wand';
  /** Whether taking back is about roofs: it came from a roof in hand, or the tray shows its roofs. */
  takesRoofs = false;
  /** Whether you work on a roof. Then the one over you is solid, and otherwise it is away while you are under it (view/things.ts). */
  get roofing(): boolean { return this.out && (this.tool === 'roof' || (this.tool === 'take' && this.takesRoofs)); }
  /** Whether taking back is about walls, windows or doors, in the same way. */
  takesWalls = false;
  /** Whether you work on walls, or on windows and doors, which go in them. Then all of them stand whole, and otherwise those that hide the room you are in are low (view/low.ts). */
  get walling(): boolean { return this.out && (this.tool === 'take' ? this.takesWalls : this.tool === 'wall' || this.tool === 'door' || this.tool === 'stone_wall' || this.tool === 'stone_gate'); }
  /** Whether a roof shows at a point of the page, in front of any furniture in the house. */
  roofAt: (x: number, y: number) => boolean = () => false;
  /** null when the pointer is elsewhere or too far away. */
  aim: Aim | null = null;
  /** Puts it away. The bag sets it, because it knows what is in hand. */
  stop: () => void = () => {};
  /** Takes it in hand. The bag sets it too. */
  start: () => void = () => {};
  /** What the tray needs from its screen: another way to stand, the picture of a form, and drawing it all again. */
  turnOn: () => void = () => {};
  pictureOf: (form: Form) => string = () => '';
  draw: () => void = () => {};
  /** Takes another piece, in the style of now. The tray sets it. */
  choose: (tool: Piece) => void = () => {};
  /** Something in it changed. The tray sets it. */
  shown: () => void = () => {};
}
/** You have one wand in hand, so there is one of these. */
export const wand = new Building();
