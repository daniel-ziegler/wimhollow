// The rare enemies in the world: the Barkguard in the forest, the Huffball in the Mushroom Hollow and the Prismhorn on the mountain.
// Of each there is only one at a time. It has a home in several areas and is in another of them every night, and whoever beats it has its rarer thing for sure. dens.ts settles them.
import { ROUND_MS, nextNight } from '../daytime';
import type { ThingKind } from '../things';
import type { Place } from './area-mix';
import type { ClimbId } from '../climb';
import type { ImpKind } from './kinds';
import type { TierId } from './kinds/ranks';

export type RareKind = 'barkguard' | 'huffball' | 'prismhorn';
/** Where each has a home, one in each of these areas. None is in the woods around the start, in the first part of the Hollow or at the foot of the mountain, where people meet everything else for the first time. */
export const RARES: { readonly [K in RareKind]: { readonly in: readonly Place[] } | { readonly up: readonly ClimbId[] } } = {
  barkguard: { in: ['giants', 'birches', 'brook', 'flowers'] },
  huffball: { in: ['caps', 'puffs', 'shelves', 'glow'] },
  prismhorn: { up: ['larch', 'lake', 'firs', 'crystal', 'peaks'] },
};
export const RARE_KINDS = Object.keys(RARES) as RareKind[];
export const isRare = (kind: ImpKind): kind is RareKind => Object.hasOwn(RARES, kind);

export const RARE = {
  /** From any other home, from an enemy camp's ground, from a boss and from whatever people come there for, in tiles. */
  apart: 13, camp: 26, boss: 32, quest: 20,
  /** From another home of its own kind, because areas that touch could both have it at their edge. */
  other: 70,
  /** So much room around it, so that a fight there isn't all corners. The mountain has a rule of its own (`isGoodUp` in dens.ts). */
  room: 1.3,
  /** How many spots are tried for each home. The one that is furthest from every other home wins. */
  tries: 400,
} as const;
/** What people come to a place for. */
export const QUESTS: ReadonlySet<ThingKind> = new Set<ThingKind>(['garden', 'cairns', 'spirit_cave', 'ruin', 'chest', 'camp_chest', 'mushroom_cook', 'stump_spirit', 'mender', 'leaf_patch', 'trader', 'waystone', 'shrine', 'lantern_tower', 'moon_door', 'beach_gate', 'canoe', 'mapmaker', 'patch_board']);

/** Which of so many homes it is in now. It moves at nightfall. */
export const turnOf = (kind: RareKind, moment: number, homes: number): number => (Math.round(nextNight(moment) / ROUND_MS) + RARE_KINDS.indexOf(kind)) % Math.max(1, homes);
/** Its step on the ladder, by how dangerous it is there (tier-spread.ts). Never a plain one. */
export const tierAt = (danger: number): TierId => (danger < 0.6 ? 'elite' : danger < 0.8 ? 'master' : 'champion');
/** Until when it stays beaten, saved for each kind, so that a world that starts again doesn't bring it back early. */
export const BEATEN_RARE = 'rare:';
