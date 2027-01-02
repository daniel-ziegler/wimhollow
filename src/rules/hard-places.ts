// The places that are hard for whoever comes too early: what Wim says there, and from which level on he doesn't (client/companion.ts).
// Old stones mark the edge of the large ones, see features/borders.ts. Nothing says the name of a place, because Becca didn't like that.
import { AREAS } from './areas-map';
import { CLIMB_AREAS, climbAt } from './climb';
import type { Land } from './land';
import { far } from './numbers';
import type { LandmarkLook } from './things';
import type { WimLineId } from './wim-lines';

export interface HardPlace { /** From this level on Wim says nothing. */ readonly level?: number; readonly line: WimLineId }
/** By how far out each lies and what lives there. */
export const HARD = {
  // The large ones, whose edge the old stones mark. Whoever passes those is warned every time while their level is below the area's (`isAbove`). Becca asked for that.
  hollow: { line: 'warn.hollow' }, giants: { line: 'warn.giants' }, brook: { line: 'warn.brook' }, birches: { line: 'warn.birches' }, flowers: { line: 'warn.flowers' },
  caps: { line: 'warn.caps' }, shelves: { line: 'warn.shelves' }, puffs: { line: 'warn.puffs' }, glow: { line: 'warn.glow' },
  // Everything past the bridges from the start, on land where a deep river runs around that.
  woods: { line: 'warn.woods' },
  // The small ones with one kind of enemy, see REGIONS in wide-map.ts. They have no stones, so he says something once, before they walk in.
  'region-camp': { level: 3, line: 'warn.camp' }, 'region-camp2': { level: 4, line: 'warn.camp' }, 'region-down': { level: 3, line: 'warn.down' }, 'region-down2': { level: 4, line: 'warn.down' },
  'region-honey': { level: 3, line: 'warn.honey' }, 'region-bells': { level: 4, line: 'warn.glow' }, 'region-spin': { level: 4, line: 'warn.puffs' }, 'region-caps': { level: 4, line: 'warn.caps' },
} as const satisfies { readonly [place: string]: HardPlace };
export type HardId = keyof typeof HARD;
/** What he says in turn at the stones after the first time at each place, so that he doesn't repeat himself. They fit anywhere. */
export const AT_STONES = ['warn.brook', 'warn.hollow', 'warn.flowers', 'warn.caps', 'warn.giants'] as const satisfies readonly WimLineId[];
export const isHardId = (id: unknown): id is HardId => typeof id === 'string' && Object.hasOwn(HARD, id);

/** Which of the large ones a spot is in, or null. Only on land with areas. */
export function hardGround({ map }: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const { wild } = map;
  if (!wild?.area) return null;
  const id = AREAS[wild.area(x, z)]?.id ?? ((wild.hollow?.(x, z) ?? 0) > 0.5 ? 'hollow' : wild.start && !wild.start(x, z) ? 'woods' : null);
  return isHardId(id) ? id : null;
}
/** The looks of the old stones, and how close to one you are when its eye glows, in tiles. */
export const BORDER_LOOKS = ['watcher', 'leaner', 'stump'] as const satisfies readonly LandmarkLook[];
export type BorderLook = (typeof BORDER_LOOKS)[number];
export const isBorderLook = (look: unknown): look is BorderLook => BORDER_LOOKS.some(l => l === look);
export const NEAR_STONES = 6;
/** So far before the line through such a stone Wim warns you, in tiles. Becca asked for one step. */
const STEP_BEFORE = 1.2;
/** Which way someone goes, in tiles a second. */
export interface Going { readonly x: number; readonly z: number }
/** From this speed on they are going somewhere, in tiles a second, and so far ahead of them it looks what they are walking into, in tiles. `beside`: no farther from a stone than this they have to walk in there. */
const HEADS = { fast: 1, ahead: [1.5, 3, 4.5, 6], beside: 5 } as const;
/** The harder ground that someone is walking into, and where. null: they stand still, come out of it, walk along its edge, or are in it already. */
export function goesInto(land: Pick<Land, 'map'>, x: number, z: number, going: Going): { readonly id: HardId; readonly x: number; readonly z: number } | null {
  const speed = Math.hypot(going.x, going.z);
  if (speed < HEADS.fast) return null;
  const here = hardness(hardGround(land, x, z));
  for (const ahead of HEADS.ahead) {
    const at = { x: x + going.x / speed * ahead, z: z + going.z / speed * ahead }, id = hardGround(land, at.x, at.z);
    if (id && hardness(id) > here) return { id, ...at };
  }
  return null;
}
/** Whether they walk in beside this old stone. */
export const passes = (stone: { readonly x: number; readonly z: number }, into: { readonly x: number; readonly z: number }) => far(stone, into) <= HEADS.beside;
/** The hard ground that you are one step away from beside an old stone, and going into. null: no stone is near, you are further off, or you go another way (`goesInto`). */
export function pastStones(land: Pick<Land, 'map' | 'things'>, x: number, z: number, going: Going): HardId | null {
  const into = goesInto(land, x, z, going);
  if (!into) return null;
  const here = hardness(hardGround(land, x, z));
  for (const thing of land.things.values()) {
    if (thing.kind !== 'landmark' || !isBorderLook(thing.state.look) || far(thing, { x, z }) > NEAR_STONES || !passes(thing, into)) continue;
    // The way in is where most of the harder ground around the stone lies.
    let inX = 0, inZ = 0;
    for (const out of [3, 5]) for (let i = 0; i < 12; i++) {
      const dx = Math.sin(i / 6 * Math.PI), dz = Math.cos(i / 6 * Math.PI);
      if (hardness(hardGround(land, thing.x + dx * out, thing.z + dz * out)) > here) { inX += dx; inZ += dz; }
    }
    const long = Math.hypot(inX, inZ);
    if (long > 0 && ((thing.x - x) * inX + (thing.z - z) * inZ) / long <= STEP_BEFORE) return into.id;
  }
  return null;
}
/** How hard it is there on such land. Becca gave the areas levels from 2 to 7 when 10 was the highest, and these are the same steps on the way to 16. How strong enemies are there goes by `stepOf`. */
const LEVELS: { readonly [place in HardId]?: number } = { woods: 2.5, hollow: 3, giants: 5, birches: 5, brook: 5, flowers: 6, caps: 6, shelves: 6, puffs: 6, glow: 8 };
/** Levels of areas now, and what the same ground was called when 10 was the highest level. Enemies were tuned with those, so they go by them. */
const STEPS = [[1, 1], [2.5, 2.5], [3, 3], [5, 4], [6, 5], [8, 6], [10, 7]] as const;
/** How strong enemies are in ground of this level, from 1 at the start to 7 where it is hardest. */
export function stepOf(level: number): number {
  const next = STEPS.findIndex(([now]) => level <= now);
  if (next <= 0) return next ? STEPS.at(-1)![1] : 1;
  const [a, from] = STEPS[next - 1]!, [b, to] = STEPS[next]!;
  return from + (to - from) * (level - a) / (b - a);
}
/** The level that people have for an enemy of such a step, the other way around. */
export function levelAtStep(step: number): number {
  const next = STEPS.findIndex(([, was]) => step <= was);
  if (next <= 0) return next ? STEPS.at(-1)![0] : 1;
  const [from, a] = STEPS[next - 1]!, [to, b] = STEPS[next]!;
  return from + (to - from) * (step - a) / (b - a);
}
/** Whether an area is above someone's level. Where Becca gave it two levels, the lower one counts: the woods are for level 2 and 3, so 2 is enough. */
export const isAbove = (id: HardId, level: number) => Math.floor(LEVELS[id] ?? 1) > level;
/** Only on land with a start of its own, and past it. Elsewhere it is the distance that counts, see features/tier-spread.ts. */
export function levelThere(land: Pick<Land, 'map'>, x: number, z: number): number | null {
  if (!land.map.wild?.start) return null;
  const up = climbAt(land.map, x, z);
  if (up) return CLIMB_AREAS[up].level;
  const id = hardGround(land, x, z);
  return (id && LEVELS[id]) ?? 1;
}
/** Whether a place counts as beside a harder one: from open land into an area, or out of the start. */
export const hardness = (id: HardId | null) => (id === null ? 0 : id === 'woods' ? 1 : 2);
/** Whether the second ground is more dangerous than the first, by their levels. */
export const isHarder = (from: HardId | null, to: HardId | null) => ((to && LEVELS[to]) ?? 1) > ((from && LEVELS[from]) ?? 1);
/** Which one a spot is in, the small ones first. */
export function hardAt(land: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const region = land.map.places?.regions.find(r => far(r, { x, z }) < r.radius), id = region && `region-${region.id}`;
  return isHardId(id) ? id : hardGround(land, x, z);
}
