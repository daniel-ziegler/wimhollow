// Where every puzzle of a world with gear lies, and which board is there. What each place teaches is in rules/teaches.ts.
// To swap a board, change its line here and nothing else: the world lays the new one the next time it starts, and what people learned stays.
import type { Adventure } from '../adventure';
import type { Spot } from '../hollow';
import type { PuzzlePlace } from '../teaches';
import type { Thing } from '../things';
import { CAIRN_POOL, CAIRN_WARMUPS } from './cairn-pool';
import { STEPS, type Step } from './cairn-stones';
import { MORE_GARDENS } from './more-gardens';
import { GARDENS, type Garden } from './puzzle-board';

/** The gardens that every world has. */
const FIRST_THREE: { readonly [id: string]: PuzzlePlace } = { first: 'garden1', pen: 'garden2', grove: 'garden3' };

/** Gardens of their own in the forest, open from the start. `board` is an id in more-gardens.json, which has one answer for each. */
const EXTRA: readonly { place: PuzzlePlace; board: string; x: number; z: number; size: number }[] = [
  // The plain rules, past the Seamantis's glade on the way to the Mushroom Hollow.
  { place: 'garden4', board: 'more-2', x: 88.5, z: 116.5, size: 7 },
  // A small one that shows what a tunnel does, before the bigger one on the mountain.
  { place: 'garden5', board: 'mole-small', x: 114.5, z: 57.5, size: 5 },
  // On the mountain, in the meadow past the bridge. What stands up there needs level ground with nothing in front of it, see docs/guide/land.md.
  { place: 'garden6', board: 'mole-1', x: -9.5, z: -11.4, size: 7 },
];
export const GEAR_GARDENS: readonly Garden[] = EXTRA.map(({ board: id, x, z, size }) => ({ id, board: MORE_GARDENS.find(g => g.id === id)!.board, x, z, wide: size, deep: size, chest: false, alone: true }));
/** Those of worlds with gear too. A garden of theirs has no thing in any other world. */
export const ALL_GARDENS: readonly Garden[] = [...GARDENS, ...GEAR_GARDENS];
export const gardensOf = (gear: boolean) => (gear ? ALL_GARDENS : GARDENS);
export const placeOfGarden = (id: string): PuzzlePlace | undefined => FIRST_THREE[id] ?? EXTRA.find(e => e.board === id)?.place;
/** Those that lie on this land. */
export const gearGardensOn = (things: ReadonlyMap<number, Thing>) => {
  const boards = new Set([...things.values()].flatMap(t => (t.kind === 'garden' ? [t.state.board] : [])));
  return GEAR_GARDENS.filter(g => boards.has(g.id));
};

/** `at`: the middle of the piles. The first lies where the Hollow has room for it, see cairnsSpot. */
export const CAIRN_PLACES = {
  cairns1: { steps: STEPS, at: null },
  // Each twist comes with its small step first: a small slab, and then the crow.
  cairns2: { steps: [CAIRN_WARMUPS.small, CAIRN_POOL[3]!], at: { x: 202.5, z: 134.5 } },
  cairns3: { steps: [CAIRN_WARMUPS.crow, CAIRN_POOL[6]!], at: { x: 144.5, z: 215.5 } },
  // In the snow at the far end of the mountain's plateau. The hardest, with everything in it.
  cairns4: { steps: [CAIRN_POOL[9]!], at: { x: -10.8, z: -48.7 } },
} as const satisfies { readonly [P in PuzzlePlace]?: { steps: readonly Step[]; at: Spot | null } };
export type CairnPlace = keyof typeof CAIRN_PLACES;
export const CAIRN_PLACE_IDS = Object.keys(CAIRN_PLACES) as CairnPlace[];
export const isCairnPlace = (value: unknown): value is CairnPlace => typeof value === 'string' && Object.hasOwn(CAIRN_PLACES, value);
export const stepsAt = (place: CairnPlace): readonly Step[] => CAIRN_PLACES[place].steps;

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
