import * as THREE from 'three';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import type { Beside } from './features/scene';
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
    const lists = new Map<string, THREE.Matrix4[]>(), all = [...things], tile = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`;
    const walls = new Set(all.filter(t => thingInfo(t.kind).grid === 'wall').map(t => tile(t.x, t.z)));
    for (const { kind, x, z, state } of all) {
      const beside: Beside = (dx, dz) => walls.has(tile(x + dx, z + dz)), { look, turn } = THING_SHAPES[kind], word = look ? look(state, beside) : '';
      if (word === null) continue;
      const key = `${kind}/${word}`, list = lists.get(key), turns = turn ? turn(state, beside) : Number(state.turn ?? 0);
      const place = new THREE.Matrix4().makeRotationY(turns * Math.PI / 2).setPosition(x, 0, z);
      if (list) list.push(place); else lists.set(key, [place]);
    }
    for (const key of new Set([...this.looks.keys(), ...lists.keys()])) this.place(key, lists.get(key) ?? []);
  }

  private place(key: string, places: THREE.Matrix4[]) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), shapes = THING_SHAPES[key.slice(0, cut) as ThingKind].draw(key.slice(cut + 1));
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow')).group);
      }
    }
    look.solid?.place(places); look.glow?.place(places);
  }

  /** Marks what the Use button would use. */
  point(thing: Thing | null) {
    this.ring.visible = thing !== null;
    if (thing) this.ring.position.set(thing.x, 0.05, thing.z);
  }
}
