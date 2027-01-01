// What a home can be built in besides plain wood: a style from each furniture pack, walls with a window, floors that are raised, stairs up to them, and roofs.
// Raised floors and their small stairs came before the upper stories (flights.ts). The tray doesn't offer them any more, but they stay where someone built them. How high they are follows from where someone is, so nobody can be under one.
import { isPack, type Pack } from './furniture';
import type { Items } from './items';
import type { Land } from './land';
import type { Thing, ThingState } from './things';
import { covers, turnedOver } from './spots';
import { formOf } from './wall-forms';
import { isOn, riseAt, STORY, storyOf } from './flights';

/** The plain styles that everyone has: woods, paints and stones, without anything of a pack. Saved, so never rename one. stony: made of stones. */
export const PLAINS = {
  thatch: { name: 'Thatched Cottage' },
  oak: { name: 'Oak' }, birch: { name: 'Birch' }, walnut: { name: 'Walnut' }, cedar: { name: 'Cedar' }, sage: { name: 'Sage' }, cream: { name: 'Cream' }, clay: { name: 'Clay', stony: true }, gray: { name: 'Fieldstone', stony: true },
} as const satisfies Record<string, { name: string; stony?: true }>;
export type Plain = keyof typeof PLAINS;
export const PLAIN_IDS = Object.keys(PLAINS) as Plain[];
export const isPlain = (value: unknown): value is Plain => typeof value === 'string' && Object.hasOwn(PLAINS, value);
/** '' is the first plain wood. The others are the plain styles, and the packs of furniture.ts. Saved, so never rename one. */
export type Style = '' | Plain | Pack;
/** The styles that people can build in. The others were taken out to keep the choice small: nobody can choose them any more, but they stay where someone built them, so their shapes and ids stay too. Furniture still comes in all of them. */
export const OFFERED: readonly Style[] = ['', 'thatch', 'oak', 'birch', 'walnut', 'cedar', 'cream', 'clay', 'gray', 'spirit'];
export const isStyle = (value: unknown): value is Style => value === '' || isPlain(value) || isPack(value);
/** The designs of doors, windows and floors, which each come in every style. '' is the first one, and for a floor the one of its style. Saved, so never rename one. */
export const DOORS = ['', 'panel', 'glass', 'dutch', 'port', 'slats', 'arch', 'archpanel', 'archglass', 'archdutch', 'flower', 'moon', 'stained', 'irongate', 'curtain', 'leaves', 'slab', 'woven'] as const, WINDOWS = ['', 'wide', 'tall', 'twin', 'round', 'shut', 'cottage', 'arched', 'lattice'] as const, FLOORS = ['', 'wide', 'parquet', 'checks', 'tiles', 'bond'] as const;
/** What can be on a tile of roof: a window that comes out of it, or a chimney. Saved, so never rename one. */
export const TOPS = ['', 'dormer', 'chimney', 'brick', 'pipe'] as const;
/** Doors with a round top in a frame of stones. */
export const isArched = (cut: Cut) => cut.startsWith('arch') && cut !== 'arched';
export type Cut = (typeof DOORS)[number] | (typeof WINDOWS)[number] | (typeof FLOORS)[number] | (typeof TOPS)[number];
/** Which designs a piece can have. */
export const cutsOf = (kind: string, pane = false): readonly Cut[] => (kind === 'door' ? DOORS : kind === 'wall' && pane ? WINDOWS : kind === 'floor' ? FLOORS : kind === 'roof' ? TOPS : ['']);
const cutFor = (kind: string, pane: boolean, cut: unknown): Cut => cutsOf(kind, pane).find(c => c === cut) ?? '';
/** How a piece looks besides how it stands. pane: a wall with a window. up: a raised floor. gable: a roof with two slopes (roofs.ts). */
export interface Finish { style: Style; pane: boolean; up: boolean; gable?: boolean; /** Its design. */ cut?: Cut; /** The style of the window in a wall, where that is another than the wall's. */ frame?: Style }
export const PLAIN: Finish = { style: '', pane: false, up: false };
export const styleOf = ({ style }: ThingState): Style => (isStyle(style) ? style : '');
/** The style of the window in a wall. */
export const frameOf = ({ style, frame }: Pick<Finish, 'style' | 'frame'>): Style => frame ?? style;
/** Its style, its design and the style of its window in one word, for what draws it. */
export const skinOf = ({ kind, state }: Pick<Thing, 'kind' | 'state'>): string => { const pane = state.pane === true, cut = cutFor(kind, pane, state.cut), own = pane && isStyle(state.frame) && state.frame !== styleOf(state); return `${styleOf(state)}${own ? `.${cut}.${state.frame}` : cut && `.${cut}`}`; };
export const finishOf = (state: ThingState): Finish => ({ style: styleOf(state), pane: state.pane === true, up: state.up === true, gable: state.gable === true, ...(state.pane === true && isStyle(state.frame) && { frame: state.frame }), cut: (typeof state.cut === 'string' ? state.cut : '') as Cut });
/** What a kind of piece can have of it. */
export const finishFor = (kind: string, { style, pane, up, gable, cut, frame }: Finish): Finish => ({ style: ['wall', 'floor', 'door', 'stairs', 'roof'].includes(kind) ? style : '', pane: kind === 'wall' && pane, up: kind === 'floor' && up, gable: kind === 'roof' && gable === true, cut: cutFor(kind, pane, cut), ...(kind === 'wall' && pane && frame !== undefined && { frame }) });
export const isSame = (a: Finish, b: Finish) => a.style === b.style && a.pane === b.pane && a.up === b.up && !a.gable === !b.gable && (a.cut ?? '') === (b.cut ?? '') && (!a.pane || frameOf(a) === frameOf(b));
/** What one piece takes in each style. */
const stuffOf = (style: Style): 'branch' | 'stone' => (style === 'stone' || style === 'spirit' || (isPlain(style) && 'stony' in PLAINS[style]) ? 'stone' : 'branch');
/** What a window adds to its wall, in every style. */
export const WINDOW_COST: Items = { branch: 1 };
/** What a window or a chimney adds to its tile of roof. */
export const TOP_COSTS: { readonly [C in Cut]?: Items } = { dormer: { branch: 4 }, chimney: { stone: 5 }, brick: { stone: 5 }, pipe: { stone: 3 } };
export function priceOf(kind: string, { style, up, cut, pane }: Finish, times: number): Items {
  const stuff = stuffOf(style), top = kind === 'roof' && cut ? TOP_COSTS[cut] : undefined;
  if (top) return { ...top, [stuff]: times + (top[stuff] ?? 0) };
  // Large stairs take as much as the wood and stone of six walls.
  if (kind === 'stairs') return stuff === 'stone' ? { stone: 6 } : { branch: 4, stone: 2 };
  if (up) return stuff === 'stone' ? { stone: 2 * times } : { branch: times, stone: times };
  if (kind === 'wall' && pane) return { ...WINDOW_COST, [stuff]: times + (WINDOW_COST[stuff] ?? 0) };
  return { [stuff]: times };
}

/** How high a raised floor is, in tiles. */
export const DECK = 0.5;
/** The highest step that anyone takes, and how far ahead they mind one. */
const STEP = 0.28, AHEAD = 0.2;
export const lifts = ({ kind, state }: Pick<Thing, 'kind' | 'state'>) => (kind === 'stairs' && state.tall !== true) || (kind === 'floor' && state.up === true);
/** Which way stairs go up, in radians, turned as shapes are drawn: 0 is toward -z. */
export const climbs = ({ state }: Pick<Thing, 'state'>) => (Number(state.turn) || 0) * Math.PI / 2 + (formOf(state) ? Math.PI / 4 : 0);
function highOn(thing: Thing, x: number, z: number): number {
  if (thing.kind !== 'stairs') return thing.state.up === true ? DECK : 0;
  const way = climbs(thing), along = -(x - thing.x) * Math.sin(way) - (z - thing.z) * Math.cos(way);
  return DECK * Math.max(0, Math.min(1, 0.5 + along / (formOf(thing.state) ? Math.SQRT2 : 1)));
}
/** How high a raised floor or its small stairs are here. */
export function deckHigh(land: Land, x: number, z: number): number {
  if (!land.raises) return 0;
  const tx = Math.floor(x), tz = Math.floor(z);
  let high = 0;
  for (const t of land.thingsOn(tx, tz)) if (lifts(t) && !formOf(t.state)) high = Math.max(high, highOn(t, x, z));
  for (const t of turnedOver(land, tx, tz)) if (lifts(t) && covers(t, { x, z })) high = Math.max(high, highOn(t, x, z));
  return high;
}
/** How high people on this story stand here on what was built, over the ground. */
export function highAt(land: Land, x: number, z: number, story = 0): number {
  for (const stairs of land.flights) { const low = storyOf(stairs); if ((low === story || low + 1 === story) && isOn(stairs, { x, z })) return (low + riseAt(stairs, { x, z })) * STORY; }
  return story ? story * STORY : deckHigh(land, x, z);
}
/** Whether a step from one spot to another goes up or down more than anyone can. Whoever stands closer to an edge already can still leave. */
export function tooSteep(land: Land, from: { x: number; z: number }, x: number, z: number): boolean {
  const high = deckHigh(land, from.x, from.z), near = (ax: number, az: number) => [[AHEAD, 0], [-AHEAD, 0], [0, AHEAD], [0, -AHEAD]].some(([dx, dz]) => deckHigh(land, ax + dx!, az + dz!) > high + STEP + 0.05);
  return Math.abs(deckHigh(land, x, z) - high) > STEP || (near(x, z) && !near(from.x, from.z));
}
