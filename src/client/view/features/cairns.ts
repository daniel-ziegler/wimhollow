// The cairn puzzle: slabs with piles of carved stones, and behind them a slate for each cairn that shows what to build.
import * as THREE from 'three';
import { risesOn } from '../../../rules/cave';
import { beside, CAIRNS, cairnsIn, GO, oldCairns, slabAcross } from '../../../rules/features/cairns';
import { allowed, locks, markOf, sizeOf } from '../../../rules/features/cairn-stones';
import { CAIRN_PLACE_IDS, type CairnPlace } from '../../../rules/features/puzzle-places';
import { STACKINGS } from '../../stacking';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { paved, pavedSlowly, SAYS, tablet, topOf, windings } from './ancient';
import { rises } from './rising';
import type { Game } from '../../game';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { stones: GRAY, golds } = COLORS;
const FACING_YOU = 0.733; // the way from here to the camera
const TALL = 0.5, LOCKED = 0.37, SLAB = 0.14; // the height of a stone, what is left of it under a stone that locked, and the slab's top
const RADIUS = [0, 0.32, 0.42, 0.52, 0.63];
const SIDES = 7, FRONT = Math.cos(Math.PI / SIDES); // stones are cut with flat sides, one of them toward you, and this share of the radius away
/** Each mark's rock, from shaded to worn, its carving while the stone is on its own, and once it is locked. */
const MARKS = [
  { rock: [0xb2935a, 0xcdac64, 0xdec380], dull: 0x5f3943, lit: 0xfffbe0 }, // sandstone
  { rock: [0x5d8289, 0x749c9d, 0x91b5af], dull: 0x163a49, lit: 0xf2fff8 }, // slate
  { rock: [0xaa6274, 0xc57683, 0xd9969b], dull: 0x5a1f38, lit: 0xfff3c0 }, // rose granite
  { rock: [0x6a5f96, 0x877bb3, 0xa79cc9], dull: 0x2b2358, lit: 0xfff6d8 }, // violet quartzite
] as const;
const LOOKS_LOWER = 0.8391; // a point this much nearer to you looks as if it were lower
const NEARER = 0.3; // dragged stones are this much nearer to you than the piles, and higher by what that looks lower, so that they don't drop when the drag begins
const WIDE = 12; // no slab, slate or stone is further from the middle, in tiles
const BURIED = -1.1; // with the top of the round stone this far down, whatever stands on it is in the ground
const SMALL = 0.62; // a finished cairn, beside the piles it came from

/** How high each stone of a pile lies above its slab. */
export function heights(pile: readonly number[]): number[] {
  let y = 0;
  return pile.map((stone, i) => (i ? (y += locks(stone, pile[i - 1]) ? LOCKED : TALL) : 0));
}

/** Which stone of a pile a touch this high above the ground is on, counted from the bottom. */
export function touched(pile: readonly number[], up: number): number {
  // You see the front of a stone, which is nearer than its middle and so looks lower. The stone below gets a little of the edge.
  return Math.max(0, heights(pile).findLastIndex((y, i) => up >= y + SLAB - RADIUS[sizeOf(pile[i]!)]! * FRONT * LOOKS_LOWER + 0.07));
}

// ---- shapes ----
/** Always the same number from 0 to 1 for the same place on the same stone. */
const chance = (...n: number[]) => { const k = Math.sin(n.reduce((sum, v, i) => sum + v * [12.9, 78.2, 37.7, 9.1][i]!, 4.1)) * 43758.5; return k - Math.floor(k); };
/** The corners around a rough stone, ring by ring from its foot up. The two in front are left even, for the carving. */
function corners(which: number, size: number): THREE.Vector3[][] {
  const r = RADIUS[size]!;
  return [[0.87, 0], [1, 0.1], [0.98, 0.35], [0.74, TALL - 0.03]].map(([wide, y], ring) => Array.from({ length: SIDES }, (_, i) => {
    const front = i === 0 || i === SIDES - 1, off = (k: number) => (front ? 0 : chance(which + 1, size, i, k) - 0.5);
    const a = (i + 0.5) / SIDES * Math.PI * 2 + off(1) * 0.3, far = r * wide! * (1 + off(2) * 0.13 + off(3 + ring) * 0.09);
    return new THREE.Vector3(Math.sin(a) * far, y! + (ring === 0 ? 0 : ring === 3 ? (chance(which, size, i, 9) - 0.5) * 0.06 : off(7 + ring) * 0.11), Math.cos(a) * far);
  }));
}
const faces = (triangles: THREE.Vector3[]) => new THREE.BufferGeometry().setFromPoints(triangles);
/** A field stone, a little different for each mark and size, split into flat sides. */
function rough(which: number, size: number): THREE.BufferGeometry {
  const rings = corners(which, size), to: THREE.Vector3[] = [], top = new THREE.Vector3(0.03, TALL, -0.02), foot = new THREE.Vector3();
  for (let i = 0; i < SIDES; i++) {
    const n = (i + 1) % SIDES;
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k]![i]!, b = rings[k]![n]!, c = rings[k + 1]![n]!, d = rings[k + 1]![i]!;
      if ((i + k) % 2) to.push(a, b, c, a, c, d); else to.push(a, b, d, b, c, d);
    }
    to.push(rings.at(-1)![i]!, rings.at(-1)![n]!, top, rings[0]![n]!, rings[0]![i]!, foot);
  }
  return faces(to);
}
/** The flat sides of a rough stone, as corners in the shape above: which ones belong together, and how worn they are. */
function sides(): { from: number[]; count: number; tone: 0 | 1 | 2 }[] {
  const round = Array.from({ length: SIDES }, (_, i) => i * 24); // 3 bands of 2 triangles, one of the top and one of the foot
  return [...round.flatMap(i => ([0, 1, 1] as const).map((tone, k) => ({ from: [i + k * 6], count: 6, tone }))), { from: round.map(i => i + 18), count: 3, tone: 2 }, { from: round.map(i => i + 21), count: 3, tone: 0 }];
}
const flat = (shape: THREE.Shape) => new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
const disc = (r: number, x = 0, y = 0) => new THREE.CylinderGeometry(r, r, 0.05, 18).rotateX(Math.PI / 2).translate(x, y, 0.025);
/** A mark standing up and facing +z, about 1 unit wide. */
function mark(which: number): THREE.BufferGeometry[] {
  if (which === 0) return [disc(0.21), ...Array.from({ length: 8 }, (_, i) => new THREE.BoxGeometry(0.1, 0.17, 0.05).translate(0, 0.38, 0.025).rotateZ(i * Math.PI / 4))];
  if (which === 2) return [disc(0.22, -0.24, -0.16), disc(0.22, 0.24, -0.16), disc(0.22, 0, 0.24)];
  // A sprout: two leaves on a stem.
  if (which === 3) return [new THREE.BoxGeometry(0.1, 0.5, 0.05).translate(0, -0.23, 0.025), ...[-1, 1].map(side => {
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0); leaf.quadraticCurveTo(side * 0.08, 0.42, side * 0.5, 0.44); leaf.quadraticCurveTo(side * 0.5, 0.02, 0, 0);
    return flat(leaf).translate(0, -0.06, 0);
  })];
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
  const { rock } = MARKS[which]!, whole = part(rough(which, size), rock[1]), paint = whole.getAttribute('color'), c = new THREE.Color();
  // Each side is lit as one flat piece, although it is made of two triangles that bend a little. Its foot is dark, and the top is worn pale.
  const at = whole.getAttribute('position'), facing = whole.getAttribute('normal'), n = new THREE.Vector3(), point = (i: number) => new THREE.Vector3().fromBufferAttribute(at, i);
  for (const { from, count, tone } of sides()) {
    n.set(0, 0, 0);
    for (const start of from) for (let i = start; i < start + count; i += 3) n.add(point(i + 1).sub(point(i)).cross(point(i + 2).sub(point(i))));
    n.normalize(); c.set(rock[tone]);
    for (const start of from) for (let i = start; i < start + count; i++) { facing.setXYZ(i, n.x, n.y, n.z); c.toArray(paint.array, i * 3); }
  }
  return [whole, ...grain(which, size)];
};
/** A crack on one of the two sides you see, and chips on the other, lying flat on them. */
function grain(which: number, size: number): THREE.BufferGeometry[] {
  const rings = corners(which, size), parts: THREE.BufferGeometry[] = [], { rock, dull } = MARKS[which]!;
  for (const i of [0, SIDES - 2]) {
    const a = rings[1]![i]!, b = rings[1]![i + 1]!, d = rings[2]![i]!, c = rings[2]![i + 1]!;
    // Both halves of a side bend a little, so stay on the half that this corner starts.
    const half = (i + 1) % 2 ? [b, a, c] : [d, a, c], out = new THREE.Vector3().subVectors(half[1]!, half[0]!).cross(new THREE.Vector3().subVectors(half[2]!, half[0]!)).normalize();
    if (out.dot(half[0]!) < 0) out.negate();
    const spot = (u: number, v: number) => half[0]!.clone().multiplyScalar(1 - u - v).addScaledVector(half[1]!, u).addScaledVector(half[2]!, v).addScaledVector(out, 0.006);
    const shape = (points: THREE.Vector3[]) => {
      const to: THREE.Vector3[] = [];
      for (let k = 1; k < points.length - 1; k++) to.push(points[0]!, points[k]!, points[k + 1]!);
      if (new THREE.Vector3().subVectors(to[1]!, to[0]!).cross(new THREE.Vector3().subVectors(to[2]!, to[0]!)).dot(out) < 0) to.reverse();
      return faces(to);
    };
    const places = (points: [number, number][]) => points.map(([u, v]) => spot(u, v));
    if ((i === 0) === ((which + size) % 2 === 0)) {
      const turn = 0.3 + chance(which, size, i, 20) * 0.12;
      parts.push(...([[[0.06, 0.62], [0.13, 0.62], [turn, 0.36], [turn - 0.06, 0.34]], [[turn - 0.06, 0.34], [turn, 0.36], [turn + 0.02, 0.06]], [[turn - 0.02, 0.35], [turn, 0.3], [turn + 0.24, 0.24]]] as [number, number][][])
        .map(points => bare(part(shape(places(points)), dull))));
    } else for (const [u, v, w] of [[0.24, 0.42, 0.1], [0.46, 0.2, 0.065]] as const) parts.push(bare(part(shape(places([[u - w, v], [u - w * 0.2, v - w], [u + w, v - w * 0.4], [u + w * 0.3, v + w * 0.8]])), rock[0])));
  }
  return parts;
}
/** A band around a stone, just above its foot. */
function band(which: number, size: number): THREE.BufferGeometry {
  const ring = corners(which, size)[1]!, to: THREE.Vector3[] = [], at = (i: number, out: number, y: number) => { const p = ring[i % SIDES]!; return new THREE.Vector3(p.x * out, y, p.z * out); };
  for (let i = 0; i < SIDES; i++) for (const [o, y, p, z] of [[1.0, 0.045, 1.085, 0.09], [1.085, 0.09, 1.0, 0.15]] as const) to.push(at(i, o, y), at(i + 1, o, y), at(i, p, z), at(i + 1, o, y), at(i + 1, p, z), at(i, p, z));
  return faces(to);
}
/** The outline of a stone, flat, for the light that leaves its seam. */
function edge(which: number, size: number): THREE.BufferGeometry {
  const around = corners(which, size)[1]!, to: THREE.Vector3[] = [], at = (i: number, out: number) => { const p = around[i % SIDES]!; return new THREE.Vector3(p.x * out, 0, p.z * out); };
  for (let i = 0; i < SIDES; i++) to.push(at(i, 0.99), at(i, 1.1), at(i + 1, 1.1), at(i, 0.99), at(i + 1, 1.1), at(i + 1, 0.99));
  return faces(to);
}
/** Drawn bright: the lit mark, and on all but the lowest stone a golden seam with a line down to the mark below. */
const lit = (which: number, size: number, seam: boolean) => {
  const r = RADIUS[size]!, parts = carved(which, size, MARKS[which]!.lit, 0.012);
  if (seam) parts.push(bare(part(band(which, size), golds[2])),
    bare(part(new THREE.BoxGeometry(0.05, LOCKED - 0.12, 0.05), MARKS[which]!.lit, 0, MARK_Y - LOCKED / 2 - 0.02, r * FRONT + 0.085)));
  return join(parts);
};
const slab = () => join([
  part(new THREE.CylinderGeometry(0.66, 0.7, SLAB, 11), GRAY[3], 0, SLAB / 2), bare(part(new THREE.CylinderGeometry(0.56, 0.56, 0.012, 11), GRAY[4], 0, SLAB + 0.002)),
]);
/** Just wide enough for the two smallest stones, so that a bigger one plainly has no room. */
const smallSlab = () => join([
  part(new THREE.CylinderGeometry(0.42, 0.45, SLAB, 9), GRAY[3], 0, SLAB / 2), bare(part(new THREE.CylinderGeometry(0.34, 0.34, 0.012, 9), GRAY[4], 0, SLAB + 0.002)),
]);
/** A standing slate with the finished cairn drawn on it. */
function slate(which: number, sizes: number) {
  const parts = [part(put(new THREE.CylinderGeometry(0.62, 0.7, 0.14, 9), [0, 0, 0.35], [0, 0, 0], [1, 0.8, 0.72]), GRAY[2], 0, 0.05)], tall = 0.42 + sizes * 0.3;
  const edge = new THREE.Shape([[-0.6, 0], [0.62, 0], [0.6, tall * 0.7], [0.4, tall], [-0.3, tall * 1.04], [-0.58, tall * 0.76]].map(([x, y]) => new THREE.Vector2(x!, y!)));
  parts.push(part(new THREE.ExtrudeGeometry(edge, { depth: 0.16, bevelEnabled: false }), GRAY[1], 0, 0, -0.16));
  for (let size = sizes, y = 0.17; size > 0; size--, y += 0.29) {
    const w = RADIUS[size]! * 0.72, h = 0.26, shape = new THREE.Shape([[-w * 0.86, 0], [w * 0.86, 0], [w, h * 0.5], [w * 0.86, h], [-w * 0.86, h], [-w, h * 0.5]].map(([x, z]) => new THREE.Vector2(x!, z!)));
    parts.push(bare(part(flat(shape), MARKS[which]!.rock[1], 0, y, -0.02)), ...mark(which).map(m => bare(part(m.scale(0.19, 0.19, 0.6).translate(0, y + h / 2, 0.02), MARKS[which]!.dull))));
  }
  return join(parts);
}
const spark = () => bare(part(new THREE.OctahedronGeometry(0.07), golds[3]));

// ---- all of it, for every picture ----
interface Going { from: THREE.Vector3; to: THREE.Vector3; small: [from: number, to: number]; began: number; ms: number; arc: number }
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
const UPRIGHT = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(0.6691, 0, 0.7431);
function place(p: THREE.Vector3, size: number, tall = 1, wide = 1, lean = 0) {
  const turn = new THREE.Quaternion().setFromAxisAngle(LEAN, lean).multiply(new THREE.Quaternion().setFromAxisAngle(UPRIGHT, FACING_YOU));
  return new THREE.Matrix4().compose(p, turn, new THREE.Vector3(size * wide, size * tall, size * wide));
}

/** The cairns of one place. */
function pilesAt(game: Game, placeId: CairnPlace): Scene {
  const stacking = STACKINGS[placeId], STEPS = stacking.steps, old = risesOn(game.land.map) ? oldCairns(game.land.map).find(o => o.id === placeId) : undefined, rise = old ? rises(old, stone0 ??= paved(topOf(old)), SAYS.stones) : null;
  const group = new THREE.Group(), add = (b: Batch) => { group.add(b.group); return b; };
  const shapes = new Map<string, Batch>(), batch = (key: string, make: () => Batch) => { let b = shapes.get(key); if (!b) shapes.set(key, b = add(make())); return b; };
  // Where the lifted stones may land: pale, or gold where they would lock or finish a cairn.
  const chalk = [0xfff3c0, golds[1]].map((color, gold) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: gold ? 0.75 : 0.42, depthWrite: false }));
  const ghosts = RADIUS.slice(1).map((_, i) => chalk.map(paint => { const mesh = new THREE.InstancedMesh(rough(0, i + 1), paint, 4); mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh); return mesh; }));
  // The move that the crow shows: the very stones, pale, where they would lie. Only a shape in gold looked like any other stone of that size, and people moved the wrong one.
  const faint = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72 }), tips = new Map<number, THREE.Mesh>();
  const tipOf = (id: number) => { let mesh = tips.get(id); if (!mesh) { tips.set(id, mesh = new THREE.Mesh(join([...stone(markOf(id), sizeOf(id)), ...carved(markOf(id), sizeOf(id), MARKS[markOf(id)]!.lit, 0.012)]), faint)); mesh.renderOrder = 2; group.add(mesh); } return mesh; };
  const ring = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: golds[3], transparent: true, depthWrite: false }));
  const edges = new Map<number, THREE.BufferGeometry>(), edgeOf = (id: number) => { let e = edges.get(id); if (!e) edges.set(id, e = edge(Math.floor(id / 10), id % 10)); return e; };
  group.add(ring);
  // An empty slab glows while a whole cairn stands on other stones and needs one of its own.
  const calls = new THREE.InstancedMesh(windings().scale(0.76, 1, 0.76), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: golds[2], transparent: true, depthWrite: false }), 4);
  calls.count = 0; calls.frustumCulled = false; group.add(calls);
  const going = new Map<number, Going>(), alight = new Set<number>();
  let middle = { x: 0, z: 0 };
  const at = (across: number, y: number, down: number) => { const { x, z } = beside(middle, across, down); return new THREE.Vector3(x, rise ? y : y + heightAt(x, z), z); };
  // On a round stone everything stands as high above it as it is, and the stone carries it.
  rise?.body.add(group);
  let step = -1, stepAt = 0, solvedAt = 0, wasSolved: boolean | null = null;
  /** Its first picture is worked out wherever it is, so that its shapes are there before you are. */
  let made = false;

  /** Where a finished cairn stands, in front of its slate. */
  const home = (which: number) => { const n = STEPS[step]!.spots.length, middle = (slabAcross(0) + slabAcross(n - 1)) / 2; return { across: middle + (which - (STEPS[step]!.marks - 1) / 2) * (STEPS[step]!.marks > 3 ? 1.45 : 1.75), down: -CAIRNS.back }; };

  return {
    group: rise?.all ?? group,
    welcome() { step = -1; wasSolved = null; rise?.welcome(); },
    frame(now, _elapsed, near) {
      const thing = cairnsIn(game.land.ofKind('cairns'), placeId);
      group.visible = thing !== undefined && (!made || !near || near(thing.x, thing.z, WIDE));
      if (rise) {
        const me = game.me?.shown;
        rise.frame(now, thing?.state ?? null, thing !== undefined && !!me && Math.hypot(me.x - thing.x, me.z - thing.z) < GO, me);
        // All of it is in the ground before that. The loose earth there lies over its shadows (broken-ground.ts).
        group.visible &&= rise.body.visible && rise.high > BURIED;
        rise.all.visible = near?.(old!.x, old!.z, WIDE) ?? true;
      }
      // Nothing that happened far away is played late.
      if (!thing || !group.visible) { step = -1; wasSolved = null; return; }
      made = true;
      middle = thing;
      const { shown, held, hover, drag, acts, board, solved } = stacking;
      if (step !== stacking.step) { stepAt = step < 0 ? -1e9 : now; step = stacking.step; going.clear(); alight.clear(); }
      if (solved && wasSolved === false) solvedAt = now;
      wasSolved = solved;
      const lists = new Map<string, THREE.Matrix4[]>(); if (rise) shown.spots.forEach((_, i) => { const key = shown.small?.includes(i) ? 'low 1 0' : 'low 0 0', m = place(at(slabAcross(i), 0, 0), 1), list = lists.get(key); if (list) list.push(m); else lists.set(key, [m]); });
      const show = (key: string, m: THREE.Matrix4) => { const list = lists.get(key); if (list) list.push(m); else lists.set(key, [m]); };

      for (let which = 0; which < board.marks; which++) {
        const { across, down } = home(which);
        show(`slate ${which} ${board.sizes}`, place(at(across, 0, down - 0.35), Math.max(0.001, pop((now - stepAt - which * 90) / 420))));
      }

      // In the hand they still show where they go.
      const isTip = stacking.tip && allowed(shown, stacking.tip) && (!held || (held.from === stacking.tip[0] && held.count === stacking.tip[1])), tip = isTip ? stacking.tip : null, tipped = tip ? shown.spots[tip[0]]!.slice(-tip[1]) : [];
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
        if (!held && tipped.includes(id)) p.y += 0.05 + Math.sin(now / 420) * 0.05;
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
        if (hand && drag) { p.y += Math.max(-y - 0.1, drag.up + NEARER * LOOKS_LOWER); p.add(LEAN.clone().multiplyScalar(NEARER)); }
        const seam = below && !first;
        put(id, p, 1, seam || (above && !under), seam, hand && drag !== null, order++);
      }));
      for (const which of shown.gone) {
        const { across, down } = home(which);
        for (let size = board.sizes; size > 0; size--) put(which * 10 + size, at(across, 0.12 + (board.sizes - size) * LOCKED * SMALL, down + 0.12), SMALL, true, size < board.sizes, false, 0);
      }

      // Sparks fly out from a new lock, and light in the shape of the stone from its seam.
      ring.visible = false;
      for (const { what, stones, began } of acts) {
        const s = (now - began) / 520, top = stones.at(-1), g = top === undefined ? undefined : going.get(top);
        if (what !== 'lock' || s < 0 || s > 1 || !g) continue;
        ring.visible = true; ring.geometry = edgeOf(top!); ring.position.set(g.to.x, g.to.y + 0.05, g.to.z); ring.scale.setScalar(1 + (1 - (1 - s) ** 3) * 0.75); ring.material.opacity = 1 - s;
        for (let n = 0; n < 9; n++) { const a = n * 0.698, far = 0.4 + s * 0.75; show('spark', place(new THREE.Vector3(g.to.x + Math.cos(a) * far, g.to.y + 0.15 + Math.sin(s * Math.PI) * 0.4 + (n % 3) * 0.1, g.to.z + Math.sin(a) * far), 1.2 * (1 - s) + 0.001)); }
      }

      calls.count = 0;
      if (stacking.perched.length) shown.spots.forEach((pile, i) => { if (!pile.length && i !== shown.crow && !shown.small?.includes(i)) calls.setMatrixAt(calls.count++, new THREE.Matrix4().setPosition(at(slabAcross(i), SLAB + 0.02, 0))); });
      calls.instanceMatrix.needsUpdate = true; calls.material.opacity = 0.65 + Math.sin(now / 260) * 0.3;

      for (const key of new Set([...shapes.keys(), ...lists.keys()])) {
        const [kind, a, b] = key.split(' '), which = Number(a), size = Number(b);
        batch(key, () => kind === 'spark' ? new Batch(spark(), true) : kind === 'low' ? new Batch(which ? smallSlab() : slab()) : kind === 'slate' ? new Batch(slate(which, size)) : kind === 'dull' ? new Batch(join([...stone(which, size), ...carved(which, size, MARKS[which]!.dull)]))
          : kind === 'lit' ? new Batch(join(stone(which, size))) : new Batch(lit(which, size, kind === 'seam'), true)).place(lists.get(key) ?? []);
      }

      // What the crow showed: all the stones of that move, where they would lie.
      const tipAt = tip ? heights([...shown.spots[tip[2]]!, ...tipped]).slice(-tip[1]) : [];
      const lifted = held ? shown.spots[held.from]!.at(-held.count) : undefined;
      ghosts.forEach((pair, i) => pair.forEach((mesh, gold) => {
        let n = 0;
        if (held && !tip && lifted !== undefined && sizeOf(lifted) === i + 1) shown.spots.forEach((pile, slabNumber) => {
          const lock = locks(lifted, pile.at(-1)) || (!pile.length && held.count === board.sizes);
          if (lock !== (gold === 1) || !allowed(shown, [held.from, held.count, slabNumber])) return;
          mesh.setMatrixAt(n++, place(at(slabAcross(slabNumber), SLAB + heights([...pile, lifted]).at(-1)! + 0.01, 0), 1.01 + Math.sin(now / 220) * 0.015));
        });
        mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      }));
      for (const mesh of tips.values()) mesh.visible = false;
      tipped.forEach((id, k) => { const mesh = tipOf(id); mesh.visible = true; place(at(slabAcross(tip![2]), SLAB + tipAt[k]! + 0.01, 0), 1 + Math.sin(now / 420) * 0.03).decompose(mesh.position, mesh.quaternion, mesh.scale); });
    },
  };
}

/** Those of the other places are only made in a world that has them, and those on round stones once you come near. */
let stone0: ReturnType<typeof paved> | null = null;
/** What all of them share, and the tablets of every old puzzle, in parts before anybody is near one. */
export function* cairnsEarly(map: Parameters<typeof oldCairns>[0]): Generator<void> {
  for (const says of [SAYS.stones, SAYS.fence]) { tablet(says); yield; }
  const [first] = oldCairns(map);
  if (first) stone0 ??= yield* pavedSlowly(topOf(first));
}
function live(game: Game): Scene {
  const group = new THREE.Group(), made = new Map<CairnPlace, Scene>();
  return {
    group, grounded: true,
    welcome() { for (const scene of made.values()) scene.welcome?.(); },
    frame(now, elapsed, near) {
      for (const place of CAIRN_PLACE_IDS) { const thing = made.has(place) ? undefined : cairnsIn(game.land.ofKind('cairns'), place); if (!thing || (risesOn(game.land.map) && near && !near(thing.x, thing.z, WIDE))) continue; const scene = pilesAt(game, place); made.set(place, scene); group.add(scene.group); }
      for (const scene of made.values()) scene.frame?.(now, elapsed, near);
    },
  };
}

export const cairns = {
  shapes: {
    // Drawn below instead, because the stones move.
    cairns: { look: () => null, draw: () => ({}) },
    cairn_slab: { look: s => (s.small === true ? 'small' : ''), draw: look => ({ solid: look === 'small' ? smallSlab() : slab() }) },
  },
  live,
} satisfies FeatureView;
