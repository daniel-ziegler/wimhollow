// The oaks' trunks. Each spreads into short, round roots, all in one piece. paint.ts shades them, a little differently on every tree.
import * as THREE from 'three';
import { chance } from '../../../rules/forest';
import { branchesUnder } from '../../../rules/features/gathering-spots';
import { seeded, type Scenery } from '../../../rules/map';
import type { Solid } from './plants';
import { coversOf, OAKS } from '../../concept/oaks';

/** How many trunks there are. Trees also turn them and make them thicker or thinner, so hardly any two look the same. */
export const TRUNK_LOOKS = 8;
const TALL = 3.4, WIDE = 0.42, NARROW = 0.6; // tiles, tiles, and the share of the width that is left at the top
const SIDES = 36, ROWS = 10, BELOW = 0.12, CUT = 0.4; // CUT: how high a stump is
const BLUNT = 0.17; // roots end in a round side this high and not in a point

interface Root { turn: number; long: number; wide: number }
interface Trunk { roots: Root[]; high: number; flare: number; bend: number }

const trunks: readonly Trunk[] = Array.from({ length: TRUNK_LOOKS }, (_, look) => {
  const random = seeded(71 + look * 13), between = (a: number, b: number) => a + (b - a) * random(), count = [5, 4, 6, 5, 3, 5, 4, 6][look]!;
  const roots = Array.from({ length: count }, (_, i) => ({ turn: ((i + between(-0.24, 0.24)) / count) * Math.PI * 2, long: between(0.6, 1.55), wide: between(0.23, 0.36) }));
  return { roots, high: between(0.8, 1.15), flare: between(0.16, 0.34), bend: between(0, 6) };
});

const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** How far the bark is from the middle, at a height and in a direction. */
function wideAt({ roots, high, flare, bend }: Trunk, y: number, a: number) {
  const low = Math.min(1, Math.max(0, 1 - (y > 0 ? Math.hypot(y, BLUNT) - BLUNT * 0.6 : BLUNT * 0.4) / high));
  const root = Math.max(0, ...roots.map(r => r.long * Math.exp(-((apart(a, r.turn) / r.wide) ** 3))));
  return WIDE * (1 - ((1 - NARROW) * Math.max(0, y)) / TALL) * (1 + 0.03 * Math.cos(a * 3 + y * 1.7 + bend) + flare * low ** 2.3 + 1.2 * root * low ** 2.8);
}

/** The bark from under the ground up to a height. */
function bark(trunk: Trunk, tall: number, rows: number) {
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j < SIDES; j++) {
    const y = -BELOW + (tall + BELOW) * (i / rows) ** 2.1, a = (j / SIDES) * Math.PI * 2, r = wideAt(trunk, y, a);
    at.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < SIDES; j++) {
    const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES;
    index.push(a, c, b, c, d, b);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}
export const growTrunk = (look: number) => bark(trunks[look]!, TALL, ROWS);
/** What a felled tree leaves: the same roots, and the cut wood on top. inner is only its middle. */
export function growStump(look: number) {
  const trunk = trunks[look]!, top = (share: number, y: number) => {
    const edge = Array.from({ length: SIDES }, (_, j) => { const a = (j / SIDES) * Math.PI * 2, r = wideAt(trunk, CUT, a) * share; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edge.flatMap((p, j) => [0, y, 0, ...edge[(j + 1) % SIDES]!, ...p]), 3));
  };
  return { bark: bark(trunk, CUT, 6), cut: top(1, CUT), inner: top(0.72, CUT + 0.004) };
}

/** Which trunk a tree has, how far it is turned, and how thick it is. */
export interface Stance { look: number; turn: number; thick: number }
const stances = new Map<string, Stance>();
/** Always the same for one tree. It turns so that its roots stay off the spots where branches lie. */
export function stanceOf(tree: Scenery): Stance {
  if (tree.look) return { look: TRUNK_LOOKS - 1 + tree.look, turn: tree.id === 7 ? 0 : (chance(tree.id, 3, 63) - 0.5) * 0.5, thick: tree.id === 7 ? 1 : 0.92 + 0.18 * chance(tree.id, 3, 62) };
  const key = `${tree.id},${tree.x},${tree.z}`, known = stances.get(key);
  if (known) return known;
  const look = Math.floor(chance(tree.id, 3, 61) * TRUNK_LOOKS), thick = 0.86 + 0.3 * chance(tree.id, 3, 62), first = chance(tree.id, 3, 63) * Math.PI * 2, lying = branchesUnder(tree);
  let best: Stance = { look, turn: first, thick }, room = -9;
  for (let i = 0; i < 24 && room < 0.36; i++) {
    const stance = { look, turn: first + i * 2.39996, thick }, near = Math.min(9, ...trunkCovers(tree, stance).flatMap(c => lying.map(b => Math.hypot(b.x - c.x, b.z - c.z) - c.r)));
    if (near > room) { room = near; best = stance; }
  }
  stances.set(key, best);
  return best;
}
/** What the trunk and its roots cover on the ground, so that nothing grows through them. */
export function trunkCovers(tree: Scenery, { look, turn, thick }: Stance): Solid[] {
  if (look >= TRUNK_LOOKS) { const s = tree.size * thick, c = Math.cos(turn), d = Math.sin(turn); return coversOf(OAKS[look - TRUNK_LOOKS]!).map(o => ({ x: tree.x + (o.x * c + o.z * d) * s, z: tree.z + (o.z * c - o.x * d) * s, r: o.r * s })); }
  const trunk = trunks[look]!, size = tree.size * thick, covers: Solid[] = [{ x: tree.x, z: tree.z, r: (WIDE * (1 + trunk.flare) + 0.12) * size }];
  for (const root of trunk.roots) {
    // Turning a shape by an angle takes it the other way around than angles go here.
    const a = root.turn - turn, tip = wideAt(trunk, 0, root.turn);
    for (const back of [0.12, 0.36]) if (tip - back > WIDE) covers.push({ x: tree.x + Math.cos(a) * (tip - back) * size, z: tree.z + Math.sin(a) * (tip - back) * size, r: 0.2 * size });
  }
  return covers;
}
