// Who guards the puzzles that teach weapons (../weapon-maps.ts): a pack with one clear leader, a little way in front of each, with a few things of its area around it.
// Tobias wants those puzzles behind harder enemies, so that going there with friends pays off. The puzzle and the recipe stay each person's own, and nobody has to beat them first.
// dens.ts settles them like strongholds: always the same ones, with the tall sign, whole again each night. They bring no prize, because the recipe is one.
import type { Adventure } from '../adventure';
import type { GameIsle } from '../isles-land';
import { far } from '../numbers';
import { LANDMARK_RADIUS, type LandmarkLook } from '../things';
import { hasWeaponMaps, puzzleOf, type MapId } from '../weapon-maps';
import { onClimbPath } from './off-paths';
import type { ImpKind } from './kinds';
import type { TierId } from './kinds/ranks';

type Spot = { readonly x: number; readonly z: number };
export interface Guard {
  /** The leader first. */
  readonly who: readonly (readonly [ImpKind, TierId])[];
  /** What stands around them. */
  readonly stands: readonly LandmarkLook[];
}
/**
 * None at the first two puzzles, where people learn what maps are. The Bellringer's has the Frozen Five beside it, the Queen Bee's the Watered Garden, and the late bosses guard their own. Those with a camp of their own (CAMP_AT) have one only in older worlds.
 * The Rose Quartz Crossbow's is beside the Silver Shield's, and the Emberwood Greatbow's beside the Ember Clogs', so one pack is there for both.
 * `npm run balance:guards` measures how hard each is alone and for two.
 */
export const GUARDS: { readonly [M in MapId]?: Guard } = {
  greatsword: { who: [['cub', 'veteran'], ['imp', 'grunt'], ['imp', 'grunt']], stands: ['deadwood', 'thistle', 'deadwood', 'thistles'] },
  willow_bow: { who: [['whirl', 'veteran'], ['imp', 'scrapper'], ['imp', 'grunt']], stands: ['pinwheel', 'smallcaps', 'pinwheel', 'deadwood'] },
  storm_staff: { who: [['totter', 'elite'], ['totter', 'grunt'], ['whirl', 'grunt']], stands: ['caps', 'smallcaps', 'caps', 'smallcaps', 'caps'] },
  clover_boots: { who: [['imp', 'elite'], ['totter', 'veteran'], ['imp', 'veteran'], ['imp', 'scrapper'], ['imp', 'scrapper']], stands: ['deadwood', 'banner', 'logseat', 'smallcaps', 'banner'] },
  silver_shield: { who: [['whirl', 'elite'], ['whirl', 'scrapper'], ['whirl', 'scrapper']], stands: ['pinwheel', 'smallcaps', 'pinwheel', 'smallcaps', 'pinwheel'] },
  frostfang: { who: [['oompaw', 'veteran'], ['imp', 'veteran'], ['imp', 'scrapper'], ['imp', 'scrapper']], stands: ['totem', 'deadwood', 'rack', 'deadwood', 'banner'] },
  ramhorn_bow: { who: [['oompaw', 'veteran'], ['moletain', 'scrapper'], ['imp', 'scrapper'], ['imp', 'scrapper']], stands: ['totem', 'deadwood', 'banner', 'deadwood', 'rack'] },
  cloud_staff: { who: [['fleecer', 'elite'], ['fleecer', 'veteran'], ['imp', 'veteran'], ['imp', 'veteran']], stands: ['totem', 'rack', 'deadwood', 'banner', 'deadwood'] },
  edelweiss_spear: { who: [['moletain', 'elite'], ['fleecer', 'veteran'], ['oompaw', 'veteran'], ['imp', 'veteran']], stands: ['totem', 'deadwood', 'banner', 'rack', 'deadwood'] },
  ember_clogs: { who: [['bellstilt', 'elite'], ['whirl', 'veteran'], ['imp', 'veteran'], ['imp', 'scrapper']], stands: ['bellflower', 'caps', 'bellflower', 'bellflower', 'smallcaps', 'bellflower'] },
  rose_binding: { who: [['moletain', 'master'], ['oompaw', 'elite'], ['imp', 'elite'], ['imp', 'veteran']], stands: ['totem', 'banner', 'deadwood', 'rack', 'banner'] },
};
/** Where a whole camp stands in front of it, on land that has it (../camps-land.ts), and no pack is needed. */
const CAMP_AT: { readonly [M in MapId]?: GameIsle } = { storm_staff: 'tower', clover_boots: 'drill', silver_shield: 'puffball', frostfang: 'band', cloud_staff: 'flock', edelweiss_spear: 'pass', rose_binding: 'quarry', ember_clogs: 'lamps' };
export const GUARD_IDS = Object.keys(GUARDS) as MapId[];

/** In tiles. from, to: how far they are from the puzzle. People solve it in peace, out of their sight, and see them on the way there. room: how far other homes stay away. ring: how far from their middle the things stand. */
export const POST = { from: 21, to: 27, room: 14, ring: 4.6 } as const;
export interface Post extends Spot { readonly id: MapId; readonly guard: Guard }
const noteOf = (id: MapId) => `guards:${id}`;

/** Where each pack lives. The first time in a world it looks for a spot on the side where people come from, which is the nearest waystone, and puts their things around it. */
export function* postsOf(adventure: Adventure, isGood: (at: Spot) => boolean): Generator<void, Post[]> {
  if (!adventure.gear || !hasWeaponMaps(adventure.land.map)) return [];
  const posts: Post[] = [], stones = adventure.thingsOf('waystone');
  for (const id of GUARD_IDS) {
    if (adventure.land.map.camps?.some(camp => camp.id === CAMP_AT[id])) continue;
    const guard = GUARDS[id]!, kept = adventure.recall(noteOf(id));
    if (Array.isArray(kept)) { posts.push({ id, guard, x: Number(kept[0]), z: Number(kept[1]) }); continue; }
    const puzzle = puzzleOf(adventure.things.values(), id);
    if (!puzzle) continue;
    const stone = [...stones].sort((a, b) => far(a, puzzle) - far(b, puzzle))[0] ?? adventure.land.map.spawn, spots: Spot[] = [];
    for (let r = POST.from; r <= POST.to; r += 1.5) for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI; spots.push({ x: tidy(puzzle.x + Math.sin(a) * r), z: tidy(puzzle.z + Math.cos(a) * r) }); }
    const at = spots.sort((a, b) => far(a, stone) - far(b, stone)).find(isGood);
    yield;
    if (!at) continue;
    furnish(adventure, at, guard);
    adventure.remember(noteOf(id), [at.x, at.z]);
    posts.push({ id, guard, ...at });
  }
  return posts;
}
const tidy = (n: number) => Math.round(n * 100) / 100;

function furnish(adventure: Adventure, at: Spot, { stands }: Guard) {
  const { land } = adventure;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (dx * dx + dz * dz < 10) adventure.clearGround(at.x + dx, at.z + dz);
  // The first half of them once more, so that it reads as a place of its own also where some find no room.
  const all = [...stands, ...stands.slice(0, Math.ceil(stands.length / 2))];
  all.forEach((look, i) => {
    const r = LANDMARK_RADIUS[look];
    for (const [turn, out] of NUDGES) {
      const a = (i + turn) / all.length * Math.PI * 2, x = tidy(at.x + Math.sin(a) * (POST.ring + out)), z = tidy(at.z + Math.cos(a) * (POST.ring + out));
      if (!land.isFree(x, z, r + 0.15) || (land.map.wild?.path(x, z) ?? 9) < r + 0.7 || onClimbPath(land, { x, z }, r)) continue;
      adventure.clearGround(x, z);
      adventure.add('landmark', x, z, { look, turn: i % 4 });
      return;
    }
  });
}
/** Where else a thing may stand when there is no room for it: a little further round, further out or closer. */
const NUDGES = [[0.5, 0], [0.5, 0.8], [0.7, 0.3], [0.3, 0.3], [0.5, -0.7]] as const;
