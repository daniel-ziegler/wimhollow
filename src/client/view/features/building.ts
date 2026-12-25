// Walls, floors and doors, one tile each, and what the wand would do. Walls join up with the walls and doors next to them.
import * as THREE from 'three';
import type { Thing, ThingState } from '../../../rules/things';
import { wand } from '../../building';
import type { Game } from '../../game';
import { Batch, inkGhost } from '../ink';
import { lantern } from '../items';
import { COLORS } from '../palette';
import { bare, block, join, part, put } from '../shapes';
import type { Beside, FeatureView, Scene } from './scene';

const { woods, stones, teals, golds, iron } = COLORS;
const QUARTER = Math.PI / 2, TALL = 1.34;

// ---- how walls join ----
/** The four sides, each a quarter turn on from the one before. */
const SIDES = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const;
/** The sides where each kind of wall meets another, before it is turned. */
const JOINTS = { through: [0, 2], end: [0], corner: [0, 3], tee: [0, 2, 3], cross: [0, 1, 2, 3] } as const;
/** Which wall fits its neighbors, and how it is turned. */
function wallFor(state: ThingState, beside: Beside): { look: keyof typeof JOINTS | 'alone'; turn: number } {
  const sides = SIDES.map(([x, z]) => beside(x, z)), count = sides.filter(Boolean).length;
  for (const [look, joints] of Object.entries(JOINTS) as [keyof typeof JOINTS, readonly number[]][])
    if (joints.length === count) for (let turn = 0; turn < 4; turn++) if (joints.every(j => sides[(j + turn) % 4])) return { look, turn };
  return { look: 'alone', turn: Number(state.turn ?? 0) };
}
/** A door stands in line with its neighbors. */
function doorTurn(state: ThingState, beside: Beside) {
  const along = Number(beside(1, 0)) + Number(beside(-1, 0)), across = Number(beside(0, 1)) + Number(beside(0, -1));
  return along === across ? Number(state.turn ?? 0) : along > across ? 0 : 1;
}

// ---- shapes ----
/** Half a wall, from the middle of the tile to one side of it: rough stones below, as under the cottage, then boards. */
const arm = (side: number, open: boolean) => {
  const at = (shape: THREE.BufferGeometry, color: number, x: number, y: number) => part(shape.translate(x, y, 0), color, 0, 0, 0, side * QUARTER);
  const s = (i: number) => stones[1 + ((i + side) % 3)]!;
  return [
    at(block(0.3, 0.19, 0.24), s(0), 0.15, 0.095), at(block(0.2, 0.19, 0.24), s(1), 0.4, 0.095), at(block(0.18, 0.18, 0.24), s(2), 0.09, 0.28), at(block(0.32, 0.18, 0.24), s(3), 0.34, 0.28),
    at(block(0.25, 0.92, 0.13, 0.015), woods[2], 0.125, 0.82), at(block(0.25, 0.92, 0.13, 0.015), woods[side % 2 ? 2 : 3], 0.375, 0.82),
    at(block(0.5, 0.09, 0.19), woods[0], 0.25, 0.41), at(block(0.5, 0.12, 0.25), woods[0], 0.25, TALL - 0.06),
    ...(open ? [at(block(0.13, TALL + 0.06, 0.28), woods[1], 0.435, TALL / 2 + 0.03)] : []),
  ];
};
const post = () => [part(block(0.24, TALL + 0.08, 0.24), woods[1], 0, TALL / 2 + 0.04), part(block(0.32, 0.09, 0.32), woods[0], 0, TALL + 0.08)];
const wallShape = (look: string) => {
  if (look === 'alone' || look === 'end' || look === 'through') return join([...arm(0, look === 'alone'), ...arm(2, look !== 'through')]);
  return join([...JOINTS[look as 'corner' | 'tee' | 'cross'].flatMap(side => arm(side, false)), ...post()]);
};
const doorShape = (look: string) => {
  // Moved to its hinge before it turns, so that its ink lines turn with it.
  const on = look === 'open', leaf = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) =>
    on ? part(shape.translate(x + 0.38, y, z), color, -0.38, 0, 0.05, -QUARTER) : part(shape, color, x, y, z);
  return join([
    ...[-0.44, 0.44].map(x => part(block(0.13, 1.5, 0.28), woods[1], x, 0.75)), part(block(1.02, 0.14, 0.32), woods[0], 0, 1.5), part(block(0.76, 0.06, 0.28), stones[2], 0, 0.03),
    ...[-0.25, 0, 0.25].map((x, i) => leaf(block(0.245, 1.34, 0.08, 0.015), teals[i === 1 ? 2 : 1], x, 0.75)), ...[0.36, 1.12].map(y => leaf(block(0.72, 0.09, 0.12, 0.015), iron, 0, y)),
    ...[-0.07, 0.07].map(z => leaf(new THREE.SphereGeometry(0.045, 10, 8), golds[1], 0.27, 0.74, z)),
  ]);
};
const floorShape = () => join([-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => [
  part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.58 : 0.4), woods[i % 2 ? 2 : 3], x, 0.025, i % 2 ? -0.205 : -0.295), part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.4 : 0.58), woods[i % 2 ? 3 : 2], x, 0.025, i % 2 ? 0.295 : 0.205),
  ...[-0.45, 0.45].map(z => bare(part(new THREE.CylinderGeometry(0.016, 0.016, 0.056, 6), woods[0], x, 0.026, z)))]));

const shapes = {
  ember_lantern: { look: s => (s.lit ? 'lit' : 'out'), draw: look => lantern(look === 'lit', 1.7) },
  wall: { look: (s, beside) => wallFor(s, beside).look, turn: (s, beside) => wallFor(s, beside).turn, draw: look => ({ solid: wallShape(look) }) },
  floor: { draw: () => ({ solid: floorShape() }) },
  door: { look: s => (s.open ? 'open' : 'shut'), turn: doorTurn, draw: look => ({ solid: doorShape(look) }) },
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

  const besides = (x: number, z: number): Beside => (dx, dz) => game.land.thingsOn(Math.floor(x + dx), Math.floor(z + dz)).some((t: Thing) => t.kind === 'wall' || t.kind === 'door');
  return {
    group,
    welcome() { bursts = []; },
    news(news) { const { x, z, gone } = news as { x: number; z: number; gone: boolean }; bursts.push({ x, z, gone, began: performance.now() }); },
    frame(now) {
      const { aim } = wand;
      ghost.visible = tile.visible = aim !== null;
      if (aim) {
        const taking = 'take' in aim, kind = taking ? aim.take.kind : aim.build, { x, z } = taking ? aim.take : aim.plan, state = taking ? aim.take.state : { turn: wand.turn }, beside = besides(x, z);
        const { look, turn } = kind === 'wall' ? wallFor(state, beside) : { look: kind === 'door' && state.open ? 'open' : 'shut', turn: kind === 'door' ? doorTurn(state, beside) : 0 };
        behind.geometry = ghost.geometry = shapeOf(`${kind}/${look}`, () => (kind === 'wall' ? wallShape(look) : kind === 'door' ? doorShape(look) : floorShape()));
        ghost.position.set(x, 0.01, z); ghost.rotation.y = turn * QUARTER;
        ghost.scale.setScalar(taking || ('plan' in aim && aim.plan.instead) ? 1.03 : 1);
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
