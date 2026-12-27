// Floors on the tiles, walls and doors on the lines between them, and what the wand would do.
import * as THREE from 'three';
import { pieceAt } from '../../../rules/spots';
import { STONE_SHAPES } from '../../../rules/features/building';
import type { ThingKind, ThingState } from '../../../rules/things';
import { wand } from '../../building';
import type { Game } from '../../game';
import { Batch, inkGhost } from '../ink';
import { COLORS } from '../palette';
import { lanternPost, pillar, stoneWall, yardGate } from '../yard';
import { bare, block, join, part, put } from '../shapes';
import type { Beside, FeatureView, Scene } from './scene';

const { woods, stones, teals, golds, iron } = COLORS;
const QUARTER = Math.PI / 2, TALL = 1.34;

// ---- how walls meet ----
/** The four ways out of a corner, along the ground. */
const WAYS = [[0.5, 0], [0, -0.5], [-0.5, 0], [0, 0.5]] as const;
/** Where one end of a wall is from its middle, turned as the shape is. */
const endOf = (state: ThingState, end: -1 | 1): [number, number] => Number(state.turn) % 2 ? [0, -end / 2] : [end / 2, 0];
/**
 * Whether a wall draws the post at one of its ends, -1 or 1. Walls that go straight on need none,
 * and where several meet only the first of them draws it.
 */
export function hasPost(state: ThingState, beside: Beside, end: -1 | 1, own: ThingKind = 'wall'): boolean {
  const [x, z] = endOf(state, end);
  const there = WAYS.map(([dx, dz]) => { const at: [number, number] = [x + dx, z + dz]; return at[0] || at[1] ? beside(...at) : own; });
  const met = there.filter(Boolean).length, straight = met === 2 && Boolean(there[0]) === Boolean(there[2]);
  const mine = WAYS.findIndex(([dx, dz]) => x + dx === 0 && z + dz === 0);
  return !straight && there.indexOf(own) === mine;
}
/** Which of the two posts to draw: '', 'l', 'r' or 'lr'. */
const postsOf = (state: ThingState, beside: Beside) => (hasPost(state, beside, -1) ? 'l' : '') + (hasPost(state, beside, 1) ? 'r' : '');

// ---- shapes ----
const postShape = (posts: string) => (['l', 'r'] as const).filter(end => posts.includes(end)).flatMap(end => {
  const x = end === 'l' ? -0.5 : 0.5;
  return [part(block(0.22, TALL + 0.08, 0.22), woods[1], x, TALL / 2 + 0.04), part(block(0.29, 0.09, 0.29), woods[0], x, TALL + 0.08)];
});
/** Rough stones below, as under the cottage, then boards, with a beam on top. */
const wallShape = (posts: string) => join([
  ...[[-0.35, 0.3, 2], [-0.03, 0.34, 3], [0.32, 0.36, 1]].map(([x, wide, i]) => part(block(wide!, 0.19, 0.2), stones[i!]!, x, 0.095)),
  ...[[-0.41, 0.18, 1], [-0.12, 0.4, 2], [0.29, 0.42, 3]].map(([x, wide, i]) => part(block(wide!, 0.18, 0.2), stones[i!]!, x, 0.28)),
  ...[-0.375, -0.125, 0.125, 0.375].map((x, i) => part(block(0.25, 0.92, 0.12, 0.015), woods[i % 2 ? 2 : 3], x, 0.82)),
  part(block(1, 0.09, 0.17), woods[0], 0, 0.41), part(block(1, 0.12, 0.22), woods[0], 0, TALL - 0.06),
  ...postShape(posts),
]);
const doorBeam = () => part(block(1.02, 0.14, 0.28), woods[0], 0, 1.5);
const doorShape = (look: string, beam = true) => {
  // Moved to its hinge before it turns, so that its ink lines turn with it.
  const on = look === 'open', leaf = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) =>
    on ? part(shape.translate(x + 0.38, y, z), color, -0.38, 0, 0.05, -QUARTER) : part(shape, color, x, y, z);
  return join([
    ...[-0.44, 0.44].map(x => part(block(0.13, 1.5, 0.24), woods[1], x, 0.75)), ...(beam ? [doorBeam()] : []), part(block(0.76, 0.06, 0.24), stones[2], 0, 0.03),
    ...[-0.25, 0, 0.25].map((x, i) => leaf(block(0.245, 1.34, 0.08, 0.015), teals[i === 1 ? 2 : 1], x, 0.75)), ...[0.36, 1.12].map(y => leaf(block(0.72, 0.09, 0.12, 0.015), iron, 0, y)),
    ...[-0.07, 0.07].map(z => leaf(new THREE.SphereGeometry(0.045, 10, 8), golds[1], 0.27, 0.74, z)),
  ]);
};
const floorShape = () => join([-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => [
  part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.58 : 0.4), woods[i % 2 ? 2 : 3], x, 0.025, i % 2 ? -0.205 : -0.295), part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.4 : 0.58), woods[i % 2 ? 3 : 2], x, 0.025, i % 2 ? 0.295 : 0.205),
  ...[-0.45, 0.45].map(z => bare(part(new THREE.CylinderGeometry(0.016, 0.016, 0.056, 6), woods[0], x, 0.026, z)))]));

/** How much of a wall still shows once it has slid down: enough to see where it is. */
const STUB = 0.34;
const shapes = {
  // Each post is drawn by itself, because it stays up beside a wall that does.
  wall: {
    look: () => 'boards', sinks: () => TALL - STUB,
    also: (s, beside) => ([-1, 1] as const).filter(end => hasPost(s, beside, end)).map(end => ({ look: end < 0 ? 'l' : 'r', corner: endOf(s, end) })),
    draw: look => ({ solid: look === 'boards' ? wallShape('') : join(postShape(look)) }),
  },
  floor: { draw: () => ({ solid: floorShape() }) },
  // Its beam goes all the way down, so that it doesn't lie across the doorway like a wall.
  door: { look: s => (s.open ? 'open' : 'shut'), sinks: look => (look === 'beam' ? 1.7 : 1.5 - STUB), also: () => [{ look: 'beam' }], draw: look => ({ solid: look === 'beam' ? join([doorBeam()]) : doorShape(look, false) }) },
  // Low enough to look over, so it never slides down.
  stone_wall: {
    look: s => String(Math.abs(Math.floor(Number(s.shape))) % STONE_SHAPES),
    also: (s, beside) => ([-1, 1] as const).filter(end => hasPost(s, beside, end, 'stone_wall')).map(end => ({ look: end < 0 ? 'l' : 'r' })),
    draw: look => ({ solid: look === 'l' || look === 'r' ? put(pillar(), [look === 'l' ? -0.5 : 0.5, 0, 0]) : stoneWall(Number(look)) }),
  },
  stone_gate: { look: s => (s.open ? 'open' : 'shut'), draw: look => ({ solid: yardGate(look === 'open') }) },
  lantern: { draw: lanternPost },
} satisfies FeatureView['shapes'];

// ---- the wand ----
const SPARKS = 9, SPARK_MS = 520;

function live(game: Game): Scene {
  const group = new THREE.Group(), made = new Map<string, THREE.BufferGeometry>();
  const shapeOf = (key: string, make: () => THREE.BufferGeometry) => { let s = made.get(key); if (!s) made.set(key, s = make()); return s; };
  // A pale piece where it would stand, or a red one where it can't or where it would be taken away.
  const paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }), ghost = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), paint);
  const under = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), tile = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-QUARTER).translate(0, 0.03, 0), under);
  // Paler where a treetop hides it.
  const veiled = inkGhost(COLORS.teals[3], {}), behind = new THREE.Mesh(ghost.geometry, veiled);
  ghost.renderOrder = 3; behind.renderOrder = 2; ghost.add(behind); ghost.visible = tile.visible = false;
  const sparks = new Batch(part(put(new THREE.OctahedronGeometry(0.075), [0, 0, 0], [0, 0, 0], [0.8, 1.4, 0.8]), COLORS.gem), true);
  let bursts: { x: number; z: number; gone: boolean; began: number }[] = [], drawn = 0;
  group.add(ghost, tile, sparks.group);

  /** What the ghost would meet, by the same rules as the walls themselves. */
  const besides = (x: number, z: number): Beside => (dx, dz) => pieceAt(game.land, 'edge', { x: x + dx, z: z + dz })?.kind;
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
        const state: ThingState = taking ? aim.take.state : { turn: aim.plan.turn ?? 0 }, look = kind === 'wall' ? postsOf(state, besides(x, z)) : state.open ? 'open' : 'shut';
        behind.geometry = ghost.geometry = shapeOf(`${kind}/${look}`, () => (kind === 'stone_wall' ? stoneWall(0) : kind === 'stone_gate' ? yardGate(look === 'open') : kind === 'wall' ? wallShape(look) : kind === 'door' ? doorShape(look) : floorShape()));
        ghost.position.set(x, 0.01, z); ghost.rotation.y = Number(state.turn ?? 0) * QUARTER;
        ghost.scale.setScalar(taking || aim.plan.instead ? 1.03 : 1);
        tile.position.set(x, 0, z);
        const color = taking || !aim.allowed ? COLORS.refused : COLORS.teals[3];
        paint.color.set(color); under.color.set(color); (veiled.uniforms.uColor!.value as THREE.Color).set(color);
        paint.opacity = 0.62 + Math.sin(now / 260) * 0.08;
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
