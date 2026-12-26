import * as THREE from 'three';
import { cropOf, isRipe, wildCrop, type CropId } from '../../rules/crops';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import type { Beside } from './features/scene';
import { Batch } from './ink';
import { heightAt } from './mountain/ground';
import { LAMPLIGHT, type Lamp } from './sky';
import { beside, CAIRNS } from '../../rules/features/cairns';
import { wimIn } from '../../rules/features/wim';
import { shrineLight } from './features/levels';
import { WIM_LIGHT } from './features/wim';

/** What shines around a thing when it is dark, if anything does. */
function lampOf(thing: Thing): Lamp[] {
  const { kind, x, z, state } = thing;
  const lamp = (y: number, wide: number, color: keyof typeof LAMPLIGHT) => [{ x, y, z, wide, color: LAMPLIGHT[color] }];
  if (kind === 'workbench') return lamp(1.1, 2.8, 'gold');
  // The tablet's gem.
  if (kind === 'ruin') return lamp(1.6, 2.6, 'mint');
  // Both grow brighter while Wim comes out.
  if (kind === 'wim_lantern') { const at = wimIn([thing]); return at ? [{ x, y: 0.6, z, wide: 3, color: WIM_LIGHT.lantern }, { ...at, y: 1, wide: 2.6, color: WIM_LIGHT.wim }] : []; }
  // The cairn puzzle is told apart by color, so a pale light that changes none of them lies on its piles and its slates.
  if (kind === 'cairns') return [0.3, -CAIRNS.back].flatMap(down => [-1.5, 1.5].map(across => ({ ...beside({ x, z }, across, down), y: 1, wide: 2.7, color: LAMPLIGHT.pale })));
  // Dark for whoever has used it.
  if (kind === 'shrine') return [{ x, y: 0.9 + heightAt(x, z), z, wide: 3, color: shrineLight(thing.id) }];
  if (kind === 'landmark') return state.look === 'fire' ? lamp(0.7, 4.6, 'gold') : state.look === 'bellflower' ? lamp(1.1, 1.8, 'pale') : [];
  if (kind === 'test_lamp') return state.lit ? lamp(0.6, 3.4, 'gold') : [];
  // What shines by itself lights the ground around it once it is ripe.
  const crop = wildCrop(thing) ?? (isRipe(thing) ? cropOf(thing) : null), color = crop && ({ gem: 'pink', moonmorel: 'pale', cloudberry: 'gold' } as Partial<Record<CropId, keyof typeof LAMPLIGHT>>)[crop];
  if (color && !state.gone) return lamp(0.6 + heightAt(x, z), 1.7, color);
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

  frame(things: Iterable<Thing>) {
    if (!this.stale) return;
    this.stale = false;
    const lists = new Map<string, { places: THREE.Matrix4[]; ids: number[] }>(), all = [...things], spot = (x: number, z: number) => `${x},${z}`;
    this.lamps = all.flatMap(lampOf);
    const edges = new Map(all.filter(t => thingInfo(t.kind).grid === 'edge').map(t => [spot(t.x, t.z), t.kind]));
    for (const { id, kind, x, z, state } of all) {
      const beside: Beside = (dx, dz) => edges.get(spot(x + dx, z + dz)), { look } = THING_SHAPES[kind], word = look ? look(state, beside) : '';
      if (word === null) continue;
      const key = `${kind}/${word}`, list = lists.get(key);
      const place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2).setPosition(x, heightAt(x, z), z);
      if (list) { list.places.push(place); list.ids.push(id); } else lists.set(key, { places: [place], ids: [id] });
    }
    for (const key of new Set([...this.looks.keys(), ...lists.keys()])) this.place(key, lists.get(key));
  }

  private place(key: string, { places, ids }: { places: THREE.Matrix4[]; ids: number[] } = { places: [], ids: [] }) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), shapes = THING_SHAPES[key.slice(0, cut) as ThingKind].draw(key.slice(cut + 1));
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow')).group);
      }
    }
    look.solid?.place(places, ids); look.glow?.place(places, ids);
  }
}
