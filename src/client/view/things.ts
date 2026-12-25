import * as THREE from 'three';
import type { Thing, ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import { COLORS } from './palette';
import { painted } from './shapes';

type Batch = { [layer in 'solid' | 'glow']?: THREE.InstancedMesh };

/** Draws everything in rules/things.ts, using the shapes in features/. */
export class ThingsView {
  readonly group = new THREE.Group();
  /** Set this when a thing is added, changed or removed. */
  stale = true;
  /** By kind and look. */
  private readonly batches = new Map<string, Batch>();
  private readonly paint = { solid: painted(), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COLORS.allowed, transparent: true, opacity: 0.8, depthWrite: false }));

  constructor() { this.ring.visible = false; this.group.add(this.ring); }

  frame(things: Iterable<Thing>, seconds: number) {
    this.ring.scale.setScalar(1 + Math.sin(seconds * 5) * 0.05);
    if (!this.stale) return;
    this.stale = false;
    const lists = new Map<string, Thing[]>();
    for (const thing of things) {
      const { look } = THING_SHAPES[thing.kind], word = look ? look(thing.state) : '';
      if (word === null) continue;
      const key = `${thing.kind}/${word}`, list = lists.get(key);
      if (list) list.push(thing); else lists.set(key, [thing]);
    }
    for (const key of new Set([...this.batches.keys(), ...lists.keys()])) this.place(key, lists.get(key) ?? []);
  }

  private place(key: string, list: Thing[]) {
    let batch = this.batches.get(key);
    if (!batch) {
      const cut = key.indexOf('/'), shapes = THING_SHAPES[key.slice(0, cut) as ThingKind].draw(key.slice(cut + 1));
      batch = {};
      for (const layer of ['solid', 'glow'] as const) { const shape = shapes[layer]; if (shape) batch[layer] = this.mesh(shape, layer, 16); }
      this.batches.set(key, batch);
    }
    const spot = new THREE.Matrix4();
    for (const layer of ['solid', 'glow'] as const) {
      let mesh = batch[layer];
      if (!mesh) continue;
      if (mesh.instanceMatrix.count < list.length) {
        this.group.remove(mesh); mesh.dispose();
        mesh = batch[layer] = this.mesh(mesh.geometry, layer, list.length * 2);
      }
      list.forEach((t, i) => mesh.setMatrixAt(i, spot.makeRotationY(Number(t.state.turn ?? 0) * Math.PI / 2).setPosition(t.x, 0, t.z)));
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  private mesh(shape: THREE.BufferGeometry, layer: 'solid' | 'glow', room: number) {
    const mesh = new THREE.InstancedMesh(shape, this.paint[layer], room);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = layer === 'solid';
    this.group.add(mesh);
    return mesh;
  }

  /** Marks what the Use button would use. */
  point(thing: Thing | null) {
    this.ring.visible = thing !== null;
    if (thing) this.ring.position.set(thing.x, 0.05, thing.z);
  }
}
