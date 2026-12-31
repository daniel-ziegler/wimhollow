// Where every puzzle of a world with gear lies, and which board is there. What they teach is in rules/teaches.ts.
// To swap a board, change its line here and nothing else: the world lays the new one the next time it starts, and what people learned stays.
import type { Adventure } from '../adventure';
import { CAVES, risesOn } from '../cave';
import { wildCrop } from '../crops';
import type { Spot } from '../hollow';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import type { Places } from '../wide-map';
import type { Thing, ThingKind } from '../things';
import { CAIRN_EASY, CAIRN_POOL, CAIRN_WARMUPS } from './cairn-pool';
import { STEPS, type Step } from './cairn-stones';
import { MORE_GARDENS } from './more-gardens';
import { GARDENS, type Garden } from './puzzle-board';

/** A puzzle's name, which is saved once it has taught something. Never rename one. */
export type PuzzlePlace = string;

const BUILT: readonly ThingKind[] = ['workbench', 'wall', 'door', 'floor', 'stairs', 'roof', 'storage_chest', 'gem_plant', 'planter', 'cooking_fire', 'stone_wall', 'stone_gate', 'lantern', 'spirit_lamp', 'furniture'];
/** The gardens that every world has. */
const FIRST_THREE: { readonly [id: string]: PuzzlePlace } = { first: 'garden1', pen: 'garden2', glen: 'garden3' };

/** Gardens of their own in the forest, open from the start. `board` is an id in more-gardens.json, which has one answer for each. `x` and `z` are for the world `gear`. Where they lie in `wide` is in rules/wide-map.ts. */
const EXTRA: readonly { place: PuzzlePlace; board: string; x?: number; z?: number; size: number }[] = [
  // The plain rules, past the Seamantis's glade on the way to the Mushroom Hollow.
  { place: 'garden4', board: 'more-2', x: 88.5, z: 116.5, size: 7 },
  // A small one that shows what portals do, before the bigger one on the mountain.
  { place: 'garden5', board: 'mole-first', x: 114.5, z: 57.5, size: 4.4 },
  // On the mountain, in the meadow past the bridge. What stands up there needs level ground with nothing in front of it, see docs/guide/land.md.
  { place: 'garden6', board: 'mole-1', x: -9.5, z: -11.4, size: 7 },
  // Thistlehogs, first in a small one close to the start.
  { place: 'garden7', board: 'hogs-small', x: 78.5, z: 79.5, size: 5 },
  // More of them in the forest, in the few gaps between the trees that are wide enough.
  { place: 'garden8', board: 'more-1', x: 33, z: 112.5, size: 7 },
  { place: 'garden9', board: 'hogs-1', x: 76.5, z: 131, size: 6.4 },
  { place: 'garden10', board: 'mole-2', x: 163.5, z: 77.5, size: 6.4 },
  { place: 'garden11', board: 'hogs-2', x: 90.5, z: 186.2, size: 6.4 },
  // The hardest, in the Mushroom Hollow.
  { place: 'garden12', board: 'mole-3', x: 179.8, z: 107.6, size: 7 },
  { place: 'garden13', board: 'hogs-3', x: 225.5, z: 100.5, size: 7 },
  { place: 'garden14', board: 'both-1', x: 113.5, z: 225.5, size: 7 },
  { place: 'garden15', board: 'both-2', x: 228.1, z: 156.1, size: 7 },
  // Only in the world `wide`, so they come last. The one that everybody begins with, and then those that lead up to the hard ones.
  { place: 'garden16', board: 'dawn', size: 4 },
  { place: 'garden17', board: 'even-1', size: 5.6 },
  { place: 'garden18', board: 'even-2', size: 6 },
  { place: 'garden19', board: 'hogs-mid', size: 6 },
  { place: 'garden20', board: 'mole-mid', size: 6.4 },
  { place: 'garden21', board: 'more-3', size: 7 },
];
/** Those of the world `gear`. */
const IN_GEAR = GARDENS.length + EXTRA.filter(e => e.x !== undefined).length;
/** The board of the first trail, see features/guide.ts. */
export const LESSON = 'dawn';
export const GEAR_GARDENS: readonly Garden[] = EXTRA.map(({ board: id, x = 0, z = 0, size }) => ({ id, board: MORE_GARDENS.find(g => g.id === id)!.board, x, z, wide: size, deep: size, chest: false, alone: true, ...(id === LESSON && { lesson: true }) }));
/** Those of worlds with gear too. A garden of theirs has no thing in any other world. */
export const ALL_GARDENS: readonly Garden[] = [...GARDENS, ...GEAR_GARDENS];
const IN_GEAR_WORLD = ALL_GARDENS.slice(0, IN_GEAR);
const moved = new WeakMap<Places, readonly Garden[]>();
/** Where puzzles of the divided land lie since they were spread over all of its areas, one or more in each. Not part of the land, which has them where they were when it was made, so that nothing else in it moves.
 *  Every other puzzle stays where the land has it: those of the first trail, six in the Near Woods for the way to the Hollow, and the ones that lead the story on (cairns1, more-2, mole-1). */
const SPREAD: { readonly [puzzle: string]: Spot } = {
  'more-1': { x: 434.5, z: 634.5 }, // the Mushroom Forest
  cairns5: { x: 532.5, z: 456.5 }, // the Puffball Field
  'hogs-2': { x: 557.1, z: 553.8 }, // the Shelf Stumps
  cairns3: { x: 610.5, z: 700.5 }, // the Glowing Deeps
  // Up on the mountain, on level ground where no painted tree hides the puzzle, its sign or its crow.
  'mole-mid': { x: -69.2, z: -55.8 }, // the foot, on the way to the bigger tunnels at the Hot Springs
  'mole-2': { x: -155.6, z: 4.2 }, // the Golden Larches
  'both-1': { x: -107.5, z: -171.4 }, // the Frozen Lake
  'more-3': { x: -317.5, z: 3.1 }, // the Snowy Firs
  'mole-3': { x: -271.7, z: -152.8 }, // the High Peaks
};
const spreadOn = ({ divided, mountain }: Pick<WorldMap, 'divided' | 'mountain'>, puzzle: string): Spot | undefined => (divided && mountain === 'climb' ? SPREAD[puzzle] : undefined);
/** Every garden of a land, in the order they are solved. On land with places of its own, all but the first three lie elsewhere and are open from the start. Where puzzles come out of the ground, all of them are. */
export function gardensOf(map: Pick<WorldMap, 'places' | 'divided' | 'cave' | 'mountain'>, gear: boolean): readonly Garden[] {
  const { places } = map;
  if (!gear) return GARDENS;
  if (!places) return IN_GEAR_WORLD;
  let gardens = moved.get(places);
  if (!gardens) moved.set(places, gardens = ALL_GARDENS.map(garden => {
    const to = spreadOn(map, garden.id), at = to ? [to.x, to.z] as const : places.gardens[garden.id], cave = risesOn(map) && !isMissing(map, garden.id) ? CAVES.find(c => c.board === garden.id) ?? { board: garden.id, place: placeOfGarden(garden.id)! } : undefined;
    // A cave gives what the last of the first three kept in its chest.
    return at || cave ? { ...garden, x: cave?.x ?? at?.[0] ?? garden.x, z: cave?.z ?? at?.[1] ?? garden.z, alone: true, ...(cave && { chest: false, cave }) } : garden;
  }));
  return gardens;
}
export const placeOfGarden = (id: string): PuzzlePlace | undefined => FIRST_THREE[id] ?? EXTRA.find(e => e.board === id)?.place;
/** Whether this land has no such garden. */
export const isMissing = ({ places }: Pick<WorldMap, 'places'>, board: unknown): boolean => places?.without?.includes(String(board)) === true;
/** Those that lie on this land, besides GARDENS, which it has at any rate. */
export const gardensLaid = ({ map, things }: Pick<Land, 'map' | 'things'>) => {
  const boards = new Set([...things.values()].flatMap(t => (t.kind === 'garden' ? [t.state.board] : [])));
  return gardensOf(map, map.places !== undefined || boards.size > GARDENS.length).filter(g => boards.has(g.id) || (GARDENS.some(o => o.id === g.id) && !isMissing(map, g.id)));
};

/** `at`: the middle of the piles. The first lies where the Hollow has room for it, see cairnsSpot. */
export const CAIRN_PLACES = {
  cairns1: { steps: STEPS, at: null },
  // From here on every step is a puzzle that teaches something. Each twist comes with its small step first, which doesn't: a small slab, and then the crow.
  cairns2: { steps: [CAIRN_WARMUPS.small, ...CAIRN_POOL.slice(3, 6)], at: { x: 202.5, z: 134.5 } },
  cairns3: { steps: [CAIRN_WARMUPS.crow, ...CAIRN_POOL.slice(6, 9)], at: { x: 144.5, z: 215.5 } },
  // In the snow at the far end of the mountain's plateau. The hardest, with everything in it.
  cairns4: { steps: [CAIRN_POOL[9]!], at: { x: -10.8, z: -48.7 } },
  // The plain rules once more, in the forest. No twist, so nothing to show first.
  cairns5: { steps: CAIRN_POOL.slice(0, 3), at: { x: 105.5, z: 142.5 } },
  // Easier ones, for whoever comes by before the Hollow. Only in the world `wide`, see WIDE_CAIRNS.
  cairns6: { steps: CAIRN_EASY, at: null },
} as const satisfies { readonly [place: string]: { steps: readonly Step[]; at: Spot | null } };
export type CairnPlace = keyof typeof CAIRN_PLACES;
export const CAIRN_PLACE_IDS = Object.keys(CAIRN_PLACES) as CairnPlace[];
export const isCairnPlace = (value: unknown): value is CairnPlace => typeof value === 'string' && Object.hasOwn(CAIRN_PLACES, value);
/** Where the piles of a place are on this land. null: see cairnsSpot. */
export function cairnsPlace(map: Pick<WorldMap, 'places' | 'divided' | 'mountain'>, place: CairnPlace): Spot | null { const at = map.places?.cairns[place]; return spreadOn(map, place) ?? (at ? { x: at[0], z: at[1] } : CAIRN_PLACES[place].at); }
export const stepsAt = (place: CairnPlace): readonly Step[] => CAIRN_PLACES[place].steps;
/** Which puzzle ends with this step of a place, if one does. The first place is one puzzle, and its steps teach how it goes. */
export function puzzleOfStep(place: CairnPlace, step: number): PuzzlePlace | null {
  const steps = stepsAt(place);
  if (place === 'cairns1') return step === steps.length - 1 ? place : null;
  return steps[step]?.warmup ? null : `${place}:${step}`;
}
export const puzzlesAt = (place: CairnPlace): PuzzlePlace[] => stepsAt(place).flatMap((_, step) => puzzleOfStep(place, step) ?? []);

/** Whether people built something where a new puzzle would go. It then waits until that is gone, and the other puzzles teach its recipe. */
export const isBuiltOn = (adventure: Adventure, at: Spot, radius: number) =>
  [...adventure.things.values()].some(t => BUILT.includes(t.kind) && Math.hypot(t.x - at.x, t.z - at.z) < radius);
/** Keeps the state of a puzzle that has to wait because something is built where it goes now, so that a solved one is still solved once there is room. */
export const keepWaiting = (adventure: Adventure, puzzle: string, state: Thing['state']) => adventure.remember(`puzzle:waits:${puzzle}`, state);
/** The state that such a puzzle had, if it waited. From then on nothing is kept. */
export function endWaiting(adventure: Adventure, puzzle: string): Thing['state'] | undefined {
  const key = `puzzle:waits:${puzzle}`, state = adventure.recall(key);
  if (!state || typeof state !== 'object' || Array.isArray(state)) return undefined;
  adventure.remember(key, null);
  return state as Thing['state'];
}
/** Takes away what lies or grows wild where a new puzzle goes, in a world that people have played in. */
export function clearFinds(adventure: Adventure, at: Spot, radius: number) {
  for (const thing of [...adventure.things.values()]) if ((thing.kind === 'pickup' || wildCrop(thing)) && Math.hypot(thing.x - at.x, thing.z - at.z) < radius) adventure.remove(thing);
}
/** Moves a shrine that stands where a new puzzle goes, in a world that people have played in. It keeps its name, so whoever used it still has the level. */
export function shrinesAside(adventure: Adventure, at: Spot, radius: number) {
  for (const shrine of adventure.thingsOf('shrine')) {
    if (Math.hypot(shrine.x - at.x, shrine.z - at.z) >= radius) continue;
    adventure.remove(shrine);
    const away = Math.atan2(shrine.z - at.z, shrine.x - at.x), spot = Array.from({ length: 48 }, (_, i) => {
      const way = away + (i % 12) * Math.PI / 6, far = radius + Math.floor(i / 12);
      return { x: at.x + Math.cos(way) * far, z: at.z + Math.sin(way) * far };
    }).find(s => adventure.land.isFree(s.x, s.z, 1.3)) ?? adventure.land.nearestFree(at.x + Math.cos(away) * radius, at.z + Math.sin(away) * radius);
    adventure.add('shrine', Math.round(spot.x * 100) / 100, Math.round(spot.z * 100) / 100, shrine.state);
  }
}
