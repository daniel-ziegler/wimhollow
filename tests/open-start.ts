import type { WorldMap } from '../src/rules/map';

/**
 * The same land, where people arrive in the middle of a tile on the open ground of the start instead of beside the waterfall.
 * So there is room to put things, wherever newcomers are shown first.
 */
export const openStart = (land: WorldMap): WorldMap => ({ ...land, spawn: { x: Math.floor(land.spawn.x) + 0.5, z: Math.floor(land.spawn.z) + 0.5 }, wild: { ...land.wild!, falls: undefined } });
