// Mist along the edge of the world. It thickens the farther out you go, and whoever goes in too deep wakes up on open ground just
// outside it, near where they went in. Nothing is lost on the way: not health, and nothing from the bag.
// The same mist lies over the first island of the mountain, until someone carries a light into it, which the Mender gives them (mender.ts). On older land they find it in the temple of the ruined market, or get it from the Wartlock where there is no market. That light goes out there and clears the mist for good. Becca asked for that.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import { LIGHT_AT } from '../market';
import { hasMender } from '../mender';
import { inWest } from '../moved';
import { mountainOf } from '../mountain';
import type { Feature } from './feature';
import { OBJECTS } from '../objects';
import { nearestOn, solidRadius } from '../things';
import type { Player } from '../world';
import { isDown, layDown } from './combat';
import { hasWon } from './ending';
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
/** Where an island ends in the sea there is no mist, only beside the mountain. The land goes on under it there. */
export const TO_SEA = { from: 0.46, to: 0.3 } as const;
const seaAt = (misty: number) => Math.min(1, Math.max(0, (TO_SEA.from - misty) / (TO_SEA.from - TO_SEA.to)));
/** How thick the mist is: 0 or less is clear, and from 1 nobody stays awake in it. It keeps growing past the edge, but not over the mountain and the way there. Corners are round. */
export function mistAt({ size, mountain, wild }: Pick<WorldMap, 'size' | 'mountain' | 'wild'>, x: number, z: number): number {
  const wide = size / 2 - MIST.begins, dx = Math.abs(x - size / 2) - wide, dz = Math.abs(z - size / 2) - wide;
  const out = dx > 0 && dz > 0 ? Math.sqrt(dx * dx + dz * dz) : Math.max(dx, dz);
  const mist = out / (MIST.begins - MIST.turns), open = Math.max(mountain ? mountainOf({ mountain }).clearing(x, z) : 0, wild?.coast ? seaAt(wild.coast.misty(x, z)) : 0);
  return mist * (1 - open) + PARTED * open;
}

/** In tiles: up to here someone's light keeps the mist on the mountain away from their friends too, and past the second it doesn't reach. */
export const LIGHT = { near: 6, far: 8.5 } as const;
/** How deep in the mist on the mountain a light goes out and clears it, as `Mountains.veilAt` counts. */
const SPENT_AT = 0.3;
/** Saved for the whole world once a light has cleared the mist on the mountain. */
const CLEARED = 'mountain-mist';
export const isMistCleared = (adventure: Adventure) => adventure.recall(CLEARED) === 'cleared';
export const clearMist = (adventure: Adventure) => adventure.remember(CLEARED, 'cleared');
const noteOf = (adventure: Adventure, player: Player) => `mountain-light:${adventure.key(player)}`;
/** Whether someone carries the light. It is no item, so nobody can lose it. */
export const hasLight = (adventure: Adventure, player: Player) => (adventure.land.map.market ? adventure.recall(noteOf(adventure, player)) === true : hasWon(adventure, player));
export const giveLight = (adventure: Adventure, player: Player) => adventure.remember(noteOf(adventure, player), true);
/** How near someone has to be to take it, in tiles, with some room for a message that comes late. */
const REACH = 4;
/** `light`: who has it now, by their number, and whether the mist on the mountain is gone already. `clears`: whose light clears it right now. `got`: you have just been given it. */
export type MistNews = { asleep: number } | { light: number[]; cleared: boolean } | { clears: number } | { got: 'light' };
/** The mist that is in your way here: at the edge of the world, or over the way to the mountain as far as no light reaches it. lights: everyone who has one, or null once one of them has cleared the mist on the mountain. */
export function mistFor(map: WorldMap, x: number, z: number, lights: Iterable<{ x: number; z: number }> | null): number {
  const edge = mistAt(map, x, z), veil = map.mountain && lights ? mountainOf(map).veilAt(x, z) : PARTED;
  if (veil <= edge || !lights) return edge;
  let near = Infinity;
  for (const at of lights) near = Math.min(near, Math.hypot(at.x - x, at.z - z));
  const lit = Math.min(1, Math.max(0, (LIGHT.far - near) / (LIGHT.far - LIGHT.near)));
  return Math.max(edge, veil * (1 - lit) + PARTED * lit);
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

/** How wide the squares are in which things in the way are looked up, in tiles. */
const SQUARE = 4;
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
  // What could leave too little room there, for each square of ground.
  const crowded = new Map<number, typeof round>(), square = (x: number, z: number) => Math.floor(x / SQUARE) * 4096 + Math.floor(z / SQUARE);
  for (const s of round) {
    const wide = s.radius + MIST.room;
    for (let x = Math.floor((s.x - wide) / SQUARE); x <= (s.x + wide) / SQUARE; x++) for (let z = Math.floor((s.z - wide) / SQUARE); z <= (s.z + wide) / SQUARE; z++) {
      const key = x * 4096 + z, there = crowded.get(key);
      if (there) there.push(s); else crowded.set(key, [s]);
    }
  }
  /** Tiles from the middle of someone lying here, whose head is to the left on the screen, to the nearest thing in the way. It is only right up to MIST.room, and more is no better. */
  const room = (feetX: number, feetZ: number) => {
    const x = feetX - CAMERA.z * 0.5, z = feetZ + CAMERA.x * 0.5;
    let least = map.wild?.shore(x, z) ?? Infinity;
    for (const s of crowded.get(square(x, z)) ?? []) least = Math.min(least, Math.hypot(s.x - x, s.z - z) - s.radius);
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
  const wide = MIST.search * 2 + 1, seen = new Uint8Array((2 * wide + 1) ** 2), next: [i: number, j: number, far: number][] = [[0, 0, 0]];
  seen[wide * (2 * wide + 1) + wide] = 1;
  for (let n = 0; n < next.length; n++) {
    const [i, j, far] = next[n]!;
    // Everything from here on is further away than the best spot is worth.
    if (far >= least) break;
    const x = from.x + i / 2, z = from.z + j / 2;
    if (isOutside(map, x, z) && !land.beyond(x, z) && !gardenAt(gardens, { x, z })) {
      // A tile more of room is worth walking 40 for, and a tile less of a tree in front of them 20.
      const bare = far + (MIST.room - Math.min(MIST.room, room(x, z))) * 40;
      const cost = bare < least ? bare + hidden(x, z) * 20 : Infinity;
      if (cost < least) { least = cost; best = { x, z }; }
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di, b = j + dj, key = (a + wide) * (2 * wide + 1) + b + wide;
      if (seen[key] || Math.hypot(a, b) / 2 > MIST.search) continue;
      seen[key] = 1;
      if (land.isFree(from.x + a / 2, from.z + b / 2)) next.push([a, b, far + 0.5]);
    }
  }
  return best;
}

const withLight = (adventure: Adventure) => (adventure.land.map.mountain && !isMistCleared(adventure) ? [...adventure.players.values()].filter(p => hasLight(adventure, p)) : []);
/** Who has the light, or that it isn't needed any more, as everyone was told last. */
const GONE = 'cleared', told = new WeakMap<Adventure, string>();
function step(adventure: Adventure) {
  const { map } = adventure.land;
  if (!map.wild) return; // small lands without a forest would be nothing but mist
  const carried = withLight(adventure), light = carried.map(p => p.id), spent = carried.find(p => mountainOf(map).veilAt(p.x, p.z) >= SPENT_AT);
  if (spent) { clearMist(adventure); adventure.news('mist', { clears: spent.id } satisfies MistNews); told.set(adventure, GONE); }
  const veiled = map.mountain && !isMistCleared(adventure), lights = veiled ? carried : null;
  const news = veiled ? light.join() : GONE;
  if (map.mountain && told.get(adventure) !== news) { told.set(adventure, news); adventure.news('mist', { light, cleared: !veiled } satisfies MistNews); }
  for (const player of adventure.players.values()) {
    const { x, z } = player;
    if (isOutside(map, x, z) && !(veiled && mountainOf(map).veilAt(x, z) >= 1)) { outside.set(player, { x, z }); continue; }
    // Someone knocked out wakes up at the start instead.
    const lost = mistFor(map, x, z, lights) >= 1;
    if (!lost || isDown(adventure, player)) continue;
    // On the mountain always in front of the bridge, also for whoever comes from the other side.
    const from = mistAt(map, x, z) < 1 ? mountainOf(map).beforeVeil : outside.get(player) ?? nearestOutside(map, player), at = openGround(adventure, adventure.land.nearestFree(from.x, from.z), player);
    adventure.moveTo(player, at.x, at.z);
    layDown(adventure, player, MIST.sleep, MIST.calm);
    adventure.news('mist', { asleep: player.id } satisfies MistNews);
  }
}

const toLight = (adventure: Adventure, player: Player) => { const at = inWest(adventure.land.map, LIGHT_AT); return Math.hypot(player.x - at.x, player.z - at.z); };
export const mist: Feature = {
  joined(adventure, player) { if (adventure.land.map.mountain) adventure.news('mist', { light: withLight(adventure).map(p => p.id), cleared: isMistCleared(adventure) } satisfies MistNews, player); },
  step,
  ask(adventure, player, { take }) {
    const { market, mountain } = adventure.land.map;
    if (take !== true || !market || !mountain || hasMender(adventure.land.map) || isMistCleared(adventure) || hasLight(adventure, player) || isDown(adventure, player) || toLight(adventure, player) > REACH) return;
    giveLight(adventure, player);
    adventure.news('mist', { got: 'light' } satisfies MistNews, player);
  },
};
