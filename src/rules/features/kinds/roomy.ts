// Walking for enemies that are wider than people, such as one on stilts. They keep all of themselves away from what is
// drawn, which is often wider than what stops people: a bush, or the leaf of an open door.
import { nearestOnRail } from '../../brook';
import { STEP_MS, WALK_SPEED } from '../../config';
import type { Land } from '../../land';
import { tileAt, type SceneryKind } from '../../map';
import { marketOf } from '../../market';
import { westBy } from '../../moved';
import { mountainOf } from '../../mountain';
import { OBJECTS } from '../../objects';
import { nearestOn, thingInfo, solidRadius, type Thing } from '../../things';

interface Circle { x: number; z: number; radius: number }
/** How wide scenery is drawn at size 1, up to about where a Bellstilt ends: a tree of the Hollow with its roots, a mushroom with its cap. The vine counts as wide, so that nothing tall goes under its low arch. */
const DRAWN: Readonly<Record<SceneryKind, number>> = { well: 0.8, oak: 0.62, pine: 0.5, rock: 0.85, boulder: 0.55, bush: 1.05, hollowtree: 1.1, mushroom: 1.25, odd: 1.3, vine: 2, grand: 1.1 };
const WALL = 0.15, PLANT = 0.3;

/** The nearest point of an open door's leaf, which stands out from its hinge as building.ts draws it. */
function leafOf({ x, z, state }: Thing, to: { x: number; z: number }): Circle {
  const out = (from: number, at: number) => Math.max(from, Math.min(from + 0.8, at));
  return Number(state.turn) % 2 ? { x: out(x, to.x), z: z + 0.38, radius: 0.1 } : { x: x - 0.38, z: out(z, to.z), radius: 0.1 };
}

/** Everything that stands within `far` tiles of a spot, each as a circle at its nearest point. */
function* standingNear(land: Land, x: number, z: number, far: number): Generator<Circle> {
  const cx = Math.floor(x), cz = Math.floor(z);
  for (let tz = cz - far; tz <= cz + far; tz++) for (let tx = cx - far; tx <= cx + far; tx++) {
    const tile = tileAt(land.map, tx + 0.5, tz + 0.5);
    // The mountain has no tiles. roomAt() asks how much room there is.
    if (tile === 'water' || land.byBridge(tx + 0.5, tz + 0.5) === 'river' || (tile === undefined && !land.beyond(tx + 0.5, tz + 0.5))) { yield { x: Math.max(tx, Math.min(tx + 1, x)), z: Math.max(tz, Math.min(tz + 1, z)), radius: 0 }; continue; }
    // Its sides leave too little room for them, so they stay off bridges.
    for (const rail of land.railsOn(tx, tz)) yield { ...nearestOnRail(rail, x, z), radius: 0.24 };
    for (const s of land.standing(tx, tz)) yield { x: s.x, z: s.z, radius: Math.max(s.radius, DRAWN[s.kind] * s.size) };
    const object = land.objectAt(tx, tz);
    if (object) yield { x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius };
    for (const thing of land.thingsOn(tx, tz)) {
      if (thingInfo(thing.kind).grid === 'edge') { yield { ...nearestOn(thing, { x, z }), radius: WALL }; if (thing.state.open) yield leafOf(thing, { x, z }); }
      else { const radius = thing.kind === 'gem_plant' ? PLANT : solidRadius(thing); if (radius > 0) yield { x: thing.x, z: thing.z, radius }; }
    }
  }
}
/** How far it is from a spot to the edge of the nearest thing, looking no further than about 1.5 tiles. Below 0 inside one. */
export function roomAt(land: Land, x: number, z: number): number {
  let room = !land.beyond(x, z) || land.hasRoom(x, z, 1.5) ? 1.5 : land.inMarket(x, z) ? marketOf(land.map.market!, westBy(land.map)).room(x, z) : mountainOf(land.map).roomAt(x, z);
  for (const s of standingNear(land, x, z, 3)) room = Math.min(room, Math.hypot(s.x - x, s.z - z) - s.radius);
  return room;
}

/** Moves a body by a small step and keeps `room` tiles around it, sliding along whatever is there. Where it has less already, it can only get out. */
export function roam(land: Land, body: { x: number; z: number }, dx: number, dz: number, room: number) {
  const now = Math.min(room, roomAt(land, body.x, body.z)) - 1e-6;
  const slide = (sx: number, sz: number) => {
    let x = body.x + sx, z = body.z + sz;
    for (let pass = 0; pass < 3; pass++) for (const s of standingNear(land, x, z, 3)) {
      const ax = x - s.x, az = z - s.z, gap = Math.hypot(ax, az), short = Math.min(0.1, s.radius + room - gap);
      if (short > 0 && gap > 1e-6) { x += ax / gap * short; z += az / gap * short; }
    }
    if (roomAt(land, x, z) < now) return false;
    body.x = x; body.z = z;
    return true;
  };
  return slide(dx, dz) || slide(dx, 0) || slide(0, dz);
}

/**
 * The way to go to get round what stands between: straight on, or bent to one side. `side` is the side from last time, or 0.
 * It keeps to that side until the way is clear again, or it would turn back and forth in front of a wall.
 */
export function wayRound(land: Land, from: { x: number; z: number }, angle: number, gap: number, room: number, side: number): { angle: number; side: number } {
  const need = Math.min(room, roomAt(land, from.x, from.z)) - 0.02;
  const clear = (a: number, far: number) => { for (let d = Math.min(0.35, far); ; d = Math.min(far, d + 0.35)) { if (roomAt(land, from.x + Math.sin(a) * d, from.z + Math.cos(a) * d) < need) return false; if (d >= far) return true; } };
  if (clear(angle, Math.min(gap, 1.4))) return { angle, side: 0 };
  for (let bend = 0.3; bend < 3; bend += 0.3) for (const s of side ? [side] : [1, -1]) if (clear(angle + bend * s, 0.7)) return { angle: angle + bend * s, side: s };
  return { angle, side: -side };
}

/** How wide scenery is drawn at size 1 down where low animals walk. They fit under the caps of big mushrooms and under the vine. */
const LOW: Readonly<Partial<Record<SceneryKind, number>>> = { well: 0.8, oak: 0.62, pine: 0.5, rock: 0.85, boulder: 0.55, bush: 1, hollowtree: 0.85, odd: 0.85 };
const HIGH_CAP = 0.9, STRIDE = WALK_SPEED * STEP_MS / 1000;
/**
 * Eases a body out of the bushes, rocks and trees around it, which are drawn wider than what stops people. Call it after each step.
 * `wide` is how far the body reaches from its middle, and `step` how far it just went. It is moved a little less than that, so a narrow gap slows it down but never holds it.
 */
export function easeOut(land: Land, body: { x: number; z: number; facing: number }, wide: number, step: number) {
  const cx = Math.floor(body.x), cz = Math.floor(body.z), far = Math.ceil(wide + 1.5), { facing } = body;
  let dx = 0, dz = 0;
  for (let tz = cz - far; tz <= cz + far; tz++) for (let tx = cx - far; tx <= cx + far; tx++) for (const s of land.standing(tx, tz)) {
    const drawn = Math.max(s.radius, s.kind === 'mushroom' ? (s.size > HIGH_CAP ? 0.42 : 1.05) * s.size : (LOW[s.kind] ?? 0) * s.size), ax = body.x - s.x, az = body.z - s.z, gap = Math.hypot(ax, az), short = drawn + wide - gap;
    if (short > 0 && gap > 1e-6) { dx += ax / gap * short; dz += az / gap * short; }
  }
  const out = Math.hypot(dx, dz), most = Math.min(out, step * 0.85);
  if (most < 1e-4) return;
  land.walk(body, { dx: dx / out * most / STRIDE, dz: dz / out * most / STRIDE });
  body.facing = facing;
}
