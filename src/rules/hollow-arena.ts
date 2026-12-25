// More open ground for the Wartlock's fight: down the screen from where it lives, trees and bushes make way.
// Nothing new stands here, so nothing can end up in the way of what people built.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { noise, type Wild } from './forest';
import { seenFrom, spotAt } from './hollow';
import type { Scenery, WorldMap } from './map';

/** From where it lives to the middle of the new ground, as you see it, and how far that is open to every side. */
const RIGHT = 0.5, UP = -6.5, RADIUS = 7.5;
/** How far up the screen a treetop hides what is behind it, and how far to the sides. */
const HIDES = 4.5, CROWN = 0.8;
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** The same land with a bigger arena. Everything that stays keeps its place and number. */
export function withArena(land: WorldMap): WorldMap {
  const old = land.wild!, middle = spotAt(land.boss!, RIGHT, UP), arena = { ...middle, radius: RADIUS };
  const stays = (s: Scenery) => {
    const [right, up] = seenFrom(middle, s.x, s.z);
    if (s.kind !== 'hollowtree') return length(right, up) >= RADIUS;
    // The nearest that any part of the tree comes, from its foot to its top.
    return length(right, up > 0 ? up : Math.min(0, up + HIDES)) >= RADIUS + CROWN;
  };
  const wild: Wild = {
    ...old,
    bare: (x, z) => Math.max(old.bare?.(x, z) ?? 0, Math.min(1, Math.max(0, (RADIUS - 0.6 - length(x - middle.x, z - middle.z)) / 2 + 0.5 + (noise(x * 0.6, z * 0.6, 971) - 0.5) * 1.2))),
    scenery: (cx, cz) => old.scenery(cx, cz).filter(stays),
  };
  return { ...land, scenery: land.scenery.filter(stays), wild, arena };
}
