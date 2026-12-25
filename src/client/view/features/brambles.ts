// The brambles along the path to the gardens in the forest. Those across it duck away when it opens.
import * as THREE from 'three';
import { BRAMBLE_RADIUS } from '../../../rules/features/grove';
import type { ThingState } from '../../../rules/things';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { thorns, design } from '../../thorns';
import type { Scene, ThingShape } from './scene';

const { leaves, plums, roses, corals } = COLORS, SHAPES = 3, DUCK_MS = 750, EACH_MS = 90;
const mixed = (n: number) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5; return v - Math.floor(v); };

/** A pointed leaf of eight triangles. There are a hundred brambles, so every corner counts. */
const smallLeaf = (long: number, wide: number) => new THREE.OctahedronGeometry(0.5).translate(0, 0.5, 0).scale(wide, long, 0.05);
/** Thorny canes that arch over each other, with leaves and berries. */
function bramble(shape: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], at = new THREE.Vector3(), way = new THREE.Vector3();
  const heap = [[0, 0.36, 0, 0.5], [0.34, 0.26, 0.18, 0.36], [-0.34, 0.28, 0.14, 0.37], [0.04, 0.26, -0.36, 0.36], [0.06, 0.2, 0.36, 0.28]] as const;
  heap.forEach(([x, y, z, r], i) => parts.push(part(put(new THREE.IcosahedronGeometry(r, 1), [x, y, z], [0, shape + i, 0], [1, 0.85, 1]), leaves[i % 2 ? 0 : 1])));
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.4 + shape, up = 0.25 + mixed(i + shape * 30) * 1.15, r = 0.5;
    parts.push(part(put(smallLeaf(0.28, 0.2), [Math.sin(turn) * Math.cos(up) * r * 1.15, 0.24 + Math.sin(up) * r, Math.cos(turn) * Math.cos(up) * r * 1.15], [1.45 - up * 0.6, turn, 0]), leaves[1 + i % 3]!));
  }
  for (let cane = 0; cane < 5; cane++) {
    const roll = (n: number) => mixed(shape * 40 + cane * 9 + n), turn = cane * 1.257 + roll(1), out = BRAMBLE_RADIUS + 0.02 + roll(2) * 0.12, tall = 0.8 + roll(3) * 0.32;
    const x = Math.sin(turn), z = Math.cos(turn);
    const curve = new THREE.CatmullRomCurve3([[-0.55, 0], [-0.3, tall * 0.75], [0.15, tall], [0.7, tall * 0.78], [1, 0.36]].map(([far, y]) => new THREE.Vector3(x * far! * out, y!, z * far! * out)));
    parts.push(part(new THREE.TubeGeometry(curve, 8, 0.03, 4), plums[cane % 2]!));
    for (let k = 1; k < 8; k++) {
      curve.getPoint(k / 8, at); curve.getTangent(k / 8, way);
      const lean = k * 2.4 + cane;
      if (k % 2) parts.push(bare(part(put(new THREE.ConeGeometry(0.026, 0.12, 3, 1, true).translate(0, 0.07, 0), [at.x, at.y, at.z], [Math.sin(lean) * 0.9, turn, Math.cos(lean) * 0.9]), plums[3])));
      parts.push(part(put(smallLeaf(0.3, 0.2), [at.x, at.y, at.z], [1 + Math.sin(lean) * 0.4, lean, 0]), leaves[1 + (k + cane) % 3]!));
      if (k === 4 + cane % 3 && cane % 2 === shape % 2) for (const [dx, dy, dz] of [[0, 0, 0], [0.07, 0.03, 0.02], [0.02, 0.07, -0.05]]) parts.push(part(new THREE.IcosahedronGeometry(0.052, 0), cane ? roses[1] : corals[1], at.x + dx!, at.y - 0.06 + dy!, at.z + dz!));
    }
  }
  return join(parts);
}

type Things = { land: { map: { scenery: readonly import('../../../rules/map').Scenery[] }; things: ReadonlyMap<number, { id: number; kind: string; x: number; z: number; state: ThingState }> } };
export function gates(game: Things): Scene { return thorns(game, oldGates(game)); }
function oldGates(game: Things): Scene {
  const group = new THREE.Group(), batches = Array.from({ length: SHAPES }, (_, i) => new Batch(bramble(i)));
  /** When each open one began to duck away. */
  let openedAt = new Map<number, number>(), closed = new Set<number>();
  group.add(...batches.map(b => b.group));
  return {
    group,
    welcome() { openedAt = new Map(); closed = new Set(); },
    frame(now) {
      const places: THREE.Matrix4[][] = batches.map(() => []);
      let order = 0;
      for (const { id, kind, x, z, state } of game.land.things.values()) {
        if (kind !== 'bramble' || !state.gate) continue;
        if (!state.open) closed.add(id);
        else if (closed.delete(id)) openedAt.set(id, now + order++ * EACH_MS);
        const t = state.open ? (now - (openedAt.get(id) ?? -1e9)) / DUCK_MS : 0;
        if (t >= 1) continue;
        // A shiver first, and then down into the ground.
        const down = Math.max(0, t - 0.25) / 0.75, left = 1 - down * down, shiver = t > 0 ? Math.sin(now / 24) * 0.09 * left : 0;
        places[Number(state.shape) % SHAPES]!.push(new THREE.Matrix4().makeRotationY(Number(state.turn) * Math.PI / 2 + down * 1.4 + shiver).scale(new THREE.Vector3(0.4 + left * 0.6, Math.max(0.001, left), 0.4 + left * 0.6)).setPosition(x, 0, z));
      }
      batches.forEach((b, i) => b.place(places[i]!));
    },
  };
}
export const brambleShape: ThingShape = { look: s => (design.now || s.gate ? null : String(Number(s.shape) % SHAPES)), draw: look => ({ solid: bramble(Number(look)) }) };
