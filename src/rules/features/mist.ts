// Mist along the edge of the world. It thickens the farther out you go, and whoever goes in too deep wakes up on open ground just
// outside it, near where they went in. Nothing is lost on the way: not health, and nothing from the bag.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import { clearing } from '../mountain';
import type { Feature } from './feature';
import { OBJECTS } from '../objects';
import { nearestOn, solidRadius } from '../things';
import type { Player } from '../world';
import { isDown, layDown } from './combat';
import { gardenAt, gardensIn } from './imps';

/** In tiles from the edge of the world. */
export const MIST = {
  /** Where the first thin mist lies. */
  begins: 13,
  /** Where it is so thick that you lose yourself. Well above 0, so that nobody ever reaches the edge itself. */
  turns: 1.2,
  /** How thick it is where people wake up. Less than 0, because its wisps drift out a little. */
  outside: -0.28,
  /** How long someone sleeps, and how long after waking nothing can hurt them, in milliseconds. */
  sleep: 5900, calm: 2000,
  /** They wake up on open ground: this far from anything solid and from water. It is looked for up to `search` tiles from where they went in. */
  room: 3, search: 18,
} as const;

/** What there is instead of mist where the way to the mountain is open. */
const PARTED = -4;
/** How thick the mist is: 0 or less is clear, and from 1 nobody stays awake in it. It keeps growing past the edge, but not over the mountain and the way there. Corners are round. */
export function mistAt({ size, mountain }: Pick<WorldMap, 'size' | 'mountain'>, x: number, z: number): number {
  const wide = size / 2 - MIST.begins, dx = Math.abs(x - size / 2) - wide, dz = Math.abs(z - size / 2) - wide;
  const out = dx > 0 && dz > 0 ? Math.sqrt(dx * dx + dz * dz) : Math.max(dx, dz);
  const mist = out / (MIST.begins - MIST.turns), open = mountain ? clearing(x, z) : 0;
  return mist * (1 - open) + PARTED * open;
}

/** Where each person last stood outside the mist. */
const outside = new WeakMap<Player, { x: number; z: number }>();
const isOutside = (map: WorldMap, x: number, z: number) => mistAt(map, x, z) < MIST.outside;

/** The way in for someone who was already in the mist when they arrived: straight toward the middle of the world. */
function nearestOutside(map: WorldMap, { x, z }: { x: number; z: number }) {
  const mid = map.size / 2, far = Math.hypot(mid - x, mid - z);
  for (let on = 0; on < far; on += 0.5) { const at = { x: x + (mid - x) * on / far, z: z + (mid - z) * on / far }; if (isOutside(map, at.x, at.z)) return at; }
  return map.spawn;
}

/** Toward the camera along the ground, and how much of the ground and of a tree's height the slanted view shows. */
const CAMERA = { x: 0.669, z: 0.743 }, FLAT = 0.643, TALL = 0.766;
/** A tree of size 1: how high the middle of its top is, and how wide around that. */
const TOP = { high: 4.4, wide: 3.4 };

/** The best open ground near a spot, among all that can be walked to from there, so nobody ends up behind a wall or across water. */
export function openGround(adventure: Adventure, from: { x: number; z: number }, sleeper?: Player): { x: number; z: number } {
  const { land } = adventure, { map } = land, reach = MIST.search + 10, near = (o: { x: number; z: number }) => Math.abs(o.x - from.x) < reach && Math.abs(o.z - from.z) < reach;
  const standing = map.scenery.filter(s => near(s) && !land.felled.has(s.id)), trees = standing.filter(s => s.kind === 'oak' || s.kind === 'hollowtree');
  const things = [...land.things.values()].filter(t => near(t) && solidRadius(t) > 0), gardens = gardensIn(adventure.things.values());
  const round = [...standing, ...[...land.objects.values()].map(o => ({ x: o.x + 0.5, z: o.z + 0.5, radius: OBJECTS[o.kind].radius })).filter(near), ...[...adventure.players.values()].filter(p => p !== sleeper).map(p => ({ x: p.x, z: p.z, radius: 0 }))];
  /** Tiles from the middle of someone lying here, whose head is to the left on the screen, to the nearest thing in the way. */
  const room = (feetX: number, feetZ: number) => {
    const x = feetX - CAMERA.z * 0.5, z = feetZ + CAMERA.x * 0.5;
    let least = map.wild?.shore(x, z) ?? Infinity;
    for (const s of round) least = Math.min(least, Math.hypot(s.x - x, s.z - z) - s.radius);
    for (const t of things) { const at = nearestOn(t, { x, z }); least = Math.min(least, Math.hypot(at.x - x, at.z - z) - solidRadius(t)); }
    return least;
  };
  /** How far trees in front of them reach into the picture around them, as the camera sees it. 0 is not at all. */
  const hidden = (feetX: number, feetZ: number) => {
    let most = 0;
    for (const t of trees) {
      const dx = t.x - feetX, dz = t.z - feetZ, nearer = dx * CAMERA.x + dz * CAMERA.z, side = dx * CAMERA.z - dz * CAMERA.x + 0.5;
      if (nearer < 0) continue;
      const foot = -nearer * FLAT, top = foot + TOP.high * t.size * TALL, trunk = Math.max(0, foot, -top);
      most = Math.max(most, 1.2 + TOP.wide * t.size - Math.hypot(side, top), 1.4 - Math.hypot(side, trunk));
    }
    return most;
  };

  // Walks out from the spot in half tiles, nearest first.
  let best = { x: from.x, z: from.z }, least = Infinity;
  const seen = new Set(['0,0']), next: [i: number, j: number, far: number][] = [[0, 0, 0]];
  for (let n = 0; n < next.length; n++) {
    const [i, j, far] = next[n]!, x = from.x + i / 2, z = from.z + j / 2;
    if (isOutside(map, x, z) && !gardenAt(gardens, { x, z })) {
      // A tile more of room is worth walking 40 for, and a tile less of a tree in front of them 20.
      const cost = far + (MIST.room - Math.min(MIST.room, room(x, z))) * 40 + hidden(x, z) * 20;
      if (cost < least) { least = cost; best = { x, z }; }
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di, b = j + dj, key = `${a},${b}`;
      if (seen.has(key) || Math.hypot(a, b) / 2 > MIST.search) continue;
      seen.add(key);
      if (land.isFree(from.x + a / 2, from.z + b / 2)) next.push([a, b, far + 0.5]);
    }
  }
  return best;
}

function step(adventure: Adventure) {
  const { map } = adventure.land;
  if (!map.wild) return; // small lands without a forest would be nothing but mist
  for (const player of adventure.players.values()) {
    const { x, z } = player;
    if (isOutside(map, x, z)) { outside.set(player, { x, z }); continue; }
    // Someone knocked out wakes up at the start instead.
    if (mistAt(map, x, z) < 1 || isDown(adventure, player)) continue;
    const from = outside.get(player) ?? nearestOutside(map, player), at = openGround(adventure, adventure.land.nearestFree(from.x, from.z), player);
    adventure.moveTo(player, at.x, at.z);
    layDown(adventure, player, MIST.sleep, MIST.calm);
    adventure.news('mist', { asleep: player.id });
  }
}

export const mist: Feature = { step };
