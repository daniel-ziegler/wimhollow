// The oaks' trunks. Each spreads into short, round roots and narrows up into its branches, all in one smooth piece, see wood.ts.
// bark.ts shades them, a little differently on every tree, and soil.ts has the ground that their roots push up.
import * as THREE from 'three';
import { chance } from '../../../rules/forest';
import { branchesUnder } from '../../../rules/features/gathering-spots';
import { seeded, type Scenery } from '../../../rules/map';
import type { Solid } from './plants';

/** How many trunks there are. Trees also turn them and make them thicker or thinner, so hardly any two look the same. */
export const TRUNK_LOOKS = 10;
/** The width narrows evenly over this height, down to this share of it. wood.ts narrows it further up, into the treetop. */
const TALL = 4.5, NARROW = 0.74;
const BLUNT = 0.17; // roots end in a round side this high and not in a point
/** A stump is cut this high. */
export const CUT = 0.42;
/** Trees turn their trunk at most this far, so that branches still reach into the treetop and none comes straight at you. */
const TURNS = 0.3;

/** Where you look from. One root of every trunk comes about this way, so that its foot is never a straight line. */
const VIEWER = 0.84;

interface Root { turn: number; long: number; wide: number }
/** ridge and ridges: how deep the long folds of the bark are, and how many go around. */
interface Trunk { roots: Root[]; wide: number; high: number; flare: number; bend: number; ridge: number; ridges: number }

const trunks: readonly Trunk[] = Array.from({ length: TRUNK_LOOKS }, (_, look) => {
  const random = seeded(71 + look * 13), between = (a: number, b: number) => a + (b - a) * random(), count = [5, 4, 6, 5, 4, 5, 6, 4, 5, 6][look]!, start = VIEWER + between(-0.5, 0.5);
  const roots = Array.from({ length: count }, (_, i) => ({ turn: start + ((i + between(-0.22, 0.22)) / count) * Math.PI * 2, long: between(0.65, 1.3), wide: between(0.24, 0.34) }));
  return { roots, wide: between(0.4, 0.46), high: between(0.78, 1), flare: between(0.2, 0.33), bend: between(0, 6), ridge: between(0.016, 0.026), ridges: 9 + Math.floor(random() * 4) };
});

const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** How far the bark is from the middle, at a height and in a direction. */
export function wideAt(look: number, y: number, a: number) {
  const { roots, wide, high, flare, bend, ridge, ridges } = trunks[look]!;
  const low = Math.min(1, Math.max(0, 1 - (y > 0 ? Math.hypot(y, BLUNT) - BLUNT * 0.6 : BLUNT * 0.4) / high));
  const root = low && Math.max(0, ...roots.map(r => r.long * Math.exp(-((apart(a, r.turn) / r.wide) ** 3))));
  const folds = ridge * Math.cos(a * ridges + bend) + ridge * 0.5 * Math.cos(a * (ridges + 4) - y);
  return wide * (1 - ((1 - NARROW) * Math.max(0, y)) / TALL) * (1 + 0.03 * Math.cos(a * 3 + y * 1.7 + bend) + folds + flare * low ** 2.3 + 1.2 * root * low ** 2.8);
}

/** The cut wood on a stump. inner is only its middle. */
export function growCut(look: number) {
  const SIDES = 36, top = (share: number, y: number) => {
    const edge = Array.from({ length: SIDES }, (_, j) => { const a = (j / SIDES) * Math.PI * 2, r = wideAt(look, CUT, a) * share; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edge.flatMap((p, j) => [0, y, 0, ...edge[(j + 1) % SIDES]!, ...p]), 3));
  };
  return { cut: top(1, CUT), inner: top(0.72, CUT + 0.004) };
}

/** Which trunk a tree has, how far it is turned, how thick it is, and how high the soil is heaped up around it. */
export interface Stance { look: number; turn: number; thick: number; heap: number }
const stances = new Map<string, Stance>();
/** Always the same for one tree. It takes a trunk whose roots stay off the spots where branches lie. */
export function stanceOf(tree: Scenery): Stance {
  const key = `${tree.id},${tree.x},${tree.z}`, known = stances.get(key);
  if (known) return known;
  const first = Math.floor(chance(tree.id, 3, 61) * TRUNK_LOOKS), thick = 0.88 + 0.26 * chance(tree.id, 3, 62), heap = 0.85 + 0.5 * chance(tree.id, 3, 64), lying = branchesUnder(tree);
  let best: Stance | null = null, room = -9;
  for (let i = 0; i < 30 && room < 0.3; i++) {
    const stance = { look: (first + i * 3) % TRUNK_LOOKS, turn: (chance(tree.id, i, 63) - 0.5) * 2 * TURNS, thick, heap }, near = Math.min(9, ...trunkCovers(tree, stance).flatMap(c => lying.map(b => Math.hypot(b.x - c.x, b.z - c.z) - c.r)));
    if (near > room || !best) { room = near; best = stance; }
  }
  stances.set(key, best!);
  return best!;
}
function coversOf(tree: Scenery, { look, turn, thick }: Stance, around: number, tips: readonly (readonly [back: number, r: number])[]): Solid[] {
  const { roots, wide, flare } = trunks[look]!, size = tree.size * thick, covers: Solid[] = [{ x: tree.x, z: tree.z, r: (wide * (1 + flare) + around) * size }];
  for (const root of roots) {
    // Turning a shape by an angle takes it the other way around than angles go here.
    const a = root.turn - turn, tip = wideAt(look, 0, root.turn);
    for (const [back, r] of tips) if (tip - back > wide) covers.push({ x: tree.x + Math.cos(a) * (tip - back) * size, z: tree.z + Math.sin(a) * (tip - back) * size, r: r * size });
  }
  return covers;
}
/** What the trunk and its roots cover on the ground, so that nothing goes through them. */
export const trunkCovers = (tree: Scenery, stance: Stance) => coversOf(tree, stance, 0.12, [[0.12, 0.2], [0.36, 0.2]]);
/** The same with most of the soil around them, where only its own grass grows. */
export const soilCovers = (tree: Scenery, stance: Stance) => coversOf(tree, stance, 0.42, [[0.2, 0.36]]);
