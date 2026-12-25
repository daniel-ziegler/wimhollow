import { DASH, PLAYER_RADIUS, STEP_MS, WALK_SPEED } from './config';
import { CHUNK } from './forest';
import { tileAt, type Scenery, type WorldMap } from './map';
import { OBJECTS, type PlacedObject } from './objects';
import { solidRadius, type Thing } from './things';

export interface Body { x: number; z: number; facing: number }
/** Which way to walk for one step. Length 0 to 1. dash: which step of a dash it is, from 1. */
export interface Move { dx: number; dz: number; dash?: number }
/** Brush cleared from one chunk: a bit for each of its 64 tiles, in two halves. */
export type Cleared = [chunk: number, low: number, high: number];
/** Everything that people changed about wild land. The rest grows from its seed. */
export interface Changes { felled: number[]; cleared: Cleared[] }
interface Circle { x: number; z: number; radius: number }

const chunkAt = (map: WorldMap, tx: number, tz: number) => Math.floor(tz / CHUNK) * (map.size / CHUNK) + Math.floor(tx / CHUNK);
const bitAt = (tx: number, tz: number) => (tz % CHUNK) * CHUNK + (tx % CHUNK);

/**
 * The map plus everything placed on it, and the rules for walking around it.
 * The server and the browser each keep one and run the same walk(), so the browser can move you at once
 * and the server still has the final say.
 */
export class Land {
  readonly objects = new Map<number, PlacedObject>();
  private readonly byTile = new Map<number, PlacedObject>();
  /** Only in worlds with the prototype's features. */
  readonly things = new Map<number, Thing>();
  private readonly thingsByTile = new Map<number, Thing[]>();
  private readonly sceneryByTile = new Map<number, Scenery[]>();

  readonly felled = new Set<number>();
  /** By chunk. */
  readonly cleared = new Map<number, Cleared>();

  constructor(readonly map: WorldMap, objects: Iterable<PlacedObject> = [], changes?: Changes) {
    for (const item of map.scenery) {
      const key = this.key(Math.floor(item.x), Math.floor(item.z));
      this.sceneryByTile.set(key, [...(this.sceneryByTile.get(key) ?? []), item]);
    }
    for (const object of objects) this.add(object);
    for (const id of changes?.felled ?? []) this.felled.add(id);
    for (const [chunk, low, high] of changes?.cleared ?? []) this.cleared.set(chunk, [chunk, low, high]);
  }

  private key(tx: number, tz: number) { return tz * this.map.size + tx; }
  objectAt(tx: number, tz: number) { return this.byTile.get(this.key(tx, tz)); }

  add(object: PlacedObject) {
    this.objects.set(object.id, object);
    this.byTile.set(this.key(object.x, object.z), object);
  }

  delete(id: number) {
    const object = this.objects.get(id);
    if (!object) return;
    this.objects.delete(id);
    this.byTile.delete(this.key(object.x, object.z));
  }

  /** Adds a thing, or replaces the one with the same number. */
  putThing(thing: Thing) {
    this.deleteThing(thing.id);
    this.things.set(thing.id, thing);
    const key = this.key(Math.floor(thing.x), Math.floor(thing.z));
    this.thingsByTile.set(key, [...(this.thingsByTile.get(key) ?? []), thing]);
  }

  deleteThing(id: number) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.things.delete(id);
    const key = this.key(Math.floor(thing.x), Math.floor(thing.z)), rest = this.thingsByTile.get(key)!.filter(t => t !== thing);
    if (rest.length) this.thingsByTile.set(key, rest); else this.thingsByTile.delete(key);
  }

  /** Trees, rocks and so on that still stand on a tile. */
  standing(tx: number, tz: number): Scenery[] {
    if (tx < 0 || tz < 0 || tx >= this.map.size || tz >= this.map.size) return [];
    return this.sceneryByTile.get(this.key(tx, tz))?.filter(s => !this.felled.has(s.id)) ?? [];
  }

  isCleared(tx: number, tz: number) {
    const [, low, high] = this.cleared.get(chunkAt(this.map, tx, tz)) ?? [0, 0, 0], bit = bitAt(tx, tz);
    return ((bit < 32 ? low : high) >>> (bit % 32) & 1) === 1;
  }

  /** Clears the brush on a tile and the 8 around it. Returns the chunks that changed. */
  clear(tx: number, tz: number): Cleared[] {
    const changed = new Set<Cleared>(), { size } = this.map;
    for (let z = Math.max(0, tz - 1); z <= Math.min(size - 1, tz + 1); z++) for (let x = Math.max(0, tx - 1); x <= Math.min(size - 1, tx + 1); x++) {
      if (this.isCleared(x, z) || this.map.tiles[this.key(x, z)] !== 'grass') continue;
      const chunk = chunkAt(this.map, x, z), bit = bitAt(x, z), bits = this.cleared.get(chunk) ?? [chunk, 0, 0];
      const half = bit < 32 ? 1 : 2;
      bits[half] = (bits[half] | (1 << (bit % 32))) >>> 0;
      this.cleared.set(chunk, bits);
      changed.add(bits);
    }
    return [...changed];
  }

  /** Solid round things near a point. */
  private *solidsNear(x: number, z: number): Generator<Circle> {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
      if (tx < 0 || tz < 0 || tx >= this.map.size || tz >= this.map.size) continue;
      for (const item of this.sceneryByTile.get(this.key(tx, tz)) ?? []) if (!this.felled.has(item.id)) yield item;
      const object = this.objectAt(tx, tz);
      if (object) yield { x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius };
      for (const thing of this.thingsByTile.get(this.key(tx, tz)) ?? []) {
        const radius = solidRadius(thing);
        if (radius > 0) yield { x: thing.x, z: thing.z, radius };
      }
    }
  }

  private dry(x: number, z: number) {
    const r = PLAYER_RADIUS * 0.7;
    for (const [dx, dz] of [[r, r], [r, -r], [-r, r], [-r, -r]] as const) {
      const tile = tileAt(this.map, x + dx, z + dz);
      if (tile === undefined || tile === 'water') return false;
    }
    return true;
  }

  isFree(x: number, z: number, radius = PLAYER_RADIUS) {
    if (!this.dry(x, z)) return false;
    for (const s of this.solidsNear(x, z)) if (Math.hypot(s.x - x, s.z - z) < s.radius + radius - 1e-6) return false;
    return true;
  }

  /** The nearest place to stand, for joining when something was put where you last stood. */
  nearestFree(x: number, z: number): { x: number; z: number } {
    if (this.isFree(x, z)) return { x, z };
    const tx = Math.floor(x), tz = Math.floor(z);
    for (let ring = 0; ring < this.map.size; ring++)
      for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        if (this.isFree(tx + dx + 0.5, tz + dz + 0.5)) return { x: tx + dx + 0.5, z: tz + dz + 0.5 };
      }
    return { ...this.map.spawn };
  }

  /** One step of walking. Changes the body. */
  walk(body: Body, move: Move) {
    const length = Math.hypot(move.dx, move.dz);
    if (length < 0.01) return;
    if (move.dash) {
      // In pieces no longer than a walking step, so that it can't jump over anything thin.
      const far = (DASH.steps[move.dash - 1] ?? 0) / (WALK_SPEED * STEP_MS / 1000), pieces = Math.ceil(far), share = far / pieces / length;
      for (let i = 0; i < pieces; i++) this.walk(body, { dx: move.dx * share, dz: move.dz * share });
      return;
    }
    const scale = (WALK_SPEED * STEP_MS) / 1000 / Math.max(1, length);
    body.facing = Math.atan2(move.dx, move.dz);
    let x = body.x + move.dx * scale, z = body.z + move.dz * scale;
    // Slide around round things, twice so that corners between two of them settle.
    for (let pass = 0; pass < 2; pass++) for (const s of this.solidsNear(x, z)) {
      const dx = x - s.x, dz = z - s.z, gap = Math.hypot(dx, dz), need = s.radius + PLAYER_RADIUS;
      if (gap < need && gap > 1e-6) { x = s.x + (dx / gap) * need; z = s.z + (dz / gap) * need; }
    }
    // Slide along water and the world's edge.
    if (this.isFree(x, z)) { body.x = x; body.z = z; }
    else if (this.isFree(x, body.z)) body.x = x;
    else if (this.isFree(body.x, z)) body.z = z;
  }
}
