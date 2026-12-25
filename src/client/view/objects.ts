import * as THREE from 'three';
import type { ObjectKind, PlacedObject } from '../../rules/objects';
import { COLORS } from './palette';
import { join, painted, part } from './shapes';

/** One model per kind of thing, standing at 0,0. TypeScript complains if a new kind has none. */
const MODELS: Record<ObjectKind, () => THREE.BufferGeometry> = {
  lantern: () => join([
    part(new THREE.CylinderGeometry(0.16, 0.2, 0.1, 6), COLORS.iron, 0, 0.05),
    part(new THREE.CylinderGeometry(0.04, 0.05, 1, 6), COLORS.iron, 0, 0.55),
    part(new THREE.CylinderGeometry(0.17, 0.13, 0.05, 6), COLORS.iron, 0, 1.05),
    part(new THREE.ConeGeometry(0.22, 0.18, 6), COLORS.iron, 0, 1.45),
  ]),
  flowers: () => join([
    part(new THREE.BoxGeometry(0.64, 0.3, 0.64), COLORS.wood, 0, 0.15),
    part(new THREE.BoxGeometry(0.54, 0.06, 0.54), COLORS.boots, 0, 0.29),
    ...[[-0.15, -0.15], [0.16, -0.12], [0, 0.03], [-0.16, 0.16], [0.14, 0.17]].flatMap(([x, z], i) => [
      part(new THREE.ConeGeometry(0.1, 0.26, 5), COLORS.leaf, x, 0.42, z),
      part(new THREE.IcosahedronGeometry(0.09, 0), COLORS.petals[i % 4]!, x, 0.58, z)]),
  ]),
  crate: () => join([
    part(new THREE.BoxGeometry(0.68, 0.62, 0.68), COLORS.wood, 0, 0.33),
    ...[-0.33, 0.33].flatMap(x => [-0.33, 0.33].map(z => part(new THREE.BoxGeometry(0.12, 0.7, 0.12), COLORS.woodDark, x, 0.35, z))),
    part(new THREE.BoxGeometry(0.76, 0.08, 0.76), COLORS.woodDark, 0, 0.68),
  ]),
};
const LIT = 5; // how many lanterns light up their surroundings at once: each one costs time on every pixel

export class ObjectsView {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<ObjectKind, THREE.InstancedMesh>();
  private readonly shapes = new Map<ObjectKind, THREE.BufferGeometry>();
  private flames: THREE.InstancedMesh;
  private readonly lights: THREE.PointLight[] = [];
  private lanterns: PlacedObject[] = [];
  private readonly ghost: THREE.Mesh;
  private readonly tile: THREE.Mesh;
  private readonly ghostPaint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
  private readonly flameShape = new THREE.IcosahedronGeometry(0.15, 1).translate(0, 1.22, 0);

  constructor() {
    for (const kind of Object.keys(MODELS) as ObjectKind[]) this.shapes.set(kind, MODELS[kind]());
    this.flames = this.grow(null, this.flameShape, new THREE.MeshBasicMaterial({ color: COLORS.glow }), 16);
    for (let i = 0; i < LIT; i++) {
      const light = new THREE.PointLight(COLORS.glow, 0, 5, 1.4);
      this.lights.push(light); this.group.add(light);
    }
    this.ghost = new THREE.Mesh(this.shapes.get('crate'), this.ghostPaint);
    this.tile = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2).translate(0, 0.03, 0), this.ghostPaint);
    this.ghost.visible = this.tile.visible = false;
    this.group.add(this.ghost, this.tile);
  }

  private grow(old: THREE.InstancedMesh | null, shape: THREE.BufferGeometry, material: THREE.Material, size: number) {
    if (old) { this.group.remove(old); old.dispose(); }
    const mesh = new THREE.InstancedMesh(shape, material, size);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Redraws everything placed. Call when something is added or removed. */
  update(objects: Iterable<PlacedObject>) {
    const byKind = Map.groupBy(objects, o => o.kind), spot = new THREE.Matrix4();
    for (const [kind, shape] of this.shapes) {
      const list = byKind.get(kind) ?? [];
      let mesh = this.meshes.get(kind);
      if (!mesh || mesh.instanceMatrix.count < list.length) {
        mesh = this.grow(mesh ?? null, shape, mesh?.material as THREE.Material ?? painted(), Math.max(16, list.length * 2));
        mesh.castShadow = mesh.receiveShadow = true;
        this.meshes.set(kind, mesh);
      }
      fill(mesh, list, spot);
    }
    this.lanterns = byKind.get('lantern') ?? [];
    if (this.flames.instanceMatrix.count < this.lanterns.length)
      this.flames = this.grow(this.flames, this.flameShape, this.flames.material as THREE.Material, this.lanterns.length * 2);
    fill(this.flames, this.lanterns, spot);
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

function fill(mesh: THREE.InstancedMesh, list: PlacedObject[], spot: THREE.Matrix4) {
  list.forEach((o, i) => mesh.setMatrixAt(i, spot.makeTranslation(o.x + 0.5, 0, o.z + 0.5)));
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
}
