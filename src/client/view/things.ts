import { isUp } from '../../rules/cave';
import * as THREE from 'three';
import { cropOf, isRipe, wildCrop, type CropId } from '../../rules/crops';
import type { Spot } from '../../rules/spots';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import { floorParts, partName, wholeCorners } from '../../rules/floor-parts';
import { CURVE, endsOf, formOf, waysOf } from '../../rules/wall-forms';
import type { WallEnd } from './features/scene';
import { held } from './held';
import { Batch } from './ink';
import { ThroughWalls } from './through-walls';
import { groundAt, heightAt } from './mountain/ground';
import { baseOf } from './decks';
import { styleOf } from '../../rules/house';
import { hasRoof, roofOver, roofsOf, roofWord, type Roofs } from '../../rules/roofs';
import { wand } from '../building';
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

/** Copies of one shape. */
interface Places { places: THREE.Matrix4[]; ids: number[] }
type Look = { [layer in 'solid' | 'glow']?: Batch };
/** What can't be seen from here yet, in tiles, gets its shape later: one at a time, this many milliseconds apart. The 32 looks of the hiding places come into the world together, and all at once they stopped the picture for more than half a second. */
const FAR = 32, APART = 120;
const spot = (x: number, z: number) => `${x},${z}`;
/** Whether two lists put the same things in the same places. */
const isSame = (a: Places, b: Places) => a.ids.length === b.ids.length && a.ids.every((id, i) => id === b.ids[i] && a.places[i]!.equals(b.places[i]!));
/** What stands on the edge of a raised floor, or is one. Everything else lies on whatever is under it. */
const BUILDS: ReadonlySet<ThingKind> = new Set(['wall', 'door', 'stone_wall', 'stone_gate', 'floor', 'stairs', 'roof']);
/** Stone walls are too low to hide anyone. */
const isTall = ({ kind }: Thing) => kind !== 'stone_wall' && kind !== 'stone_gate';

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
  /** Every wall and door, those tall enough to hide someone, and how they open around you and Wim. */
  private walls: readonly Thing[] = [];
  private tall: readonly Thing[] = [];
  private readonly through = new ThroughWalls();
  /** Every tile of roof, and those that don't show because you are under them. */
  private roofs: Roofs = new Set();
  private open: Roofs | null = null;
  private shows: Roofs = new Set();
  private under: Spot | null = null;

  /** Those whose shape is still to be made, and how long ago the last one was. */
  private readonly waits = new Set<string>();
  private rested = 0;

  /** me: where you stand. from: the way to the camera, 1 long. hurried: the loading screen covers the world, so every shape can be made at once. */
  frame(things: Iterable<Thing>, rattle: Rattle, me: Spot | null, wim: (Spot & { y: number }) | null, from: THREE.Vector3, elapsedMs: number, hurried = false) {
    this.rested += elapsedMs;
    // A roof is away while you are in the house, but not while you lay one.
    const inside = me !== null && !(wand.out && wand.tool === 'roof') && hasRoof(this.roofs, me.x, me.z);
    if (inside ? !this.open || !hasRoof(this.open, me.x, me.z) : this.open) this.stale = true;
    this.under = inside ? me : null;
    const fresh = this.stale || held.changed;
    if (fresh) this.arrange(things);
    const ground = me ? heightAt(me.x, me.z) : 0;
    this.through.frame(this.tall, this.shows, me && { x: me.x, y: ground, z: me.z }, wim, ground, from, elapsedMs / 1000);
    const struck = new Set(rattle.ids), were = this.shaking;
    if (!fresh && !struck.size && !were.size && !this.waits.size) return;
    this.shaking = new Set();
    for (const [key, list] of this.lists) {
      const shakes = list.ids.some(id => struck.has(id));
      if (shakes) this.shaking.add(key);
      if (!this.looks.has(key) && !this.makes(list, hurried ? null : me)) { this.waits.add(key); continue; }
      const late = this.waits.delete(key);
      if (!late && !(fresh && this.changed.has(key)) && !shakes && !were.has(key)) continue;
      this.place(key, shakes ? { ...list, places: list.places.map((place, i) => (struck.has(list.ids[i]!) ? rattle.apply(place.clone(), list.ids[i]!, 'stiff') : place)) } : list);
    }
  }

  /** Whether to make a shape for these now. me: null for all of them. */
  private makes({ places }: Places, me: Spot | null): boolean {
    if (!me || places.some(({ elements: e }) => Math.hypot(e[12]! - me.x, e[14]! - me.z) < FAR)) return true;
    if (this.rested < APART) return false;
    this.rested = 0;
    return true;
  }

  private arrange(things: Iterable<Thing>) {
    this.stale = held.changed = false;
    const lists = new Map<string, Places>(), all = [...things];
    this.lamps = all.flatMap(lampOf);
    this.walls = all.filter(t => thingInfo(t.kind).grid === 'edge');
    this.tall = this.walls.filter(isTall);
    const roofs = this.roofs = roofsOf(all.filter(t => t.kind === 'roof')), open = this.open = this.under && roofOver(roofs, this.under.x, this.under.z);
    this.shows = open ? new Set([...roofs].filter(at => !open.has(at))) : roofs;
    // Where a floor goes on up to a slanting wall in a tile that has none, it looks like the one beside it.
    const styles = new Map<string, string>();
    for (const t of all) if (t.kind === 'floor') for (const [dx, dz] of formOf(t.state) ? [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const : [[0, 0]] as const) styles.set(spot(t.x + dx, t.z + dz), styleOf(t.state));
    const styleAt = (x: number, z: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => styles.get(spot(x + dx!, z + dz!))).find(style => style !== undefined) ?? '';
    const corners = new Map<string, WallEnd[]>();
    for (const wall of this.walls) { const ways = waysOf(wall); endsOf(wall).forEach((at, i) => { const key = spot(at.x, at.z), end = { id: wall.id, kind: wall.kind, way: ways[i]! }, there = corners.get(key); if (there) there.push(end); else corners.set(key, [end]); }); }
    // Floors end at slanting and curved walls, and go on up to them.
    const parted = new Set<string>(), curved = new Set<string>();
    for (const piece of floorParts(all)) {
      const x = piece.x + 0.5, z = piece.z + 0.5, key = `floor/${partName(piece)}~${styleAt(x, z)}`;
      let list = lists.get(key);
      if (!list) lists.set(key, list = { places: [], ids: [] });
      list.places.push(new THREE.Matrix4().makeTranslation(x, heightAt(x, z), z)); list.ids.push(piece.wall.id);
      parted.add(spot(x, z));
      if (formOf(piece.wall.state) >= CURVE) curved.add(spot(piece.x, piece.z));
    }
    for (const thing of all) {
      const { id, kind, x, z, state } = thing, beside = (end: 0 | 1) => { const at = endsOf(thing)[end]; return corners.get(spot(at.x, at.z)) ?? []; }, { look, also } = THING_SHAPES[kind], flat = kind === 'floor' && state.up !== true, word = kind === 'roof' ? (open && hasRoof(open, x, z) ? null : `${roofWord(roofs, x, z)}~${styleOf(state)}`) : flat && formOf(state) ? `turned${wholeCorners(thing, (x, z) => curved.has(spot(x, z)))}~${styleOf(state)}` : look ? look(state, thing) : '';
      if (word === null || held.ids.has(id) || (flat && parted.has(spot(x, z)))) continue;
      const place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2).setPosition(x, BUILDS.has(kind) ? groundAt(x, z) + baseOf(thing) : heightAt(x, z), z);
      const add = (shape: string) => {
        const key = `${kind}/${shape}`;
        let list = lists.get(key);
        if (!list) lists.set(key, list = { places: [], ids: [] });
        list.places.push(place); list.ids.push(id);
      };
      add(word);
      for (const { look: shape } of also?.(thing, beside) ?? []) add(shape);
    }
    for (const key of this.lists.keys()) if (!lists.has(key) && !this.waits.delete(key)) this.place(key);
    this.changed = new Set([...lists].filter(([key, list]) => { const was = this.lists.get(key); return !was || !isSame(was, list); }).map(([key]) => key));
    this.lists = lists;
  }

  private place(key: string, { places, ids }: Pick<Places, 'places' | 'ids'> = { places: [], ids: [] }) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), { draw, opens } = THING_SHAPES[key.slice(0, cut) as ThingKind], shapes = draw(key.slice(cut + 1));
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow' || shapes.paint, undefined, false, opens)).group);
      }
    }
    look.solid?.place(places, ids); look.glow?.place(places, ids);
  }
}
