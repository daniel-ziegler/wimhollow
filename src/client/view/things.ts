import * as THREE from 'three';
import type { Thing, ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import { Batch } from './ink';
import { COLORS } from './palette';

type Look = { [layer in 'solid' | 'glow']?: Batch };

/** Draws everything in rules/things.ts, using the shapes in features/. */
export class ThingsView {
  readonly group = new THREE.Group();
  /** Set this when a thing is added, changed or removed. */
  stale = true;
  /** By kind and look. */
  private readonly looks = new Map<string, Look>();
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COLORS.golds[3], transparent: true, opacity: 0.9, depthWrite: false }));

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
    for (const key of new Set([...this.looks.keys(), ...lists.keys()])) this.place(key, lists.get(key) ?? []);
  }

  private place(key: string, list: Thing[]) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), shapes = THING_SHAPES[key.slice(0, cut) as ThingKind].draw(key.slice(cut + 1));
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow')).group);
      }
    }
    const places = list.map(t => new THREE.Matrix4().makeRotationY(Number(t.state.turn ?? 0) * Math.PI / 2).setPosition(t.x, 0, t.z));
    look.solid?.place(places); look.glow?.place(places);
  }

  /** Marks what the Use button would use. */
  point(thing: Thing | null) {
    this.ring.visible = thing !== null;
    if (thing) this.ring.position.set(thing.x, 0.05, thing.z);
  }
}
