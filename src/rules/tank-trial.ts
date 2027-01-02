// On trial, only in the lab (`&tank`, client/alone.ts): a tank whose Turtle goes off. A Finisher builds a plate, a hit breaks it, and that sets off the patches of a chain that touch the Turtle.
// It lies on the rule of patch-touch.ts, where a patch helps all it touches, and nothing costs energy there (SPIRIT.free).
import type { ItemId } from './items';
import { FLASH } from './element-verbs';
import { CHAIN, PIECES, type PieceInfo } from './patchwork';
import { CHAINED, useTouch } from './patch-touch';
import { RINGS } from './ringing';
import { STRONG } from './strong-edge';
import { SPIRIT, type Energy } from './spirit';

/** breaks: whether a plate that breaks sets anything off. A switch on the page turns it off, to compare. */
export const TANK = { on: false, breaks: true, /** The page with Radiance: whatever it touches is called Radiant and brings Glow. */ radiant: false, /** The page with the Black Cat: a board that deals damage. */ cat: false, /** The page with a strong place on each piece of gear. */ edge: false, /** The page where hearts and the Bluebell answer what goes off beside them. */ hearts: false, /** crits: whether a critical hit sets off what touches the Lucky Penny. */ crits: true, /** The page with three pendants to swap, each with a Shift of its own (features/tank-pendants.ts). */ pendants: false };
/** What Shift does with each of them there. wait: until it can be done again, in milliseconds. */
export const PENDANTS: Record<Energy, { readonly name: string; readonly says: string; readonly wait: number }> = {
  blue: { name: 'Shell Up', says: 'Fills all your plates at once', wait: 12_000 },
  yellow: { name: 'Shatter', says: 'Breaks all your plates, one after another. Each hits everyone around you, and a Turtle goes off each time', wait: 8000 },
  white: { name: 'Encore', says: 'Sets off everything that your Finisher sets off', wait: 6000 },
};
/** part: what a plate from Shell Up takes off a hit. apart: between two plates that Shatter breaks, in milliseconds. damage, reach: what each of them does around you. */
export const SHIFTS = { part: 0.35, apart: 260, damage: 20, reach: 2.6 };
/** The board that Tobias played in the last playtest: item, x, y, turn. The Turtle lies where it touches the Seed Pod as well as the shield, and Radiance, the Echo Shell and the pendant made room for it. */
export const TANK_BOARD: readonly (readonly [ItemId, number, number, number])[] = [
  ['acorn_shield', 3, 2, 3], ['leather_boots', 5, 3, 3], ['blue_pendant', 5, 1, 0], ['grasshopper', 2, 2, 0], ['turtle', 4, 3, 0], ['firecracker', 4, 2, 0], ['echo_shell', 4, 1, 0], ['radiance_patch', 5, 2, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0],
];
/** The same with the heart between shield and Echo Shell, and the Bluebell between Turtle and boots. */
export const HEART_BOARD: typeof TANK_BOARD = [
  ['acorn_shield', 3, 2, 3], ['leather_boots', 5, 3, 3], ['blue_pendant', 5, 1, 0], ['grasshopper', 2, 2, 0], ['turtle', 4, 3, 0], ['firecracker', 4, 2, 0], ['echo_shell', 4, 1, 0], ['radiance_patch', 5, 2, 0], ['bluebell', 4, 4, 0], ['cloth_heart', 3, 1, 0],
];
/** The same with the greater Radiance, which touches the Echo Shell, the Seed Pod, the boots and the pendant at once. */
export const RADIANT_BOARD: typeof TANK_BOARD = [...TANK_BOARD.filter(([item]) => item !== 'radiance_patch' && item !== 'blue_pendant'), ['blue_pendant', 6, 1, 0], ['greater_radiance', 5, 1, 1]];
/** A board for damage around the Black Cat: Shadow patches in its area bring critical hits, and those set off the patches that touch the Lucky Penny. */
export const CAT_BOARD: typeof TANK_BOARD = [
  ['moonsliver', 3, 2, 0], ['leather_boots', 1, 5, 0], ['blue_pendant', 4, 5, 0], ['black_cat', 4, 2, 2], ['shadow_patch', 2, 2, 0], ['shadow_patch', 3, 1, 0], ['crow_feather', 5, 3, 0], ['lucky_penny', 4, 3, 0], ['firecracker', 4, 4, 0], ['echo_shell', 5, 4, 0], ['ladybird', 3, 5, 0],
];
/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useCat() {
  useTank();
  TANK.cat = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.lucky_penny = { ...all.lucky_penny!, chain: { starts: 'crits' } };
  (CHAINED as { [I in ItemId]?: string }).crow_feather = 'Each enemy you defeat sets off the patches it touches';
}
/** The same patches around other weapons, for the page with the gold notches. */
export const EDGE_BOARDS: { readonly [I in ItemId]?: typeof TANK_BOARD } = {
  acorn_shield: TANK_BOARD,
  moonsliver: [['moonsliver', 2, 3, 3], ['blue_pendant', 3, 2, 3], ['leather_boots', 2, 4, 1], ['grasshopper', 1, 3, 0], ['echo_shell', 2, 2, 0], ['firecracker', 3, 4, 0], ['turtle', 4, 4, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0], ['radiance_patch', 3, 5, 0]],
  bellringer: [['bellringer', 2, 2, 3], ['leather_boots', 1, 3, 3], ['blue_pendant', 4, 3, 2], ['echo_shell', 2, 4, 0], ['turtle', 1, 2, 0], ['firecracker', 4, 2, 0], ['grasshopper', 3, 1, 1], ['radiance_patch', 5, 2, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0]],
  cloud_staff: [['cloud_staff', 1, 3, 1], ['leather_boots', 2, 4, 1], ['blue_pendant', 3, 2, 1], ['echo_shell', 2, 2, 0], ['firecracker', 1, 4, 0], ['radiance_patch', 1, 5, 0], ['grasshopper', 3, 4, 3], ['turtle', 1, 2, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0]],
};
/** Without a number of patches for each piece of gear, and with one strong place on each. Call it after useTank. */
export function useEdge() {
  STRONG.on = true; TANK.edge = true; largeHearts();
}
/** What is better is larger, as the greater elements are already. */
function largeHearts() {
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.quilted_heart = { ...all.quilted_heart!, cells: [[0, 0], [1, 0]] }; all.gem_heart = { ...all.gem_heart!, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] };
}
/** Hearts and the Bluebell in the middle of the board. Call it after useTank. */
export function useHearts() { TANK.hearts = true; RINGS.on = true; largeHearts(); }
/** Full enemies flash with every fifth Glow more (FLASH in element-verbs.ts). Call it after useTank. */
export function useRadiant() { TANK.radiant = true; FLASH.on = true; }
/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useTank() {
  useTouch();
  TANK.on = true; SPIRIT.free = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.turtle = { ...all.turtle!, chain: { starts: 'breaks' } };
  // It has no rule of its own there yet, so it goes as all others of a chain.
  all.echo_shell = { ...all.echo_shell!, arrows: [] };
  (CHAINED as { [I in ItemId]?: string }).echo_shell = `Your last hit happens a second time, with ${CHAIN.echo.part * 100}% of its damage`;
}
