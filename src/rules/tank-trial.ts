// On trial, only in the lab (`&tank`, client/alone.ts): a tank whose Turtle goes off. A Finisher builds a plate, a hit breaks it, and that sets off the patches of a chain that touch the Turtle.
// It lies on the rule of patch-touch.ts, where a patch helps all it touches, and nothing costs energy there (SPIRIT.free).
import type { ItemId } from './items';
import { FLASH, VERBS } from './element-verbs';
import { keptWays, useBases } from './base-elements';
import { CHAIN, PIECES, type PieceInfo } from './patchwork';
import { CHAINED, useTouch } from './patch-touch';
import { IDEAS } from './patch-ideas';
import { RINGS } from './ringing';
import { STRONG } from './strong-edge';
import { SPIRIT, type Energy } from './spirit';

/** breaks: whether a plate that breaks sets anything off. A switch on the page turns it off, to compare. */
export const TANK = { on: false, breaks: true, /** The page with Radiance: whatever it touches is called Radiant and brings Glow. */ radiant: false, /** The page with the Black Cat: a board that deals damage. */ cat: false, /** The page with a strong place on each piece of gear. */ edge: false, /** The page where hearts and the Bluebell answer what goes off beside them. */ hearts: false, /** The page with an area patch for each base element. */ areas: false, /** The page with a whole board for each base element, on top of `areas`. */ builds: false, /** The page with three patches whose best place has to be found. */ ideas: false, /** crits: whether a critical hit sets off what touches the Lucky Penny. */ crits: true, /** The page with three pendants to swap, each with a Shift of its own (features/tank-pendants.ts). */ pendants: false };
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
/** A board for damage around the Black Cat: Shadow patches in its area bring critical hits, and those set off the patches that touch the Lucky Penny. Penny and Crow Feather touch the sword, because a chain starts at gear. */
export const CAT_BOARD: typeof TANK_BOARD = [
  ['moonsliver', 3, 2, 0], ['leather_boots', 1, 5, 0], ['blue_pendant', 5, 4, 0], ['black_cat', 4, 2, 2], ['shadow_patch', 2, 2, 0], ['shadow_patch', 3, 1, 0], ['crow_feather', 3, 5, 0], ['lucky_penny', 4, 3, 0], ['firecracker', 4, 4, 0], ['echo_shell', 4, 5, 0], ['ladybird', 2, 4, 0],
];
/** For each idea the same patches laid carelessly and well, and about the most that a long search found (layoutWorth in patch-ideas.ts). The best numbers are for the Silver Sword. */
export const IDEA_POCKETS = 20;
export const IDEA_BOARDS = {
  pinwheel: { most: 182, begins: [['moonsliver', 0, 2, 1], ['leather_boots', 2, 0, 3], ['blue_pendant', 4, 1, 0], ['pinwheel', 0, 4, 2], ['firecracker', 3, 2, 1], ['firecracker', 0, 3, 3], ['spirit_bolt', 1, 3, 3], ['spirit_bolt', 3, 1, 2], ['echo_shell', 1, 0, 2], ['claw_patch', 4, 4, 2], ['ladybird', 5, 3, 1]], good: [['moonsliver', 3, 3, 1], ['leather_boots', 4, 1, 3], ['blue_pendant', 2, 1, 3], ['pinwheel', 3, 2, 1], ['firecracker', 3, 0, 2], ['firecracker', 2, 2, 2], ['spirit_bolt', 4, 0, 0], ['spirit_bolt', 2, 0, 3], ['echo_shell', 5, 2, 2], ['claw_patch', 2, 3, 1], ['ladybird', 5, 4, 1]] },
  twin_cherry: { most: 180, begins: [['moonsliver', 0, 2, 2], ['leather_boots', 2, 1, 0], ['blue_pendant', 3, 4, 3], ['twin_cherry', 1, 2, 3], ['firecracker', 3, 2, 2], ['firecracker', 1, 4, 1], ['spirit_bolt', 4, 6, 0], ['spirit_bolt', 2, 4, 3], ['echo_shell', 1, 1, 0], ['claw_patch', 0, 5, 1], ['ladybird', 3, 6, 0]], good: [['moonsliver', 3, 2, 1], ['leather_boots', 4, 0, 0], ['blue_pendant', 2, 0, 1], ['twin_cherry', 4, 1, 2], ['firecracker', 6, 1, 1], ['firecracker', 3, 1, 1], ['spirit_bolt', 6, 2, 2], ['spirit_bolt', 2, 1, 0], ['echo_shell', 6, 0, 3], ['claw_patch', 3, 0, 2], ['ladybird', 2, 2, 0]] },
  hand_mirror: { most: 194, begins: [['moonsliver', 4, 4, 1], ['leather_boots', 4, 0, 3], ['blue_pendant', 5, 0, 3], ['hand_mirror', 2, 1, 2], ['firecracker', 5, 3, 2], ['firecracker', 5, 2, 2], ['spirit_bolt', 3, 5, 2], ['spirit_bolt', 5, 1, 2], ['echo_shell', 6, 2, 1], ['claw_patch', 4, 5, 3], ['ladybird', 5, 5, 2]], good: [['moonsliver', 2, 0, 2], ['leather_boots', 2, 3, 0], ['blue_pendant', 0, 2, 1], ['hand_mirror', 2, 4, 1], ['firecracker', 1, 2, 0], ['firecracker', 3, 2, 3], ['spirit_bolt', 1, 1, 1], ['spirit_bolt', 3, 1, 0], ['echo_shell', 1, 0, 2], ['claw_patch', 1, 3, 0], ['ladybird', 3, 0, 0]] },
  all: { most: 304, begins: [['moonsliver', 4, 0, 2], ['leather_boots', 4, 3, 2], ['blue_pendant', 5, 4, 2], ['hand_mirror', 5, 1, 1], ['firecracker', 3, 0, 3], ['firecracker', 3, 4, 0], ['spirit_bolt', 3, 3, 2], ['spirit_bolt', 4, 4, 0], ['echo_shell', 1, 0, 3], ['claw_patch', 1, 1, 3], ['ladybird', 5, 0, 2], ['pinwheel', 3, 1, 2], ['twin_cherry', 3, 5, 3]], good: [['moonsliver', 4, 2, 3], ['leather_boots', 4, 4, 1], ['blue_pendant', 5, 5, 1], ['hand_mirror', 4, 0, 3], ['firecracker', 5, 3, 1], ['firecracker', 3, 3, 2], ['spirit_bolt', 6, 3, 2], ['spirit_bolt', 2, 3, 3], ['echo_shell', 5, 4, 1], ['claw_patch', 3, 2, 3], ['ladybird', 5, 1, 2], ['pinwheel', 4, 3, 3], ['twin_cherry', 3, 4, 1]] },
} satisfies { readonly [idea: string]: { readonly most: number; readonly begins: [ItemId, number, number, number][]; readonly good: [ItemId, number, number, number][] } };
/** The same boards for the page with the area patches: laid carelessly, and well. An area patch and two lesser ones of its element go where AREA and OF stand. most: the best that a search found (areaWorth in area-patches.ts). */
const AREA = 'black_cat', OF = 'shadow_patch', AREA_ROWS: Record<'begins' | 'good', typeof TANK_BOARD> = {
  begins: [['moonsliver', 1, 4, 1], ['leather_boots', 5, 5, 1], ['blue_pendant', 6, 1, 2], [AREA, 1, 5, 3], ['firecracker', 4, 5, 3], ['firecracker', 4, 4, 0], ['spirit_bolt', 2, 5, 2], ['echo_shell', 6, 0, 1], ['ladybird', 0, 4, 1], [OF, 4, 0, 3], [OF, 1, 3, 3]],
  good: [['moonsliver', 1, 2, 3], ['leather_boots', 2, 6, 0], ['blue_pendant', 1, 4, 2], [AREA, 3, 3, 3], ['firecracker', 2, 5, 3], ['firecracker', 2, 4, 1], ['spirit_bolt', 3, 5, 3], ['echo_shell', 2, 3, 0], ['ladybird', 4, 2, 2], [OF, 1, 3, 2], [OF, 3, 4, 2]],
};
export const AREA_MOST = 203;
export const AREA_KINDS = { candle: 'fire_patch', star_lantern: 'radiance_patch', black_cat: 'shadow_patch' } as const satisfies { readonly [I in ItemId]?: ItemId };
export type AreaKind = keyof typeof AREA_KINDS;
export const areaBoard = (kind: AreaKind, which: keyof typeof AREA_ROWS): [ItemId, number, number, number][] => AREA_ROWS[which].map(([item, x, y, turn]) => [item === AREA ? kind : item === OF ? AREA_KINDS[kind] : item, x, y, turn]);
/** Three whole boards, one for each base element, whose chains start at gear in another way: with the Finisher, with a critical hit, and with a plate that breaks. Laid carelessly, and well. most: the best that a search found (areaWorth in area-patches.ts). */
export const WHOLE_BOARDS: { readonly [K in AreaKind]: { readonly most: number; readonly begins: typeof TANK_BOARD; readonly good: typeof TANK_BOARD } } = {
  candle: { most: 243,
    begins: [['moonsliver', 1, 2, 2], ['leather_boots', 3, 4, 1], ['blue_pendant', 4, 2, 2], ['candle', 2, 2, 2], ['firecracker', 4, 4, 2], ['firecracker', 0, 3, 2], ['spirit_bolt', 0, 5, 2], ['echo_shell', 4, 3, 2], ['ladybird', 4, 1, 3], ['fire_patch', 1, 5, 0], ['fire_patch', 0, 2, 0]],
    good: [['moonsliver', 0, 6, 1], ['leather_boots', 0, 2, 2], ['blue_pendant', 0, 3, 2], ['candle', 2, 5, 1], ['firecracker', 1, 3, 0], ['firecracker', 0, 4, 3], ['spirit_bolt', 1, 4, 0], ['echo_shell', 0, 5, 1], ['ladybird', 3, 6, 3], ['fire_patch', 1, 5, 1], ['fire_patch', 2, 3, 2]] },
  black_cat: { most: 286,
    begins: [['moonsliver', 1, 1, 3], ['leather_boots', 0, 3, 0], ['blue_pendant', 4, 1, 1], ['black_cat', 2, 2, 3], ['lucky_penny', 1, 2, 0], ['spirit_bolt', 5, 1, 2], ['claw_patch', 0, 2, 2], ['echo_shell', 0, 1, 0], ['ladybird', 3, 0, 1], ['shadow_patch', 2, 0, 0], ['shadow_patch', 4, 0, 2]],
    good: [['moonsliver', 2, 5, 1], ['leather_boots', 4, 3, 0], ['blue_pendant', 6, 5, 2], ['black_cat', 4, 6, 3], ['lucky_penny', 4, 4, 0], ['spirit_bolt', 5, 6, 0], ['claw_patch', 5, 5, 0], ['echo_shell', 5, 4, 2], ['ladybird', 1, 5, 0], ['shadow_patch', 6, 6, 0], ['shadow_patch', 3, 6, 1]] },
  star_lantern: { most: 242,
    begins: [['acorn_shield', 1, 2, 1], ['leather_boots', 1, 4, 3], ['blue_pendant', 5, 4, 1], ['star_lantern', 0, 2, 0], ['turtle', 4, 2, 1], ['grasshopper', 0, 6, 2], ['firecracker', 0, 3, 1], ['spirit_bolt', 0, 4, 0], ['echo_shell', 4, 1, 3], ['radiance_patch', 1, 1, 1], ['radiance_patch', 4, 5, 2]],
    good: [['acorn_shield', 3, 4, 3], ['leather_boots', 1, 4, 3], ['blue_pendant', 1, 6, 1], ['star_lantern', 4, 4, 2], ['turtle', 3, 6, 0], ['grasshopper', 4, 5, 2], ['firecracker', 2, 4, 3], ['spirit_bolt', 2, 6, 2], ['echo_shell', 2, 5, 2], ['radiance_patch', 2, 3, 2], ['radiance_patch', 3, 3, 2]] },
};
/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useCat() {
  useTank();
  TANK.cat = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.lucky_penny = { ...all.lucky_penny!, chain: { starts: 'crits' } };
  (CHAINED as { [I in ItemId]?: string }).crow_feather = 'Each enemy you defeat with the weapon it touches sets off the patches beside it';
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
/** Three patches to find the best place for (patch-ideas.ts), and the spells of the three base elements. Call it after useTank. */
export function useIdeas() {
  TANK.ideas = true; IDEAS.on = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo }, says = CHAINED as { [I in ItemId]?: string };
  all.pinwheel = { cells: [[0, 0]], arrows: [], charm: true, chain: { does: 'passes' }, most: 1 };
  all.twin_cherry = { cells: [[0, 0], [1, 0]], arrows: [], charm: true, most: 1 };
  all.hand_mirror = { cells: [[0, 0], [1, 0]], arrows: [], charm: true, most: 1 };
  for (const item of ['claw_patch', 'fireball_patch', 'sunbeam_patch'] as const) all[item] = { ...PIECES[item]!, arrows: [] };
  Object.assign(says, { claw_patch: 'A claw of shadow rakes the nearest enemy', fireball_patch: 'Throws a ball of fire at the nearest enemy', sunbeam_patch: 'A beam of light falls on the nearest enemy' });
}
/** One patch for each base element that counts its element in an area (area-patches.ts). Call it after useCat, whose critical hits set off patches. */
export function useAreas() {
  TANK.areas = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo }, { black_cat } = all;
  all.candle = { ...black_cat!, change: ({ seen = 0 }) => ({ flames: seen }), counts: { ...black_cat!.counts!, of: 'fire' } };
  all.star_lantern = { ...black_cat!, change: ({ seen = 0 }) => ({ halos: seen }), counts: { ...black_cat!.counts!, of: 'radiance' } };
}
/** A whole board for each base element, with the one form of it that is kept (base-elements.ts). Call it after useAreas. */
export function useBuilds() {
  TANK.builds = true; VERBS.on = true; FLASH.on = true; useBases(true); keptWays();
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.claw_patch = { ...all.claw_patch!, arrows: [] };
  (CHAINED as { [I in ItemId]?: string }).claw_patch = 'A claw of shadow rakes the nearest enemy';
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
