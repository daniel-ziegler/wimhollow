// Floors on the tiles, walls and doors on the lines between them, and what the wand would do.
import * as THREE from 'three';
import { STONE_SHAPES } from '../../../rules/features/building';
import { thingInfo, type Thing, type ThingKind, type ThingState } from '../../../rules/things';
import { outlineOf, partNamed } from '../../../rules/floor-parts';
import { endsOf, formOf, waysOf, type Form } from '../../../rules/wall-forms';
import { wand } from '../../building';
import type { Game } from '../../game';
import { Batch, inkGhost } from '../ink';
import { COLORS } from '../palette';
import { logLantern, pillar, runOf, stoneWall, yardGate } from '../yard';
import { bare, block, join, part, put } from '../shapes';
import type { Beside, FeatureView, Scene } from './scene';

const { woods, stones, teals, golds, iron } = COLORS;
const QUARTER = Math.PI / 2, TALL = 1.34;

// ---- how walls meet ----
/**
 * Whether a wall draws the post at one of its ends. Where two go on in the same direction there is none, so a circle is smooth,
 * and where several meet only the first of them draws it.
 */
export function hasPost(id: number, own: ThingKind, beside: Beside, end: 0 | 1): boolean {
  const there = beside(end), [a, b] = there, straight = there.length === 2 && Math.hypot(a!.way.x + b!.way.x, a!.way.z + b!.way.z) < 0.01;
  return !straight && there.find(e => e.kind === own)?.id === id;
}
const ENDS = [0, 1] as const;
/** The posts of a wall, as looks: 'post', its form and its end. */
const postsOf = ({ id, kind, state }: Thing, beside: Beside) => ENDS.filter(end => hasPost(id, kind, beside, end)).map(end => ({ look: `post${formOf(state)}${end}` }));
/** Where that post stands, and whether a look is one. */
const postAt = (look: string): readonly [number, number] | null => {
  if (!look.startsWith('post')) return null;
  const at = endsOf({ x: 0, z: 0, state: { form: Number(look[4]), turn: 0 } })[Number(look[5]) as 0 | 1];
  return [at.x, at.z];
};

// ---- shapes ----
const postShape = ([x, z]: readonly [number, number]) => [part(block(0.22, TALL + 0.08, 0.22), woods[1], x, TALL / 2 + 0.04, z), part(block(0.29, 0.09, 0.29), woods[0], x, TALL + 0.08, z)];
/** Rough stones below, as under the cottage, then boards, with a beam on top. */
const straightWall = () => join([
  ...[[-0.35, 0.3, 2], [-0.03, 0.34, 3], [0.32, 0.36, 1]].map(([x, wide, i]) => part(block(wide!, 0.19, 0.2), stones[i!]!, x, 0.095)),
  ...[[-0.41, 0.18, 1], [-0.12, 0.4, 2], [0.29, 0.42, 3]].map(([x, wide, i]) => part(block(wide!, 0.18, 0.2), stones[i!]!, x, 0.28)),
  ...[-0.375, -0.125, 0.125, 0.375].map((x, i) => part(block(0.25, 0.92, 0.12, 0.015), woods[i % 2 ? 2 : 3], x, 0.82)),
  part(block(1, 0.09, 0.17), woods[0], 0, 0.41), part(block(1, 0.12, 0.22), woods[0], 0, TALL - 0.06),
]);
/** The same along a slanting or curved wall. */
const wallShape = (form: Form) => {
  if (!form) return straightWall();
  const { long, at, bend } = runOf(form);
  /** `count` pieces along it, each a little longer than its share so that no gap shows. */
  const row = (count: number, tall: number, deep: number, y: number, color: (i: number) => number, cut?: number, shift = 0) => Array.from({ length: count }, (_, i) => {
    const wide = long / count, [x, z, turn] = at(Math.min(long - wide / 2, Math.max(wide / 2, (i + 0.5 + shift) * wide)));
    return part(block(wide + (bend ? 0.02 : 0), tall, deep, cut), color(i), x, y, z, turn);
  });
  const beam = (tall: number, deep: number, y: number) => {
    if (!bend) { const [x, z, turn] = at(long / 2); return part(block(long, tall, deep), woods[0], x, y, z, turn); }
    const ring = new THREE.Shape().absarc(0, 0, bend + deep / 2, 0, QUARTER, false).absarc(0, 0, bend - deep / 2, QUARTER, 0, true);
    return part(new THREE.ExtrudeGeometry(ring, { depth: tall, bevelEnabled: false, curveSegments: 10 }).rotateX(QUARTER), woods[0], -bend / 2, y + tall / 2, -bend / 2);
  };
  const stonesIn = Math.round(long / 0.33), boards = Math.round(long / 0.25);
  return join([
    ...row(stonesIn, 0.19, 0.2, 0.095, i => stones[1 + (i * 2) % 3]!), ...row(stonesIn + 1, 0.18, 0.2, 0.28, i => stones[1 + (i * 2 + 1) % 3]!),
    ...row(boards, 0.92, 0.12, 0.82, i => woods[i % 2 ? 2 : 3], 0.015), beam(0.09, 0.17, 0.41), beam(0.12, 0.22, TALL - 0.06),
  ]);
};
/** How long a door is, straight and turned by 45 degrees. */
const doorLong = (form: Form) => (form ? Math.SQRT2 : 1);
/** Turns something along x into the way of a diagonal wall. */
const slanted = (shape: THREE.BufferGeometry, form: Form) => (form ? shape.rotateY(QUARTER / 2) : shape);
const doorBeam = (form: Form = 0) => part(block(doorLong(form) + 0.02, 0.14, 0.28), woods[0], 0, 1.5);
const doorShape = (look: string, beam = true, form: Form = 0) => {
  // Moved to its hinge before it turns, so that its ink lines turn with it.
  const long = doorLong(form), wide = long - 0.24, half = wide / 2, on = look === 'open', leaf = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) =>
    on ? part(shape.translate(x + half, y, z), color, -half, 0, 0.05, -QUARTER) : part(shape, color, x, y, z);
  return join([
    ...[-1, 1].map(side => side * (long / 2 - 0.06)).map(x => part(block(0.13, 1.5, 0.24), woods[1], x, 0.75)), ...(beam ? [doorBeam(form)] : []), part(block(wide, 0.06, 0.24), stones[2], 0, 0.03),
    ...[-1, 0, 1].map((side, i) => [side * (wide / 3 - 0.003), i] as const).map(([x, i]) => leaf(block(wide / 3 - 0.008, 1.34, 0.08, 0.015), teals[i === 1 ? 2 : 1], x, 0.75)), ...[0.36, 1.12].map(y => leaf(block(wide - 0.04, 0.09, 0.12, 0.015), iron, 0, y)),
    ...[-0.07, 0.07].map(z => leaf(new THREE.SphereGeometry(0.045, 10, 8), golds[1], half - 0.11, 0.74, z)),
  ]);
};
/** The boards of a floor that ends at a slanting or curved wall: those of a whole one, cut along it. */
const cutFloor = (word: string) => {
  const piece = partNamed(word), boards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const x = i / 4 + 0.0025, joint = i % 2 ? 0.59 : 0.41;
    for (const [from, to, color] of [[0.005, joint, i % 2 ? 2 : 3], [joint, 0.995, i % 2 ? 3 : 2]] as const) {
      const line = outlineOf(piece, x, x + 0.245, from, to);
      // Its outline lies in x and y until it is laid down.
      if (line) boards.push(part(new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([a, b]) => new THREE.Vector2(a - 0.5, b - 0.5))), { depth: 0.05, bevelEnabled: false }).rotateX(QUARTER), woods[color], 0, 0.05, 0));
    }
  }
  return boards.length ? join(boards) : new THREE.BufferGeometry();
};
const floorShape = () => join([-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => [
  part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.58 : 0.4), woods[i % 2 ? 2 : 3], x, 0.025, i % 2 ? -0.205 : -0.295), part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.4 : 0.58), woods[i % 2 ? 3 : 2], x, 0.025, i % 2 ? 0.295 : 0.205),
  ...[-0.45, 0.45].map(z => bare(part(new THREE.CylinderGeometry(0.016, 0.016, 0.056, 6), woods[0], x, 0.026, z)))]));
/**
 * A floor turned by 45 degrees, around its middle. corners: in which of its four tiles it lies (wholeCorners in rules/floor-parts.ts).
 * It is a little higher than the others, so that it lies on top where a straight one reaches under it.
 */
const TURNED_HIGH = 0.057, BOARDS = 5;
const turnedFloor = (corners = '1111') => {
  const side = Math.SQRT2, wide = side / BOARDS, boards: THREE.BufferGeometry[] = [];
  type P = readonly [number, number];
  /** What is left of an outline where sx * x and sz * z are above 0. */
  const within = (line: readonly P[], axis: 0 | 1, sign: number) => line.flatMap((b, i): P[] => {
    const a = line.at(i - 1)!, da = a[axis] * sign, db = b[axis] * sign, cross = (): P => { const t = da / (da - db); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    return [...(da * db < -1e-12 ? [cross()] : []), ...(db >= -1e-9 ? [b] : [])];
  });
  for (let i = 0; i < BOARDS; i++) {
    const u0 = -side / 2 + i * wide + 0.0025, u1 = u0 + wide - 0.005, joint = side * (i % 2 ? 0.24 : -0.24);
    for (const [v0, v1, color] of [[-side / 2 + 0.005, joint, i % 2 ? 2 : 3], [joint, side / 2 - 0.005, i % 2 ? 3 : 2]] as const) {
      const line = ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([u, v]): P => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2]);
      const parts = corners === '1111' ? [line] : ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).flatMap(([sx, sz], n) => (corners[n] === '1' ? [within(within(line, 0, sx), 1, sz)] : [])).filter(p => p.length > 2);
      for (const p of parts) boards.push(part(new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 0.05, bevelEnabled: false }).rotateX(QUARTER), woods[color], 0, TURNED_HIGH, 0));
    }
  }
  return boards.length ? join(boards) : new THREE.BufferGeometry();
};

const shapes = {
  wall: {
    look: s => `boards${formOf(s)}`, opens: true, also: postsOf,
    draw: look => { const post = postAt(look); return { solid: post ? join(postShape(post)) : wallShape(Number(look.slice(6)) as Form) }; },
  },
  // Its looks at slanting and curved walls have the names of rules/floor-parts.ts.
  floor: { draw: look => (look.startsWith('turned') ? { solid: turnedFloor(look.slice(6)) } : look ? { solid: cutFloor(look) } : { solid: floorShape() }) },
  door: {
    look: s => `${s.open ? 'open' : 'shut'}${formOf(s) || ''}`, opens: true, also: t => [{ look: `beam${formOf(t.state) || ''}` }],
    draw: look => { const form = (Number(look.slice(4)) || 0) as Form, word = look.slice(0, 4); return { solid: slanted(word === 'beam' ? join([doorBeam(form)]) : doorShape(word, false, form), form) }; },
  },
  // Low enough to look over, so it never opens around anyone.
  stone_wall: {
    look: s => `${Math.abs(Math.floor(Number(s.shape))) % STONE_SHAPES}${formOf(s)}`, also: postsOf,
    draw: look => { const post = postAt(look); return { solid: post ? put(pillar(), [post[0], 0, post[1]]) : stoneWall(Number(look[0]), Number(look[1]) as Form) }; },
  },
  stone_gate: { look: s => (s.open ? 'open' : 'shut'), draw: look => ({ solid: yardGate(look === 'open') }) },
  lantern: { draw: logLantern },
} satisfies FeatureView['shapes'];

// ---- the wand ----
const SPARKS = 9, SPARK_MS = 520;

function live(game: Game): Scene {
  const group = new THREE.Group(), made = new Map<string, THREE.BufferGeometry>();
  const shapeOf = (key: string, make: () => THREE.BufferGeometry) => { let s = made.get(key); if (!s) made.set(key, s = make()); return s; };
  // A pale piece where it would stand, a red one where it can't or where it would be taken away, or a faint gray one where it could if there were enough in the bag.
  const paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }), ghost = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), paint);
  const under = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), tile = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-QUARTER).translate(0, 0.03, 0), under);
  // Paler where a treetop hides it.
  const veiled = inkGhost(COLORS.teals[3], {}), behind = new THREE.Mesh(ghost.geometry, veiled);
  ghost.renderOrder = 3; behind.renderOrder = 2; ghost.add(behind); ghost.visible = tile.visible = false;
  const sparks = new Batch(part(put(new THREE.OctahedronGeometry(0.075), [0, 0, 0], [0, 0, 0], [0.8, 1.4, 0.8]), COLORS.gem), true);
  let bursts: { x: number; z: number; gone: boolean; began: number }[] = [], drawn = 0;
  group.add(ghost, tile, sparks.group);

  /** What the ghost would meet, by the same rules as the walls themselves. */
  const besides = (ghost: Thing, but?: Thing): Beside => end => {
    const { x, z } = endsOf(ghost)[end], there = new Set<Thing>();
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) for (const t of game.land.thingsOn(x + dx, z + dz)) if (thingInfo(t.kind).grid === 'edge' && t !== but && t.id !== ghost.id) there.add(t);
    return [ghost, ...there].flatMap(t => { const ways = waysOf(t); return endsOf(t).flatMap((at, i) => (at.x === x && at.z === z ? [{ id: t.id, kind: t.kind, way: ways[i]! }] : [])); });
  };
  return {
    group,
    welcome() { bursts = []; },
    news(news) { const { x, z, gone } = news as { x: number; z: number; gone: boolean }; bursts.push({ x, z, gone, began: performance.now() }); },
    frame(now) {
      const { aim } = wand;
      ghost.visible = aim !== null && !('done' in aim && aim.done);
      tile.visible = ghost.visible && (aim && 'take' in aim ? aim.take.kind : aim?.build) === 'floor';
      if (aim) {
        const taking = 'take' in aim, kind = taking ? aim.take.kind : aim.build, { x, z } = taking ? aim.take : aim.plan;
        const state: ThingState = taking ? aim.take.state : { turn: aim.plan.turn ?? 0, form: aim.plan.form ?? 0 }, form = formOf(state);
        const posts = kind === 'wall' ? postsOf(taking ? aim.take : { id: -1, kind, x, z, state }, besides(taking ? aim.take : { id: -1, kind, x, z, state }, taking ? undefined : aim.plan.instead)).map(p => p.look) : [];
        behind.geometry = ghost.geometry = shapeOf(`${kind}/${form}/${posts.join()}/${state.open ?? ''}`, () => (kind === 'stone_wall' ? stoneWall(0, form) : kind === 'stone_gate' ? yardGate(state.open === true) : kind === 'wall' ? join([wallShape(form), ...posts.flatMap(p => postShape(postAt(p)!))]) : kind === 'door' ? slanted(doorShape(state.open ? 'open' : 'shut', true, form), form) : form ? turnedFloor() : floorShape()));
        ghost.position.set(x, 0.01, z); ghost.rotation.y = Number(state.turn ?? 0) * QUARTER;
        ghost.scale.setScalar(taking || aim.plan.instead ? 1.03 : 1);
        tile.position.set(x, 0, z); tile.rotation.y = form ? QUARTER / 2 : 0; tile.scale.setScalar(form ? Math.SQRT2 : 1);
        const poor = !taking && aim.why === null && aim.lacks !== null, color = poor ? COLORS.stones[3] : taking || !aim.allowed ? COLORS.refused : COLORS.teals[3];
        paint.color.set(color); under.color.set(color); (veiled.uniforms.uColor!.value as THREE.Color).set(color);
        paint.opacity = (poor ? 0.42 : 0.62) + Math.sin(now / 260) * 0.08;
      }
      // Gem sparks fly up and out from a new piece, and gather where one was taken away.
      bursts = bursts.filter(b => now - b.began < SPARK_MS);
      if (!bursts.length && !drawn) return;
      const places = bursts.flatMap(({ x, z, gone, began }) => Array.from({ length: SPARKS }, (_, i) => {
        const t = Math.max(0, (now - began) / SPARK_MS), a = i * 2.4 + x * 3, out = 0.4 + 0.45 * (gone ? 1 - t : t), up = 0.15 + (i % 3) * 0.35 + (gone ? 0.9 * (1 - t) : 1.1 * t * (1.4 - t * 0.7));
        return new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * out, up, z + Math.sin(a) * out), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + t * 4), new THREE.Vector3().setScalar(Math.max(0.01, Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (0.8 + (i % 3) * 0.25))));
      }));
      sparks.place(places); drawn = places.length;
    },
  };
}

export const building = { shapes, live } satisfies FeatureView;
