import { pairsOf } from './double-doors';
import { solidsOf } from './big-trunks';
import { bridgeSides, isOnBridge, nearestOnRail, type Rail } from './brook';
import { rockBesideStairs, withoutBanks } from './divided-land';
import { ruinSolidsOf } from './small-ruins';
import type { CaveWalls } from './cave';
import { standsOf, tilesOf } from './furniture';
import { along, stepOf } from './station';
import { DASH, PLAYER_RADIUS, STEP_MS, STICKY, VERY_STICKY, WADE, WADE_SLOW, WALK_SPEED } from './config';
import { CHUNK, oakFoot } from './forest';
import { marketOf, mendedMarket, type MarketGround } from './market';
import { westBy } from './moved';
import { mountainOf, onMountain, type Mountains } from './mountain';
import { climbs, paceAt, RIM, roomIn, shoreAt } from './pools';
import { deckAt, NEAR_DECK, type Deck } from './decks';
import { alongPerch, isPerched, STEEP } from './waterfall';
import { tileAt, type Scenery, type Solid, type SceneryKind, type WorldMap } from './map';
import { OBJECTS, type PlacedObject } from './objects';
import { farToUse, goesThrough, nearestOn, solidRadius, thingInfo, type Thing } from './things';
import { lifts, tooSteep } from './house';
import { isFlight, isOn, LANDING, offFlight, onFlight, sizeOf, storyHere, storyOf, tilesUnder } from './flights';
import { floorAt } from './spots';
import { formOf, isAcross, isEnd, isLarge, meets, tilesThrough } from './wall-forms';

/** story: how many floors up a person is (flights.ts). Enemies and animals have none and stay on the ground. */
export interface Body { x: number; z: number; facing: number; story?: number }
/** Which way to walk for one step. Length 0 to 1. dash: which step of a dash it is, from 1. run: 1 begins a run in place of a dash, 2 goes on with it. pull: tiles that an attack moves them besides, along x and z. */
export interface Move { dx: number; dz: number; dash?: number; run?: 1 | 2; pull?: readonly [number, number]; /** That pull goes through trees and other small scenery, see `passes`. The server only does this where a feature lets them. */ through?: true; /** They are somewhere else from now on, and take no step. The server only does this where a feature lets them, and to the spot that it knows: see `jump` in world.ts. */ to?: readonly [x: number, z: number, story: number] }
const GUIDE = 0.2; // tiles in one step, a little less than a step itself
/** Brush cleared from one chunk: a bit for each of its 64 tiles, in two halves. */
export type Cleared = [chunk: number, low: number, high: number];
/** Everything that people changed about wild land. The rest grows from its seed. */
export interface Changes { felled: number[]; cleared: Cleared[] }
/** What stops a shot besides walls: trees with a trunk, and stones at least this wide from their middle to their edge. */
/** How much of a round stone counts as wall for `reaches`. The rows of stones that make a wall lie close enough for this, and nobody is stopped by a corner that they only graze. */
const GRAZES = 0.8;
const TRUNKS: ReadonlySet<SceneryKind> = new Set(['oak', 'pine', 'hollowtree']), LARGE = 0.45;
/** How wide whoever dashes through trees is for what stops them on the way, and how far past the spot that they aimed at a trunk may take them, in tiles. */
const SLIM = 0.15, PAST_TRUNK = 1;
/** So far into a cave's wall counts as leaning on it, because its round spots push people to and fro a little. */
const TOUCH = 0.1;
/** The longest step near a cave's wall, in tiles. */
const LONG = 0.3;
const isRock = (s: Scenery) => s.kind === 'rock' || s.kind === 'boulder', isSmall = (s: Scenery) => !isRock(s) || (s.shape === undefined && s.radius < LARGE);
const SHOT_HIGH = 0.8; // ground this high stops a shot
/** tip: it is the end of a wall. */
interface Circle { x: number; z: number; radius: number; tip?: boolean }

const ACROSS = 16, OUTSIDE = 1000; // chunks along the first forest, whose numbers are in saves
/** The number of a chunk in `Cleared`. It stays the same when a land gets wider. */
export const chunkNumber = (cx: number, cz: number) => (cx < ACROSS && cz < ACROSS ? cz * ACROSS + cx : OUTSIDE * (cz + 1) + cx);
export const chunkOf = (number: number): readonly [cx: number, cz: number] =>
  number < OUTSIDE ? [number % ACROSS, Math.floor(number / ACROSS)] : [number % OUTSIDE, Math.floor(number / OUTSIDE) - 1];
const chunkAt = (tx: number, tz: number) => chunkNumber(Math.floor(tx / CHUNK), Math.floor(tz / CHUNK));
const PAST = 400; // tiles past the edge of the map where things can lie too, as on the mountain
const bitAt = (tx: number, tz: number) => (tz % CHUNK) * CHUNK + (tx % CHUNK);

/**
 * The map plus everything placed on it, and the rules for walking around it.
 * The server and the browser each keep one and run the same walk(), so the browser can move you at once
 * and the server still has the final say.
 */
/** Cosine and sine of 10 to 80 degrees, for `slides`. */
const TURNED = [[0.985, 0.174], [0.94, 0.342], [0.866, 0.5], [0.766, 0.643], [0.643, 0.766], [0.5, 0.866], [0.342, 0.94], [0.174, 0.985]] as const;
/** What stands on each tile of a map before anybody changes anything. */
interface Laid { readonly rocks: ReadonlySet<number>; readonly sceneryByTile: ReadonlyMap<number, Scenery[]>; readonly solidsByTile: ReadonlyMap<number, (Solid & { rail?: Rail })[]>; readonly bridgesByTile: ReadonlyMap<number, readonly Deck[]> }
/** Working that out takes a good part of a second on a phone, and a browser with a world of its own has two or three `Land`s of one map, so they share it. Nothing writes into it. */
const LAID = new WeakMap<WorldMap, Laid>();
export class Land {
  readonly objects = new Map<number, PlacedObject>();
  /** The ids of all rocks, whose solid spots stop more than those of trees do. */
  private readonly rocks: Laid['rocks'];
  private readonly byTile = new Map<number, PlacedObject>();
  private readonly mountain: Mountains | null;
  /** Only in worlds with the prototype's features. */
  readonly things = new Map<number, Thing>();
  private readonly thingsByTile = new Map<number, Thing[]>();
  private readonly thingsByKind = new Map<string, Set<Thing>>();
  private readonly sceneryByTile: Laid['sceneryByTile'];
  private readonly solidsByTile: Laid['solidsByTile'];
  /** The bridges that a tile is under or beside. */
  private readonly bridgesByTile: Laid['bridgesByTile'];

  /** Honey on the ground, by number. It isn't saved. Both sides know it, because it slows people down: see features/honey.ts. */
  readonly puddles = new Map<number, { x: number; z: number; radius: number; deep?: boolean }>();

  /** The story of a home that this is about: 0 on the ground, see on(). */
  readonly level: number = 0;
  private readonly stories: Land[] = [this];
  /** All stairs up to another story, on every one. */
  readonly flights = new Set<Thing>();
  /** The same land for whoever is on an upper story: only what stands there, and nothing to stand on but its floors. The rest is shared. */
  on(story = 0): Land {
    return (this.stories[story] ??= Object.assign(Object.create(this.stories[0]!) as Land, {
      level: story, raises: 0, thingsByTile: new Map(), sceneryByTile: new Map(), solidsByTile: new Map(), byTile: new Map(), mountain: null, market: null, puddles: new Map(), snags: new Map(), caves: [], cavesOf: new Map(), bodies: [],
    }));
  }
  /** Whether there is a floor to stand on here, on an upper story. It also goes on up to a slanting or curved wall. */
  private floored(x: number, z: number) {
    const tx = Math.floor(x), tz = Math.floor(z), cut = this.cutFor(tx, tz), here = floorAt(this, { x, z });
    if (!cut && here) return true;
    if (cut) {
      // Only the side that goes on in a whole floor is there. What lies past the wall below isn't.
      const below = this.on(this.level - 1), side = isAcross(cut, { x, z });
      const goesOn = (across: boolean) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dz]) => !below.edge(tx, tz, dx, dz) && !this.cutFor(tx + dx, tz + dz) && isAcross(cut, { x: tx + 0.5 + dx / 2, z: tz + 0.5 + dz / 2 }) === across && floorAt(this, { x: tx + 0.5 + dx, z: tz + 0.5 + dz }));
      if (goesOn(side) || (here && !goesOn(!side))) return true;
    }
    for (const stairs of this.flights) if (storyOf(stairs) === this.level - 1 && isOn(stairs, { x, z })) return true;
    return false;
  }

  private market: MarketGround | null;
  readonly felled = new Set<number>();
  /** By chunk. */
  readonly cleared = new Map<number, Cleared>();

  constructor(readonly map: WorldMap, objects: Iterable<PlacedObject> = [], changes?: Changes) {
    this.mountain = map.mountain ? mountainOf(map) : null;
    this.market = map.market ? marketOf(map.market, westBy(map)) : null;
    let laid = LAID.get(map);
    if (!laid) LAID.set(map, laid = this.layOut(map));
    ({ rocks: this.rocks, sceneryByTile: this.sceneryByTile, solidsByTile: this.solidsByTile, bridgesByTile: this.bridgesByTile } = laid);
    for (const object of objects) this.add(object);
    for (const id of changes?.felled ?? []) this.felled.add(id);
    for (const [chunk, low, high] of changes?.cleared ?? []) this.cleared.set(chunk, [chunk, low, high]);
  }

  private layOut(map: WorldMap): Laid {
    const rocks = new Set<number>(), sceneryByTile = new Map<number, Scenery[]>(), solidsByTile = new Map<number, (Solid & { rail?: Rail })[]>(), bridgesByTile = new Map<number, readonly Deck[]>();
    for (const grown of map.scenery) {
      // A few bushes have grown on bridges, where nobody could get past them. They aren't drawn either.
      if (grown.radius > 0 && map.wild && isOnBridge(map.wild.decks, grown.x, grown.z, grown.radius)) continue;
      const item = map.wild && grown.kind === 'oak' ? { ...grown, radius: oakFoot(grown) } : grown;
      if (isRock(item)) rocks.add(item.id);
      const key = this.key(Math.floor(item.x), Math.floor(item.z));
      sceneryByTile.set(key, [...(sceneryByTile.get(key) ?? []), item]);
    }
    for (const solid of [...bridgeSides(map, withoutBanks(map, solidsOf(map))), ...ruinSolidsOf(map), ...rockBesideStairs(map)]) {
      const key = this.key(Math.floor(solid.x), Math.floor(solid.z)), there = solidsByTile.get(key);
      if (there) there.push(solid); else solidsByTile.set(key, [solid]);
    }
    for (const deck of map.wild?.decks ?? []) if (deck.long > 0) {
      const reach = Math.ceil(deck.long + NEAR_DECK.past + 1), cx = Math.floor(deck.x), cz = Math.floor(deck.z);
      for (let tz = cz - reach; tz <= cz + reach; tz++) for (let tx = cx - reach; tx <= cx + reach; tx++) { const key = this.key(tx, tz); bridgesByTile.set(key, [...(bridgesByTile.get(key) ?? []), deck]); }
    }
    return { rocks, sceneryByTile, solidsByTile, bridgesByTile };
  }

  private key(tx: number, tz: number) { return (tz + PAST) * (this.map.size + PAST * 2) + tx + PAST; }
  private known(tx: number, tz: number) { const end = this.map.size + PAST; return tx >= -PAST && tz >= -PAST && tx < end && tz < end; }
  /** Whether a place is in the ruined market, or on the cliffs around it. */
  inMarket(x: number, z: number) { return this.market !== null && this.market.has(x, z); }
  /** Whether a place is on land that is painted ahead: on the mountain, in the clouds around it, or in the ruined market. */
  beyond(x: number, z: number) { return (this.mountain?.isBeyond(x, z) === true) || this.inMarket(x, z); }
  /** For places of which `beyond` is true: whether no cliff, wall or tree there is closer than this. */
  hasRoom(x: number, z: number, radius: number) { return this.inMarket(x, z) ? this.market!.hasRoom(x, z, radius) : this.mountain!.hasRoom(x, z, radius); }
  /** How far inside the shore of a pool that people climb into a place is, see pools.ts. -1 is nowhere near one. */
  shoreOfPool(x: number, z: number) { return !this.level && this.map.mountain === 'climb' && this.mountain!.isBeyond(x, z) ? shoreAt(x, z) : -1; }
  /** Whether someone there is in a pool or on its rim, where nobody fights, gathers or uses anything. */
  bathes({ x, z, story = 0 }: { x: number; z: number; story?: number }) { return !story && this.shoreOfPool(x, z) > RIM.from + 0.05; }
  private readonly roomInPool = (u: number, v: number) => roomIn(u, v) ?? this.mountain!.roomIn(u, v);
  objectAt(tx: number, tz: number) { return this.byTile.get(this.key(tx, tz)); }

  add(object: PlacedObject) {
    this.objects.set(object.id, object);
    this.byTile.set(this.key(object.x, object.z), object);
  }

  delete(id: number) {
    const object = this.objects.get(id);
    if (!object) return;
    this.objects.delete(id);
    this.byTile.delete(this.key(object.x, object.z));
  }

  /** The tiles that a thing is found by: its own, and for a large curve all four around its spot. */
  private keysOf(thing: Thing) {
    const { kind, x, z, state } = thing;
    const stands = kind === 'furniture' ? standsOf(thing) : null;
    if (stands) return tilesOf(stands).map(at => this.key(at.x, at.z));
    if (isFlight(thing)) return tilesUnder(thing).map(at => this.key(at.x, at.z));
    if (kind === 'cooking_fire') return [...new Set(along(thing, stepOf(thing)).map(p => this.key(Math.floor(p.x), Math.floor(p.z))))];
    const tx = Math.floor(x), tz = Math.floor(z), key = this.key(tx, tz);
    return thingInfo(kind).grid === 'edge' && isLarge(formOf(state)) ? [key, this.key(tx - 1, tz), this.key(tx, tz - 1), this.key(tx - 1, tz - 1)] : [key];
  }
  /** How many raised floors and stairs there are. Without any, nobody has to ask how high they stand, see house.ts. */
  raises = 0;
  /** Adds a thing, or replaces the one with the same number. */
  putThing(thing: Thing) {
    this.deleteThing(thing.id);
    this.things.set(thing.id, thing);
    // Upstairs they are a hole in the floor, which people come up through and nobody falls into.
    if (isFlight(thing)) { this.flights.add(thing); this.on(storyOf(thing) + 1).lay({ ...thing, state: { ...thing.state, open: true } }); } else if (lifts(thing)) this.raises++;
    if (thing.kind === 'old_city' && thing.state.done === true && this.map.market === 'large') this.market = mendedMarket(westBy(this.map));
    const alike = this.thingsByKind.get(thing.kind);
    if (alike) alike.add(thing); else this.thingsByKind.set(thing.kind, new Set([thing]));
    this.on(storyOf(thing)).lay(thing);
  }
  private lay(thing: Thing) { for (const key of this.keysOf(thing)) this.thingsByTile.set(key, [...(this.thingsByTile.get(key) ?? []), thing]); }
  private lift(thing: Thing) {
    for (const key of this.keysOf(thing)) {
      const rest = (this.thingsByTile.get(key) ?? []).filter(t => t.id !== thing.id);
      if (rest.length) this.thingsByTile.set(key, rest); else this.thingsByTile.delete(key);
    }
  }

  deleteThing(id: number) {
    const thing = this.things.get(id);
    if (!thing) return;
    this.things.delete(id);
    if (isFlight(thing)) { this.flights.delete(thing); this.on(storyOf(thing) + 1).lift(thing); } else if (lifts(thing)) this.raises--;
    if (thing.kind === 'old_city' && this.map.market) this.market = marketOf(this.map.market, westBy(this.map));
    this.thingsByKind.get(thing.kind)?.delete(thing);
    this.on(storyOf(thing)).lift(thing);
  }

  /** All things of one kind, without going through the thousands of others. For whatever asks in every picture. */
  ofKind(kind: Thing['kind']): Iterable<Thing> { return this.thingsByKind.get(kind) ?? []; }

  /** The closest thing that fits, less than `reach` away as `farToUse` measures it. It looks only at the tiles around, so it can be asked in every picture. */
  nearestThing(from: { x: number; z: number }, reach: number, fits: (thing: Thing) => boolean, /** How much farther away something counts, in tiles. */ more: (thing: Thing) => number = () => 0): Thing | null {
    const { story = 0 } = from as Body;
    if (story !== this.level) return this.on(story).nearestThing(from, reach, fits, more);
    let best: Thing | null = null, least = Infinity;
    // A thing can reach out of the tile that it is found by, as a canoe does.
    const wide = Math.ceil(reach) + 2, cx = Math.floor(from.x), cz = Math.floor(from.z);
    for (let tz = cz - wide; tz <= cz + wide; tz++) for (let tx = cx - wide; tx <= cx + wide; tx++) for (const thing of this.thingsOn(tx, tz)) {
      const far = farToUse(thing, from);
      if (far >= reach || far >= least) continue;
      const counts = far + more(thing);
      if (counts < least && fits(thing)) { best = thing; least = counts; }
    }
    return best;
  }

  thingsOn(tx: number, tz: number): readonly Thing[] {
    return !this.known(tx, tz) ? [] : this.thingsByTile.get(this.key(tx, tz)) ?? [];
  }

  /** The slanting or curved wall that goes through a tile. */
  /** The one that cuts the floor of this story in a tile: upstairs, where a floor goes to the edge of the house, it is one of the story below. */
  cutFor(tx: number, tz: number): Thing | undefined { return (this.level ? this.on(this.level - 1) : this).cutOn(tx, tz); }
  cutOn(tx: number, tz: number): Thing | undefined {
    return this.thingsOn(tx, tz).find(t => thingInfo(t.kind).grid === 'edge' && tilesThrough(t).some(s => s.x === tx && s.z === tz));
  }

  /** The wall or door between a tile and the next one toward (dx, dz), which is one step along x or z. */
  edge(tx: number, tz: number, dx: number, dz: number): Thing | undefined {
    const x = tx + 0.5 + dx / 2, z = tz + 0.5 + dz / 2;
    return this.thingsOn(Math.floor(x), Math.floor(z)).find(t => thingInfo(t.kind).grid === 'edge' && t.x === x && t.z === z);
  }

  /** Trees, rocks and so on that still stand on a tile. */
  standing(tx: number, tz: number): Scenery[] {
    // Trees with a trunk reach up through every story.
    if (this.level) return this.on(0).standing(tx, tz).filter(s => TRUNKS.has(s.kind));
    if (!this.known(tx, tz)) return [];
    return this.sceneryByTile.get(this.key(tx, tz))?.filter(s => !this.felled.has(s.id)) ?? [];
  }

  /** Everything round that stops people on a tile and that nobody built: trees, rocks, roots and old decorations. */
  roundOn(tx: number, tz: number): Circle[] {
    if (!this.known(tx, tz)) return [];
    const key = this.key(tx, tz), object = this.byTile.get(key);
    return [...this.standing(tx, tz), ...(this.solidsByTile.get(key) ?? []).filter(s => s.of === undefined || !this.felled.has(s.of)), ...(object ? [{ x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius }] : [])].filter(s => s.radius > 0);
  }

  isCleared(tx: number, tz: number) {
    const [, low, high] = this.cleared.get(chunkAt(tx, tz)) ?? [0, 0, 0], bit = bitAt(tx, tz);
    return ((bit < 32 ? low : high) >>> (bit % 32) & 1) === 1;
  }

  /** Clears the brush on a tile and the 8 around it. Returns the chunks that changed. */
  clear(tx: number, tz: number): Cleared[] {
    const changed = new Set<Cleared>(), { size } = this.map;
    for (let z = Math.max(0, tz - 1); z <= Math.min(size - 1, tz + 1); z++) for (let x = Math.max(0, tx - 1); x <= Math.min(size - 1, tx + 1); x++) {
      if (this.isCleared(x, z) || this.map.tiles[z * size + x] !== 'grass' || this.map.wild?.ferns?.(x + 0.5, z + 0.5)) continue; // ferns are there to be tried, see meadow.ts
      const chunk = chunkAt(x, z), bit = bitAt(x, z), bits = this.cleared.get(chunk) ?? [chunk, 0, 0];
      const half = bit < 32 ? 1 : 2;
      bits[half] = (bits[half] | (1 << (bit % 32))) >>> 0;
      this.cleared.set(chunk, bits);
      changed.add(bits);
    }
    return [...changed];
  }

  /** The sides of bridges that reach over a tile. */
  railsOn(tx: number, tz: number): readonly Rail[] {
    const found: Rail[] = [];
    for (const { rail } of this.known(tx, tz) ? this.solidsByTile.get(this.key(tx, tz)) ?? [] : []) if (rail && !found.includes(rail)) found.push(rail);
    return found;
  }

  /** Solid round things near a point. A wall and the side of a bridge count as a small circle at their nearest point. */
  private *solidsNear(x: number, z: number, walls = true): Generator<Circle> {
    const cx = Math.floor(x), cz = Math.floor(z), rails: Rail[] = [];
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
      if (!this.known(tx, tz)) continue;
      for (const item of this.sceneryByTile.get(this.key(tx, tz)) ?? []) if (!this.felled.has(item.id)) yield item;
      for (const solid of this.solidsByTile.get(this.key(tx, tz)) ?? []) {
        if (solid.of !== undefined && this.felled.has(solid.of)) continue;
        if (!solid.rail) yield solid;
        else if (!rails.includes(solid.rail)) { rails.push(solid.rail); yield nearestOnRail(solid.rail, x, z); }
      }
      const object = this.objectAt(tx, tz);
      if (object) yield { x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius };
      for (const thing of this.thingsByTile.get(this.key(tx, tz)) ?? []) {
        const radius = solidRadius(thing);
        if (radius > 0 && (walls || thingInfo(thing.kind).grid !== 'edge')) { if (!walls && isFlight(thing)) continue; const at = nearestOn(thing, { x, z }); yield { ...at, radius, tip: thingInfo(thing.kind).grid === 'edge' && isEnd(thing, at) }; }
      }
    }
  }

  /** The open door that someone here is walking through. */
  private doorwayAt(x: number, z: number): Thing | undefined {
    for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const door = this.edge(Math.floor(x), Math.floor(z), dx, dz);
      if (door && solidRadius(door) === 0 && Math.abs(dx ? x - door.x : z - door.z) < 0.45) return door;
    }
    return undefined;
  }

  /**
   * What a bridge makes of a spot: its floor, which carries people all the way across, the step off its end, or the deep water right beside it.
   * Tiles can't say so: under the middle of most bridges they are water, and the dry ones reach out past the sides. Whoever stood on those stood in the river.
   */
  byBridge(x: number, z: number): 'floor' | 'end' | 'river' | null {
    const near = this.level ? undefined : this.bridgesByTile.get(this.key(Math.floor(x), Math.floor(z)));
    if (!near) return null;
    let found: 'end' | 'river' | null = null;
    for (const d of near) {
      const dx = x - d.x, dz = z - d.z, along = Math.abs(dx * d.cos - dz * d.sin), across = Math.abs(dx * d.sin + dz * d.cos);
      if (across < d.wide && along < d.long) return 'floor';
      if (along >= d.long + NEAR_DECK.past) continue;
      if (across < d.wide) found = 'end'; else if (across < d.wide + NEAR_DECK.aside) found ??= 'river';
    }
    return found === 'river' && this.wading(x, z) < 1 ? null : found;
  }

  dry(x: number, z: number) {
    if (this.level) return this.floored(x, z);
    const bridge = this.byBridge(x, z);
    if (bridge === 'floor') return true;
    if (bridge === 'river') return false;
    const r = PLAYER_RADIUS * 0.7;
    return this.tileDry(x + r, z + r) && this.tileDry(x + r, z - r) && this.tileDry(x - r, z + r) && this.tileDry(x - r, z - r);
  }

  /** Right past the end of a bridge, where people step off it. The ground there is dry, also where it was laid over the water's edge. */
  private isOffBridge(x: number, z: number) {
    return this.bridgesByTile.get(this.key(Math.floor(x), Math.floor(z)))?.some(d => { const dx = x - d.x, dz = z - d.z; return Math.abs(dx * d.sin + dz * d.cos) < d.wide && Math.abs(dx * d.cos - dz * d.sin) < d.long + NEAR_DECK.past; }) === true && this.tileDry(x, z);
  }
  private tileDry(x: number, z: number) { const tile = tileAt(this.map, x, z); return tile !== undefined && tile !== 'water'; }

  /** From 0 on dry ground to 1 as far into the water as anyone can walk. */
  wading(x: number, z: number) {
    const { wild } = this.map;
    return !this.level && wild && !this.beyond(x, z) && !isPerched(this.map, x, z) && deckAt(wild.decks, x, z) === 0 && !this.isOffBridge(x, z) ? Math.min(1, Math.max(0, -wild.shore(x, z) / WADE, wild.coast?.wading(x, z) ?? 0)) : 0;
  }

  /** Whether the ground here is a bank that nobody can walk on. */
  steep(x: number, z: number) { return !this.level && (this.map.wild?.raised?.(x, z) ?? 0) > STEEP; }

  /** walls: false looks past walls and doors. */
  isFree(x: number, z: number, radius = PLAYER_RADIUS, walls = true) {
    if (this.beyond(x, z)) return this.hasRoom(x, z, radius) && this.clearOf(x, z, radius, walls);
    // A wall on the edge of an upper floor has it on one side only.
    if (this.level && !walls) return [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]].some(([dx, dz]) => this.floored(x + dx!, z + dz!)) && this.clearOf(x, z, radius, walls);
    return this.dry(x, z) && !this.steep(x, z) && this.clearOf(x, z, radius, walls);
  }
  /** Whether someone can walk here: also in the shallow edge of the water, where nothing can be put. */
  /** wades: also in a pool of the springs. */
  canWalk(x: number, z: number, wades = false) {
    if (this.beyond(x, z)) return (wades ? this.roomIn(x, z) >= PLAYER_RADIUS / 2 - 0.02 : this.hasRoom(x, z, PLAYER_RADIUS / 2)) && this.clearOf(x, z, PLAYER_RADIUS, true);
    return !this.steep(x, z) && (this.dry(x, z) || (!this.level && this.map.wild !== undefined && tileAt(this.map, x, z) !== undefined && this.wading(x, z) < 1)) && this.clearOf(x, z, PLAYER_RADIUS, true);
  }
  /** The solid spots of the cave walls around here that hold for this body, or undefined away from any. isFree and canWalk know nothing of them, because everyone has their own. */
  private wallsNear(x: number, z: number, by?: object): CaveWalls['solids'] | undefined {
    let found: CaveWalls['solids'] | undefined;
    for (const c of (by && this.cavesOf.get(by)) ?? this.caves) if (Math.abs(c.x - x) < c.reach && Math.abs(c.z - z) < c.reach) found = found ? [...found, ...c.solids] : c.solids;
    return found;
  }
  /** Whether a cave's wall is in the way of whoever stands here. Ask this besides isFree and canWalk wherever somebody is moved without `walk`. by: whose walls count. */
  inCaveWall(x: number, z: number, by?: object): boolean {
    return this.wallsNear(x, z, by)?.some(s => Math.hypot(s.x - x, s.z - z) < s.radius + PLAYER_RADIUS - TOUCH) ?? false;
  }
  /** Whether a cave's wall lies anywhere between two places. */
  caveBetween(from: { x: number; z: number }, to: { x: number; z: number }, by?: object): boolean {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
    for (let i = 1; i <= n; i++) if (this.inCaveWall(from.x + (to.x - from.x) * i / n, from.z + (to.z - from.z) * i / n, by)) return true;
    return false;
  }
  /** Whether a step there goes deeper into a cave's wall. Whoever is in one already can still come out. */
  private intoWall(body: Body, x: number, z: number): boolean {
    return this.wallsNear(x, z, body)?.some(s => { const gap = Math.hypot(s.x - x, s.z - z); return gap < s.radius + PLAYER_RADIUS - TOUCH && gap < Math.hypot(s.x - body.x, s.z - body.z) - 1e-6; }) ?? false;
  }
  /** Whether a dash that goes through trees gets past here: trees, bushes, small rocks and small things don't stop it. Water, cliffs, large rocks, walls, gates and buildings do. by: whose cave walls count. */
  canPass(x: number, z: number, by?: object) {
    if (this.beyond(x, z)) { if (!this.hasRoom(x, z, 0.05) && (this.inMarket(x, z) || !this.mountain!.atTree(x, z))) return false; }
    else if (this.steep(x, z) || !(this.dry(x, z) || (!this.level && this.map.wild !== undefined && tileAt(this.map, x, z) !== undefined && this.wading(x, z) < 1))) return false;
    for (const cave of (by && this.cavesOf.get(by as Body)) ?? this.caves) if (Math.abs(cave.x - x) < cave.reach && Math.abs(cave.z - z) < cave.reach && cave.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.radius + SLIM)) return false;
    return this.clearOf(x, z, SLIM, true, true);
  }
  /** How far something gets this way that goes through trees, up to `most`, and a little less or further where nobody could stand: whoever dashes there doesn't end up in a trunk. Both sides ask this. */
  passesTo(from: { x: number; z: number }, dir: number, most: number): number {
    const sin = Math.sin(dir), cos = Math.cos(dir), at = (long: number) => [from.x + sin * long, from.z + cos * long] as const, stands = (long: number) => { const [x, z] = at(long); return this.canWalk(x, z); };
    let long = 0;
    while (long < most) { const next = Math.min(most, long + 0.1), [x, z] = at(next); if (!this.canPass(x, z, from)) break; long = next; }
    if (stands(long)) return long;
    // Whichever is nearer: right behind what stands there, or in front of it.
    for (let off = 0.1, on = long >= most; off < long || on; off += 0.1) {
      if (on) { const [x, z] = at(long + off); on = off <= PAST_TRUNK && this.canPass(x, z, from); if (on && stands(long + off)) return long + off; }
      if (off < long && stands(long - off)) return long - off;
    }
    return 0;
  }
  /** One step of a dash that goes through trees. Where something stops it, they stop too, in front of any trunk. */
  private passes(body: Body, [dx, dz]: readonly [number, number]) {
    const far = Math.hypot(dx, dz), pieces = Math.ceil(far / 0.1), from = { x: body.x, z: body.z };
    for (let i = 1; i <= pieces; i++) {
      const x = from.x + dx * i / pieces, z = from.z + dz * i / pieces;
      if (!this.canPass(x, z, body) || (this.raises > 0 && tooSteep(this, body, x, z))) {
        for (let back = 0; back < 60 && !this.canWalk(body.x, body.z); back++) { const bx = body.x - dx / far * 0.1, bz = body.z - dz / far * 0.1; if (!this.canPass(bx, bz, body)) break; body.x = bx; body.z = bz; }
        return;
      }
      body.x = x; body.z = z;
      if (body.story !== undefined && this.flights.size) body.story = storyHere(this.flights, body, body.story);
    }
  }
  private roomIn(x: number, z: number) { const { u, v } = onMountain(x, z); return this.roomInPool(u, v); }
  private clearOf(x: number, z: number, radius: number, walls: boolean, /** Trees and other small scenery don't count. */ through = false) {
    // The same as going through solidsNear, but without making anything on the way. A world asks this about a million times while it starts.
    const cx = Math.floor(x), cz = Math.floor(z), hits = (s: Circle) => { const dx = s.x - x, dz = s.z - z, need = s.radius + radius; return Math.abs(dx) < need && Math.abs(dz) < need && Math.hypot(dx, dz) < need - 1e-6; };
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
      if (!this.known(tx, tz)) continue;
      const key = this.key(tx, tz), scenery = this.sceneryByTile.get(key), solids = this.solidsByTile.get(key), object = this.byTile.get(key), things = this.thingsByTile.get(key);
      if (scenery) for (const s of scenery) if (!(through && isSmall(s)) && hits(s) && !this.felled.has(s.id)) return false;
      if (solids) for (const s of solids) if (!(through && s.of !== undefined && !s.rail && (s.radius < LARGE || !this.rocks.has(s.of))) && hits(s.rail ? nearestOnRail(s.rail, x, z) : s) && (s.of === undefined || !this.felled.has(s.of))) return false;
      if (object && hits({ x: tx + 0.5, z: tz + 0.5, radius: OBJECTS[object.kind].radius })) return false;
      if (things) for (const thing of things) {
        const wide = solidRadius(thing);
        if (through && goesThrough(thing)) continue;
        if (wide > 0 && (walls || (thingInfo(thing.kind).grid !== 'edge' && !isFlight(thing))) && hits({ ...nearestOn(thing, { x, z }), radius: wide })) return false;
      }
    }
    return true;
  }

  /** All trees, rocks and so on that stop people on the 25 tiles around this one, or null if anything that was built or put there stops them too. For whoever asks about many steps from one tile, because `canWalk` looks for them anew at every point. */
  roundAround(tx: number, tz: number): Circle[] | null {
    const all: Circle[] = [];
    for (let z = tz - 2; z <= tz + 2; z++) for (let x = tx - 2; x <= tx + 2; x++) {
      if (!this.known(x, z)) continue;
      const key = this.key(x, z), object = this.byTile.get(key), scenery = this.sceneryByTile.get(key), solids = this.solidsByTile.get(key), things = this.thingsByTile.get(key);
      if (things?.some(t => solidRadius(t) > 0)) return null;
      if (scenery) for (const s of scenery) if (!this.felled.has(s.id)) all.push(s);
      if (solids) for (const s of solids) if (s.of === undefined || !this.felled.has(s.of)) all.push(s);
      if (object) all.push({ x: x + 0.5, z: z + 0.5, radius: OBJECTS[object.kind].radius });
    }
    return all;
  }

  /** Whether something that flies, this wide, is stopped here. Only tree trunks, large rocks, walls and shut doors do. It passes over water and anything lower. */
  stopsShot(x: number, z: number, radius: number, /** It goes through trees and rocks, and only walls, shut doors and cliffs stop it. */ through = false): boolean {
    if (this.beyond(x, z) ? !this.hasRoom(x, z, 0.05) : !this.level && (this.map.wild?.raised?.(x, z) ?? 0) > SHOT_HIGH) return true;
    const cx = Math.floor(x), cz = Math.floor(z), touches = (at: { x: number; z: number }, wide: number) => Math.hypot(at.x - x, at.z - z) < wide + radius;
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
      if (!through) for (const s of this.standing(tx, tz)) if ((TRUNKS.has(s.kind) || ((s.kind === 'rock' || s.kind === 'boulder') && s.radius >= LARGE)) && touches(s, s.radius)) return true;
      for (const s of this.solidsByTile.get(this.key(tx, tz)) ?? []) if (s.tall && touches(s, s.radius)) return true;
      for (const thing of this.thingsOn(tx, tz)) {
        const wide = solidRadius(thing);
        if (wide > 0 && (thingInfo(thing.kind).grid === 'edge' || (thing.kind === 'ruin_stone' && wide >= LARGE)) && touches(nearestOn(thing, { x, z }), wide)) return true;
      }
    }
    return false;
  }

  /** The nearest point of a built wall or shut door that stops something this wide here. */
  wallAt(x: number, z: number, radius: number): { x: number; z: number } | undefined {
    const cx = Math.floor(x), cz = Math.floor(z);
    let found: { x: number; z: number } | undefined, least = Infinity;
    for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) for (const thing of this.thingsOn(tx, tz)) {
      const wide = solidRadius(thing);
      if (wide <= 0 || thingInfo(thing.kind).grid !== 'edge') continue;
      const at = nearestOn(thing, { x, z }), far = Math.hypot(at.x - x, at.z - z);
      if (far < wide + radius && far < least) { found = at; least = far; }
    }
    return found;
  }

  /** Whether a shot this wide would get from one point to the other. */
  canShoot(from: { x: number; z: number }, to: { x: number; z: number }, radius: number): boolean {
    const parts = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
    for (let i = 1; i < parts; i++) if (this.stopsShot(from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts, radius)) return false;
    return true;
  }

  /**
   * Whether no wall is between someone and what they want to use up close: none that people built, no shut door, and none of a ruin, a cave or the market.
   * Trees, rocks and furniture are no walls. Both sides ask it, after they have asked how far away it is. from: the body that walks, because everyone has their own caves.
   */
  reaches(from: { x: number; z: number }, to: Thing | { x: number; z: number }): boolean {
    const { story = 0 } = from as Body;
    if (story !== this.level) return this.on(story).reaches(from, to);
    if (this.bathes(from)) return false;
    if ('kind' in to && 'state' in to && storyOf(to) !== story) return false;
    // Rocks in the browser have a kind and thistlehogs a state, but only things have both.
    const thing = 'kind' in to && 'state' in to ? to : null;
    // The nearest point of a door can be its end, which the next wall around the corner shares.
    const at = !thing || thingInfo(thing.kind).grid === 'edge' ? to : nearestOn(thing, from), far = Math.hypot(at.x - from.x, at.z - from.z);
    if (far < 0.01) return true;
    const dx = (at.x - from.x) / far, dz = (at.z - from.z) / far;
    const passes = (s: Circle) => {
      // What stands in the round spot of a stone is part of it, such as the tablet of a ruin.
      if (Math.hypot(at.x - s.x, at.z - s.z) < s.radius) return true;
      const on = Math.max(0, Math.min(far, (s.x - from.x) * dx + (s.z - from.z) * dz));
      return Math.hypot(from.x + dx * on - s.x, from.z + dz * on - s.z) >= s.radius * GRAZES;
    };
    for (let tz = Math.floor(Math.min(from.z, at.z)) - 1; tz <= Math.max(from.z, at.z) + 1; tz++) for (let tx = Math.floor(Math.min(from.x, at.x)) - 1; tx <= Math.max(from.x, at.x) + 1; tx++) {
      for (const wall of this.thingsOn(tx, tz)) {
        if (wall === thing || wall.id === thing?.id) continue;
        if (thingInfo(wall.kind).grid === 'edge') { const meet = solidRadius(wall) > 0 ? meets(wall, from, dx, dz) : null; if (meet !== null && meet < far - 0.02) return false; }
        else if (wall.kind === 'ruin_stone' && solidRadius(wall) >= LARGE && !passes({ x: wall.x, z: wall.z, radius: solidRadius(wall) })) return false;
      }
      if (this.known(tx, tz)) for (const s of this.solidsByTile.get(this.key(tx, tz)) ?? []) if (s.tall && !passes(s)) return false;
    }
    for (const cave of this.cavesOf.get(from) ?? this.caves) if (Math.hypot(cave.x - from.x, cave.z - from.z) < cave.reach + far && !cave.solids.every(passes)) return false;
    // The walls of the market are part of its painted ground. What stands against one counts as in front of it.
    if (this.market) for (let on = 0.15; on < far - 0.5; on += 0.15) if (this.inMarket(from.x + dx * on, from.z + dz * on) && !this.hasRoom(from.x + dx * on, from.z + dz * on, 0.05)) return false;
    return true;
  }

  /** The nearest place to stand, for joining when something was put where you last stood. */
  nearestFree(x: number, z: number, /** Whose cave walls count, if any do. */ by?: object): { x: number; z: number } {
    const free = (px: number, pz: number) => this.isFree(px, pz) && !(by && this.inCaveWall(px, pz, by));
    if (free(x, z)) return { x, z };
    const tx = Math.floor(x), tz = Math.floor(z);
    for (let ring = 0; ring < this.map.size; ring++)
      for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        if (free(tx + dx + 0.5, tz + dz + 0.5)) return { x: tx + dx + 0.5, z: tz + dz + 0.5 };
      }
    return { ...this.map.spawn };
  }

  isSticky(at: { x: number; z: number }) { return this.pace(at) < 1; }
  /** Nets that missed and lie on the ground, by number, and how much of their speed people keep in one. Both sides know them: see features/nets.ts. */
  readonly snags = new Map<number, { x: number; z: number; radius: number; pace: number }>();

  /** How much of their speed people keep here because of honey or a net on the ground: 1 without any. */
  private pace(at: { x: number; z: number }) {
    let pace = 1;
    for (const p of this.puddles.values()) if (Math.hypot(p.x - at.x, p.z - at.z) < p.radius) pace = Math.min(pace, p.deep ? VERY_STICKY : STICKY);
    for (const s of this.snags.values()) if (Math.hypot(s.x - at.x, s.z - at.z) < s.radius) pace = Math.min(pace, s.pace);
    return pace;
  }

  /** Big creatures that nobody can walk into. They move, so whoever runs them keeps this up to date, on both sides. */
  bodies: readonly Circle[] = [];
  private readonly bodiesOf = new Map<string, readonly Circle[]>();
  /** Replaces those of one owner, such as a boss, and leaves everyone else's. */
  setBodies(owner: string, bodies: readonly Circle[]) { this.bodiesOf.set(owner, bodies); this.bodies = [...this.bodiesOf.values()].flat(); }

  /** Who is tied to what, by the body that walks. They can go `long` tiles from there at most. Whoever ties them keeps this up to date, on both sides. */
  readonly tethers = new Map<object, { readonly x: number; readonly z: number; readonly long: number }>();

  /** Who is in a net, by the body that walks, and how much of their speed that leaves them, also in a dash. features/nets.ts keeps this up to date, on both sides. */
  readonly nets = new Map<object, number>();

  /** Whom a Blarebell zapped, by the body that walks, and how much of their speed that leaves them. They dash as ever. features/crags.ts keeps this up to date, on both sides. */
  readonly numb = new Map<object, number>();

  /** Whom honey doesn't slow down, by the body that walks. features/food.ts keeps this up to date, on both sides. */
  readonly sure = new Set<object>();

  /** Whose dash goes how many times as far, by the body that walks. features/food.ts keeps this up to date, on both sides. */
  readonly leaps = new Map<object, number>();

  /** How much faster somebody runs than they walk, by the body that walks (Dashing.runs). features/boots.ts keeps this up to date, on both sides. */
  readonly runs = new Map<object, number>();

  /** How many times as fast people are who hear the Running Song, by the body that walks (features/harp.ts), but not in a dash. */
  readonly hastes = new Map<object, number>();

  /** How much of their pace whoever a Huffball's tentacle holds keeps, by the body that walks (features/tendrils.ts). */
  readonly clung = new Map<object, number>();

  /** The walls of the small caves where puzzles were (rules/cave.ts), for whoever has none of their own in `cavesOf`: the group, and enemies. */
  caves: readonly CaveWalls[] = [];
  /** The same for one person, by the body that walks, because on the first trail everyone solves the puzzles by themselves. features/cave.ts keeps both up to date, and client/ui/features/cave.ts in the browser. */
  readonly cavesOf = new Map<object, readonly CaveWalls[]>();

  /** One step of a person, who honey and nets slow down and who big creatures and threads stop. Enemies use walk() and mind none of them. quick: how much faster their boots make them, but not in a dash. */
  stride(body: Body, move: Move, quick = 1) {
    if (move.to) { [body.x, body.z, body.story] = move.to; if (!body.story) this.keepOut(body); return; }
    if ((body.story ?? 0) !== this.level) { this.on(body.story).stride(body, move, quick); return; }
    const keeps = Math.min(move.dash || this.sure.has(body) ? 1 : this.pace(body), this.nets.get(body) ?? 1, move.dash ? 1 : this.numb.get(body) ?? 1, this.clung.get(body) ?? 1), pace = keeps < 1 ? keeps / Math.max(1, Math.hypot(move.dx, move.dz)) : 1;
    const { x, z } = body;
    quick *= this.hastes.get(body) ?? 1;
    if (move.pull && move.through) this.passes(body, move.pull);
    else this.walk(body, pace === 1 ? move : { ...move, dx: move.dx * pace, dz: move.dz * pace }, true, move.dash ? this.leaps.get(body) ?? 1 : move.run ? quick * (1 + (this.runs.get(body) ?? 0) * (this.leaps.get(body) ?? 1)) : quick);
    this.keepOut(body);
    const tie = this.tethers.get(body);
    if (tie) this.holdBack(body, tie, Math.max(tie.long, Math.hypot(x - tie.x, z - tie.z)), { x, z });
  }
  /** At the end of a thread people slide around in a circle. Someone who is already too far away can only come closer. */
  private holdBack(body: Body, tie: { x: number; z: number }, long: number, from: { x: number; z: number }) {
    const dx = body.x - tie.x, dz = body.z - tie.z, away = Math.hypot(dx, dz);
    if (away <= long + 1e-6) return;
    const x = tie.x + dx / away * long, z = tie.z + dz / away * long, to = this.isFree(x, z) && !this.intoWall(body, x, z) ? { x, z } : from;
    body.x = to.x; body.z = to.z;
  }

  /** Moves someone to the edge of any big creature they are in, if there is ground there. Says whether it did. */
  keepOut(body: { x: number; z: number }, /** Whose cave walls count, if the body is only a copy of them. */ by: object = body): boolean {
    let moved = false;
    for (const s of this.bodies) {
      const dx = body.x - s.x, dz = body.z - s.z, gap = Math.hypot(dx, dz), need = s.radius + PLAYER_RADIUS;
      if (gap >= need - 1e-6) continue;
      const way = gap > 0.05 ? Math.atan2(dx, dz) : 0;
      // Against a tree or a wall it lets them slip past instead of holding them.
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
        const x = s.x + Math.sin(way + turn) * need, z = s.z + Math.cos(way + turn) * need;
        if (Math.hypot(x - body.x, z - body.z) < need && this.isFree(x, z) && !this.inCaveWall(x, z, by)) { body.x = x; body.z = z; moved = true; break; }
      }
    }
    return moved;
  }

  /**
   * Along the edge of water, a bank or whatever else holds someone up, by turning the step away from it as little as it takes. Only along x or z, as it was once, people
   * caught on every round edge that lay at a slant to both, such as a pond's. It always gets them further the way they walk, so nobody can shake to and fro.
   */
  private slides(body: Body, move: Move, scale: number, goes: (x: number, z: number) => boolean) {
    const much = Math.min(scale, 0.25 / Math.hypot(move.dx, move.dz)), dx = move.dx * much, dz = move.dz * much;
    for (const [cos, sin] of TURNED) for (const side of [1, -1]) if (goes(body.x + (dx * cos - side * dz * sin) * cos, body.z + (dz * cos + side * dx * sin) * cos)) return true;
    return false;
  }

  /** One step of walking. Changes the body. person: enemies and animals stay on their side of the bridge to the mountain. quick: so many times as fast, or in a dash as far. */
  walk(body: Body, move: Move, person = false, quick = 1) {
    if ((body.story ?? 0) !== this.level) { this.on(body.story).walk(body, move, person, quick); return; }
    if (move.pull) {
      // Also in pieces. It never turns anyone.
      const [x, z] = move.pull, { facing } = body, far = Math.hypot(x, z) / (WALK_SPEED * STEP_MS / 1000), pieces = Math.ceil(far);
      for (let i = 0; i < pieces; i++) this.walk(body, { dx: x / Math.hypot(x, z) * far / pieces, dz: z / Math.hypot(x, z) * far / pieces }, person);
      body.facing = facing;
    }
    const length = Math.hypot(move.dx, move.dz);
    if (length < 0.01) return;
    if (move.dash) {
      // In pieces no longer than a walking step, so that it can't jump over anything thin.
      const far = (DASH.steps[move.dash - 1] ?? 0) * quick / (WALK_SPEED * STEP_MS / 1000), pieces = Math.ceil(far), share = far / pieces / length;
      for (let i = 0; i < pieces; i++) this.walk(body, { dx: move.dx * share, dz: move.dz * share }, person);
      return;
    }
    const scale = (WALK_SPEED * STEP_MS) / 1000 / Math.max(1, length) * quick * (1 - WADE_SLOW * this.wading(body.x, body.z)) * (person ? paceAt(this.shoreOfPool(body.x, body.z)) : 1);
    // Nobody steps over a cave's wall, however fast they are.
    const long = length * scale;
    if (long > LONG && this.wallsNear(body.x, body.z, body)) {
      const pieces = Math.ceil(long / LONG), share = 1 / pieces / Math.max(1, length);
      for (let i = 0; i < pieces; i++) this.walk(body, { dx: move.dx * share, dz: move.dz * share }, person, quick);
      return;
    }
    body.facing = Math.atan2(move.dx, move.dz);
    let x = body.x + move.dx * scale, z = body.z + move.dz * scale;
    // On the rock where newcomers begin, its own circles don't count until they step off.
    if (isPerched(this.map, body.x, body.z)) {
      ({ x, z } = alongPerch(this.map.wild!, x, z));
      if (isPerched(this.map, x, z)) { body.x = x; body.z = z; return; }
    }
    // An open door leads you through its middle, because the keys walk at a slant to the walls.
    const door = this.doorwayAt(x, z);
    // Both halves of a double door are one wide way, so nobody is led to the middle of one.
    if (door && !(door.kind === 'door' && pairsOf(this.ofKind('door')).get(door.id)?.door.state.open)) {
      const alongZ = Number(door.state.turn) % 2 === 1, pull = (at: number, middle: number) => at + Math.max(-GUIDE, Math.min(GUIDE, middle - at));
      if (Math.abs(alongZ ? move.dx : move.dz) > length * 0.3) { if (alongZ) z = pull(z, door.z); else x = pull(x, door.x); }
    }
    // Stairs lead you up through their middle in the same way.
    for (const stairs of this.flights) if (storyOf(stairs) === this.level || storyOf(stairs) === this.level - 1) {
      if (Math.abs(stairs.x - x) > 3 || Math.abs(stairs.z - z) > 3 || !isOn(stairs, { x, z }, 0.35)) continue;
      const { u, v } = onFlight(stairs, { x, z }), from = onFlight(stairs, body), long = sizeOf(stairs).long;
      // Not whoever walks past beside them, or leaves the landing.
      if (storyOf(stairs) !== this.level && (from.u < 0 || (from.u > long - LANDING && u >= from.u))) continue;
      if ((Math.abs(from.v) < sizeOf(stairs).wide / 2 + 0.1) && Math.abs(u - from.u) > Math.hypot(u - from.u, v - from.v) * 0.3 && u < long + 0.35) ({ x, z } = offFlight(stairs, u, v - Math.max(-GUIDE, Math.min(GUIDE, v))));
    }
    // Slide around round things, more than once so that corners between two of them settle.
    // The ends of walls come later, or you would catch on every joint of a long wall.
    let touched: Circle | undefined, wedged = false;
    const walls = this.wallsNear(x, z, body);
    for (let pass = 0; pass < 3; pass++) for (const s of walls ? [...this.solidsNear(x, z), ...walls] : this.solidsNear(x, z)) {
      if (pass === 0 && s.tip) continue;
      const dx = x - s.x, dz = z - s.z, gap = Math.hypot(dx, dz), need = s.radius + PLAYER_RADIUS;
      if (gap < need && gap > 1e-6) { x = s.x + (dx / gap) * need; z = s.z + (dz / gap) * need; wedged ||= touched !== undefined && touched !== s; touched = s; }
    }
    // Between two round things, such as two roots, the one would push you back out of the corner and you would walk in again, over and over. Whoever stands in one already is still pushed out.
    wedged &&= !move.pull && this.canWalk(body.x, body.z);
    // A cave's wall is a row of round spots, and in the dent between two of them the same would happen.
    const leans = walls !== undefined && touched !== undefined && walls.includes(touched as CaveWalls['solids'][number]) && !this.inCaveWall(body.x, body.z, body);
    const beyond = this.beyond(x, z);
    if (!person && beyond !== this.beyond(body.x, body.z)) return;
    // The mountain's cliffs already keep people off just before the line where the painted land begins. Asked only past that line, they would be moved back over it
    // and walk up to it again, over and over.
    const atCliff = beyond || (person && this.mountain?.nearRim(x, z) === true);
    const wades = atCliff && person && this.shoreOfPool(x, z) > -1 && climbs(body, { x, z });
    if (atCliff) {
      const at = { x, z };
      if (!this.inMarket(x, z)) this.mountain!.keepClear(at, wades ? this.roomInPool : undefined);
      else {
        this.market!.keepIn(at);
        // Outside the market nothing is known of its cliffs, so whoever is moved back out stops where they were and slides along.
        if (!this.beyond(body.x, body.z) && !this.beyond(at.x, at.z)) {
          const px = at.x - x, pz = at.z - z, far = Math.sqrt(px * px + pz * pz), back = far > 1e-6 ? ((at.x - body.x) * px + (at.z - body.z) * pz) / far : 0;
          if (back > 0) { at.x -= px / far * back; at.z -= pz / far * back; }
        }
      }
      ({ x, z } = at);
    }
    // Slide along water and the world's edge. A cliff never moves anyone against the way they walk, or they would shake in its corners.
    const goes = (toX: number, toZ: number) => {
      if (((atCliff || wedged || leans) && (toX - body.x) * move.dx + (toZ - body.z) * move.dz < 1e-6) || !this.canWalk(toX, toZ, wades) || (walls && this.intoWall(body, toX, toZ)) || (this.raises > 0 && tooSteep(this, body, toX, toZ))) return false;
      body.x = toX; body.z = toZ;
      return true;
    };
    if (!goes(x, z) && !(person && !atCliff && this.slides(body, move, scale, goes)) && !goes(x, body.z)) goes(body.x, z);
    if (body.story !== undefined && this.flights.size) body.story = storyHere(this.flights, body, body.story);
  }
}
