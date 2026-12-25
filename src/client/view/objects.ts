import * as THREE from 'three';
import type { ObjectKind, PlacedObject } from '../../rules/objects';
import { Batch } from './ink';
import { COLORS } from './palette';
import { LAMPLIGHT, type Lamp } from './sky';
import { bare, block, join, leaf, part, put } from './shapes';

/** One model per kind of thing, standing at 0,0. TypeScript complains if a new kind has none. */
const MODELS: Record<ObjectKind, () => THREE.BufferGeometry> = {
  lantern: () => join([
    part(new THREE.CylinderGeometry(0.17, 0.22, 0.1, 10), COLORS.iron, 0, 0.05),
    part(new THREE.CylinderGeometry(0.04, 0.055, 1, 10), COLORS.iron, 0, 0.55),
    part(new THREE.CylinderGeometry(0.19, 0.12, 0.07, 10), COLORS.iron, 0, 1.05),
    part(new THREE.ConeGeometry(0.25, 0.2, 10), COLORS.iron, 0, 1.47), part(new THREE.SphereGeometry(0.045, 10, 8), COLORS.golds[1], 0, 1.59),
  ]),
  flowers: () => join([
    ...[[0, 0.3], [0, -0.3]].map(([x, z]) => part(block(0.72, 0.3, 0.1), COLORS.woods[2], x, 0.16, z)), ...[-0.31, 0.31].map(x => part(block(0.1, 0.3, 0.56), COLORS.woods[2], x, 0.16)),
    bare(part(new THREE.BoxGeometry(0.56, 0.06, 0.54), COLORS.woods[0], 0, 0.24)),
    ...([[-0.17, -0.16], [0.17, -0.14], [0, 0.02], [-0.18, 0.17], [0.16, 0.18]] as const).flatMap(([x, z], i) => [
      ...[0, 1, 2].map(j => part(put(leaf(0.24, 0.13), [x, 0.26, z], [0.7, j * 2.1 + i, 0]), COLORS.leaves[1 + (j % 2)]!)),
      ...[0, 1, 2, 3, 4].map(j => part(put(new THREE.SphereGeometry(1, 8, 6), [x + Math.sin(j * 1.257 + i) * 0.065, 0.52, z + Math.cos(j * 1.257 + i) * 0.065], [0, j * 1.257 + i, 0], [0.05, 0.03, 0.07]), COLORS.petals[i % 4]!)),
      bare(part(new THREE.SphereGeometry(0.035, 8, 6), COLORS.golds[1], x, 0.545, z))]),
  ]),
  crate: () => join([
    ...[-0.21, 0, 0.21].flatMap((y, i) => [part(block(0.66, 0.19, 0.66), COLORS.woods[i === 1 ? 2 : 3], 0, 0.33 + y)]),
    ...[-0.33, 0.33].flatMap(x => [-0.33, 0.33].map(z => part(block(0.11, 0.7, 0.11), COLORS.woods[1], x, 0.35, z))),
    ...[-0.3, 0.3].map(z => part(block(0.78, 0.08, 0.12), COLORS.woods[1], 0, 0.68, z)), ...[-0.12, 0.12].map(z => part(block(0.7, 0.06, 0.2), COLORS.woods[2], 0, 0.67, z)),
  ]),
};
const LIT = 5; // how many lanterns light up their surroundings at once: each one costs time on every pixel

export class ObjectsView {
  readonly group = new THREE.Group();
  private readonly shapes = new Map<ObjectKind, THREE.BufferGeometry>();
  private readonly batches = new Map<ObjectKind, Batch>();
  private readonly flames = new Batch(part(new THREE.IcosahedronGeometry(0.15, 1).scale(0.9, 1.15, 0.9), COLORS.golds[2], 0, 1.23), true);
  private readonly lights: THREE.PointLight[] = [];
  private lanterns: PlacedObject[] = [];
  lamps: Lamp[] = [];
  private readonly ghost: THREE.Mesh;
  private readonly tile: THREE.Mesh;
  private readonly ghostPaint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });

  constructor() {
    for (const kind of Object.keys(MODELS) as ObjectKind[]) {
      const shape = MODELS[kind](), batch = new Batch(shape);
      this.shapes.set(kind, shape); this.batches.set(kind, batch); this.group.add(batch.group);
    }
    this.group.add(this.flames.group);
    for (let i = 0; i < LIT; i++) {
      const light = new THREE.PointLight(COLORS.glow, 0, 5, 1.4);
      this.lights.push(light); this.group.add(light);
    }
    this.ghost = new THREE.Mesh(this.shapes.get('crate'), this.ghostPaint);
    this.tile = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2).translate(0, 0.03, 0), this.ghostPaint);
    this.ghost.visible = this.tile.visible = false;
    this.group.add(this.ghost, this.tile);
  }

  /** Redraws everything placed. Call when something is added or removed. */
  update(objects: Iterable<PlacedObject>) {
    const byKind = Map.groupBy(objects, o => o.kind), places = (list: PlacedObject[]) => list.map(o => new THREE.Matrix4().makeTranslation(o.x + 0.5, 0, o.z + 0.5));
    for (const [kind, batch] of this.batches) batch.place(places(byKind.get(kind) ?? []));
    this.lanterns = byKind.get('lantern') ?? [];
    this.flames.place(places(this.lanterns));
    this.lamps = this.lanterns.map(l => ({ x: l.x + 0.5, y: 1.1, z: l.z + 0.5, wide: 4, color: LAMPLIGHT.gold }));
  }

  /** Moves the few real lights to the lanterns nearest to you. */
  light(x: number, z: number, seconds: number) {
    const near = this.lanterns.map(l => ({ l, d: (l.x + 0.5 - x) ** 2 + (l.z + 0.5 - z) ** 2 })).sort((a, b) => a.d - b.d);
    this.lights.forEach((light, i) => {
      const l = near[i]?.l;
      light.intensity = l ? 5 + Math.sin(seconds * 7 + l.id * 2.4) * 0.4 : 0;
      if (l) light.position.set(l.x + 0.5, 1.2, l.z + 0.5);
    });
  }

  /** Shows what a tool would do on a tile, or nothing. */
  preview(at: { kind: ObjectKind | null; x: number; z: number; allowed: boolean } | null) {
    this.tile.visible = at !== null;
    this.ghost.visible = at?.kind != null;
    if (!at) return;
    if (at.kind) this.ghost.geometry = this.shapes.get(at.kind)!;
    this.ghost.position.set(at.x + 0.5, 0, at.z + 0.5);
    this.tile.position.copy(this.ghost.position);
    this.ghostPaint.color.set(at.allowed ? COLORS.allowed : COLORS.refused);
  }
}
