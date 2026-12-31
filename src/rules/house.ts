// What a home can be built in besides plain wood: a style from each furniture pack, walls with a window, floors that are raised, stairs up to them, and roofs.
// Raised floors and stairs are the only things that people build which they stand on higher up. How high follows from where someone is, so nobody can be under one.
import { isPack, type Pack } from './furniture';
import type { Items } from './items';
import type { Land } from './land';
import type { Thing, ThingState } from './things';
import { covers, turnedOver } from './spots';
import { formOf } from './wall-forms';

/** '' is plain wood. The others are the packs of furniture.ts. Saved, so never rename one. */
export type Style = '' | Pack;
/** How a piece looks besides how it stands. pane: a wall with a window. up: a raised floor. gable: a roof with two slopes (roofs.ts). */
export interface Finish { style: Style; pane: boolean; up: boolean; gable?: boolean }
export const PLAIN: Finish = { style: '', pane: false, up: false };
export const styleOf = ({ style }: ThingState): Style => (isPack(style) ? style : '');
export const finishOf = (state: ThingState): Finish => ({ style: styleOf(state), pane: state.pane === true, up: state.up === true, gable: state.gable === true });
/** What a kind of piece can have of it. */
export const finishFor = (kind: string, { style, pane, up, gable }: Finish): Finish => ({ style: ['wall', 'floor', 'door', 'stairs', 'roof'].includes(kind) ? style : '', pane: kind === 'wall' && pane, up: kind === 'floor' && up, gable: kind === 'roof' && gable === true });
export const isSame = (a: Finish, b: Finish) => a.style === b.style && a.pane === b.pane && a.up === b.up && !a.gable === !b.gable;
/** What one piece takes in each style. */
const STUFF: { readonly [S in Style]: 'branch' | 'stone' } = { '': 'branch', stone: 'stone', leaf: 'branch', mush: 'branch', shore: 'branch', spirit: 'stone' };
export function priceOf(kind: string, { style, up }: Finish, times: number): Items {
  const stuff = STUFF[style];
  if (kind === 'stairs' || up) return stuff === 'stone' ? { stone: 2 * times } : { branch: times, stone: times };
  return { [stuff]: times };
}

/** How high a raised floor is, in tiles. */
export const DECK = 0.5;
/** The highest step that anyone takes, and how far ahead they mind one. */
const STEP = 0.28, AHEAD = 0.2;
export const lifts = ({ kind, state }: Pick<Thing, 'kind' | 'state'>) => kind === 'stairs' || (kind === 'floor' && state.up === true);
/** Which way stairs go up, in radians, turned as shapes are drawn: 0 is toward -z. */
export const climbs = ({ state }: Pick<Thing, 'state'>) => (Number(state.turn) || 0) * Math.PI / 2 + (formOf(state) ? Math.PI / 4 : 0);
function highOn(thing: Thing, x: number, z: number): number {
  if (thing.kind !== 'stairs') return thing.state.up === true ? DECK : 0;
  const way = climbs(thing), along = -(x - thing.x) * Math.sin(way) - (z - thing.z) * Math.cos(way);
  return DECK * Math.max(0, Math.min(1, 0.5 + along / (formOf(thing.state) ? Math.SQRT2 : 1)));
}
/** How high people stand here on what was built, over the ground. */
export function highAt(land: Land, x: number, z: number): number {
  if (!land.raises) return 0;
  const tx = Math.floor(x), tz = Math.floor(z);
  let high = 0;
  for (const t of land.thingsOn(tx, tz)) if (lifts(t) && !formOf(t.state)) high = Math.max(high, highOn(t, x, z));
  for (const t of turnedOver(land, tx, tz)) if (lifts(t) && covers(t, { x, z })) high = Math.max(high, highOn(t, x, z));
  return high;
}
/** Whether a step from one spot to another goes up or down more than anyone can. Whoever stands closer to an edge already can still leave. */
export function tooSteep(land: Land, from: { x: number; z: number }, x: number, z: number): boolean {
  const high = highAt(land, from.x, from.z), near = (ax: number, az: number) => [[AHEAD, 0], [-AHEAD, 0], [0, AHEAD], [0, -AHEAD]].some(([dx, dz]) => highAt(land, ax + dx!, az + dz!) > high + STEP + 0.05);
  return Math.abs(highAt(land, x, z) - high) > STEP || (near(x, z) && !near(from.x, from.z));
}
