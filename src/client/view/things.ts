import { isUp } from '../../rules/cave';
import * as THREE from 'three';
import { cropOf, isRipe, wildCrop, type CropId } from '../../rules/crops';
import type { Spot } from '../../rules/spots';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import { Cuts } from '../../rules/enclosed';
import { floorParts, partName } from '../../rules/floor-parts';
import { endsOf, formOf, waysOf } from '../../rules/wall-forms';
import type { WallEnd } from './features/scene';
import { Batch } from './ink';
import { hides, roomAt } from './inside';
import { heightAt } from './mountain/ground';
import type { Rattle } from './rattle';
import { FADE, LAMPLIGHT, type Lamp } from './sky';
import { LAMPLIGHT_REACH } from '../../rules/spirit-lamp';
import { beside, CAIRNS } from '../../rules/features/cairns';
import { SHINES } from '../../rules/homes';
import { shrineLight } from './features/levels';

/** What shines around a thing when it is dark, if anything does. */
function lampOf(thing: Thing): Lamp[] {
  const { kind, x, z, state } = thing;
  const lamp = (y: number, wide: number, color: keyof typeof LAMPLIGHT) => [{ x, y, z, wide, color: LAMPLIGHT[color] }];
  if (kind === 'workbench') return lamp(1.1, 2.8, 'gold');
  if (kind === 'lantern') return lamp(1, SHINES.lantern!, 'gold');
  // As far as no enemy appears, so its light stays clear almost to its edge.
  if (kind === 'spirit_lamp') return [{ x, y: 1.9 + heightAt(x, z), z, wide: LAMPLIGHT_REACH / FADE, color: LAMPLIGHT.spirit, even: true }];
  if (kind === 'cooking_fire') return lamp(0.7, SHINES.cooking_fire!, 'gold');
  // The tablet's gem.
  if (kind === 'ruin') return lamp(1.6, 2.6, 'mint');
  // The cairn puzzle is told apart by color, so a pale light that changes none of them lies on its piles and its slates.
  if (kind === 'cairns') return !isUp(state) ? [] : [0.3, -CAIRNS.back].flatMap(down => [-1.5, 1.5].map(across => ({ ...beside({ x, z }, across, down), y: 1, wide: 2.7, color: LAMPLIGHT.pale })));
  // Dark for whoever has used it.
  if (kind === 'shrine') return [{ x, y: 0.9 + heightAt(x, z), z, wide: 3, color: shrineLight(thing.id) }];
  if (kind === 'waystone') return [{ x, y: 1.1 + heightAt(x, z), z, wide: 3, color: state.powered ? LAMPLIGHT.blue : LAMPLIGHT.gold }];
  if (kind === 'landmark') return state.look === 'fire' ? lamp(0.7, 4.6, 'gold') : state.look === 'bellflower' ? lamp(1.1, 1.8, 'pale') : [];
  if (kind === 'test_lamp') return state.lit ? lamp(0.6, 3.4, 'gold') : [];
  // What shines by itself lights the ground around it once it is ripe.
  const crop = wildCrop(thing) ?? (isRipe(thing) ? cropOf(thing) : null), color = crop && ({ gem: 'pink', moonmorel: 'pale', cloudberry: 'gold', elderberry: 'violet', glowcap: 'mint' } as Partial<Record<CropId, keyof typeof LAMPLIGHT>>)[crop];
  if (color && !state.gone) return lamp(0.6 + heightAt(x, z), 1.7, color);
  if (kind === 'gem_plant') return Number(state.stage) >= 3 ? lamp(0.5, 1.7, 'pink') : [];
  return (kind === 'pickup' || kind === 'loot') && state.item === 'glowcap' && !state.gone ? lamp(0.3, 1.2, 'mint') : [];
}

/** Copies of one shape. `by` has the numbers of the things that each slides down with, and `deep` how far that is. */
interface Places { places: THREE.Matrix4[]; ids: number[]; by: (readonly number[])[]; deep: number }
type Look = { [layer in 'solid' | 'glow']?: Batch };
/** How fast walls slide down and up again: all the way takes about 0.15 seconds. */
const SLIDES = 6.5;
/** What can't be seen from here yet, in tiles, gets its shape later: one at a time, this many milliseconds apart. The 32 looks of the hiding places come into the world together, and all at once they stopped the picture for more than half a second. */
const FAR = 32, APART = 120;
const spot = (x: number, z: number) => `${x},${z}`;
/** Whether two lists put the same things in the same places. */
const isSame = (a: Places, b: Places) => a.ids.length === b.ids.length && a.deep === b.deep && a.ids.every((id, i) => id === b.ids[i] && a.places[i]!.equals(b.places[i]!) && a.by[i]!.length === b.by[i]!.length && a.by[i]!.every((n, k) => n === b.by[i]![k]));
/** Stone walls hide nothing, so the yard inside them isn't a room. Otherwise a house there would sink while you stand beside it. */
const isTall = (edge: Thing | undefined) => edge !== undefined && edge.kind !== 'stone_wall' && edge.kind !== 'stone_gate';

/** Draws everything in rules/things.ts, using the shapes in features/. */
export class ThingsView {
  readonly group = new THREE.Group();
  /** Set this when a thing is added, changed or removed. */
  stale = true;
  lamps: Lamp[] = [];
  /** By kind and look. */
  private readonly looks = new Map<string, Look>();
  /** Where everything stands when nothing shakes it, and which of these lists did shake in the last picture. */
  private lists = new Map<string, Places>();
  private shaking = new Set<string>();
  /** Which of these lists changed when things were last arranged. The others stay as they are, because most changes are about one thing. */
  private changed = new Set<string>();
  /** Straight walls and doors by the middle of their edge, all of them, the tall ones that slant or bend, and the floors. */
  private edges = new Map<string, Thing>();
  private walls: readonly Thing[] = [];
  private cuts = new Cuts([]);
  private floors = new Set<string>();
  /** The tile you were on when it was last worked out which walls are to be down, those walls, and how far down each is now, from 0 to 1. */
  private tile = '';
  private hiding = new Set<number>();
  private readonly down = new Map<number, number>();

  /** Those whose shape is still to be made, and how long ago the last one was. */
  private readonly waits = new Set<string>();
  private rested = 0;

  /** me: where you stand. toCamera: the way to the camera along the ground, 1 long. hurried: the loading screen covers the world, so every shape can be made at once. */
  frame(things: Iterable<Thing>, rattle: Rattle, me: Spot | null, toCamera: Spot, elapsedMs: number, hurried = false) {
    this.rested += elapsedMs;
    const fresh = this.stale, tile = me ? spot(Math.floor(me.x), Math.floor(me.z)) : '';
    if (fresh) this.arrange(things);
    if (fresh || tile !== this.tile) { this.tile = tile; this.lookInside(me, toCamera); }
    const moved = this.slide(elapsedMs), struck = new Set(rattle.ids), were = this.shaking;
    if (!fresh && !moved.size && !struck.size && !were.size && !this.waits.size) return;
    this.shaking = new Set();
    for (const [key, list] of this.lists) {
      const shakes = list.ids.some(id => struck.has(id));
      if (shakes) this.shaking.add(key);
      if (!this.looks.has(key) && !this.makes(list, hurried ? null : me)) { this.waits.add(key); continue; }
      const late = this.waits.delete(key);
      if (!late && !(fresh && this.changed.has(key)) && !shakes && !were.has(key) && !(moved.size && list.deep && list.by.some(ids => ids.some(id => moved.has(id))))) continue;
      this.place(key, { ...list, places: list.places.map((place, i) => {
        const id = list.ids[i]!, low = list.deep && Math.min(...list.by[i]!.map(n => this.down.get(n) ?? 0)), shaken = struck.has(id);
        if (!low && !shaken) return place;
        const now = place.clone();
        now.elements[13]! -= low * list.deep;
        return shaken ? rattle.apply(now, id, 'stiff') : now;
      }) });
    }
  }

  /** Whether to make a shape for these now. me: null for all of them. */
  private makes({ places }: Places, me: Spot | null): boolean {
    if (!me || places.some(({ elements: e }) => Math.hypot(e[12]! - me.x, e[14]! - me.z) < FAR)) return true;
    if (this.rested < APART) return false;
    this.rested = 0;
    return true;
  }

  /** Finds the walls between the camera and the room you are in, if you are in one. */
  private lookInside(me: Spot | null, toCamera: Spot) {
    const room = me && this.walls.length ? roomAt(me, (x, z) => isTall(this.edges.get(spot(x, z))), (x, z) => this.floors.has(spot(x, z)), this.cuts) : null;
    this.hiding = new Set(room ? this.walls.filter(wall => hides(wall, room, this.cuts, toCamera)).map(wall => wall.id) : []);
  }
  /** Moves them a little further, and says which moved. */
  private slide(elapsedMs: number): ReadonlySet<number> {
    const moved = new Set<number>(), step = elapsedMs / 1000 * SLIDES;
    for (const id of new Set([...this.hiding, ...this.down.keys()])) {
      const was = this.down.get(id) ?? 0, now = this.hiding.has(id) ? Math.min(1, was + step) : Math.max(0, was - step);
      if (now === was) continue;
      if (now) this.down.set(id, now); else this.down.delete(id);
      moved.add(id);
    }
    return moved;
  }

  private arrange(things: Iterable<Thing>) {
    this.stale = false;
    const lists = new Map<string, Places>(), all = [...things];
    this.lamps = all.flatMap(lampOf);
    this.walls = all.filter(t => thingInfo(t.kind).grid === 'edge');
    this.edges = new Map(this.walls.filter(t => !formOf(t.state)).map(t => [spot(t.x, t.z), t]));
    this.cuts = new Cuts(this.walls.filter(isTall));
    const corners = new Map<string, WallEnd[]>();
    for (const wall of this.walls) { const ways = waysOf(wall); endsOf(wall).forEach((at, i) => { const key = spot(at.x, at.z), end = { id: wall.id, kind: wall.kind, way: ways[i]! }, there = corners.get(key); if (there) there.push(end); else corners.set(key, [end]); }); }
    this.floors = new Set(all.filter(t => thingInfo(t.kind).grid === 'floor').map(t => spot(t.x, t.z)));
    // Floors end at slanting and curved walls, and go on up to them.
    const parted = new Set<string>();
    for (const piece of floorParts(all)) {
      const x = piece.x + 0.5, z = piece.z + 0.5, key = `floor/${partName(piece)}`;
      let list = lists.get(key);
      if (!list) lists.set(key, list = { places: [], ids: [], by: [], deep: 0 });
      list.places.push(new THREE.Matrix4().makeTranslation(x, heightAt(x, z), z)); list.ids.push(piece.wall.id); list.by.push([]);
      parted.add(spot(x, z)); this.floors.add(spot(x, z));
    }
    for (const thing of all) {
      const { id, kind, x, z, state } = thing, beside = (end: 0 | 1) => { const at = endsOf(thing)[end]; return corners.get(spot(at.x, at.z)) ?? []; }, { look, also, sinks } = THING_SHAPES[kind], word = look ? look(state, thing) : '';
      if (word === null || (kind === 'floor' && parted.has(spot(x, z)))) continue;
      const place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2).setPosition(x, heightAt(x, z), z);
      const add = (shape: string, by: readonly number[]) => {
        const key = `${kind}/${shape}`;
        let list = lists.get(key);
        if (!list) lists.set(key, list = { places: [], ids: [], by: [], deep: sinks?.(shape) ?? 0 });
        list.places.push(place); list.ids.push(id); list.by.push(by);
      };
      add(word, [id]);
      for (const { look: shape, end } of also?.(thing, beside) ?? []) add(shape, end === undefined ? [id] : beside(end).map(other => other.id));
    }
    for (const key of this.lists.keys()) if (!lists.has(key) && !this.waits.delete(key)) this.place(key);
    this.changed = new Set([...lists].filter(([key, list]) => { const was = this.lists.get(key); return !was || !isSame(was, list); }).map(([key]) => key));
    this.lists = lists;
  }

  private place(key: string, { places, ids }: Pick<Places, 'places' | 'ids'> = { places: [], ids: [] }) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), shapes = THING_SHAPES[key.slice(0, cut) as ThingKind].draw(key.slice(cut + 1));
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow' || shapes.paint)).group);
      }
    }
    look.solid?.place(places, ids); look.glow?.place(places, ids);
  }
}
