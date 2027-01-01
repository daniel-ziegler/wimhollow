// Old stones with a faded red eye along the edge of every hard area, so that people see where one begins: a pair wherever a path leads in, and single ones between them.
// The people who lived here once set them up. Which areas those are is in rules/hard-places.ts.
import { isOnBridge } from '../brook';
import { signOf } from '../cave';
import { atRockFace, onStairs } from '../divided-land';
import type { Adventure } from '../adventure';
import { noise } from '../forest';
import { BORDER_LOOKS, hardGround, hardness, isBorderLook } from '../hard-places';
import type { Land } from '../land';
import { smallRuinsOn } from '../small-ruins';
import type { LandmarkLook } from '../things';
import { oldPuzzles } from './cave-doors';
import type { Feature } from './feature';
import { hidden } from './gathering';

/** Raise it after a change here or to where an area lies: worlds that people play in then get their stones anew. Saved as a note. */
const ROUND = 5, NOTE = 'borders:round';
/** In tiles: how finely the edge is looked for, how far apart stones stand, how close to a path a pair stands, and how much further the next pair is. */
const EDGE = { fine: 3, apart: 24, path: 1.2, pairs: 16 } as const;
/** Under a bridge's stones nobody sees one, but it would still stop everyone who crosses. */
const onBridge = (land: Land, x: number, z: number) => isOnBridge(land.map.wild?.decks, x, z, 0.5);
interface Spot { readonly x: number; readonly z: number }

/** Where stones belong on this land, with how each looks. */
function plan(adventure: Adventure): (Spot & { look: LandmarkLook })[] {
  const { land } = adventure, { size, wild } = land.map, { fine } = EDGE, many = Math.floor(size / fine), kind = (i: number, j: number) => hardness(hardGround(land, (i + 0.5) * fine, (j + 0.5) * fine));
  const rows = Array.from({ length: many }, (_, j) => Array.from({ length: many }, (_, i) => kind(i, j))), edge: Spot[] = [];
  for (let j = 0; j < many - 1; j++) for (let i = 0; i < many - 1; i++) {
    const here = rows[j]![i]!;
    // Only where open land meets one. Between two hard ones nobody needs them.
    if (here !== rows[j]![i + 1]!) edge.push({ x: (i + 1) * fine, z: (j + 0.5) * fine });
    if (here !== rows[j + 1]![i]!) edge.push({ x: (i + 0.5) * fine, z: (j + 1) * fine });
  }
  const others = [...adventure.things.values()].filter(t => t.kind !== 'pickup' && !t.kind.startsWith('wild_')), path = (x: number, z: number) => wild!.path(x, z), ruins = smallRuinsOn(land.map), signs = oldPuzzles(adventure).map(signOf);
  const fits = ({ x, z }: Spot) => !land.beyond(x, z) && !onStairs(wild!.drops, x, z) && path(x, z) > 1.25 && wild!.shore(x, z) > 1.2 && land.isFree(x, z, 0.7) && !atRockFace(wild!.drops, x, z) && !hidden(land, x, z) && !onBridge(land, x, z) && others.every(t => Math.hypot(t.x - x, t.z - z) > 4) && /* A stone hides whatever stands behind it. */ ruins.every(r => Math.hypot(r.x - x, r.z - z) > Math.max(r.wide, r.deep) + 4) && signs.every(s => Math.hypot(s.x - x, s.z - z) > 5);
  const stones: (Spot & { look: LandmarkLook })[] = [], apart = (at: Spot, all: readonly Spot[], least: number) => all.every(o => Math.hypot(o.x - at.x, o.z - at.z) >= least);
  // Both sides of every path that leads in.
  const gates: Spot[] = [];
  for (const at of edge) {
    if (path(at.x, at.z) > EDGE.path || !apart(at, gates, EDGE.pairs)) continue;
    const near = [2, 2.6, 3.2, 3.8, 4.4].flatMap(out => Array.from({ length: 16 }, (_, i) => ({ x: Math.round((at.x + Math.sin(i / 16 * Math.PI * 2) * out) * 100) / 100, z: Math.round((at.z + Math.cos(i / 16 * Math.PI * 2) * out) * 100) / 100 }))).filter(fits), one = near[0];
    if (!one) continue;
    const across = near.find(o => (o.x - at.x) * (one.x - at.x) + (o.z - at.z) * (one.z - at.z) < -2.5);
    gates.push(at); stones.push({ ...one, look: 'watcher' }); if (across) stones.push({ ...across, look: 'leaner' });
  }
  // And at the far end of a bridge that no path leads to.
  for (const { x, z, cos: c, sin: s, long } of wild!.decks ?? []) for (const side of [1, -1]) {
    const end = (out: number, aside = 0): Spot => ({ x: Math.round((x + side * (long + out) * c + aside * s) * 100) / 100, z: Math.round((z - side * (long + out) * s + aside * c) * 100) / 100 }), at = end(2);
    if (long <= 0 || hardness(hardGround(land, at.x, at.z)) <= hardness(hardGround(land, 2 * x - at.x, 2 * z - at.z)) || path(at.x, at.z) < 6) continue;
    const [one, across] = [-1, 1].map(way => [2.2, 2.8, 3.4].flatMap(aside => [2, 2.8, 1.2, 3.6].map(out => end(out, way * aside))).find(fits));
    if (one) stones.push({ ...one, look: 'watcher' }); if (across) stones.push({ ...across, look: 'leaner' });
  }
  // The rest at uneven distances, a little off the line.
  for (const at of edge) {
    const own = noise(at.x / 7, at.z / 7, 911), x = Math.round((at.x + (own - 0.5) * 3) * 100) / 100, z = Math.round((at.z + (noise(at.x / 7, at.z / 7, 912) - 0.5) * 3) * 100) / 100;
    if (apart({ x, z }, stones, EDGE.apart * (0.75 + 0.5 * own)) && fits({ x, z })) stones.push({ x, z, look: BORDER_LOOKS[Math.floor(own * 97) % BORDER_LOOKS.length]! });
  }
  return stones;
}

export const borders: Feature = {
  gear: true,
  open(adventure) {
    // Worlds from before `onBridge` can have one there.
    for (const thing of [...adventure.thingsOf('landmark')]) if (isBorderLook(thing.state.look) && onBridge(adventure.land, thing.x, thing.z)) adventure.remove(thing);
    if (!adventure.land.map.places || !adventure.land.map.wild?.area || adventure.recall(NOTE) === ROUND) return;
    for (const thing of [...adventure.thingsOf('landmark')]) if (isBorderLook(thing.state.look)) adventure.remove(thing);
    for (const { x, z, look } of plan(adventure)) { adventure.clearGround(x, z); adventure.add('landmark', x, z, { look, turn: 0 }); }
    adventure.remember(NOTE, ROUND);
  },
};
