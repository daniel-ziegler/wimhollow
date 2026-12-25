import { PLAYER_RADIUS, STEP_MS, WALK_SPEED } from './config';
import { tileAt, type Scenery, type WorldMap } from './map';
import { OBJECTS, type PlacedObject } from './objects';

export interface Body { x: number; z: number; facing: number }
/** Which way to walk for one step. Length 0 to 1. */
export interface Move { dx: number; dz: number }
interface Circle { x: number; z: number; radius: number }

/**
 * The map plus everything placed on it, and the rules for walking around it.
 * The server and the browser each keep one and run the same walk(), so the browser can move you at once
 * and the server still has the final say.
 */
export class Land {
  readonly objects = new Map<number, PlacedObject>();
  private readonly byTile = new Map<number, PlacedObject>();
  private readonly sceneryByTile = new Map<number, Scenery[]>();

  constructor(readonly map: WorldMap, objects: Iterable<PlacedObject> = []) {
    for (const item of map.scenery) {
      const key = this.key(Math.floor(item.x), Math.floor(item.z));
      this.sceneryByTile.set(key, [...(this.sceneryByTile.get(key) ?? []), item]);
    }
    for (const object of objects) this.add(object);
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

  /** Solid round things near a point. */
  private *solidsNear(x: number, z: number): Generator<Circle> {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
      if (tx < 0 || tz < 0 || tx >= this.map.size || tz >= this.map.size) continue;
      yield* this.sceneryByTile.get(this.key(tx, tz)) ?? [];
      const object = this.objectAt(tx, tz);
      if (object) yield { x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius };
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
