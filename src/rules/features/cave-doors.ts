// What the puzzles that come out of the ground (rules/cave.ts) have in common, fence gardens and stacked stones: their things, and the people who may stand in the way.
import type { Adventure } from '../adventure';
import { CAVE, caveIn, CAVE_ROOM, fromCave, FRONT, hasCave, isInside, MOUTH, risesOn, type Old } from '../cave';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { oldCairns, placeOf } from './cairns';
import { gardenFor } from './own-puzzles';
import { gardensOf } from './puzzle-places';

/** The old puzzles of this land, each with its cave. */
export const oldPuzzles = (adventure: Adventure): readonly Old[] => (adventure.gear && risesOn(adventure.land.map) ? [...gardensOf(adventure.land.map, true).filter((g): g is typeof g & Old => g.cave !== undefined), ...oldCairns(adventure.land.map)] : []);
export const thingOfOld = (adventure: Adventure, { id, stones }: Pick<Old, 'id' | 'stones'>): Thing | undefined => adventure.thingsOf(stones ? 'cairns' : 'garden').find(t => (stones ? placeOf(t) : t.state.board) === id);
/** How it is for this person. */
export const oldFor = (adventure: Adventure, player: Player, thing: Thing): ThingState => (thing.kind === 'garden' ? gardenFor(adventure, player, thing) : thing.state);

/** This far from its middle nobody is in its way. */
const OUT = 4.3;
/** Puts whoever stands where a cave comes up beside it, never behind, where the cave would hide them. */
export function makeWay(adventure: Adventure, at: Old, players: Iterable<Player>) {
  for (const player of players) {
    const dx = player.x - at.x, dz = player.z - at.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
    if (Math.hypot(right, down) > OUT) continue;
    const side = down < 0 ? (right < 0 ? Math.PI : 0) : Math.atan2(down, right), way = Math.min(Math.PI - 0.35, Math.max(0.35, side)), to = fromCave(at, Math.cos(way) * OUT, Math.sin(way) * OUT);
    adventure.moveTo(player, to.x, to.z);
  }
}
/** Nothing low that grows hides the way in. */
export function clearCave(adventure: Adventure, at: Old) { for (let x = -4.2; x <= 4.2; x += 0.9) for (let z = -4.2; z <= 3.6; z += 0.9) { const spot = fromCave(at, x, z); adventure.clearGround(spot.x, spot.z); } }
/** Before every puzzle starts over: whoever is in a cave comes out in front of it. */
export function leaveCaves(adventure: Adventure) {
  for (const at of oldPuzzles(adventure)) for (const player of adventure.players.values()) {
    const thing = thingOfOld(adventure, at);
    if (!thing || !hasCave(oldFor(adventure, player, thing)) || Math.hypot(player.x - at.x, player.z - at.z) > CAVE_ROOM || !isInside(at, player)) continue;
    const { x, z } = fromCave(at, 0, MOUTH.z + 1.8); adventure.moveTo(player, x, z);
  }
}
/** Caves were things of their own once, 33 for each. Now the puzzle itself says how far its cave is. */
export function takeInCaves(adventure: Adventure) {
  for (const door of adventure.thingsOf('spirit_cave')) {
    const garden = thingOfOld(adventure, { id: String(door.state.of) }), { open, read, given, by } = door.state;
    if (garden && !caveIn(garden.state)) adventure.change(garden, { gone: true, cave: given ? CAVE.given : read ? CAVE.whirls : open ? CAVE.open : CAVE.shut, by: by! });
  }
  for (const kind of ['spirit_cave', 'cave_stone'] as const) for (const thing of adventure.thingsOf(kind)) adventure.remove(thing);
}
