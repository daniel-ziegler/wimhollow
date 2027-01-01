// The first room that people are guided to build on the longer first trail: a floor of 3 by 3 tiles with walls around it and one door, for their storage chest.
// Everyone has a place of their own near their workbench, which the browser draws as an outline (client/view/features/first-room.ts). Any other room is as good.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import { pieceAt, type Spot } from '../spots';
import { lacksForRoom } from '../rooms';
import { thingInfo, type Thing } from '../things';
import type { Player } from '../world';
import { planFor } from './building-plan';
import { hidden } from './gathering';

export const ROOM_SIZE = 3;
export interface RoomPiece extends Spot { kind: 'floor' | 'wall' | 'door'; turn: 0 | 1 }
/** Its pieces, from its lowest corner. The door is on the side that faces the camera. */
export function piecesOf({ x, z }: Spot): RoomPiece[] {
  const along = Array.from({ length: ROOM_SIZE }, (_, i) => i + 0.5), middle = ROOM_SIZE / 2;
  return [
    ...along.flatMap(dz => along.map((dx): RoomPiece => ({ kind: 'floor', x: x + dx, z: z + dz, turn: 0 }))),
    ...along.flatMap((d): RoomPiece[] => [{ kind: 'wall', x: x + d, z, turn: 0 }, { kind: d === middle ? 'door' : 'wall', x: x + d, z: z + ROOM_SIZE, turn: 0 }, { kind: 'wall', x, z: z + d, turn: 1 }, { kind: 'wall', x: x + ROOM_SIZE, z: z + d, turn: 1 }]),
  ];
}
export const middleOf = ({ x, z }: Spot): Spot => ({ x: x + ROOM_SIZE / 2, z: z + ROOM_SIZE / 2 });

/** How far a room at this place is, for the outline and the goal. A door may be in any of its walls. */
export interface RoomSoFar { left: RoomPiece[]; next: RoomPiece['kind'] | null; floors: number; walls: number; /** How many walls it takes beside the door. */ of: number }
export function soFar(land: Land, at: Spot): RoomSoFar {
  const all = piecesOf(at), there = new Map(all.map(p => [p, pieceAt(land, p.kind === 'floor' ? 'floor' : 'edge', p)?.kind])), edges = all.filter(p => p.kind !== 'floor');
  const hasDoor = edges.some(p => there.get(p) === 'door' || there.get(p) === 'stone_gate');
  const left = all.flatMap((p): RoomPiece[] => (p.kind === 'door' && !hasDoor ? [p] : there.get(p) ? [] : [p.kind === 'door' ? { ...p, kind: 'wall' } : p]));
  const count = (kind: RoomPiece['kind']) => left.filter(p => p.kind === kind).length, of = edges.length - 1;
  return { left, next: count('floor') ? 'floor' : count('wall') ? 'wall' : count('door') ? 'door' : null, floors: ROOM_SIZE ** 2 - count('floor'), walls: Math.min(of, of - count('wall')), of };
}

/** How far around the workbench it may be, and how much ground around it is free, in tiles. */
const REACH = 22, MARGIN = 0.7;
/** The free place for one that is nearest to a spot, or null. `taken`: those of others. */
export function placeForRoom(land: Land, from: Spot, taken: readonly Spot[] = []): Spot | null {
  const near = [...land.things.values()].filter(t => Math.abs(t.x - from.x) < REACH + 5 && Math.abs(t.z - from.z) < REACH + 5);
  const isIn = (t: Thing, { x, z }: Spot) => t.x > x - MARGIN && t.x < x + ROOM_SIZE + MARGIN && t.z > z - MARGIN && t.z < z + ROOM_SIZE + MARGIN, places: (Spot & { far: number })[] = [];
  for (let z = Math.floor(from.z) - REACH; z <= from.z + REACH; z++) for (let x = Math.floor(from.x) - REACH; x <= from.x + REACH; x++) { const mid = middleOf({ x, z }), far = Math.hypot(mid.x - from.x, mid.z - from.z); if (far < REACH) places.push({ x, z, far }); }
  const fits = ({ x, z }: Spot) => {
    const at = { x, z }, mid = middleOf(at);
    if (taken.some(t => Math.abs(t.x - x) <= ROOM_SIZE && Math.abs(t.z - z) <= ROOM_SIZE) || near.some(t => isIn(t, at))) return false;
    // Whoever comes out of the door needs somewhere to go.
    if (!land.isFree(mid.x, z + ROOM_SIZE + 0.7, 0.3) || !planFor(land, [], 'storage_chest', mid.x, mid.z)) return false;
    return piecesOf(at).every(p => planFor(land, [], p.kind, p.x, p.z, 0, p.turn));
  };
  places.sort((a, b) => a.far - b.far);
  // Rather one that no treetop or bush hides.
  const found = places.find(at => !piecesOf(at).some(p => p.kind === 'floor' && hidden(land, p.x, p.z)) && fits(at)) ?? places.find(fits);
  return found ? { x: found.x, z: found.z } : null;
}

// ---- for each person ----
const placeNote = (key: string) => `guide:room:${key}`, builtNote = (key: string) => `guide:room-built:${key}`;
const read = (saved: unknown): Spot | null => { const [x, z] = typeof saved === 'string' ? saved.split(',').map(Number) : []; return Number.isFinite(x) && Number.isFinite(z) ? { x: x!, z: z! } : null; };
/** The outline that someone gets, by its lowest corner. */
export const roomPlaceOf = (adventure: Adventure, player: Player) => read(adventure.recall(placeNote(adventure.key(player))));
/** The middle of a room that this person has, or null: one that they put a piece of, or the one in their outline, also if a friend helped. */
export function roomOf(adventure: Adventure, player: Player): Spot | null {
  const { land } = adventure, own = read(adventure.recall(builtNote(adventure.key(player)))), place = roomPlaceOf(adventure, player), mid = place && middleOf(place);
  return own && lacksForRoom(land, own) === null ? own : mid && lacksForRoom(land, mid) === null ? mid : null;
}
/** Someone put up a piece on the ground: whether that made a room, on either side of it. */
export function hasMadeRoom(adventure: Adventure, player: Player, piece: Thing) {
  if (!['floor', 'edge'].includes(thingInfo(piece.kind).grid ?? '')) return;
  for (const [dx, dz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]] as const) {
    const at = { x: piece.x + dx, z: piece.z + dz };
    if (lacksForRoom(adventure.land, at) === null) { adventure.remember(builtNote(adventure.key(player)), `${at.x},${at.z}`); return; }
  }
}
const triedAt = new WeakMap<Player, number>(), AGAIN_MS = 3000;
/** Finds a place for someone's outline, and another one while nothing of it stands and something came in its way, or the workbench is far from it. */
export function keepPlace(adventure: Adventure, player: Player) {
  const { land, now } = adventure, key = adventure.key(player);
  if (now - (triedAt.get(player) ?? -Infinity) < AGAIN_MS) return;
  triedAt.set(player, now);
  const place = roomPlaceOf(adventure, player), far = (t: Spot) => Math.hypot(t.x - player.x, t.z - player.z), benches = [...adventure.thingsOf('workbench')].filter(t => far(t) < 40).sort((a, b) => far(a) - far(b)), bench = benches[0];
  const isNear = (at: Spot) => { const mid = middleOf(at); return !bench || benches.some(t => Math.hypot(t.x - mid.x, t.z - mid.z) < REACH); };
  if (place && (soFar(land, place).left.length < piecesOf(place).length || (isNear(place) && piecesOf(place).every(p => planFor(land, [], p.kind, p.x, p.z, 0, p.turn))))) return;
  const taken = adventure.known.flatMap(other => { const at = other === key ? null : read(adventure.recall(placeNote(other))); return at ? [at] : []; });
  const next = placeForRoom(land, bench ?? player, taken);
  if (next) adventure.remember(placeNote(key), `${next.x},${next.z}`);
}
