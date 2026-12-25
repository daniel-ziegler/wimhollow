import * as THREE from 'three';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import type { Beside } from './features/scene';
import { Batch } from './ink';
import { COLORS } from './palette';
import { LAMPLIGHT, type Lamp } from './sky';
import { beside, CAIRNS } from '../../rules/features/cairns';

/** What shines around a thing when it is dark, if anything does. */
function lampOf({ kind, x, z, state }: Thing): Lamp[] {
  const lamp = (y: number, wide: number, color: keyof typeof LAMPLIGHT) => [{ x, y, z, wide, color: LAMPLIGHT[color] }];
  if (kind === 'workbench') return lamp(1.1, 2.8, 'gold');
  if (kind === 'ruin') return lamp(1.6, 2.6, 'mint');
  // The cairn puzzle is told apart by color, so a pale light that changes none of them lies on its piles and its slates.
  if (kind === 'cairns') return [0.3, -CAIRNS.back].flatMap(down => [-1.5, 1.5].map(across => ({ ...beside({ x, z }, across, down), y: 1, wide: 2.7, color: LAMPLIGHT.pale })));
  if (kind === 'test_lamp') return state.lit ? lamp(1.1, 3.4, 'gold') : [];
  if (kind === 'gem_plant') return Number(state.stage) >= 3 ? lamp(0.5, 1.7, 'pink') : [];
  return (kind === 'pickup' || kind === 'loot') && state.item === 'glowcap' && !state.gone ? lamp(0.3, 1.2, 'mint') : [];
}

type Look = { [layer in 'solid' | 'glow']?: Batch };

/** Draws everything in rules/things.ts, using the shapes in features/. */
export class ThingsView {
  readonly group = new THREE.Group();
  /** Set this when a thing is added, changed or removed. */
  stale = true;
  lamps: Lamp[] = [];
  /** By kind and look. */
  private readonly looks = new Map<string, Look>();
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COLORS.golds[3], transparent: true, opacity: 0.9, depthWrite: false }));

  constructor() { this.ring.visible = false; this.group.add(this.ring); }

  frame(things: Iterable<Thing>, seconds: number) {
    this.ring.scale.setScalar(1 + Math.sin(seconds * 5) * 0.05);
    if (!this.stale) return;
    this.stale = false;
    const lists = new Map<string, THREE.Matrix4[]>(), all = [...things], spot = (x: number, z: number) => `${x},${z}`;
    this.lamps = all.flatMap(lampOf);
    const edges = new Map(all.filter(t => thingInfo(t.kind).grid === 'edge').map(t => [spot(t.x, t.z), t.kind]));
    for (const { kind, x, z, state } of all) {
      const beside: Beside = (dx, dz) => edges.get(spot(x + dx, z + dz)), { look } = THING_SHAPES[kind], word = look ? look(state, beside) : '';
      if (word === null) continue;
      const key = `${kind}/${word}`, list = lists.get(key);
      const place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2).setPosition(x, 0, z);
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
