import { isUp } from '../../rules/cave';
import * as THREE from 'three';
import { cropOf, isRipe, wildCrop, type CropId } from '../../rules/crops';
import type { Spot } from '../../rules/spots';
import { thingInfo, type Thing, type ThingKind } from '../../rules/things';
import { THING_SHAPES } from './features';
import { shiftedOf, splitsOf } from '../../rules/floor-lines';
import { floorParts, partName, shownOf, WHOLE, wholeCorners, withBelow } from '../../rules/floor-parts';
import { CURVE, endsOf, formOf, waysOf } from '../../rules/wall-forms';
import type { WallEnd } from './features/scene';
import { held } from './held';
import { Batch } from './ink';
import { LampFades } from './lamp-fades';
import { hiding, isIn, leaks, low, roomAt, seenFrom, type Room } from './low';
import { isGate, ThroughWalls } from './through-walls';
import { groundAt, heightAt } from './mountain/ground';
import { baseOf } from './decks';
import { STORY, storyOf } from '../../rules/flights';
import { floorAt } from '../../rules/spots';
import { skinOf, styleOf } from '../../rules/house';
import { pairsOf } from '../../rules/double-doors';
import { furnishing } from '../furnishing';
import { wand } from '../building';
import { cutsOf, pastWalls, Roofs, roofWord, wallsUnder, whole } from '../../rules/roofs';
import type { Land } from '../../rules/land';
import type { Landings } from './landing';
import type { Rattle } from './rattle';
import { FADE, LAMPLIGHT, type Lamp } from './sky';
import { LAMPLIGHT_REACH } from '../../rules/spirit-lamp';
import { beside, CAIRNS } from '../../rules/features/cairns';
import { SHINES } from '../../rules/homes';
import { shrineLight } from './features/levels';

/** The glowing stones of a camp, less with each blow. */
const STONES = { stonered: LAMPLIGHT.rose, stonegold: LAMPLIGHT.gold, stoneteal: LAMPLIGHT.mint } as const;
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
  if (kind === 'landmark') return state.look === 'fire' ? lamp(0.7, 4.6, 'gold') : state.look === 'cookpot' || state.look === 'restfire' ? lamp(0.7, 3.8, 'gold') : state.look === 'bellflower' ? lamp(1.1, 1.8, 'pale') : Object.hasOwn(STONES, String(state.look)) ? [{ x, y: 0.9, z, wide: 3.4 - 0.4 * Number(state.worn ?? 0), color: STONES[state.look as keyof typeof STONES] }] : [];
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
/** What stands nearer than this can be in the picture, or is in a moment. */
const CLOSE = 22;
const spot = (x: number, z: number) => `${x},${z}`;
/** Whether two lists put the same things in the same places. */
const isSame = (a: Places, b: Places) => a.ids.length === b.ids.length && a.ids.every((id, i) => id === b.ids[i] && a.places[i]!.equals(b.places[i]!));
/** What stands on the edge of a raised floor, or is one. Everything else lies on whatever is under it. */
const BUILDS: ReadonlySet<ThingKind> = new Set(['wall', 'door', 'stone_wall', 'stone_gate', 'floor', 'stairs', 'roof']);
/** Stone walls are too low to hide anyone. */
const isTall = ({ kind }: Thing) => kind !== 'stone_wall' && kind !== 'stone_gate';

/** The tiles of roof that are away. */
export let roofsAway: readonly Thing[] = [];
/** Those past the walls of their house, which are never drawn. */
export let roofsPast: ReadonlySet<Thing> = new Set();
/** All that is away because it is over the story of a home that you are in, by number. */
export let storiesAway: ReadonlySet<number> = new Set();

/** On which sides a floor of an upper story ends at a wall below, seen the way that it lies: right, left, front and back, 1 for yes. */
export function endsAt({ x, z, state }: Pick<Thing, 'x' | 'z' | 'state'>, walls: { get(key: string): Thing | undefined }): string {
  const below = storyOf({ state }) - 1, turned = formOf(state) > 0;
  // A corner of the grid is the middle of a turned one, whose sides are diagonals.
  return ([[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const).map(([a, b]) => {
    const wall = walls.get(`${spot(turned ? x + a + b : x + a, turned ? z - a + b : z + b)},${below}`);
    // One that only comes up to that side from across it is no end.
    return wall && (formOf(wall.state) === 1) === turned && (!turned || (Number(wall.state.turn) || 0) % 2 === (a ? 1 : 0)) ? 1 : 0;
  }).join('');
}

/** How the pieces of all houses meet: what stands at each corner, double doors, the walls by the middle of their edge, how walls cut floors, and the walls under the roofs. */
interface Fits { corners: Map<string, WallEnd[]>; pairs: ReturnType<typeof pairsOf>; shown: ReturnType<typeof shownOf>; shifted: ReturnType<typeof shiftedOf>; edges: Map<string, Thing>; parts: ReturnType<typeof floorParts>; splits: ReturnType<typeof splitsOf>; under: Map<Thing, string> }

/** Draws everything in rules/things.ts, using the shapes in features/. */
export class ThingsView {
  readonly group = new THREE.Group();
  /** Set this when a thing is added, changed or removed. */
  stale = true;
  /** What shines around them, each coming up and going out softly. */
  private readonly fades = new LampFades();
  get lamps(): readonly Lamp[] { return this.fades.lamps; }
  /** By kind and look. */
  private readonly looks = new Map<string, Look>();
  /** Where everything stands when nothing shakes it, and which of these lists did shake in the last picture. */
  private lists = new Map<string, Places>();
  private shaking = new Set<string>();
  /** Which of these lists changed when things were last arranged. The others stay as they are, because most changes are about one thing. */
  private changed = new Set<string>();
  /** Every piece of a house, and how they meet, until one of them changes. */
  private built: readonly Thing[] = [];
  private fits: Fits | null = null;
  /** Every wall and door, those tall enough to hide someone, and how they open around you and Wim. */
  private walls: readonly Thing[] = [];
  private tall: readonly Thing[] = [];
  /** The gates of camps, which open over a fight. */
  private gates: readonly Thing[] = [];
  private readonly through = new ThroughWalls();
  /** Every tile of roof up to the walls (pastWalls), and those that show. The others are over the room that you are in. */
  private roofs = new Roofs();
  private shows = new Roofs();
  /** What walls cut off the roofs, as text. */
  private cut = '';
  /** The room that you are in, and the tile that this was found from. */
  private room: Room | null = null;
  private stood = '';

  /** Those whose shape is still to be made, and how long ago the last one was. */
  private readonly waits = new Set<string>();
  private rested = 0;
  /** Whether what `readies` left is being made, so that pictures leave that alone. */
  private resting = false;

  /** me: where you stand. from: the way to the camera, 1 long. hurried: the loading screen covers the world. What is near is made at once all the same, and the rest one by one once it is gone. */
  frame(land: Land, rattle: Rattle, landings: Landings, me: (Spot & { story?: number }) | null, wim: (Spot & { y: number }) | null, from: THREE.Vector3, elapsedMs: number, hurried = false) {
    this.rested += elapsedMs;
    // Whoever builds or furnishes anything but a roof sees into every house, also from outside.
    const bare = (wand.out || furnishing.out) && !wand.roofing;
    const walling = wand.walling || furnishing.hanging, story = me?.story ?? 0, on = land.on(story), stands = me ? `${spot(Math.floor(me.x), Math.floor(me.z))},${story}${wand.roofing ? ' roofing' : walling ? ' walling' : ''}${bare ? ' bare' : ''}` : '';
    let fresh = this.stale || held.changed || landings.changed;
    if (fresh) this.look(land.things.values());
    if (fresh || stands !== this.stood) {
      this.stood = stands;
      // In a room its roof is away, and the walls that would hide it are low. Whoever works on the roof sees both whole, as from outside, and whoever works on walls, or on what hangs on them, sees those whole. Higher stories are away in any case.
      this.room = me && (this.tall.length || this.roofs.size) ? roomAt(on, this.roofs, me) ?? (this.roofs.over(me.x, me.z, story) || floorAt(land.on(story + 1), me) ? new Set() : null) : null;
      const open = bare ? new Set(this.roofs.at.values()) : this.room && me && !wand.roofing ? whole(this.roofs, [...this.roofs.at.values()].filter(t => storyOf(t) === story && (t === this.roofs.over(me.x, me.z, story) || isIn(this.room!, t)))) : new Set<Thing>();
      const above = this.room && me ? this.above(land, me, story, this.room) : new Set<number>();
      for (const t of this.roofs.at.values()) if (above.has(t.id)) open.add(t);
      if (low.set(me && !wand.roofing && !walling ? this.lowered(land, me, story, from) : new Set()) || above.size !== storiesAway.size || [...above].some(id => !storiesAway.has(id)) || open.size !== roofsAway.length || roofsAway.some(t => !open.has(t))) fresh = true;
      if (fresh) { roofsAway = [...open]; storiesAway = above; this.shows = new Roofs([...this.roofs.at.values()].filter(t => !open.has(t)), this.roofs.cuts); landings.changed = false; this.arrange([...land.things.values(), ...landings.leaving]); }
    }
    this.fades.frame(elapsedMs);
    const ground = me ? heightAt(me.x, me.z, story) : 0;
    // Nothing opens in a roof while you work on one, also where it hides you behind the house.
    const shut = wand.roofing && this.shows.size > 0;
    this.through.frame(this.tall.filter(t => storyOf(t) >= story && !low.ids.has(t.id) && !storiesAway.has(t.id)), this.gates, this.shows, me && !shut ? { x: me.x, y: ground, z: me.z } : null, shut ? null : wim, ground, story, from, elapsedMs / 1000);
    if (me && !fresh && !this.waits.size && this.tall.length && this.rested >= APART) { this.rested = 0; this.lower(me); }
    const struck = new Set([...rattle.ids, ...landings.ids]), were = this.shaking;
    if (!fresh && !struck.size && !were.size && !this.waits.size) return;
    this.shaking = new Set();
    for (const [key, list] of this.lists) {
      const shakes = list.ids.some(id => struck.has(id));
      if (shakes) this.shaking.add(key);
      if (!this.looks.has(key) && !(this.beside(key, list, me, hurried) ?? (hurried ? me !== null && this.isNear(list, me) : this.makes(list, me)))) { this.waits.add(key); continue; }
      const late = this.waits.delete(key);
      if (!late && !(fresh && this.changed.has(key)) && !shakes && !were.has(key)) continue;
      this.place(key, shakes ? { ...list, places: list.places.map((place, i) => (struck.has(list.ids[i]!) ? landings.apply(rattle.apply(place.clone(), list.ids[i]!, 'stiff'), list.ids[i]!) : place)) } : list);
    }
  }

  /** Makes one shape of a low wall for a house near you, if one is missing: all at once, as you go in for the first time, they stopped the picture for a moment. */
  private lower(me: Spot) {
    for (const [key, { places }] of this.lists) {
      const [kind, word] = key.split('/') as [string, string];
      if ((kind !== 'wall' && kind !== 'door') || word.startsWith('low') || word.startsWith('beam') || this.looks.has(`${kind}/low${word}`)) continue;
      if (places.some(({ elements: e }) => Math.hypot(e[12]! - me.x, e[14]! - me.z) < CLOSE)) { this.place(`${kind}/low${word}`); return; }
    }
  }
  /** The walls of your story that hide the room you are in. Where that isn't closed yet, those that hide the floor in front of you, but none that carries something of another room. */
  private lowered(land: Land, me: Spot, story: number, from: THREE.Vector3): ReadonlySet<number> {
    const walls = this.tall.filter(t => storyOf(t) === story), on = land.on(story);
    if (!walls.length) return new Set();
    const room = roomAt(on, this.roofs, me);
    if (room && !leaks(walls, room)) return hiding(walls, room, from);
    const seen = seenFrom(on, walls, me), flat = Math.hypot(from.x, from.z), upper = land.on(story + 1);
    if (!seen.size) return room ? hiding(walls, room, from) : seen;
    return hiding(walls.filter(w => { const front = { x: w.x + from.x / flat * 0.8, z: w.z + from.z / flat * 0.8 }; return isIn(seen, front) || !(this.roofs.over(front.x, front.z, story) || floorAt(upper, front)); }), seen, from);
  }
  /** All that is on a higher story of the home that you are in. It goes on from tile to tile, as far as anything is up there. */
  private above(land: Land, me: Spot, story: number, room: Room): Set<number> {
    const over = [...land.things.values()].filter(t => storyOf(t) > story), found = new Set<number>();
    if (!over.length) return found;
    const tile = (t: Spot) => spot(Math.floor(t.x), Math.floor(t.z)), columns = new Map<string, Thing[]>(), seen = new Set<string>(), todo: (readonly [number, number])[] = [];
    for (const t of over) { const key = tile(t), there = columns.get(key); if (there) there.push(t); else columns.set(key, [t]); }
    const add = (x: number, z: number) => { const key = spot(x, z); if (seen.has(key) || !columns.has(key)) return; seen.add(key); for (const t of columns.get(key)!) found.add(t.id); todo.push([x, z]); };
    const around = (x: number, z: number) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) add(x + dx, z + dz); };
    around(Math.floor(me.x), Math.floor(me.z));
    for (const t of over) if (isIn(room, t)) add(Math.floor(t.x), Math.floor(t.z));
    for (let at = todo.pop(); at; at = todo.pop()) around(...at);
    return found;
  }
  /** Whether a worker has made the shape for these. Null if it makes none of this kind. */
  private beside(key: string, { places }: Places, me: Spot | null, hurried: boolean): boolean | null {
    const cut = key.indexOf('/'), { later } = THING_SHAPES[key.slice(0, cut) as ThingKind];
    return later?.(key.slice(cut + 1), !!me && places.some(({ elements: e }) => Math.hypot(e[12]! - me.x, e[14]! - me.z) < CLOSE), hurried) ?? null;
  }
  private isNear({ places }: Pick<Places, 'places'>, me: Spot) { return places.some(({ elements: e }) => Math.hypot(e[12]! - me.x, e[14]! - me.z) < FAR); }
  /** Whether to make a shape for these now. me: null for all of them. */
  private makes({ places }: Places, me: Spot | null): boolean {
    if (!me || this.isNear({ places }, me)) return true;
    if (this.resting || this.rested < APART) return false;
    this.rested = 0;
    return true;
  }

  private look(things: Iterable<Thing>) {
    const all = [...things];
    this.gates = all.filter(isGate);
    // Most changes are about a plant or a pot, and houses stay as they are. A thing that changed is another object.
    const built = all.filter(t => BUILDS.has(t.kind)), was = this.built;
    if (built.length === was.length && built.every((t, i) => t === was[i])) return;
    this.built = built; this.fits = null;
    this.walls = all.filter(t => thingInfo(t.kind).grid === 'edge');
    this.tall = this.walls.filter(isTall);
    roofsPast = pastWalls(all);
    // While the tiles stay and the walls cut them in the same way, so does all that is known of their shape.
    const tiles = all.filter(t => t.kind === 'roof' && !roofsPast.has(t)), had = [...this.roofs.at.values()], cuts = cutsOf(built, tiles), word = JSON.stringify([...cuts].map(([t, cut]) => [t.id, cut]));
    if (word !== this.cut || tiles.length !== had.length || tiles.some((t, i) => t !== had[i])) { this.cut = word; this.roofs = new Roofs(tiles, cuts); }
  }
  /** How the pieces of all houses meet. */
  private meet(all: readonly Thing[]): Fits {
    const corners = new Map<string, WallEnd[]>();
    for (const wall of this.walls) { const ways = waysOf(wall); endsOf(wall).forEach((at, i) => { const key = `${spot(at.x, at.z)},${storyOf(wall)}`, end = { id: wall.id, kind: wall.kind, way: ways[i]! }, there = corners.get(key); if (there) there.push(end); else corners.set(key, [end]); }); }
    const walled = withBelow(all), shown = shownOf(walled);
    return { corners, pairs: pairsOf(all.filter(t => t.kind === 'door')), shown, shifted: shiftedOf(walled), edges: new Map(this.walls.map(t => [`${spot(t.x, t.z)},${storyOf(t)}`, t])), parts: floorParts(walled), splits: splitsOf(all, shown), under: new Map() };
  }
  private arrange(things: Iterable<Thing>) {
    this.stale = held.changed = false;
    const lists = new Map<string, Places>(), all = [...things];
    this.fades.set(all.flatMap(lampOf));
    const { roofs } = this, away = new Set(roofsAway.map(t => t.id));
    // Floors end at slanting and curved walls, and go on up to them.
    const parted = new Set<string>(), curved = new Set<string>(), { corners, pairs, shown, shifted, edges, parts, splits, under } = this.fits ??= this.meet(this.built);
    const underOf = (roof: Thing, story: number) => { let found = under.get(roof); if (found === undefined) under.set(roof, found = wallsUnder(roof, styleAt(story))); return found; };
    const styleAt = (story: number) => (x: number, z: number) => { const wall = edges.get(`${spot(x, z)},${story}`); return wall?.kind === 'wall' ? styleOf(wall.state) : undefined; };
    for (const piece of parts) {
      const x = piece.x + 0.5, z = piece.z + 0.5, key = `floor/${partName(piece)},${storyOf(piece.wall) ? 1 : 0}~${piece.from ? skinOf(piece.from) : ''}`;
      let list = lists.get(key);
      if (!list) lists.set(key, list = { places: [], ids: [] });
      const up = storyOf(piece.wall);
      if (storiesAway.has(piece.from?.id ?? piece.wall.id)) continue;
      list.places.push(new THREE.Matrix4().makeTranslation(x, up ? groundAt(x, z) + up * STORY : heightAt(x, z, 0), z)); list.ids.push(piece.wall.id);
      parted.add(`${spot(x, z)},${up}`);
      if (formOf(piece.wall.state) >= CURVE) curved.add(`${spot(piece.x, piece.z)},${up}`);
    }
    // Where a wall goes across a floor, the part on its other side looks like the floor there.
    for (const { floor, line, like } of splits) {
      if (held.ids.has(floor.id) || storiesAway.has(floor.id)) continue;
      const { x, z } = floor, lies = formOf(like.state) > 0, from = lies ? [like.x - x, like.z - z].map(Math.abs) : [], own = formOf(floor.state) > 0;
      // Where its pattern begins, from the middle of this floor: the same few places for all of them, so that they share their shapes.
      const at = !lies ? (own ? '0.5,0.5' : '0,0') : own ? ((from[0]! + from[1]!) % 2 ? '1,0' : '0,0') : (Math.round(like.x - x - 0.5) + Math.round(like.z - z - 0.5)) % 2 ? '-0.5,0.5' : '0.5,0.5';
      const key = `floor/over${lies ? 1 : 0},${at};${line.map(p => p.map(n => Number(n.toFixed(3))).join()).join(';')}~${skinOf(like)}`;
      let list = lists.get(key);
      if (!list) lists.set(key, list = { places: [], ids: [] });
      list.places.push(new THREE.Matrix4().makeTranslation(x, groundAt(x, z) + baseOf(floor), z)); list.ids.push(floor.id);
    }
    for (const thing of all) {
      const { id, kind, x, z, state } = thing, beside = (end: 0 | 1) => { const at = endsOf(thing)[end]; return corners.get(`${spot(at.x, at.z)},${storyOf(thing)}`) ?? []; }, { look, also } = THING_SHAPES[kind], story = storyOf(thing), flat = kind === 'floor' && state.up !== true, word = kind === 'roof' ? (away.has(id) || roofsPast.has(thing) ? null : `${roofWord(roofs, thing)}:${underOf(thing, story)}~${skinOf(thing)}`) : flat && formOf(state) ? ((eighths, drawn) => `${story ? `slab1${endsAt(thing, edges)}${eighths}${drawn}` : `turned${drawn}`}${shifted.has(id) ? '+' : ''}~${skinOf(thing)}`)(shown.get(id) ?? WHOLE, wholeCorners(thing, (x, z) => curved.has(`${spot(x, z)},${story}`), shown.get(id))) : flat && story ? `slab0${endsAt(thing, edges)}~${skinOf(thing)}` : look ? look(state, thing) : '';
      if (word === null || held.ids.has(id) || storiesAway.has(id) || (flat && parted.has(`${spot(x, z)},${story}`))) continue;
      const place = new THREE.Matrix4().makeRotationY(Number(state.turn ?? 0) * Math.PI / 2).setPosition(x, BUILDS.has(kind) ? groundAt(x, z) + baseOf(thing) : heightAt(x, z, 0), z);
      const add = (shape: string) => {
        const key = `${kind}/${shape}`;
        let list = lists.get(key);
        if (!list) lists.set(key, list = { places: [], ids: [] });
        list.places.push(place); list.ids.push(id);
      };
      const isLow = low.ids.has(id), pair = pairs.get(id), halved = (shape: string) => (pair ? shape.replace('~', `${pair.end ? 'R' : 'L'}~`) : shape);
      add(halved(isLow ? `low${word}` : word));
      // A post stays whole where a whole wall ends at it, and the beam over a door goes with the rest of it.
      for (const { look: shape } of also?.(thing, beside) ?? []) if (!isLow) add(halved(shape)); else if (shape.startsWith('post')) add(beside(Number(shape[5]) as 0 | 1).some(w => !low.ids.has(w.id)) ? shape : `low${shape}`);
    }
    for (const key of this.lists.keys()) if (!lists.has(key) && !this.waits.delete(key)) this.place(key);
    this.changed = new Set([...lists].filter(([key, list]) => { const was = this.lists.get(key); return !was || !isSame(was, list); }).map(([key]) => key));
    this.lists = lists;
  }

  /** Makes the shapes of these one by one, before the land has them: behind the first screen, so that nobody waits for them after Start. With a start, only of those near it, and it gives what makes the others. */
  * readies(things: readonly Thing[], start: Spot | null = null): Generator<void, () => Generator<void>> {
    this.look(things); this.arrange(things);
    const { lists } = this;
    // The land's own things are arranged anew once they come.
    this.lists = new Map(); this.changed = new Set(); this.fades.set([]); this.stale = true;
    yield;
    const make = function* (this: ThingsView, near: boolean): Generator<void> {
      for (const [key, list] of lists) if (!this.looks.has(key) && (!near || !start || this.isNear(list, start)) && (this.beside(key, list, null, true) ?? true)) { this.place(key); yield; }
    };
    yield* make.call(this, true);
    return function* (this: ThingsView): Generator<void> { this.resting = true; try { yield* make.call(this, false); } finally { this.resting = false; } }.bind(this);
  }

  /** Makes the shape of one look before the first of them is there, such as of what the world itself sets down. */
  ready(kind: ThingKind, look: string) { const key = `${kind}/${look}`; if (!this.looks.has(key)) this.place(key); }

  private place(key: string, { places, ids }: Pick<Places, 'places' | 'ids'> = { places: [], ids: [] }) {
    let look = this.looks.get(key);
    if (!look) {
      const cut = key.indexOf('/'), { draw, opens: open } = THING_SHAPES[key.slice(0, cut) as ThingKind], looks = key.slice(cut + 1), opens = typeof open === 'function' ? open(looks) : open, shapes = draw(looks);
      this.looks.set(key, look = {});
      for (const layer of ['solid', 'glow'] as const) {
        const shape = shapes[layer];
        if (shape) this.group.add((look[layer] = new Batch(shape, layer === 'glow' || shapes.paint, undefined, false, opens)).group);
      }
    }
    look.solid?.place(places, ids); look.glow?.place(places, ids);
  }
}
