// The cairn puzzle: slabs with piles of carved stones, and behind them a slate for each cairn that shows what to build.
import * as THREE from 'three';
import { beside, CAIRNS, slabAcross } from '../../../rules/features/cairns';
import { allowed, locks, markOf, sizeOf, STEPS } from '../../../rules/features/cairn-stones';
import { stacking } from '../../stacking';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { stones: GRAY, golds, teals, corals } = COLORS;
const FACING_YOU = 0.733; // the way from here to the camera
const TALL = 0.5, LOCKED = 0.37, SLAB = 0.14; // the height of a stone, what is left of it under a stone that locked, and the slab's top
const RADIUS = [0, 0.32, 0.42, 0.52, 0.63];
const SIDES = 7, FRONT = Math.cos(Math.PI / SIDES); // stones are cut with flat sides, one of them toward you, and this share of the radius away
/** Each mark's stone, its shaded band, its carving while the stone is on its own, and once it is locked. */
const MARKS = [
  { stone: golds[1], band: golds[0], dull: 0x5f3943, lit: 0xfffbe0 },
  { stone: teals[2], band: teals[1], dull: 0x123a48, lit: 0xf2fff8 },
  { stone: corals[2], band: corals[1], dull: 0x5a1f38, lit: 0xfff3c0 },
] as const;
const SMALL = 0.62; // a finished cairn, beside the piles it came from

/** How high each stone of a pile lies above its slab. */
export function heights(pile: readonly number[]): number[] {
  let y = 0;
  return pile.map((stone, i) => (i ? (y += locks(stone, pile[i - 1]) ? LOCKED : TALL) : 0));
}

// ---- shapes ----
const body = (size: number) => {
  const r = RADIUS[size]!;
  return new THREE.LatheGeometry([[0, 0], [r * 0.88, 0], [r, 0.09], [r, 0.36], [r * 0.8, TALL], [0, TALL]].map(([x, y]) => new THREE.Vector2(x, y)), SIDES, Math.PI / SIDES);
};
const flat = (shape: THREE.Shape) => new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
const disc = (r: number, x = 0, y = 0) => new THREE.CylinderGeometry(r, r, 0.05, 18).rotateX(Math.PI / 2).translate(x, y, 0.025);
/** A mark standing up and facing +z, about 1 unit wide. */
function mark(which: number): THREE.BufferGeometry[] {
  if (which === 0) return [disc(0.21), ...Array.from({ length: 8 }, (_, i) => new THREE.BoxGeometry(0.1, 0.17, 0.05).translate(0, 0.38, 0.025).rotateZ(i * Math.PI / 4))];
  if (which === 2) return [disc(0.22, -0.24, -0.16), disc(0.22, 0.24, -0.16), disc(0.22, 0, 0.24)];
  return [-0.2, 0.2].map(y => {
    const top: [number, number][] = [], low: [number, number][] = [];
    for (let i = 0; i <= 20; i++) { const x = i / 20 - 0.5, h = y + Math.sin(i / 20 * Math.PI * 4) * 0.11; top.push([x, h + 0.075]); low.unshift([x, h - 0.075]); }
    return flat(new THREE.Shape([...top, ...low].map(([x, h]) => new THREE.Vector2(x, h))));
  });
}
const MARK_Y = 0.235, markWide = (size: number) => 0.1 + RADIUS[size]! * 0.46;
/** A mark on the flat front of a stone. */
const carved = (which: number, size: number, color: number, out = 0) => mark(which).map(shape => {
  const wide = markWide(size);
  return bare(part(shape.scale(wide, wide, 1).translate(0, MARK_Y, RADIUS[size]! * FRONT - 0.035 + out), color));
});
const stone = (which: number, size: number) => {
  const { stone: color, band } = MARKS[which]!, r = RADIUS[size]!;
  // A darker chipped foot, so that each stone in a pile stands out from the next.
  return [part(body(size), color), bare(part(new THREE.CylinderGeometry(r * 1.004, r * 0.89, 0.085, SIDES, 1, false, Math.PI / SIDES), band, 0, 0.046))];
};
/** Drawn bright: the lit mark, and on all but the lowest stone a golden seam with a line down to the mark below. */
const lit = (which: number, size: number, seam: boolean) => {
  const r = RADIUS[size]!, parts = carved(which, size, MARKS[which]!.lit, 0.012);
  if (seam) parts.push(bare(part(new THREE.TorusGeometry(r * 1.0, 0.045, 6, SIDES).rotateX(Math.PI / 2).rotateY(Math.PI / SIDES - Math.PI / 2), golds[2], 0, 0.12)),
    bare(part(new THREE.BoxGeometry(0.05, LOCKED - 0.12, 0.05), MARKS[which]!.lit, 0, MARK_Y - LOCKED / 2 - 0.02, r * FRONT + 0.085)));
  return join(parts);
};
const slab = () => join([
  part(new THREE.CylinderGeometry(0.66, 0.7, SLAB, 11), GRAY[3], 0, SLAB / 2), bare(part(new THREE.CylinderGeometry(0.56, 0.56, 0.012, 11), GRAY[4], 0, SLAB + 0.002)),
]);
/** A standing slate with the finished cairn drawn on it. */
function slate(which: number, sizes: number) {
  const parts = [part(put(new THREE.CylinderGeometry(0.62, 0.7, 0.14, 9), [0, 0, 0.35], [0, 0, 0], [1, 0.8, 0.72]), GRAY[2], 0, 0.05)], tall = 0.42 + sizes * 0.3;
  const edge = new THREE.Shape([[-0.6, 0], [0.62, 0], [0.6, tall * 0.7], [0.4, tall], [-0.3, tall * 1.04], [-0.58, tall * 0.76]].map(([x, y]) => new THREE.Vector2(x!, y!)));
  parts.push(part(new THREE.ExtrudeGeometry(edge, { depth: 0.16, bevelEnabled: false }), GRAY[1], 0, 0, -0.16));
  for (let size = sizes, y = 0.17; size > 0; size--, y += 0.29) {
    const w = RADIUS[size]! * 0.72, h = 0.26, shape = new THREE.Shape([[-w * 0.86, 0], [w * 0.86, 0], [w, h * 0.5], [w * 0.86, h], [-w * 0.86, h], [-w, h * 0.5]].map(([x, z]) => new THREE.Vector2(x!, z!)));
    parts.push(bare(part(flat(shape), MARKS[which]!.stone, 0, y, -0.02)), ...mark(which).map(m => bare(part(m.scale(0.19, 0.19, 0.6).translate(0, y + h / 2, 0.02), MARKS[which]!.dull))));
  }
  return join(parts);
}
const spark = () => bare(part(new THREE.OctahedronGeometry(0.07), golds[3]));

// ---- all of it, for every picture ----
interface Going { from: THREE.Vector3; to: THREE.Vector3; small: [from: number, to: number]; began: number; ms: number; arc: number }
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
const at = (across: number, y: number, down: number) => { const { x, z } = beside(across, down); return new THREE.Vector3(x, y, z); };
const UPRIGHT = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(0.6691, 0, 0.7431);
function place(p: THREE.Vector3, size: number, tall = 1, wide = 1, lean = 0) {
  const turn = new THREE.Quaternion().setFromAxisAngle(LEAN, lean).multiply(new THREE.Quaternion().setFromAxisAngle(UPRIGHT, FACING_YOU));
  return new THREE.Matrix4().compose(p, turn, new THREE.Vector3(size * wide, size * tall, size * wide));
}

function live(game: { land: { things: ReadonlyMap<number, { kind: string }> } }): Scene {
  const group = new THREE.Group(), add = (b: Batch) => { group.add(b.group); return b; };
  const shapes = new Map<string, Batch>(), batch = (key: string, make: () => Batch) => { let b = shapes.get(key); if (!b) shapes.set(key, b = add(make())); return b; };
  // Where the lifted stones may land: pale, or gold where they would lock.
  const chalk = [0xfff3c0, golds[1]].map((color, gold) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: gold ? 0.75 : 0.42, depthWrite: false }));
  const ghosts = RADIUS.slice(1).map((_, i) => chalk.map(paint => { const mesh = new THREE.InstancedMesh(body(i + 1), paint, 4); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh); return mesh; }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: golds[3], transparent: true, depthWrite: false }));
  group.add(ring);
  const going = new Map<number, Going>(), alight = new Set<number>();
  let step = -1, stepAt = 0, solvedAt = 0, wasSolved: boolean | null = null;

  /** Where a finished cairn stands, in front of its slate. */
  const home = (which: number) => { const n = STEPS[step]!.spots.length, middle = (slabAcross(0) + slabAcross(n - 1)) / 2; return { across: middle + (which - (STEPS[step]!.marks - 1) / 2) * 1.75, down: -CAIRNS.back }; };

  return {
    group,
    welcome() { step = -1; wasSolved = null; },
    frame(now) {
      group.visible = [...game.land.things.values()].some(t => t.kind === 'cairns');
      if (!group.visible) return;
      const { shown, held, hover, drag, acts, board, solved } = stacking;
      if (step !== stacking.step) { stepAt = step < 0 ? -1e9 : now; step = stacking.step; going.clear(); alight.clear(); }
      if (solved && wasSolved === false) solvedAt = now;
      wasSolved = solved;
      const lists = new Map<string, THREE.Matrix4[]>(), show = (key: string, m: THREE.Matrix4) => { const list = lists.get(key); if (list) list.push(m); else lists.set(key, [m]); };

      for (let which = 0; which < board.marks; which++) {
        const { across, down } = home(which);
        show(`slate ${which} ${board.sizes}`, place(at(across, 0, down - 0.35), Math.max(0.001, pop((now - stepAt - which * 90) / 420))));
      }

      const put = (id: number, to: THREE.Vector3, size: number, bright: boolean, seam: boolean, hand: boolean, order: number) => {
        let g = going.get(id);
        const rest = g && g.to.distanceToSquared(to) < 1e-6 && g.small[1] === size;
        if (!g) going.set(id, g = { from: to.clone(), to: to.clone(), small: [size, size], began: -1e9, ms: 1, arc: 0 });
        else if (!rest || hand) {
          const t = Math.max(0, Math.min(1, (now - g.began) / g.ms)), k = ease(t), here = g.from.clone().lerp(g.to, k);
          here.y += Math.sin(t * Math.PI) * g.arc;
          const far = Math.hypot(to.x - here.x, to.z - here.z), scale = g.small[0] + (g.small[1] - g.small[0]) * k;
          going.set(id, g = { from: hand ? to.clone() : here, to: to.clone(), small: [scale, size], began: now, ms: far > 0.2 ? Math.min(620, 230 + far * 60) : 130, arc: far > 0.2 ? 0.12 + Math.min(0.9, far * 0.16) : 0 });
        }
        const t = Math.max(0, Math.min(1, (now - g.began) / g.ms)), k = ease(t), p = g.from.clone().lerp(g.to, k);
        p.y += Math.sin(t * Math.PI) * g.arc;
        let tall = 1, wide = 1, lean = 0;
        for (const { what, stones, began } of acts) {
          const s = now - began, index = stones.indexOf(id);
          if (index < 0 || s < 0) continue;
          if (what === 'lock' && s < 420) { const w = Math.sin(s / 420 * Math.PI * 2) * (1 - s / 420); tall = 1 - w * 0.16; wide = 1 + w * 0.09; p.y -= index * LOCKED * w * 0.16; }
          if (what === 'no' && s < 420) lean = Math.sin(s / 420 * Math.PI * 4) * 0.13 * (1 - s / 420);
          if (what === 'hop' && s < 900) p.y += Math.abs(Math.sin(s / 900 * Math.PI * 2)) * 0.2;
        }
        if (solved && now - solvedAt > 1500 && now - solvedAt < 3300) p.y += Math.max(0, Math.sin((now - solvedAt - 1500 - markOf(id) * 160) / 300 * Math.PI)) * 0.12;
        const grow = pop((now - stepAt - 200 - order * 70) / 380), m = place(p, Math.max(0.001, (g.small[0] + (g.small[1] - g.small[0]) * k) * grow), tall, wide, lean), key = `${markOf(id)} ${sizeOf(id)}`;
        // The mark lights up when the stone has landed, not before.
        if (!bright) alight.delete(id); else if (hand || t >= 0.95) alight.add(id);
        const on = alight.has(id);
        show(on ? `lit ${key}` : `dull ${key}`, m);
        if (on) show(`${seam ? 'seam' : 'glow'} ${key}`, m);
      };

      let order = 0;
      shown.spots.forEach((pile, i) => heights(pile).forEach((y, j) => {
        const id = pile[j]!, isTop = (x: typeof held) => x !== null && x.from === i && j >= pile.length - x.count, hand = isTop(held);
        const below = j > 0 && locks(id, pile[j - 1]), above = j < pile.length - 1 && locks(pile[j + 1]!, id);
        const first = held?.from === i && j === pile.length - held.count, under = held?.from === i && j === pile.length - held.count - 1;
        const p = at(slabAcross(i) + (hand && drag ? drag.across : 0), SLAB + y + (hand ? 0.24 : isTop(hover) ? 0.07 : 0), 0);
        if (hand && drag) { p.y += Math.max(-y - 0.1, drag.up); p.add(LEAN.clone().multiplyScalar(0.3)); }
        const seam = below && !first;
        put(id, p, 1, seam || (above && !under), seam, hand && drag !== null, order++);
      }));
      for (const which of shown.gone) {
        const { across, down } = home(which);
        for (let size = board.sizes; size > 0; size--) put(which * 10 + size, at(across, 0.12 + (board.sizes - size) * LOCKED * SMALL, down + 0.12), SMALL, true, size < board.sizes, false, 0);
      }

      // Sparks fly out from a new lock, and a ring from its seam.
      ring.visible = false;
      for (const { what, stones, began } of acts) {
        const s = (now - began) / 520, top = stones.at(-1), g = top === undefined ? undefined : going.get(top);
        if (what !== 'lock' || s < 0 || s > 1 || !g) continue;
        ring.visible = true; ring.position.set(g.to.x, g.to.y + 0.05, g.to.z); ring.scale.setScalar(0.6 + s * 1.3); ring.material.opacity = 1 - s;
        for (let n = 0; n < 9; n++) { const a = n * 0.698, far = 0.4 + s * 0.75; show('spark', place(new THREE.Vector3(g.to.x + Math.cos(a) * far, g.to.y + 0.15 + Math.sin(s * Math.PI) * 0.4 + (n % 3) * 0.1, g.to.z + Math.sin(a) * far), 1.2 * (1 - s) + 0.001)); }
      }

      for (const key of new Set([...shapes.keys(), ...lists.keys()])) {
        const [kind, a, b] = key.split(' '), which = Number(a), size = Number(b);
        batch(key, () => kind === 'spark' ? new Batch(spark(), true) : kind === 'slate' ? new Batch(slate(which, size)) : kind === 'dull' ? new Batch(join([...stone(which, size), ...carved(which, size, MARKS[which]!.dull)]))
          : kind === 'lit' ? new Batch(join(stone(which, size))) : new Batch(lit(which, size, kind === 'seam'), true)).place(lists.get(key) ?? []);
      }

      const lifted = held ? shown.spots[held.from]!.at(-held.count) : undefined;
      ghosts.forEach((pair, i) => pair.forEach((mesh, gold) => {
        let n = 0;
        if (held && lifted !== undefined && sizeOf(lifted) === i + 1) shown.spots.forEach((pile, slabNumber) => {
          const lock = locks(lifted, pile.at(-1));
          if (lock !== (gold === 1) || !allowed(shown, [held.from, held.count, slabNumber])) return;
          mesh.setMatrixAt(n++, place(at(slabAcross(slabNumber), SLAB + heights([...pile, lifted]).at(-1)! + 0.01, 0), 1.01 + Math.sin(now / 220) * 0.015));
        });
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      }));
    },
  };
}

export const cairns = {
  shapes: {
    // Drawn below instead, because the stones move.
    cairns: { look: () => null, draw: () => ({}) },
    cairn_slab: { draw: () => ({ solid: slab() }) },
  },
  live,
} satisfies FeatureView;
