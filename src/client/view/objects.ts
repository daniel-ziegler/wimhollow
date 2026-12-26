import * as THREE from 'three';
import type { ObjectKind, PlacedObject } from '../../rules/objects';
import { Batch } from './ink';
import { COLORS } from './palette';
import { LAMPLIGHT, type Lamp } from './sky';
import { crate, flowerBox, handLantern } from './furniture';
import { put } from './shapes';

/** Turned to the camera, which always looks from the same side, and small enough to carry. */
const lantern = handLantern(true);
for (const shape of [lantern.solid, lantern.glow!]) put(shape, [0, 0, 0], [0, 0.733, 0], 0.8);

/** One model per kind of thing, standing at 0,0. TypeScript complains if a new kind has none. */
const MODELS: Record<ObjectKind, () => THREE.BufferGeometry> = {
  lantern: () => lantern.solid,
  flowers: flowerBox,
  crate,
};
const LIT = 5; // how many lanterns light up their surroundings at once: each one costs time on every pixel

export class ObjectsView {
  readonly group = new THREE.Group();
  private readonly shapes = new Map<ObjectKind, THREE.BufferGeometry>();
  private readonly batches = new Map<ObjectKind, Batch>();
  private readonly flames = new Batch(lantern.glow!, true);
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
    this.lamps = this.lanterns.map(l => ({ x: l.x + 0.5, y: 0.5, z: l.z + 0.5, wide: 4, color: LAMPLIGHT.gold }));
  }

  /** Moves the few real lights to the lanterns nearest to you. */
  light(x: number, z: number, seconds: number) {
    const near = this.lanterns.map(l => ({ l, d: (l.x + 0.5 - x) ** 2 + (l.z + 0.5 - z) ** 2 })).sort((a, b) => a.d - b.d);
    this.lights.forEach((light, i) => {
      const l = near[i]?.l;
      light.intensity = l ? 5 + Math.sin(seconds * 7 + l.id * 2.4) * 0.4 : 0;
      if (l) light.position.set(l.x + 0.5, 0.6, l.z + 0.5);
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
