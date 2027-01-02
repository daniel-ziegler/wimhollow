// What counts as a room: ground with a floor all over it, walls all around it and a door among them. It needs no roof. Becca wants storage chests to stand only in one.
// Any form of wall, floor and door counts, and stone walls with a gate too. The first room that people are guided to is in features/first-room.ts.
import { Cuts, enclosed, type Enclosed } from './enclosed';
import type { Land } from './land';
import { floorAt, pieceAt, stairsAt, turnedOver, type Spot } from './spots';
import { thingInfo, type Thing } from './things';
import { formOf } from './wall-forms';
import { storyOf } from './flights';

/** The largest room, in parts of tiles. With more bare ground than this it is the open land, and what is missing are walls. */
const LARGEST = 900, BARE = 30;
export type Lacks = 'floor' | 'walls' | 'gap' | 'door';
const isDoor = (thing?: Thing) => thing?.kind === 'door' || thing?.kind === 'stone_gate';
const EDGES = ['wall', 'door', 'stone_wall', 'stone_gate'] as const;

/** What the ground around a spot still lacks to be a room, or null if it is one. */
export const lacksForRoom = (land: Land, at: Spot): Lacks | null => { const room = roomAt(land, at); return typeof room === 'string' ? room : null; };
/** The room around a spot, or what the ground there still lacks to be one. */
export function roomAt(land: Land, at: Spot): Lacks | Enclosed {
  const tile = (x: number, z: number) => [Math.floor(x), Math.floor(z)] as const;
  // Floors go on by themselves up to a slanting or curved wall (floor-parts.ts), so its tile needs none of its own.
  const isFloored = (x: number, z: number) => { const [tx, tz] = tile(x, z); return turnedOver(land, tx, tz).length > 0 || floorAt(land, { x, z }) !== undefined || stairsAt(land, { x, z }) !== undefined; };
  const [ax, az] = tile(at.x, at.z);
  if (!land.cutOn(ax, az) && !isFloored(ax + 0.5, az + 0.5)) return 'floor';
  const bent: Thing[] = [];
  for (const kind of EDGES) for (const t of land.ofKind(kind)) if (formOf(t.state) && storyOf(t) === land.level) bent.push(t);
  const edge = (x: number, z: number) => land.thingsOn(Math.floor(x), Math.floor(z)).find(t => t.x === x && t.z === z && thingInfo(t.kind).grid === 'edge' && !formOf(t.state));
  // Also counts ground right behind a slanting wall, so it only says when to stop.
  const bare = new Set<string>();
  let floors = 0, gaps = 0;
  const around = enclosed({ x: ax === at.x ? at.x + 0.01 : at.x, z: az === at.z ? at.z + 0.01 : at.z }, new Cuts(bent), LARGEST, (x, z) => edge(x, z) !== undefined, (x, z) => { if (!isFloored(x, z) && !land.cutOn(Math.floor(x), Math.floor(z))) bare.add(`${x},${z}`); return bare.size <= BARE; });
  // A tile that a wall goes through has two parts.
  const seen = new Set<string>();
  for (const part of around?.parts ?? []) {
    const [x, z] = part.split(',').map(word => parseInt(word, 10)) as [number, number], name = `${x},${z}`;
    if (seen.has(name)) continue;
    seen.add(name);
    if (isFloored(x + 0.5, z + 0.5)) floors++; else if (!land.cutOn(x, z)) gaps++;
  }
  if (!around || bare.size > BARE) return 'walls';
  if (!floors) return 'floor';
  if (gaps) return 'gap';
  for (const wall of around.walls) {
    const [x, z] = wall.split(',').map(Number) as [number, number];
    if (isDoor(wall.startsWith('#') ? land.things.get(Number(wall.slice(1))) : edge(x, z))) return around;
  }
  return 'door';
}

/** Everything that makes the room around a spot: its floors, walls and doors. Empty if it is none. */
export function piecesAround(land: Land, at: Spot): Thing[] {
  const room = roomAt(land, at), pieces = new Set<Thing | undefined>();
  if (typeof room === 'string') return [];
  for (const part of room.parts) { const [x, z] = part.split(',').map(word => parseInt(word, 10)) as [number, number]; for (const floor of turnedOver(land, x, z)) pieces.add(floor); pieces.add(floorAt(land, { x: x + 0.5, z: z + 0.5 })); }
  for (const wall of room.walls) { const [x, z] = wall.split(',').map(Number) as [number, number]; pieces.add(wall.startsWith('#') ? land.things.get(Number(wall.slice(1))) : pieceAt(land, 'edge', { x, z })); }
  return [...pieces].filter(piece => piece !== undefined);
}

/** What people read when they try a chest somewhere else, and what is missing where they have begun to build. */
const MISSING: { readonly [L in Lacks]: string } = { floor: '', walls: ' This one needs walls all around it.', gap: ' This one has a gap in its floor.', door: ' This one needs a door.' };
export const onlyInRooms = (lacks: Lacks) => `You can’t put it here. Chests can only go in rooms.${MISSING[lacks]}`;
