// The first room that people are guided to build, once the longer first trail is over and if they like: a floor of 3 by 3 tiles with walls around it and one door, where storage chests can stand. It is a side goal from right after the Seamantis, and nobody has to meet anyone for it.
// Everyone has a place of their own in a clearing near their workbench, which the browser draws as an outline (client/view/features/first-room.ts). Any other room is as good, and so is one that they helped to build.
import type { Adventure } from '../adventure';
import { campAt } from '../camps-land';
import type { Land } from '../land';
import { pieceAt, type Spot } from '../spots';
import { lacksForRoom, piecesAround } from '../rooms';
import { thingInfo, type Thing } from '../things';
import type { Player } from '../world';
import { planFor } from './building-plan';
import { hasMade } from './did';
import { behindGrand, hidden } from './gathering';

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

/** How far around the workbench it may be, and how much ground around it is free at the very least, in tiles. */
const REACH = 22, MARGIN = 0.7;
/** How far it stays, in tiles, from trees, rocks, water and steep ground (`round`), the middle of a path, anything that stands there, the workbench itself and the outlines of others, and how far its middle may be from the workbench. */
interface Clearing { round: number; path: number; things: number; bench: number; others: number; within: number; /** A treetop may hide a little of its edge. */ leaves?: true }
const OPEN = { round: 1.8, path: 3.2, things: 2.5, bench: 3.5, others: 2 }, TIGHTER = { round: 1, path: 2.3, things: 1.5, bench: 3.2, others: 1 }, SNUG = { round: 0.7, path: 2.1, things: 1, bench: 3.2, others: 1 }, CLOSE = 8.5, IN_SIGHT = 13;
/** What is looked for, the best first. Further away than IN_SIGHT, people only find it by following Wim. */
const CLEARINGS: readonly Clearing[] = [{ ...OPEN, within: CLOSE }, { ...TIGHTER, within: CLOSE }, { ...SNUG, within: CLOSE }, { ...OPEN, within: IN_SIGHT }, { ...TIGHTER, within: IN_SIGHT }, { ...SNUG, within: IN_SIGHT }, { ...SNUG, within: IN_SIGHT, leaves: true }, { ...OPEN, within: REACH }, { ...TIGHTER, within: REACH }];
/** These lie or grow in any clearing, so only what is right in the way counts. */
const isLow = ({ kind }: Thing) => kind === 'pickup' || kind === 'loot' || kind === 'leaf_patch' || kind.startsWith('wild_');
/** How far a spot is from the room with this corner. */
const offRoom = ({ x, z }: Spot, t: Spot) => Math.hypot(Math.max(x - t.x, 0, t.x - x - ROOM_SIZE), Math.max(z - t.z, 0, t.z - z - ROOM_SIZE));

/** The tiles that people can walk to from a spot, so that it is never across a river or up a cliff. Shut doors don't count. */
function walkableFrom(land: Land, from: Spot): (at: Spot) => boolean {
  const x0 = Math.floor(from.x), z0 = Math.floor(from.z), key = (x: number, z: number) => `${x},${z}`, goes = (x: number, z: number) => land.isFree(x, z, undefined, false) || land.canWalk(x, z), todo: [number, number][] = [], seen = new Set<string>();
  const visit = (x: number, z: number) => { if (Math.abs(x - x0) <= REACH + 2 && Math.abs(z - z0) <= REACH + 2 && !seen.has(key(x, z)) && goes(x + 0.5, z + 0.5)) { seen.add(key(x, z)); todo.push([x, z]); } };
  // The workbench itself is in the way of whoever would stand there.
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) visit(x0 + dx, z0 + dz);
  for (let next = todo.pop(); next; next = todo.pop()) { const [x, z] = next; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (goes(x + 0.5 + dx / 2, z + 0.5 + dz / 2)) visit(x + dx, z + dz); }
  return ({ x, z }) => seen.has(key(Math.floor(x), Math.floor(z)));
}

/** The place for one in the nearest clearing around a spot, or else wherever there is room, or null. `taken`: those of others. */
export function placeForRoom(land: Land, from: Spot, taken: readonly Spot[] = []): Spot | null {
  const near = [...land.things.values()].filter(t => Math.abs(t.x - from.x) < REACH + 5 && Math.abs(t.z - from.z) < REACH + 5), standing = near.filter(t => !isLow(t));
  const isIn = (t: Thing, { x, z }: Spot) => t.x > x - MARGIN && t.x < x + ROOM_SIZE + MARGIN && t.z > z - MARGIN && t.z < z + ROOM_SIZE + MARGIN, places: (Spot & { far: number })[] = [];
  for (let z = Math.floor(from.z) - REACH; z <= from.z + REACH; z++) for (let x = Math.floor(from.x) - REACH; x <= from.x + REACH; x++) { const mid = middleOf({ x, z }), far = Math.hypot(mid.x - from.x, mid.z - from.z); if (far < REACH) places.push({ x, z, far }); }
  const fits = ({ x, z }: Spot) => {
    const at = { x, z }, mid = middleOf(at);
    if (taken.some(t => Math.abs(t.x - x) <= ROOM_SIZE && Math.abs(t.z - z) <= ROOM_SIZE) || near.some(t => isIn(t, at))) return false;
    // Whoever comes out of the door needs somewhere to go.
    if (!land.isFree(mid.x, z + ROOM_SIZE + 0.7, 0.3) || !planFor(land, [], 'storage_chest', mid.x, mid.z)) return false;
    return piecesOf(at).every(p => planFor(land, [], p.kind, p.x, p.z, 0, p.turn));
  };
  const tall = behindGrand(land), { wild } = land.map, isSeen = (at: Spot) => !piecesOf(at).some(p => p.kind === 'floor' && (hidden(land, p.x, p.z) || tall(p)));
  /** The same for its edges and the ground before its door, and a little toward the camera too, because treetops reach somewhat higher than `hidden` says. */
  const isAllSeen = ({ x, z }: Spot) => { for (let dz = 0; dz <= ROOM_SIZE + 1; dz++) for (let dx = 0; dx <= ROOM_SIZE; dx++) if (hidden(land, x + dx, z + dz) || hidden(land, x + dx + 1, z + dz + 1.1)) return false; return isSeen({ x, z }); };
  let walkable: ReturnType<typeof walkableFrom> | undefined;
  const isOpen = (at: Spot, { round, path, things, bench, others, leaves }: Clearing) => {
    if (offRoom(at, from) < bench || standing.some(t => offRoom(at, t) < things) || taken.some(t => Math.abs(t.x - at.x) < ROOM_SIZE + others && Math.abs(t.z - at.z) < ROOM_SIZE + others)) return false;
    if (campAt(land.map, middleOf(at).x, middleOf(at).z, ROOM_SIZE + things)) return false;
    // The ground in and around it, half a tile at a time.
    for (let dz = -round; dz <= ROOM_SIZE + round; dz += 0.5) for (let dx = -round; dx <= ROOM_SIZE + round; dx += 0.5) {
      const x = at.x + dx, z = at.z + dz, aside = offRoom(at, { x, z });
      if (aside <= round && !land.isFree(x, z, 0.25)) return false;
      if (aside === 0 && wild && wild.path(x, z) < path) return false;
    }
    return (leaves ? isSeen(at) : isAllSeen(at)) && (walkable ??= walkableFrom(land, from))(middleOf(at));
  };
  places.sort((a, b) => a.far - b.far);
  let found: Spot | undefined;
  for (const clearing of CLEARINGS) if ((found = places.find(at => at.far < clearing.within && isOpen(at, clearing) && fits(at)))) break;
  // With no clearing, rather one that no treetop or bush hides.
  found ??= places.find(at => isSeen(at) && fits(at)) ?? places.find(fits);
  return found ? { x: found.x, z: found.z } : null;
}

// ---- for each person ----
/** true while they still have this goal. Whoever was past the trail before it came there has none. */
const homeNote = (key: string) => `guide:home:${key}`;
export function beginHome(adventure: Adventure, player: Player) { const note = homeNote(adventure.key(player)); if (adventure.recall(note) === undefined) adventure.remember(note, true); }
/** They have their room, or need none. */
export const endHome = (adventure: Adventure, player: Player) => { adventure.remember(homeNote(adventure.key(player)), false); };
/** What is next for it: the wand or the room. null: nothing. */
export type HomeStep = 'wand' | 'room';
export function homeStep(adventure: Adventure, player: Player): HomeStep | null {
  if (adventure.recall(homeNote(adventure.key(player))) !== true) return null;
  if (roomOf(adventure, player)) { endHome(adventure, player); return null; }
  return adventure.bag(player).builders_wand || hasMade(adventure, player, 'builders_wand') ? 'room' : 'wand';
}
const placeNote = (key: string) => `guide:room:${key}`, builtNote = (key: string) => `guide:room-built:${key}`;
const read = (saved: unknown): Spot | null => { const [x, z] = typeof saved === 'string' ? saved.split(',').map(Number) : []; return Number.isFinite(x) && Number.isFinite(z) ? { x: x!, z: z! } : null; };
/** The outline that someone gets, by its lowest corner. */
export const roomPlaceOf = (adventure: Adventure, player: Player) => read(adventure.recall(placeNote(adventure.key(player))));
/** Whether someone put up more than half of these pieces. Who did is saved with each since January 2027. Older ones in someone's own outline count as theirs. */
function isMostlyBy(adventure: Adventure, key: string, pieces: readonly Thing[]): boolean {
  const place = read(adventure.recall(placeNote(key))), isIn = (t: Thing) => place !== null && t.x >= place.x && t.x <= place.x + ROOM_SIZE && t.z >= place.z && t.z <= place.z + ROOM_SIZE;
  return pieces.filter(t => t.state.by === key || (!t.state.by && isIn(t))).length * 2 > pieces.length;
}
/** The middle of a room that this person has built, or null. Friends may help, as long as most of it is theirs. */
export function roomOf(adventure: Adventure, player: Player): Spot | null {
  const { land } = adventure, key = adventure.key(player), own = read(adventure.recall(builtNote(key))), place = roomPlaceOf(adventure, player), mid = place && middleOf(place);
  return own && lacksForRoom(land, own) === null ? own : mid && isMostlyBy(adventure, key, piecesAround(land, mid)) ? mid : null;
}
/** Someone put up a piece on the ground: whether that made a room, on either side of it. It is then the room of whoever put up most of it, whoever came last. */
export function hasMadeRoom(adventure: Adventure, piece: Thing) {
  if (!['floor', 'edge'].includes(thingInfo(piece.kind).grid ?? '')) return;
  const seen = new Set<Thing>();
  for (const [dx, dz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]] as const) {
    const at = { x: piece.x + dx, z: piece.z + dz }, pieces = piecesAround(adventure.land, at), floor = pieces[0];
    if (!floor || seen.has(floor)) continue;
    for (const one of pieces) if (thingInfo(one.kind).grid === 'floor') seen.add(one);
    const owner = [...new Set([...pieces.map(t => String(t.state.by ?? '')), String(piece.state.by ?? '')])].find(key => key && isMostlyBy(adventure, key, pieces));
    if (owner && adventure.recall(homeNote(owner)) === true) adventure.remember(builtNote(owner), `${at.x},${at.z}`);
  }
}
/** Whether an outline has become somebody else's ground: friends have built there and its owner hasn't, or friends have put up so much that it can't be mostly theirs any more. */
function isTakenOver(land: Land, place: Spot, key: string): boolean {
  const all = piecesOf(place), by = all.flatMap(p => { const t = pieceAt(land, p.kind === 'floor' ? 'floor' : 'edge', p); return t ? [t.state.by || key] : []; }), others = by.filter(b => b !== key).length;
  return others > 0 && (others === by.length || others * 2 > all.length);
}
const triedAt = new WeakMap<Player, number>(), AGAIN_MS = 3000;
/** Whether a piece still fits. Things that someone dropped there are soon picked up, so the outline waits for that. */
const stillFits = (land: Land, p: RoomPiece) => planFor(land, [], p.kind, p.x, p.z, 0, p.turn) !== null || [...land.ofKind('loot')].some(t => Math.hypot(t.x - p.x, t.z - p.z) < 1);
/** Finds a place for someone's outline, and another one while nothing of it stands and something came in its way, or the workbench is far from it, or once friends have built there. */
export function keepPlace(adventure: Adventure, player: Player) {
  const { land, now } = adventure, key = adventure.key(player);
  if (now - (triedAt.get(player) ?? -Infinity) < AGAIN_MS) return;
  triedAt.set(player, now);
  const place = roomPlaceOf(adventure, player), far = (t: Spot) => Math.hypot(t.x - player.x, t.z - player.z), benches = [...adventure.thingsOf('workbench')].filter(t => far(t) < 40).sort((a, b) => far(a) - far(b)), bench = benches[0];
  const isNear = (at: Spot) => { const mid = middleOf(at); return !bench || benches.some(t => Math.hypot(t.x - mid.x, t.z - mid.z) < REACH); };
  const isLost = place !== null && isTakenOver(land, place, key);
  if (place && !isLost && (soFar(land, place).left.length < piecesOf(place).length || (isNear(place) && piecesOf(place).every(p => stillFits(land, p))))) return;
  const taken = adventure.known.flatMap(other => { const at = other === key ? null : read(adventure.recall(placeNote(other))); return at ? [at] : []; });
  const next = placeForRoom(land, bench ?? player, taken);
  if (next) adventure.remember(placeNote(key), `${next.x},${next.z}`);
  // With no room left around here there is none, and any other place will do.
  else if (isLost) adventure.remember(placeNote(key), '');
}
