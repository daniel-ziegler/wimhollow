// Draws wild land a chunk at a time, as you come near it.
import { shareMs } from '../../calm';
import { formOf, pathOf } from '../../../rules/wall-forms';
import * as THREE from 'three';
import { grassTints, tintsSlowly, sunUnder } from '../areas/flora';
import { Heaps, heapsSlowly } from '../areas/heaps';
import { AreaThings, shadesOf } from '../areas/things';
import { deckAt } from '../../../rules/decks';
import { CHUNK, chance, noise } from '../../../rules/forest';
import { chunkOf, type Cleared, type Land } from '../../../rules/land';
import type { Scenery, WorldMap } from '../../../rules/map';
import { rareTreesOf, type RareWood } from '../../../rules/chopping';
import { RARE_LOOKS } from '../../../rules/rare-tree';
import { OBJECTS } from '../../../rules/objects';
import { isRug, outOf, roomOf as pieceRoom, standsOf } from '../../../rules/furniture';
import { solidRadius, thingInfo } from '../../../rules/things';
import { LAMPLIGHT, LATE, lateShadows, SKY, type Lamp } from '../sky';
import { LIGHT } from '../palette';
import { Clippings, type Grown } from './clippings';
import type { Bits } from '../features/bits';
import { PIECES as LOOSE } from '../../makings/matter';
import { Flapkins } from './flapkins';
import { Fireflies, flowerLamp } from './night';
import type { LandView, Look } from '../land';
import { pathsAre } from '../../steed/paths';
import { floorAt } from '../../../rules/spots';
import type { Held } from './held';
import { makePaint, type Paint } from './paint';
import { wornByPuzzles } from './puzzle-ground';
import { wornBySpirit } from './spirit-ground';
import { clearedAround, clearing, growBed, nearestFirst, NUMBERS, PLAIN, PLANTS, solidsUnder, wornAt, wornInHollow, type Bed, type Solid } from './plants';
import { logCovers } from '../features/hollow-log';
import { HollowThings } from './hollow-things';
import { layOut, type Plot } from './plot';
import { IN_WATER, Ripples } from './ripples';
import { CoastView } from '../coast/coast';
import { tideAt } from '../coast/waves';
import { seaMap } from '../coast/line';
import { bankMap, bankSlowly } from '../coast/bank';
import { CoastLine } from '../coast/line';
import { Drops } from '../coast/drops';
import { campLight } from './camp-ground';
import { MINDS } from './bridge-ways';
import { dirtAt, drawnSlowly, drawnWild, mapsOf, sizeOf } from './land-maps';
import { CLUMPS } from './rocks';
import { riverBand, riverStones, shoreAt } from './river';
import { Pieces } from '../pieces';
import { MORE } from './answers';
import { Tread } from './tread';
import { ahead } from '../ahead';
import { Clearing, clearing as making } from '../clearing';
import { openAt, Opening } from '../opening';
import { Masks } from './hidden';
import { clumpOf } from '../../../rules/solid-rocks';
import { CROWN, growShapes, isLeafy, NO_SHAPES, RARES, type Blob, type Shape } from './shapes';
import { CUT, soilCovers, stanceOf } from './trunks';
import { Unseen } from './unseen';
import { cornerOf, heights, onBank } from '../waterfall/bank';
import { PIECES } from '../waterfall/picture';
import { drawnShore } from '../waterfall/water';
import { Waterfall } from '../waterfall/waterfall';
import { fromMarket } from '../../market-place';
import { Market } from '../market/market';
import { cutGround, FOREST_ENDS, Mountain } from '../mountain/mountain';
import { besideStream } from '../../../rules/waterfall';
import { hasGround, heightAt, onMountain, snowIn } from '../mountain/ground';
import { mountainPath, withMountainPath } from '../../../rules/mountain-path';
import { feet } from './feet';
import { coming, fromAbove, pickUp } from './grown';
import { copyHoles, noHoles, type Behind, type Holes, type Stirred } from '../backdrop';
import { STYLE, usualSettings, type ForestSettings } from './style';

/** Points of the ground map along each tile. The largest land has fewer, or a phone couldn't hold the map. */
const dotsOn = (size: number) => (size > 600 ? 3 : 4);
const SPARE = 1; // chunks kept ready just off the screen
/** How long a picture may spend on chunks just off its edge, in milliseconds: as you walk, and behind the loading screen. */
const GROW_MS = { walking: 3, close: 8, /** For what comes only where you are heading. */ coming: 3, /** However much the shore beside it took. */ least: 1.5, /** Each picture behind the loading screen costs as much again, so there are few of them. */ hurried: 200, /** And while light covers the screen for a moment. */ veiled: 60 };
/** The longer the closer the next one comes. Once it can be seen all of it has to be made at once, which stops the picture. */
const growFor = (far: number) => GROW_MS.walking + (GROW_MS.close - GROW_MS.walking) * Math.min(1, Math.max(0, (SPARE * CHUNK - far) / (SPARE * CHUNK - EDGE)));
/** This close to the picture, in tiles, a chunk that has begun to grow is finished at once: the backdrop is drawn a little wider than the picture. */
const EDGE = 3.5;
/** How long a picture may grow land where you are about to be moved, in milliseconds. */
const AHEAD_MS = 12, AHEAD_SLOW = 40;
/** How far ahead of somebody who walks or rides land begins to grow, in seconds. */
const HEADS = 1.2;
/** How long a picture may spend on chunks that grow again, in milliseconds. */
const AGAIN_MS = 3;
const FALL_SECONDS = 0.9;
const TREE_HEIGHT = 9.5; // a tall tree, for finding what can be seen
const UP = new THREE.Vector3(0, 1, 0);
const LEAN = new THREE.Matrix4(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), ABOUT = new THREE.Quaternion(), SIZE = new THREE.Vector3(); // for `put`
/** How far you can walk, in tiles, before the backdrop has left out the treetops at the new place. */
const ROOM = 2;
/** How far a treetop is from the line down the middle of your body, in tiles on the screen, when it begins to open and when it is all open. It covers one side of you at the first, and nothing opens beside you, which Becca asked for. */
const SOON = 0.12, FULL = -0.25;
/** This near, the backdrop already leaves out the treetops around you, so that the opening doesn't have to wait for it. They stay whole until then. */
const READY = 1.7;
/** Seconds until trees that nobody comes near any more go back to the shape that can't open, so that walking past many doesn't sort them all each time. */
const RESTS = 1.5;
/** How much wider the opening around you is in a fight. */
const IN_FIGHT = 1.5;
const copied = new THREE.Matrix4(), middleOf = new THREE.Vector3(), rooms = new WeakMap<THREE.BufferGeometry, THREE.Sphere>();
/** What all the leaves of a treetop fit into, by where each of them is fixed. */
function roomOf(shape: THREE.BufferGeometry): THREE.Sphere {
  let room = rooms.get(shape);
  if (!room) {
    const at = shape.getAttribute('aAt'), box = new THREE.Box3(); room = new THREE.Sphere();
    for (let i = 0; i < at.count; i++) box.expandByPoint(middleOf.set(at.getX(i), at.getY(i), at.getZ(i)));
    box.getCenter(room.center);
    for (let i = 0; i < at.count; i++) room.radius = Math.max(room.radius, middleOf.set(at.getX(i), at.getY(i), at.getZ(i)).distanceTo(room.center));
    rooms.set(shape, room);
  }
  return room;
}
const MIDDLE = 0.5; // how high the middle of a person is
/** How far your head and your feet are from that on the screen. */
const HEAD = 0.5, FEET = 0.3;
/** Wim's opening: how large it is next to yours, how far Wim reaches up and down from its middle, and after how many tiles of its way trees are put in order again, so that those around it can open. */
const WIM = { share: 0.5, reach: 0.2, moves: 1 } as const;

/** How a kind of scenery is drawn here. The rest of what stands in the Hollow is in hollow-things.ts. Scenery there has a look of its own. */
const shapeOf = ({ kind, look }: Scenery): Shape | null =>
  kind === 'oak' || kind === 'hollowtree' ? kind : kind === 'bush' ? (look === undefined ? 'bush' : 'hollowbush') : kind === 'rock' ? (look === undefined ? 'rock' : 'hollowrock') : null;
/** How things shake when they are struck. push: how fast they lean over, for each tile of their height. stiff and slows: how they swing back. rustles: how far their leaves fly about, in tiles. */
const SHAKES = { tree: { push: 0.55, stiff: 210, slows: 5.5, rustles: 0.05 }, bush: { push: 5.5, stiff: 240, slows: 9, rustles: 0.045 } } as const;
/** How long plants move after a gust, in seconds, how far they lean out of it and how high they are at most, in tiles. */
const BLOWS = 1, LEANS = 0.7, PLANT = 1.4;
/** The room that things take up while they shake or fall, in tiles at size 1. */
const ROOMS = { bush: { reach: 1.5, tall: 1.8 }, tree: { reach: 3.4, tall: 5.5 }, fall: { reach: 6.5, tall: 5.5 } } as const;
interface Shaken { item: Scenery; x: number; z: number; speedX: number; speedZ: number; rustle: number; push: number; stiff: number; slows: number; rustles: number }
const RAY = new THREE.Ray(), BACK = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), MET = new THREE.Vector3();
/** What a blade can reach of a shape: the corners of its lowest triangles, three by three. */
function lowPart(g: THREE.BufferGeometry): Float32Array {
  // `position` is only how far a leaf or a line reaches out from there. Leaves and what is behind them are 0 and 1 in `w`, and ink lines are 3 and more.
  const p = g.getAttribute('aAt'), index = g.index, all: number[] = [], many = index?.count ?? p.count;
  for (let i = 0; i < many; i += 3) { const own = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k); if (own.every(k => p.getY(k) < 2 && p.getW(k) > 1.5 && p.getW(k) < 2.5) && own.some(k => p.getY(k) > 0.05)) for (const k of own) all.push(p.getX(k), p.getY(k), p.getZ(k)); }
  return new Float32Array(all);
}
/** What comes off the ground with something that bursts: earth where nothing grows, and spores in the Mushroom Hollow. */
const CRUMBS = [0xa88458, 0x8a6a48, 0xc2a06c], SPORES = [0xf0a3c8, 0xb48ae0, 0xfff3c0];
const isTree = (s: Scenery) => s.kind === 'oak' || s.kind === 'hollowtree';

/** A rare tree, which is a thing and no scenery. up: on the mountain, where the ground isn't the forest's. */
interface Rare { item: Scenery; wood: RareWood; up: boolean; /** It is gone from the land, and only shows until it has turned into light. */ left?: true }
/** Each glows at night, so that people see it from far away. */
const RARE_LIGHT = { golden: LAMPLIGHT.gold, moon: LAMPLIGHT.blue, ember: LAMPLIGHT.rose } as const;
const versionsOf = (shape: Shape, all: number) => (shape === 'oak' || shape === 'hollowtree' ? Math.max(0, all - RARES[shape]) : all);

/** stub: only its stump. */
interface Copy { item: Scenery; tilt: number; stub: boolean }
interface Chunk { cx: number; cz: number; ground: THREE.Mesh; plants: THREE.Mesh<THREE.InstancedBufferGeometry>; bed: Bed; scenery: Scenery[]; cleared: Uint8Array; /** What people put there, when its plants last grew. */ placed: string; /** Whether its plants have grown. */ planted: boolean; /** Whether its light and ground have to be worked out too, and not only its plants. */ light: boolean; /** What is left to do on it, a little in each picture. */ job: Generator<void> | null; /** Its flowers that shine at night, if it has some. */ lamp: Lamp | null }
/** How far outside a chunk, in tiles, something still keeps its plants away. */
const NEAR = 2;
/** How far from a chunk something still matters to what grows in it: a large carpet reaches further than all else. */
const nearOf = ({ r }: Solid) => Math.max(NEAR, r + 1);
/** What lies flat in a camp, by half its width and depth. Nobody is stopped by it, but no grass comes up through it. Round things have one number. */
const FLAT: { readonly [look: string]: readonly [wide: number, deep?: number] } = { warrug: [2.65], dancering: [1.9], roundbed: [1.05], bedroll: [0.52, 0.77], flowerbed: [0.84, 0.58] };
/** Four spots that cover a rectangle around 0, 0 up to its corners. */
const fourOver = (wide: number, deep: number) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ x: x! * wide / 2, z: z! * deep / 2, r: Math.hypot(wide, deep) / 2 }));
/** For how many pictures at most the trees wait until the backdrop has drawn all of them, and how many tiles you can go meanwhile. */
const WAITS = 4, WAITS_WITHIN = 2.5;
/** Half as wide as the shade of a tree's trunk, in tiles. */
const TRUNK_SHADE = 0.3;

/** What lies underfoot, as far as a blow can tell. `wet`: any ground on a rainy day. */
export type Ground = 'water' | 'snow' | 'sand' | 'wet' | 'land';
/** How long grass lies flat after something heavy, in seconds. */
const LIES = 1;
/** Fewer plants than 4 on a tile, here for a square of 2 by 2, are only the edge of a path, or something single in a crack. Grass has about 14. */
const SPARSE = 16;

/** What takes longest of a land's view, made one after the other before it, for the next one of this land. */
let begun: { map: WorldMap; wild: ReturnType<typeof drawnWild>; tints?: THREE.DataTexture; bank?: ReturnType<typeof bankMap>; line?: CoastLine } | null = null;
export function* beforeForest(map: WorldMap): Generator<void> {
  if (!map.wild) return;
  const made: NonNullable<typeof begun> = { map, wild: yield* drawnSlowly(map.wild) }, { margin, along } = sizeOf(map, made.wild); yield;
  made.tints = yield* tintsSlowly(made.wild, -margin * CHUNK, along * CHUNK, campLight(map)); yield;
  made.bank = yield* bankSlowly(made.wild); yield;
  if (made.wild.coast) made.line = yield* CoastLine.slowly(made.wild.coast, map.size);
  yield* heapsSlowly(map.scenery);
  begun = made; yield;
}

export class ForestView implements LandView {
  readonly group = new THREE.Group();
  /** What backdrop.ts draws. */
  get backdrop(): Behind { const all = [...this.chunks.values()]; return { trees: this.stands.map(s => s.mesh), plants: all.map(c => c.plants), ground: all.map(c => c.ground), stirred: this.stirred(), arranged: this.arranged, holes: this.holes(), cleared: this.thinned, leaveOut: this.paint.trees.uniforms.uHole!.value, left: this.left }; }
  private readonly clearings = noHoles();
  private readonly thins = new Clearing<number>();
  /** Those that the backdrop leaves out from its next one on. A new set each time, because the one that shows goes by its own. */
  private thinned: ReadonlySet<number> = new Set();
  private holes(): Holes {
    const { uMe, uWim } = this.paint.values, [mine, wims] = this.clearings, { open } = this.settings;
    if (this.opened) mine.set(uMe.value.x, uMe.value.y, uMe.value.z, open * (this.fighting && !making.on ? IN_FIGHT : 1) * 1.2 + ROOM); else mine.set(0, 0, 0, 0);
    if (this.wim.opened) wims.set(uWim.value.x, uWim.value.y - MIDDLE, uWim.value.z, open * WIM.share * 1.2 + ROOM); else wims.set(0, 0, 0, 0);
    return this.clearings;
  }
  /** Where plants still move from a gust, and for how many more seconds. */
  private gusts: { x: number; z: number; reach: number; left: number }[] = [];
  private stirred(): Stirred[] {
    const high = (x: number, z: number) => this.wild.raised?.(x, z) ?? 0, all: Stirred[] = this.gusts.map(({ x, z, reach }) => ({ x, y: high(x, z), z, reach: reach + LEANS, tall: PLANT }));
    const add = ({ x, z, size }: Scenery, { reach, tall }: { reach: number; tall: number }) => all.push({ x, y: high(x, z), z, reach: reach * size, tall: tall * size });
    for (const [id, { item }] of this.struck) if (!this.falling.has(id)) add(item, isTree(item) ? ROOMS.tree : ROOMS.bush);
    for (const { item } of this.falling.values()) add(item, ROOMS.fall);
    for (const { item, falls } of this.moved.values()) add(item, falls ? ROOMS.fall : ROOMS.tree);
    return all;
  }
  /** Called with the holes of the backdrop that shows now, whose treetops are then drawn on top of it. */
  private readonly left = (holes: Holes, cleared: ReadonlySet<number>) => {
    copyHoles(this.paint.nearby.uniforms.uHole!.value as Holes, holes);
    const open = holes.filter(hole => hole.w > 0);
    for (const { mesh, near, list } of this.stands) if (near) {
      // Only the trees that reach into one of the holes. The rest would be worked out corner by corner and then left out.
      const { center, radius } = roomOf(mesh.geometry); let many = 0;
      if ((open.length || cleared.size) && mesh.visible) for (let i = 0; i < mesh.count; i++) {
        const { id } = list[i]!.item, clears = cleared.has(id);
        if (!clears && !open.length) continue;
        mesh.getMatrixAt(i, copied); copied.elements[15] = clears ? 2 + this.thins.of(id) : 1;
        if (clears) { near.setMatrixAt(many++, copied); continue; }
        // Some of its numbers say other things, such as how much it is struck, so its size comes from the ones that only say that.
        const e = copied.elements, size = Math.max(Math.hypot(e[0]!, e[1]!, e[2]!), Math.hypot(e[4]!, e[5]!, e[6]!), Math.hypot(e[8]!, e[9]!, e[10]!));
        const { x, y, z } = center, at = [e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!] as const;
        if (!open.some(hole => { middleOf.set(at[0] - hole.x, at[1] - hole.y - 0.5, at[2] - hole.z); return Math.hypot(middleOf.dot(this.right), middleOf.dot(this.up)) < hole.w + radius * size + 0.1; })) continue;
        near.setMatrixAt(many++, copied);
      }
      near.visible = many > 0; near.count = many;
      if (many) { near.instanceMatrix.clearUpdateRanges(); near.instanceMatrix.addUpdateRange(0, many * 16); near.instanceMatrix.needsUpdate = true; }
    }
  };
  private arranged = 0;
  /** Whether the backdrop has drawn some of the trees but not all of them. If they were put in other places now, it would have to begin again, and where pictures are slow that happened with nearly every one. So they wait. */
  halfway = false;
  /** How many tiles past the edge of the picture the backdrop shows. */
  beyond = 1.4;
  private waited = 0;
  readonly lookFrom = fromAbove();
  readonly shadows = false; // the ground map has them
  readonly settings: ForestSettings = usualSettings();
  /** Chunks in and around the picture that haven't grown yet. */
  missing = 0;
  /** The same, without what lies just off the screen. */
  lacks = 0;
  /** Whether anything still has to grow again, also out of sight. */
  get regrows() { return this.due.size > 0; }
  /** Whether land was missing that shows, as this picture began. */
  lacking = false;
  /** Whether light covers the screen for a moment, as on the way home (client/bound.ts). */
  veiled = false;
  /** While nobody sees the picture, everything grows as fast as it can. */
  hurried = false;
  /** Where you are about to be moved, for whom the land there grows ahead. */
  ahead: { x: number; z: number } | null = null;
  /** The last of those, and for how many more seconds its land stays. It is told a few pictures before the view gets there, and without this all of it was dropped in between and grown once more at once. */
  private lately: { at: { x: number; z: number }; left: number } | null = null;

  private wild;
  private pathed = false;
  private readonly along: number; // chunks along the ground map
  private readonly dots: Uint8Array<ArrayBuffer>;
  private readonly map: THREE.DataTexture;
  /** The sunlight in the map once more, for dusk and night, when the light comes from the other side. */
  private readonly late: Uint8Array<ArrayBuffer>;
  private readonly lateMap: THREE.DataTexture;
  private readonly pieces: readonly Pieces[];
  private readonly moons;
  private readonly fireflies: Fireflies;
  private readonly flapkins = new Flapkins((cx, cz) => this.inTheWay(cx, cz));
  private readonly paint: Paint;
  /** Blades of grass that were cut off. They fly in front of everything still, so whoever cuts them draws them (combat.ts). */
  readonly clippings: Clippings;
  private readonly right: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private readonly away: THREE.Vector3;
  /** Treetops keep their light of the day. Only the color of it changes. */
  private readonly sun = new THREE.Vector3(...LIGHT.from).normalize();
  private readonly chunks = new Map<number, Chunk>();
  private shapes: Record<Shape, THREE.BufferGeometry[]> = NO_SHAPES.shapes;
  /** Treetops and bushes come twice: `whole`, and soon after the start also without what their leaves always hide. What opens, falls or has leaves of another size is whole. */
  private readonly stands: { shape: Shape; version: number; whole: boolean; mesh: THREE.InstancedMesh; /** The same treetops, for those that open around you. */ near: THREE.InstancedMesh | null; /** What each of its copies is, in their order. */ list: Copy[] }[] = [];
  private readonly falling = new Map<number, { item: Scenery; seconds: number }>();
  /** What was struck a moment ago and still shakes, by its id. */
  private readonly struck = new Map<number, Shaken>();
  /** Trees that people are cutting, and for how many more pictures any of those moves. */
  private readonly held = new Map<number, Held>();
  /** Those that just moved, for how many more pictures, and whether they fall. */
  private readonly moved = new Map<number, { item: Scenery; left: number; falls: boolean }>();
  private canopy: readonly Scenery[] = [];
  private crowns: Record<'oak' | 'hollowtree', Blob[][]> = NO_SHAPES.crowns;
  /** Where the Mushroom Hollow and the paths are, one point for each tile. */
  private readonly place: THREE.DataTexture;
  /** Where the land ends in the sea, for rain. */
  private readonly sea: THREE.DataTexture | null;
  private readonly hollow: HollowThings | null;
  private river: THREE.Group | null = null;
  private readonly shore: CoastView | null = null;
  private readonly drops: Drops | null = null;
  private readonly ripples: Ripples;
  private readonly tread = new Tread();
  private readonly unseen: Unseen;
  /** How far the treetops are open around you, from 0 to 1, whether the trees there can open, and for how long none had to. */
  private readonly open = new Opening();
  private opened = false;
  /** Whether you were in a fight in the last picture, and how much wider your opening is by now. */
  private fighting = false; private wider = 1;
  private rested = Infinity;
  /** The same for Wim, and where it was when the trees were last put in order. */
  private readonly wim = { open: new Opening(), opened: false, rested: Infinity, x: 0, z: 0 };
  /** The shapes that also come without what is hidden. */
  private readonly closed = new Set<THREE.BufferGeometry>();
  private gone = false;
  private planted = false;
  private stale = true;
  private last: Look | null = null;
  private drawnAt = { x: 1e9, z: 1e9, wide: 0, tall: 0 };
  private readonly fine: number;
  private readonly areas: AreaThings | null = null;
  private readonly heaps: Heaps | null = null;
  private readonly groundShape = new THREE.PlaneGeometry(CHUNK, CHUNK).rotateX(-Math.PI / 2).translate(CHUNK / 2, 0, CHUNK / 2);
  /** What every plant is drawn on, and the same with more corners, for the few places where someone bends them. Both look the same for plants at rest. */
  private readonly card = new THREE.PlaneGeometry(1, 1);
  private readonly bendy = new THREE.PlaneGeometry(1, 1, 2, 3);
  /** The same for the bank at the waterfall, which isn't flat. */
  private readonly bankShape = new THREE.PlaneGeometry(CHUNK, CHUNK, PIECES, PIECES).rotateX(-Math.PI / 2).translate(CHUNK / 2, 0, CHUNK / 2);
  private readonly waterfall: Waterfall | null = null;
  /** Chunks grown past the first edges of the map. */
  private readonly margin: number;
  readonly mountain: Mountain | null = null;
  private readonly market: Market | null = null;

  constructor(private land: Land) {
    const had = begun?.map === land.map ? begun : null; begun = null;
    this.wild = had?.wild ?? drawnWild(land.map.wild!); pathsAre(land.map, this.wild.path);
    this.away = this.lookFrom.clone().negate();
    this.right = new THREE.Vector3().crossVectors(this.away, new THREE.Vector3(0, 1, 0)).normalize();
    this.up = new THREE.Vector3().crossVectors(this.right, this.away);
    const { margin, along } = sizeOf(land.map, this.wild); this.margin = margin; this.along = along; const DOTS = this.fine = dotsOn(land.map.size);
    const side = this.along * CHUNK * DOTS, tiles = this.along * CHUNK, start = -this.margin * CHUNK;
    this.dots = new Uint8Array(side * side * 4);
    this.map = new THREE.DataTexture(this.dots, side, side);
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.map.needsUpdate = true;
    this.late = new Uint8Array(side * side);
    this.lateMap = new THREE.DataTexture(this.late, side, side, THREE.RedFormat);
    this.lateMap.minFilter = this.lateMap.magFilter = THREE.LinearFilter;
    this.lateMap.needsUpdate = true;
    this.pieces = [new Pieces(this.map, this.dots, 4), new Pieces(this.lateMap, this.late, 1)];
    lateShadows(this.lateMap);
    const { place, sea, moons } = mapsOf(land.map, this.wild), { hollowAt, coast } = this.wild; this.moons = moons;
    this.fireflies = new Fireflies(this.right, this.up, land.map);
    this.group.add(this.fireflies.mesh, this.flapkins.group);
    this.brighten();
    this.place = new THREE.DataTexture(place, tiles, tiles, THREE.RGBAFormat);
    this.place.minFilter = this.place.magFilter = THREE.LinearFilter;
    this.place.needsUpdate = true;
    this.sea = sea && seaMap(sea, tiles);
    this.hollow = hollowAt ? new HollowThings(this.wild, land.map.scenery, { right: this.right, up: this.up }) : null;
    if (this.hollow) this.group.add(this.hollow.group);
    if (this.wild.area) { this.areas = new AreaThings(land.map.scenery, id => this.land.felled.has(id), id => this.bare.has(id), { right: this.right, up: this.up, from: this.lookFrom }, (x, z) => (coast?.land(x, z) ?? 1) < 0); this.group.add(this.areas.group); }
    this.ripples = new Ripples((x, z) => this.inWater(x, z));
    this.paint = makePaint(this.map, this.place, this.tread, new THREE.Vector4(start, start, 1 / tiles, 1 / tiles), had?.tints ?? grassTints(this.wild, start, tiles, campLight(land.map)), had?.bank ?? bankMap(this.wild), { right: this.right, up: this.up, away: this.away }, this.wild.plain && !this.wild.trees ? PLAIN : undefined);
    this.clippings = new Clippings(this.paint.clippings);
    if (this.areas) { this.heaps = new Heaps(land.map.scenery, this.paint.soil); this.group.add(this.heaps.group); }
    this.group.add(feet(this.paint.values.uTime, this.paint.values.uPeople));
    if (this.wild.raised) {
      const { uHigh, uHighFrom, uTime, uPeople } = this.paint.values;
      uHigh.value = heights(); uHighFrom.value = cornerOf(this.wild.falls!); this.waterfall = new Waterfall(this.wild, uTime, uPeople); this.group.add(this.waterfall.group);
    }
    if (this.wild.decks) this.group.add(this.river = riverBand(land.map, this.paint.river));
    if (coast) { this.shore = new CoastView(this.wild, coast, land.map.size, this.paint, this.right, this.up, had?.line); this.group.add(this.shore.group); }
    if (this.wild.drops) { this.drops = new Drops(this.wild.drops, coast, this.paint.cliffs, (x, z) => deckAt(this.wild.decks, x, z) > 0); this.group.add(this.drops.group); }
    if (land.map.mountain) { this.mountain = new Mountain(this.tread, land.map); this.group.add(this.mountain.group); }
    if (land.map.market) { this.market = new Market(land.map.market); this.group.add(this.market.group); }
    this.unseen = new Unseen(item => {
      const kind = shapeOf(item), shape = kind === 'oak' ? 'trunk' : kind === 'rock' || kind === 'hollowrock' ? kind : null;
      return shape && { shape: this.shapes[shape][this.version(item, shape)]!, place: out => this.put(out, shape, item) };
    });
    this.group.add(this.unseen.group);
    if (!coming()) this.standTrees();
  }
  /** Gives the trees, bushes and rocks their shapes. While the page loads, a worker makes those, and everything else goes on meanwhile. */
  standTrees() {
    if (this.planted) return;
    this.planted = true;
    const bare = this.wild.plain && !this.wild.trees, brought = !bare && this.wild.hollow ? pickUp() : null;
    ({ shapes: this.shapes, crowns: this.crowns } = brought ?? (bare ? NO_SHAPES : growShapes(this.sun, this.away, this.wild.hollow !== undefined)));
    const masks = new Masks(this.paint.values.uStamps.value.image as HTMLCanvasElement);
    for (const shape of Object.keys(this.shapes) as Shape[]) this.shapes[shape].forEach((g, version) => {
      const stand = (form: THREE.BufferGeometry, whole: boolean) => {
        const mesh = new THREE.InstancedMesh(form, shape === 'soil' ? this.paint.soil : isLeafy(form) ? this.paint.tops : this.paint.trees, 256);
        mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = -2; // first, so what they hide can be skipped
        const near = shape === 'oak' || shape === 'hollowtree' ? new THREE.InstancedMesh(form, this.paint.nearby, mesh.instanceMatrix.count) : null;
        if (near) { near.count = 0; near.frustumCulled = near.visible = false; near.renderOrder = -98; this.group.add(near); }
        this.stands.push({ shape, version, whole, mesh, near, list: [] });
      };
      stand(g, true);
      const closed = (form: THREE.BufferGeometry) => { stand(form, false); this.closed.add(g); this.stale = true; };
      if (brought?.opens[shape][version]) void brought.second(shape, version, masks.forLeaves()).then(form => { if (form && !this.gone) closed(form); });
      const seen = g.userData.seen as ((masks: Masks) => THREE.BufferGeometry) | undefined;
      if (seen) ahead(() => { if (this.gone) return; closed(seen(masks)); delete g.userData.seen; });
    });
    this.stale = true; this.lookForRares();
  }

  /** Past the end of the forest the sun always shines on people, and there is no water. The last point there counts for all that lies further out. */
  private brighten() {
    const DOTS = this.fine, { beyond } = this.wild, wide = this.along * CHUNK * DOTS, { margin } = this, near = (margin * 2 + 2) * CHUNK * DOTS;
    if (beyond) for (let j = 0; j < near; j++) for (let i = 0; i < near; i++) if (beyond((i + 0.5) / DOTS - margin * CHUNK, (j + 0.5) / DOTS - margin * CHUNK)) { const at = j * wide + i; this.dots[at * 4] = this.dots[at * 4 + 3] = this.late[at] = 255; }
    // The same in the ruined market. Its pictures hide the ground, so most chunks there are never made, and everyone would stand in the shade.
    if (!this.land.map.market) return;
    const middle = fromMarket(0, 0), reach = 125, from = (at: number) => Math.max(0, Math.floor((at - reach + margin * CHUNK) * DOTS)), to = (at: number) => Math.min(wide, Math.ceil((at + reach + margin * CHUNK) * DOTS));
    for (let j = from(middle.z); j < to(middle.z); j++) for (let i = from(middle.x); i < to(middle.x); i++) if (this.land.inMarket((i + 0.5) / DOTS - margin * CHUNK, (j + 0.5) / DOTS - margin * CHUNK)) { const at = j * wide + i; this.dots[at * 4] = this.dots[at * 4 + 3] = this.late[at] = 255; }
  }
  /** Where the sun reaches the ground, for lighting everything else that stands here. */
  get sunMap() { return { texture: this.map, box: this.paint.values.uMapBox.value, sea: this.sea }; }

  /** The seconds that everything here moves by. */
  get clock(): { value: number } { return this.paint.values.uTime; }
  /** For ground that isn't flat. */
  get groundPaint(): THREE.Material { return this.paint.ground; }
  get treePaint(): THREE.Material { return this.paint.leaves; }

  /** The ground of a fence garden, in the paint of this land. */
  plot(plot: Plot) {
    const beyond = this.land.beyond(plot.x, plot.z), { picture, box, wide, grass, corner, count } = layOut(plot, beyond), paint = this.paint.plot(picture, box), group = new THREE.Group(), blades = new THREE.InstancedBufferGeometry();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), paint.ground);
    ground.position.set(plot.x, 0.012, plot.z);
    const sorted = new Uint16Array(grass); nearestFirst(grass, count, this.lookFrom, sorted);
    blades.index = this.card.index; blades.setAttribute('position', this.card.getAttribute('position'));
    blades.setAttribute('aPlant', new THREE.InstancedBufferAttribute(sorted, NUMBERS));
    blades.instanceCount = count; blades.boundingSphere = new THREE.Sphere(new THREE.Vector3(CHUNK / 2, 0.3, CHUNK / 2), CHUNK * 0.71 + 0.5);
    const plants = new THREE.Mesh(blades, paint.plants);
    plants.position.copy(corner);
    // Before whatever stands on it, so that shadows fall on both.
    ground.renderOrder = plants.renderOrder = -1;
    group.add(ground, plants);
    const rim = Math.max(...plot.rim.map(([a, b]) => Math.hypot(a - plot.x, b - plot.z))), giveBack = beyond ? this.mountain?.makeRoom(plot.x, plot.z, rim + 0.3) : undefined;
    return { group, dispose: () => { giveBack?.(); ground.geometry.dispose(); this.release(blades); picture.dispose(); paint.ground.dispose(); paint.plants.dispose(); } };
  }

  // ---- changes ----
  /** The same land, as the server tells it anew after a lost connection or an update. All that grows stays, except around what changed meanwhile, because growing all of it again stopped the picture for up to half a second. */
  reset(land: Land) {
    const { felled } = this.land, changed = new Set<number>(this.falling.keys());
    for (const [id, how] of this.held) if (how.parted) changed.add(id);
    for (const [one, other] of [[felled, land.felled], [land.felled, felled]] as const) for (const id of one) if (!other.has(id)) changed.add(id);
    this.land = land; this.falling.clear(); this.held.clear(); this.moved.clear();
    for (const chunk of this.chunks.values()) {
      const now = clearedAround(chunk.cx, chunk.cz, this.isCleared), bare = now.some((b, i) => b !== chunk.cleared[i]);
      chunk.cleared = now;
      if (bare || (changed.size && [-1, 0, 1].some(b => [-1, 0, 1].some(a => this.wild.scenery(chunk.cx + a, chunk.cz + b).some(s => changed.has(s.id)))))) this.again(chunk);
    }
    this.stale = this.furnishing = true; this.areas?.changed(); this.lookForRares();
  }
  /** Chunks whose light, ground and plants have to be worked out again, the most urgent first. A felled tree changes nine of them, so they take turns (`regrow`). */
  private readonly due = new Set<Chunk>();
  /** Whether people may have put something down or taken it away since the plants last made room. */
  private furnishing = false;
  private again(chunk: Chunk, light = true) { chunk.job = null; chunk.light ||= light; if (chunk.planted) this.due.add(chunk); }
  /** Goes on with a chunk until this time, but always a little, and says whether it is done. All of one at once can take longer than a picture. */
  private work(chunk: Chunk, until: number): boolean {
    chunk.job ??= this.make(chunk);
    do if (chunk.job.next().done) { chunk.job = null; return true; } while (performance.now() < until);
    return false;
  }
  private *make(chunk: Chunk): Generator<void> {
    if (chunk.light) { yield* this.shade(chunk.cx, chunk.cz); chunk.light = false; yield; }
    yield* this.plant(chunk);
  }
  /** Goes on with those for a moment in each picture, the closest to what you see first. */
  private regrow(look: Look) {
    if (this.furnishing) {
      this.furnishing = false;
      const placed = this.placedByChunk();
      for (const chunk of this.chunks.values()) if (chunk.planted && !this.due.has(chunk) && JSON.stringify(placed.get(this.key(chunk.cx, chunk.cz)) ?? []) !== chunk.placed) this.again(chunk, false);
    }
    const until = performance.now() + (this.hurried ? 100 : AGAIN_MS);
    for (const chunk of this.due.size > 1 ? [...this.due].map(chunk => [chunk, this.offScreen(chunk.cx, chunk.cz, look)] as const).sort((a, b) => a[1] - b[1]).map(([chunk]) => chunk) : this.due) {
      if (this.work(chunk, until)) this.due.delete(chunk);
      if (performance.now() >= until) break;
    }
  }
  private forget() { for (const chunk of this.chunks.values()) this.drop(chunk); this.stale = true; }

  felled(id: number) {
    const item = this.held.has(id) ? undefined : [...this.chunks.values()].flatMap(c => c.scenery).find(s => s.id === id);
    if (item?.kind === 'grand') this.around(item); else if (item) this.falling.set(id, { item, seconds: 0 });
    this.stale = true; this.areas?.changed();
  }
  /** Hears of each tree that is back. */
  grew: ((id: number) => void) | null = null;
  /** Those that were felled are back. */
  grown(ids: readonly number[]) {
    for (const id of ids) this.grew?.(id);
    const back = new Set(ids); this.stale = true; this.areas?.changed();
    for (const chunk of [...this.chunks.values()]) for (const s of chunk.scenery) if (back.has(s.id)) { this.falling.delete(s.id); this.around(s); }
  }
  /** Ground and plants around a tree that came or went. */
  private around({ x, z }: { x: number; z: number }) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), own = this.chunks.get(this.key(cx, cz));
    if (own) this.again(own);
    for (let b = cz - 1; b <= cz + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) { const chunk = this.chunks.get(this.key(a, b)); if (chunk) this.again(chunk); }
  }
  /** A tree that people are cutting stands like this now. null: it is over, and the tree stands or lies as the land says. */
  hold(item: Scenery, how: Held | null) {
    const before = this.held.get(item.id);
    if (item.kind === 'grand') this.areas?.hold(item, how);
    if (item.kind !== 'grand') this.moved.set(item.id, { item, left: 2, falls: !!(how ?? before)?.parted });
    if (how) this.held.set(item.id, how); else this.held.delete(item.id);
    if (!how && this.rares.some(r => r.left && r.item.id === item.id)) this.rares = this.rares.filter(r => r.item.id !== item.id);
    if (before?.parted === how?.parted && !before === !how) return;
    this.stale = true;
    if (!how && before?.parted) this.around(item);
  }
  cleared(changed: readonly Cleared[]) {
    // The round edge of a clearing can reach into the chunks beside it.
    const near = new Set(changed.flatMap(([number]) => { const [cx, cz] = chunkOf(number); return [-1, 0, 1].flatMap(b => [-1, 0, 1].map(a => this.key(cx + a, cz + b))); }));
    for (const key of near) {
      const chunk = this.chunks.get(key);
      if (!chunk) continue;
      const now = clearedAround(chunk.cx, chunk.cz, this.isCleared);
      if (now.every((bare, i) => bare === chunk.cleared[i])) continue;
      chunk.cleared = now;
      this.again(chunk);
    }
  }

  /** The graphics chip lost everything. Three.js sends most of it again by itself, and this sees to the rest. */
  renew() {
    for (const map of this.pieces) map.renew();
    this.tread.renew(); this.mountain?.renew(); this.market?.renew(); this.areas?.renew();
  }

  /** Sends the graphics chip what changed since the last picture. Call before drawing one. */
  send(renderer: THREE.WebGLRenderer) { this.tread.send(renderer); for (const map of this.pieces) map.send(renderer); }

  /** Sends it a little more of the pictures that are on their way. Call once for each picture, also while nothing is drawn. */
  sendMore(renderer: THREE.WebGLRenderer) { this.areas?.send(renderer); }

  /** One of everything that the backdrop ever draws, so that its paints are ready before you walk there. */
  behindFirst(): THREE.Object3D[] {
    const { paint } = this, blades = new THREE.InstancedBufferGeometry();
    blades.index = this.card.index; blades.setAttribute('position', this.card.getAttribute('position')); blades.setAttribute('aPlant', new THREE.InstancedBufferAttribute(new Uint16Array(NUMBERS), NUMBERS)); blades.instanceCount = 1;
    return [...[paint.ground, paint.bank].map(p => new THREE.Mesh(p === paint.bank ? this.bankShape : this.groundShape, p)), ...[paint.plants, paint.bankPlants].map(p => new THREE.Mesh(blades, p)), ...this.stands.map(s => s.mesh)];
  }
  /** Samples of what comes near only later, see `Scene.first`. */
  first() { return [this.clippings.sample(), ...this.flapkins.first(), ...(this.shore?.first() ?? [])]; }

  /** The path to the mountain, on land that has one. */
  showPath(open: boolean) {
    const { map } = this.land;
    if (!map.mountain || open === this.pathed) return;
    this.pathed = open;
    // Only bridges near the path are looked at again: all of them took half a second, in the blow that beats the Wartlock.
    const near = (x: number, z: number) => mountainPath(map).some(([a, b]) => Math.hypot(a - x, b - z) < MINDS);
    this.wild = drawnWild(open ? withMountainPath(map, map.wild!) : map.wild!, { wild: map.wild!, near: open ? near : () => false }); pathsAre(map, this.wild.path);
    const { data, width } = this.place.image as { data: Uint8Array; width: number }, start = this.margin * CHUNK, chunks = new Set<Chunk>();
    for (const [x, z] of mountainPath(map)) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
      const tx = Math.floor(x) + a, tz = Math.floor(z) + b, chunk = this.chunks.get(this.key(Math.floor(tx / CHUNK), Math.floor(tz / CHUNK)));
      data[((tz + start) * width + tx + start) * 4 + 2] = dirtAt(this.wild, tx + 0.5, tz + 0.5);
      if (chunk) chunks.add(chunk);
    }
    this.place.needsUpdate = true;
    for (const chunk of chunks) this.again(chunk);
  }

  /** Oaks that are only drawn, on top of those that grow here. */
  shelter(trees: readonly Scenery[]) { this.canopy = trees; this.stale = true; }

  // ---- growing ----
  /** Whether a chunk lies in the sea with all of its ground. */
  /** The coast never moves, and this is asked about hundreds of places in every picture. */
  private readonly atSeaKnown = new Map<number, boolean>();
  private atSea(cx: number, cz: number) { const key = this.key(cx, cz); let sea = this.atSeaKnown.get(key); if (sea === undefined) this.atSeaKnown.set(key, sea = this.isSea(cx, cz)); return sea; }
  private isSea(cx: number, cz: number) { const { coast } = this.wild; return coast !== undefined && [0, 0.5, 1].every(b => [0, 0.5, 1].every(a => coast.land((cx + a) * CHUNK, (cz + b) * CHUNK) < -4)); }
  private key(cx: number, cz: number) { return (cz + this.margin) * this.along + cx + this.margin; }
  private inside(cx: number, cz: number) { const { margin } = this, n = this.along - margin; return cx >= -margin && cz >= -margin && cx < n && cz < n; }
  private isCleared = (tx: number, tz: number) => { const { size } = this.land.map; return tx >= 0 && tz >= 0 && tx < size && tz < size && this.land.isCleared(tx, tz); };
  /** Trees whose stump people took away too, so that nothing of them is left (client/chopping/). */
  bare: ReadonlySet<number> = new Set();
  private isBare(cx: number, cz: number, item: Scenery) { return this.bare.has(item.id) && !this.isStanding(cx, cz, item); }
  /** The stumps of these are gone: grass grows there again, and nothing else. */
  unearthed(ids: Iterable<number>) {
    const gone = new Set(ids); if (!gone.size) return;
    this.stale = true; this.areas?.changed();
    for (const chunk of [...this.chunks.values()]) for (const s of chunk.scenery) if (gone.has(s.id)) this.around(s);
  }
  /** Scenery past the edge is only for looks, and its numbers could match real ones, so it never counts as felled. */
  private isStanding(cx: number, cz: number, item: Scenery) {
    const across = this.land.map.size / CHUNK;
    return (!this.wild.apron && (cx < 0 || cz < 0)) || cx >= across || cz >= across || !this.land.felled.has(item.id);
  }

  private grow(cx: number, cz: number): Chunk {
    const bank = this.waterfall !== null && onBank(cx * CHUNK, cz * CHUNK, CHUNK, this.wild.falls!), ground = new THREE.Mesh(bank ? this.bankShape : this.cut(cx, cz) ?? this.groundShape, bank ? this.paint.bank : this.paint.ground), shape = new THREE.InstancedBufferGeometry();
    shape.index = this.card.index; shape.setAttribute('position', this.card.getAttribute('position'));
    shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(CHUNK / 2, 0.5, CHUNK / 2), CHUNK * 0.71 + (bank ? 3.4 : 1.2));
    const plants = new THREE.Mesh(shape, bank ? this.paint.bankPlants : this.paint.plants);
    for (const mesh of [ground, plants]) { mesh.position.set(cx * CHUNK, 0, cz * CHUNK); mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false; }
    plants.renderOrder = -1; plants.visible = false;
    const chunk: Chunk = { cx, cz, ground, plants, bed: { data: new Uint16Array(0), upTo: [0] }, scenery: this.wild.scenery(cx, cz), cleared: clearedAround(cx, cz, this.isCleared), placed: '', planted: false, light: true, job: null, lamp: null };
    this.chunks.set(this.key(cx, cz), chunk);
    this.stale = true;
    return chunk;
  }
  /** The ground of a chunk that the end of the forest goes through. */
  private cut(cx: number, cz: number) { const { beyond } = this.wild, x = cx * CHUNK, z = cz * CHUNK; return beyond?.(x - 1, z - 1) && this.land.map.mountain !== 'climb' ? cutGround(x, z, CHUNK) : null; }
  private drop(chunk: Chunk) {
    if (chunk.ground.geometry !== this.groundShape && chunk.ground.geometry !== this.bankShape) chunk.ground.geometry.dispose();
    this.release(chunk.plants.geometry); this.due.delete(chunk);
    this.chunks.delete(this.key(chunk.cx, chunk.cz));
    this.stale = true;
  }
  /** Frees one chunk's own memory, but not the card that all chunks share. */
  private release(shape: THREE.InstancedBufferGeometry) { shape.deleteAttribute('position'); shape.index = null; shape.dispose(); }

  /** What stands here without being a thing of the land, such as the signs of strongholds: no grass grows through its foot. */
  private extras: readonly Solid[] = [];
  keepClear(places: readonly Solid[]) { this.extras = places; this.furnishing = true; }
  /** Everything solid that people put anywhere. */
  private *placed(): Generator<Solid> {
    yield* this.extras;
    for (const { kind, x, z } of this.land.objects.values()) yield { x: x + 0.5, z: z + 0.5, r: OBJECTS[kind].radius + 0.1 };
    for (const thing of this.land.things.values()) {
      // A whole tile, also under an open door. Items keep their spot while they are gone, so that plants don't come and go with them.
      if (thingInfo(thing.kind).grid === 'edge' && formOf(thing.state)) { for (const { x, z } of pathOf(thing, 4)) yield { x, z, r: 0.6 }; continue; }
      if (thing.kind === 'floor' && formOf(thing.state)) { for (const [dx, dz] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]] as const) yield { x: thing.x + dx, z: thing.z + dz, r: dx || dz ? 0.55 : 0.7 }; continue; }
      // Grass grows right up to a hollow log, and it is longer than wide.
      if (thing.kind === 'hideaway' && thing.state.look === 'log') { yield* logCovers(thing); continue; }
      // The leaves that lead to the old spirit lie on top of the grass: no blade or flower stands in one, or in front of it on the screen.
      if (thing.kind === 'leaf_patch') { for (const down of [0, 0.75]) yield { x: thing.x + down * 0.6691, z: thing.z + down * 0.7431, r: 0.52 }; continue; }
      // Nobody is stopped by a boat on the shore, but no grass stands in it.
      if (thing.kind === 'landmark' && thing.state.look === 'boat') { const way = Number(thing.state.turn ?? 0) * Math.PI / 2; for (const t of [-0.95, -0.35, 0.35, 0.95]) yield { x: thing.x + Math.cos(way) * t, z: thing.z - Math.sin(way) * t, r: 0.7 }; continue; }
      const flat = thing.kind === 'landmark' ? FLAT[String(thing.state.look)] : undefined;
      if (flat) {
        const [wide, deep] = flat, way = Number(thing.state.turn ?? 0) * Math.PI / 2, c = Math.cos(way), s = Math.sin(way);
        if (deep === undefined) yield { x: thing.x, z: thing.z, r: wide };
        else for (const o of fourOver(wide, deep)) yield { x: thing.x + o.x * c + o.z * s, z: thing.z - o.x * s + o.z * c, r: o.r };
        continue;
      }
      const rug = thing.kind === 'furniture' ? standsOf(thing) : null;
      if (rug && isRug(rug.piece)) { const { x, z } = pieceRoom(rug.piece); for (const o of fourOver(x, z)) yield { ...outOf(rug, o), r: o.r }; continue; }
      const radius = thingInfo(thing.kind).grid ? 0.6 : thing.kind === 'pickup' ? 0.35 : thing.kind === 'loot' ? 0.6 : solidRadius(thing);
      if (radius > 0) yield { x: thing.x, z: thing.z, r: radius + 0.1 };
    }
  }
  /** Those in or near one chunk. */
  private placedIn(cx: number, cz: number): Solid[] {
    return [...this.placed()].filter(solid => { const { x, z } = solid, near = nearOf(solid); return x > cx * CHUNK - near && z > cz * CHUNK - near && x < (cx + 1) * CHUNK + near && z < (cz + 1) * CHUNK + near; });
  }
  /** The same for all chunks at once, by their `key`. Going through every thing again for each chunk took longer than drawing a picture, whenever anyone anywhere picked something up. */
  private placedByChunk(): Map<number, Solid[]> {
    const all = new Map<number, Solid[]>(), first = (at: number, near: number) => Math.floor((at - near) / CHUNK), last = (at: number, near: number) => Math.ceil((at + near) / CHUNK) - 1;
    for (const solid of this.placed()) for (let near = nearOf(solid), cz = first(solid.z, near); cz <= last(solid.z, near); cz++) for (let cx = first(solid.x, near); cx <= last(solid.x, near); cx++) {
      if (!this.inside(cx, cz)) continue;
      const key = this.key(cx, cz), there = all.get(key);
      if (there) there.push(solid); else all.set(key, [solid]);
    }
    return all;
  }
  /** What something that flies low in a chunk has to go around. */
  private inTheWay(cx: number, cz: number): Solid[] {
    const found = this.placedIn(cx, cz);
    for (let b = cz - 1; b <= cz + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) for (const s of this.wild.scenery(a, b)) if (this.isStanding(a, b, s)) found.push({ x: s.x, z: s.z, r: s.radius });
    return found;
  }
  /** Call this when something was put down or taken away. Only the plants around it grow again. */
  furnished() { this.furnishing = true; this.lookForRares(); }
  private rares: Rare[] = [];
  private rareLamps: Lamp[] = [];
  /** Whether those on the mountain stand at its height, which is only known a moment after the start. */
  private raised = false;
  /** Which rare trees there are, and which of them stand. Ground and plants around one that came or went are worked out again. */
  private lookForRares() {
    const before = new Map(this.rares.map(r => [r.item.id, r])), now = rareTreesOf(this.land);
    if (!now.length && !this.rares.length) return;
    this.rares = now.flatMap(({ item, wood }): Rare[] => (this.crowns[item.kind as 'oak' | 'hollowtree'][this.version(item, item.kind as Shape)] ? [{ item, wood: wood as RareWood, up: this.land.beyond(item.x, item.z) }] : []));
    this.rareLamps = this.rares.filter(r => !r.left).map(({ item: { x, z }, wood }) => ({ x, y: 1.6, z, wide: 6.5, color: RARE_LIGHT[wood], even: true }));
    for (const rare of this.rares) {
      const was = before.get(rare.item.id); before.delete(rare.item.id);
      if (was) continue;
      this.around(rare.item); this.stale = true;
    }
    for (const old of before.values()) { if (this.held.has(old.item.id)) this.rares.push({ ...old, left: true }); if (!old.left) this.around(old.item); this.stale = true; }
  }

  /** Where the ground is bare: what people cleared, and what the land wears bare by itself. */
  private bareness(cx: number, cz: number, cleared: Uint8Array) {
    const made = clearing(cx, cz, cleared), { bare } = this.wild;
    return bare ? (x: number, z: number) => Math.max(made(x, z), bare(x, z)) : made;
  }

  private *plant(chunk: Chunk): Generator<void> {
    const placed = this.placedIn(chunk.cx, chunk.cz), solids = [...placed], gone: Solid[] = [];
    chunk.placed = JSON.stringify(placed);
    for (let b = chunk.cz - 1; b <= chunk.cz + 1; b++) for (let a = chunk.cx - 1; a <= chunk.cx + 1; a++)
      for (const s of this.wild.scenery(a, b)) if (isTree(s) || s.kind === 'grand' || this.isStanding(a, b, s)) (this.isBare(a, b, s) ? gone : solids).push(...(s.kind === 'oak' ? soilCovers(s, stanceOf(s)) : solidsUnder(s)));
    yield;
    chunk.bed = yield* growBed(this.wild, chunk.cx, chunk.cz, this.bareness(chunk.cx, chunk.cz, chunk.cleared), solids, Math.round(this.settings.plants), gone);
    this.waterfall?.dress(chunk.bed, chunk.cx, chunk.cz);
    yield;
    const old = chunk.plants.geometry, shape = new THREE.InstancedBufferGeometry();
    shape.index = this.card.index; shape.setAttribute('position', this.card.getAttribute('position'));
    shape.setAttribute('aPlant', new THREE.InstancedBufferAttribute(new Uint16Array(chunk.bed.data.length), NUMBERS));
    shape.boundingSphere = old.boundingSphere;
    chunk.plants.geometry = shape;
    this.release(old);
    chunk.lamp = flowerLamp(chunk.bed, chunk.cx, chunk.cz);
    chunk.planted = true;
    this.thin(chunk);
  }
  /** The most plants on each tile that are drawn. They all stay where they are, so that nothing has to grow again when it changes. */
  private most = Infinity;
  draws(most: number) { if (most === this.most) return; this.most = most; for (const chunk of this.chunks.values()) if (chunk.planted) this.thin(chunk); }
  private thin(chunk: Chunk) {
    const { upTo } = chunk.bed;
    const { geometry } = chunk.plants, count = upTo[Math.min(upTo.length - 1, Math.round(this.settings.plants), this.most)]!, sent = geometry.getAttribute('aPlant') as THREE.InstancedBufferAttribute;
    nearestFirst(chunk.bed.data, count, this.lookFrom, sent.array as Uint16Array); sent.needsUpdate = true;
    geometry.instanceCount = count;
    chunk.plants.visible = chunk.plants.geometry.instanceCount > 0;
  }

  /** Works out sunlight, path, cleared ground and water for one chunk of the ground map. */
  private *shade(cx: number, cz: number): Generator<void> {
    type Dark = { x: number; z: number; r: number };
    /** The shade of a trunk: a line from its foot to the middle of its treetop's shade, without which that lies in the grass like a hole when the sun is low. */
    type Line = Dark & { dx: number; dz: number };
    const near: Dark[] = [], later: Dark[] = [], nearLines: Line[] = [], laterLines: Line[] = [];
    // Only shade that reaches into this chunk counts. Its edge is soft over half a tile, so that it stays round between the few points of this map, and ragged by up to 0.55.
    const reach = 1.05, inside = (s: Dark) => s.x + s.r + reach > cx * CHUNK && s.x - s.r - reach < (cx + 1) * CHUNK && s.z + s.r + reach > cz * CHUNK && s.z - s.r - reach < (cz + 1) * CHUNK;
    const keep = (list: Dark[], s: Dark) => { if (inside(s)) list.push(s); };
    const standing: Scenery[] = this.rares.filter(r => Math.abs(r.item.x - cx * CHUNK) < 3 * CHUNK && Math.abs(r.item.z - cz * CHUNK) < 3 * CHUNK).map(r => r.item);
    for (let b = cz - 1; b <= cz + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) for (const s of this.wild.scenery(a, b)) if (this.isStanding(a, b, s)) standing.push(s);
    for (const s of standing) {
      const shape = shapeOf(s);
      if (!shape && s.kind !== 'boulder' && s.kind !== 'grand') continue;
      const cast = (x: number, y: number, z: number, r: number) => {
        keep(near, { x: x - (this.sun.x / this.sun.y) * y, z: z - (this.sun.z / this.sun.y) * y, r });
        keep(later, { x: x - (LATE.x / LATE.y) * y, z: z - (LATE.z / LATE.y) * y, r });
      };
      const drop = (x: number, y: number, z: number, r: number) => cast(s.x + x * s.size, y * s.size, s.z + z * s.size, r * s.size);
      if (s.kind === 'grand') { for (const [x, y, z, r] of shadesOf(s.look!)) drop(x, y, z, r); continue; }
      if (!shape) { cast(s.x, 0.35 * s.size, s.z, 0.6 * s.size); continue; }
      if (s.kind === 'hollowtree') { for (const [x, y, z, r] of this.crowns.hollowtree[this.version(s, shape)]!) drop(x, y, z, r); continue; }
      const tall = (s.kind === 'oak' ? CROWN : 0.45) * s.size, r = (s.kind === 'oak' ? 2.35 : s.kind === 'bush' ? 0.95 : 0.7) * s.size;
      cast(s.x, tall, s.z, r);
      if (s.kind === 'oak') for (const [list, from] of [[nearLines, this.sun], [laterLines, LATE]] as const) {
        const dx = -(from.x / from.y) * tall, dz = -(from.z / from.y) * tall, far = Math.hypot(dx, dz) / 2;
        if (inside({ x: s.x + dx / 2, z: s.z + dz / 2, r: far + TRUNK_SHADE * s.size })) list.push({ x: s.x, z: s.z, dx, dz, r: TRUNK_SHADE * s.size });
      }
    }
    const bareness = this.bareness(cx, cz, clearedAround(cx, cz, this.isCleared));
    const DOTS = this.fine, wide = this.along * CHUNK * DOTS, x0 = (cx + this.margin) * CHUNK * DOTS, z0 = (cz + this.margin) * CHUNK * DOTS, n = CHUNK * DOTS, stones = riverStones(this.land.map, cx * CHUNK, cz * CHUNK, CHUNK);
    const rough = 0.375 * DOTS; // Finer than that, single points of the map would be lit inside the shade, and show as small squares.
    for (let j = 0; j < n; j++) {
      if (j % 8 === 7) yield;
      const mid = cz * CHUNK + (j + 0.5) / DOTS, inRow = (s: Dark) => Math.abs(s.z - mid) < s.r + reach, nearRow = near.filter(inRow), laterRow = later.filter(inRow),
        crossed = (s: Line) => mid > Math.min(s.z, s.z + s.dz) - s.r - reach && mid < Math.max(s.z, s.z + s.dz) + s.r + reach, nearTrunks = nearLines.filter(crossed), laterTrunks = laterLines.filter(crossed);
      for (let i = 0; i < n; i++) {
        const x = cx * CHUNK + (i + 0.5) / DOTS, z = cz * CHUNK + (j + 0.5) / DOTS, ragged = (noise(x * rough, z * rough, 5) - 0.5) * 1.1;
        const light = (dark: readonly Dark[], trunks: readonly Line[]) => {
          let least = 1;
          for (const s of dark) { const dx = x - s.x, dz = z - s.z; least = Math.min(least, Math.sqrt(dx * dx + dz * dz) + ragged - s.r + 0.5); }
          for (const s of trunks) {
            const px = x - s.x, pz = z - s.z, k = Math.min(1, Math.max(0, (px * s.dx + pz * s.dz) / (s.dx * s.dx + s.dz * s.dz))), dx = px - k * s.dx, dz = pz - k * s.dz;
            least = Math.min(least, Math.sqrt(dx * dx + dz * dz) + ragged * 0.2 - s.r + 0.5);
          }
          return Math.max(0, least) * 255;
        };
        const at = ((z0 + j) * wide + x0 + i) * 4, sun = sunUnder(this.wild, x, z);
        this.dots[at] = light(nearRow, nearTrunks) * sun; this.late[at / 4] = light(laterRow, laterTrunks) * sun;
        this.dots[at + 1] = Math.min(1, Math.max(0, 1.5 - (this.wild.earthen ?? this.wild.path)(x, z))) * 255; // a half is one tile out
        const bare = bareness(x, z);
        this.dots[at + 2] = ((this.wild.hollow?.(x, z) ?? 0) > 0.3 ? wornInHollow(x, z, bare) : wornBySpirit(this.land.map, x, z, wornByPuzzles(this.land.map, x, z, wornAt(x, z, bare)))) * 255; // bare ground of its own color in the Hollow, and earth elsewhere
        const land = shoreAt(stones, x, z, this.wild.shore(x, z)), shore = this.wild.falls ? drawnShore(x, z, land, this.wild.falls) : land;
        this.dots[at + 3] = Math.min(1, Math.max(0, (shore + 4) / 8)) * 255;
        // The sun on the ruined market is painted on already, and there is no water.
        if (this.land.inMarket(x, z)) this.dots[at] = this.dots[at + 3] = this.late[at / 4] = 255;
      }
    }
    for (const map of this.pieces) map.changed(x0, z0, n, n);
  }

  /** Whether someone here walks over the water, on a bridge or a stepping stone. */
  private above(x: number, z: number) { return deckAt(this.wild.decks, x, z) > 0; }
  /** Whether someone here stands in the water and not beside or over it. The stream at the waterfall runs over its bank, which `shore` counts as dry. */
  private inWater(x: number, z: number) {
    const { falls, shore } = this.wild;
    return !this.above(x, z) && (shore(x, z) < -IN_WATER || (falls !== undefined && besideStream(x - falls.x, z - falls.z) < -IN_WATER));
  }

  // ---- drawing ----
  frame(look: Look) {
    this.last = look;
    const v = this.paint.values, { me } = look;
    v.uTime.value = look.seconds % 1000; v.uTide.value = tideAt(look.seconds);
    v.uOutline.value = this.settings.outline;
    v.uLeafSize.value = this.settings.leafSize;
    v.uShade.value.copy(SKY.uShade.value).lerp(v.uSun.value, 1 - this.settings.shade).clampScalar(0, 2);
    if (me) v.uMe.value.set(me.x, 0, me.z);
    v.uPeople.value.forEach((spot, i) => { const p = look.people[i]; if (p && !this.above(p.x, p.z) && !(p.afloat && this.inWater(p.x, p.z))) spot.set(p.x, p.z, this.inWater(p.x, p.z) ? 1 : 0); else spot.set(1e6, 1e6, 0); });

    v.uBeds.value.forEach((spot, i) => { const bed = look.beds[i]; if (bed) spot.set(bed.x, bed.z, bed.lie); else spot.z = 0; });

    this.tread.frame(look.focus, look.walkers, look.elapsed);
    if (this.gusts.length) this.gusts = this.gusts.filter(g => (g.left -= look.elapsed) > 0);
    for (const { cx, cz, plants: { geometry } } of this.chunks.values()) {
      const card = this.tread.moves(cx, cz) ? this.bendy : this.card;
      if (geometry.index !== card.index) { geometry.index = card.index; geometry.setAttribute('position', card.getAttribute('position')); }
    }
    if (!this.raised && hasGround() && this.rares.length) this.raised = this.stale = true;
    this.shake(look.elapsed);
    this.unseen.frame(this.land, me);
    this.ripples.frame(look.people.filter(p => !p.afloat), look.elapsed, v.uRipples.value);

    const { x, z } = look.focus;
    this.hollow?.frame(look); if (this.areas) this.areas.hurried = this.hurried; this.areas?.frame(look, this.settings.fade ? this.settings.open : 0, this.wider); this.heaps?.frame(look.focus.x, look.focus.z, look.wide, look.tall); this.waterfall?.frame(look);
    if (this.drafts.length) { for (const d of this.drafts) d.age += look.elapsed; while (this.drafts[0] && this.drafts[0].age > 1.1) this.drafts.shift(); }
    this.fireflies.frame(look, [...this.chunks.values()].flatMap(c => c.lamp ?? []));
    this.flapkins.frame(look, this.chunks.values());
    const began = performance.now();
    this.regrow(look);
    // Nobody waits at the door for plants that only have to make room somewhere out of sight.
    let again = 0; for (const { cx, cz } of this.due) if (this.offScreen(cx, cz, look) <= EDGE) again++;
    if (this.ahead) this.lately = { at: this.ahead, left: 2 }; else if (this.lately && (this.lately.left -= look.elapsed) <= 0) this.lately = null;
    const needed = new Set<number>(), missing = this.missingIn(look, needed), soon = this.lately ? this.missingIn({ ...look, focus: this.lately.at }, needed) : [], next = this.lately ? null : this.heading(look), coming = next ? this.missingIn({ ...look, focus: next }, needed) : [];
    this.mountain?.frame(look, this.hurried);
    this.shore?.frame(look, this.hurried); this.drops?.frame(look, this.hurried); this.market?.frame(look, this.hurried);
    this.missing = missing.length + again + (this.mountain?.missing ?? 0) + (this.market?.missing ?? 0) + (this.shore?.missing ?? 0) + (this.drops?.missing ?? 0);
    this.lacking = missing.some(m => m.far <= 0);
    this.lacks = this.missing - missing.filter(m => m.far > EDGE).length;
    // What you would see missing is grown at once. The rest waits its turn, so walking stays smooth.
    // Shores and what grows again have had their part of this picture already, and all of them together used to make one that stood out.
    const share = missing.length ? Math.max(growFor(missing[0]!.far), Math.min(8, look.elapsed * 250)) : GROW_MS.coming; // a slow computer has fewer pictures for it
    const grown = this.hurried ? performance.now() + shareMs(GROW_MS.hurried) : this.veiled ? performance.now() + GROW_MS.veiled : Math.max(performance.now() + GROW_MS.least, began + share);
    for (const { cx, cz, far, chunk } of missing) {
      const now = (far <= 0 || (far <= EDGE && chunk !== undefined)) && !(this.hurried && shareMs(Infinity) < Infinity);
      if (!now && performance.now() >= grown) break;
      this.work(chunk ?? this.grow(cx, cz), now ? Infinity : grown);
    }
    if (!this.hurried) for (const { cx, cz, far } of coming) { if (performance.now() >= grown) break; if (far < SPARE * CHUNK) this.work(this.chunks.get(this.key(cx, cz)) ?? this.grow(cx, cz), grown); }
    const until = performance.now() + (this.veiled ? GROW_MS.veiled : Math.max(AHEAD_MS, Math.min(AHEAD_SLOW, look.elapsed * 300))); // like above: few pictures, so more in each
    if (!missing.some(m => m.far <= 0)) for (const { cx, cz } of soon) { this.work(this.chunks.get(this.key(cx, cz)) ?? this.grow(cx, cz), until); if (performance.now() > until) break; }
    if (this.chunks.size > needed.size + 60) for (const [key, chunk] of this.chunks) if (!needed.has(key)) this.drop(chunk);

    for (const [id, fall] of this.falling) {
      fall.seconds += look.elapsed;
      this.stale = true;
      if (fall.seconds < FALL_SECONDS) continue;
      this.falling.delete(id);
      this.around(fall.item);
    }
    // An opening keeps its size for a moment, so one enemy in each picture is enough for all of them.
    const gap = this.settings.fade && me ? Math.min(this.gap(me), look.foe ? this.gap(look.foe) : Infinity) : Infinity;
    this.open.frame(openAt(gap, SOON, FULL), look.elapsed, gap);
    // Among birches, only the health bars of enemies two tiles away could be seen.
    const fighting = look.fighting === true;
    this.wider += ((fighting && !making.on ? IN_FIGHT : 1) - this.wider) * (1 - Math.exp(-look.elapsed / 0.3));
    if (this.fighting !== fighting) { this.fighting = fighting; if (this.opened) this.stale = true; }
    v.uOpen.value = this.settings.open * this.wider * this.open.now;
    this.rested = this.open.now > 0 || gap < READY ? 0 : this.rested + look.elapsed;
    if (this.opened !== this.rested < RESTS) { this.opened = !this.opened; this.stale = true; }
    const { wim } = this, wims = this.settings.fade && look.wim ? this.gap(look.wim, look.wim.y, WIM.reach, WIM.reach) : Infinity;
    wim.open.frame(openAt(wims, SOON, FULL), look.elapsed, wims);
    if (look.wim) v.uWim.value.set(look.wim.x, look.wim.y, look.wim.z, 0);
    v.uWim.value.w = this.settings.open * WIM.share * wim.open.now;
    wim.rested = wim.open.now > 0 || wims < READY ? 0 : wim.rested + look.elapsed;
    if (wim.opened !== wim.rested < RESTS) { wim.opened = !wim.opened; this.stale = true; }
    if (wim.opened && look.wim && Math.hypot(look.wim.x - wim.x, look.wim.z - wim.z) > WIM.moves) { wim.x = look.wim.x; wim.z = look.wim.z; this.stale = true; }
    this.thins.frame(this.settings.fade ? look.fighters ?? [] : [], look.elapsed, fighters => this.hiding(fighters));
    if (this.thins.size !== this.thinned.size || [...this.thins.keys()].some(id => !this.thinned.has(id))) { this.thinned = new Set(this.thins.keys()); this.stale = true; }
    const d = this.drawnAt;
    const far = Math.abs(d.x - x) + Math.abs(d.z - z), resized = d.wide !== look.wide || d.tall !== look.tall;
    if (!this.stale && far <= 1 && !resized) return;
    if (this.halfway && this.waited < WAITS && far < WAITS_WITHIN && !resized && !this.falling.size && !this.held.size && !this.moved.size) this.waited++;
    else { this.waited = 0; this.arrange(look); }
  }

  private version(item: Scenery, shape: Shape) { if (shape === 'trunk' || shape === 'soil' || shape === 'stump') return stanceOf(item).look; if (shape === 'rock' || shape === 'hollowrock') return item.shape !== undefined ? CLUMPS.length + item.shape : clumpOf(item, shape === 'hollowrock'); const usual = versionsOf(shape, this.shapes[shape].length); if (item.look !== undefined && item.look >= RARE_LOOKS) return usual + item.look - RARE_LOOKS; return item.look !== undefined ? item.look % usual : Math.floor(chance(item.id, 3, 8) * usual); }

  /** How many tiles of the screen lie between the middle line of your body and the nearest treetop in front of you, below 0 behind one. Bushes don't count. middle, head and feet: how high its middle is, and how far it reaches from there on the screen. */
  private gap(me: { x: number; z: number }, middle = MIDDLE, head = HEAD, feet = FEET) {
    let least = Infinity;
    const over: { s: Scenery; high: number }[] = this.rares.map(({ item, up }) => ({ s: item, high: up ? heightAt(item.x, item.z) - heightAt(me.x, me.z) : 0 }));
    for (const chunk of this.chunks.values()) for (const s of chunk.scenery) if (isTree(s) && Math.abs(s.x - me.x) + Math.abs(s.z - me.z) <= 16 && (this.isStanding(chunk.cx, chunk.cz, s) || this.falling.has(s.id))) over.push({ s, high: 0 });
    for (const { s, high } of over) {
      const dx = s.x - me.x, dz = s.z - me.z;
      if ((s.kind !== 'oak' && s.kind !== 'hollowtree') || Math.abs(dx) + Math.abs(dz) > 16) continue;
      for (const [bx, by, bz, r] of this.crowns[s.kind][this.version(s, s.kind)]!) {
        const x = dx + bx * s.size, y = by * s.size + high - middle, z = dz + bz * s.size, behind = x * this.away.x + y * this.away.y + z * this.away.z;
        if (behind > 0) continue; // this part of the tree is behind you
        // What is hardly in front of you counts as further off, so that nothing jumps as you come past it.
        const across = x * this.right.x + z * this.right.z, upward = x * this.up.x + y * this.up.y + z * this.up.z;
        const off = upward - Math.max(-feet, Math.min(head, upward));
        least = Math.min(least, Math.hypot(across, off) - r * s.size * 1.08 + Math.max(0, behind + 1) * (SOON - FULL));
      }
    }
    return least;
  }

  /** The trees whose tops hide somebody in a fight, or the room around them. */
  private *hiding(fighters: readonly { x: number; z: number; room: number }[]) {
    for (const chunk of this.chunks.values()) for (const s of chunk.scenery) {
      if (!isTree(s) || (s.kind !== 'oak' && s.kind !== 'hollowtree') || !this.isStanding(chunk.cx, chunk.cz, s)) continue;
      if (fighters.some(({ x: mx, z: mz, room }) => {
        const dx = s.x - mx, dz = s.z - mz; if (Math.abs(dx) + Math.abs(dz) > 16) return false;
        return this.crowns[s.kind as 'oak' | 'hollowtree'][this.version(s, s.kind as Shape)]!.some(([bx, by, bz, r]) => {
          const x = dx + bx * s.size, y = by * s.size - MIDDLE, z = dz + bz * s.size;
          if (x * this.away.x + y * this.away.y + z * this.away.z > 0) return false;
          const upward = x * this.up.x + y * this.up.y + z * this.up.z;
          return Math.hypot(x * this.right.x + z * this.right.z, upward - Math.max(-FEET, Math.min(HEAD, upward))) < r * s.size + room;
        });
      })) yield s.id;
    }
  }

  /** Where somebody who walks or rides is in a moment. Land grows there bit by bit, and not all at once when a whole row of it comes near the screen. */
  private heading({ focus: { x, z }, elapsed }: Look): { x: number; z: number } | null {
    const { pace } = this, dx = x - pace.x, dz = z - pace.z, near = Math.hypot(dx, dz) < 3; pace.x = x; pace.z = z;
    if (!near || elapsed <= 0) { pace.vx = pace.vz = 0; return null; }
    const part = 1 - Math.exp(-elapsed / 0.25); pace.vx += (dx / elapsed - pace.vx) * part; pace.vz += (dz / elapsed - pace.vz) * part;
    return Math.hypot(pace.vx, pace.vz) > 2.5 ? { x: x + pace.vx * HEADS, z: z + pace.vz * HEADS } : null;
  }
  private readonly pace = { x: 0, z: 0, vx: 0, vz: 0 };
  /** The pieces of land to grow for this picture, those you would see first. needed: gets all that it shows, also what is there already. */
  private missingIn(look: Look, needed: Set<number>) {
    const { x, z } = look.focus, missing: { cx: number; cz: number; far: number; chunk: Chunk | undefined }[] = [];
    const reach = Math.ceil((look.wide + look.tall * 2) / 2 / CHUNK) + 2, mx = Math.floor(x / CHUNK), mz = Math.floor(z / CHUNK);
    for (let cz = mz - reach; cz <= mz + reach; cz++) for (let cx = mx - reach; cx <= mx + reach; cx++) {
      if (!this.inside(cx, cz) || this.wild.beyond && (this.wild.beyond((cx + 1) * CHUNK, (cz + 1) * CHUNK) || (!this.wild.apron && (cz + 1) * CHUNK <= FOREST_ENDS)) || this.atSea(cx, cz)) continue;
      const seen = this.offScreen(cx, cz, look);
      if (seen > SPARE * CHUNK) continue;
      const key = this.key(cx, cz);
      needed.add(key);
      const chunk = this.chunks.get(key);
      if (!chunk?.planted) missing.push({ cx, cz, far: seen, chunk });
    }
    return missing.sort((a, b) => a.far - b.far);
  }
  private offScreen(cx: number, cz: number, look: Look) { return this.onScreen((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK, CHUNK * 0.71, look); }
  /** How far outside the screen a round spot is, in tiles. 0 or less can be seen. */
  private onScreen(x: number, z: number, radius: number, look: Look, height = TREE_HEIGHT) {
    const dx = x - look.focus.x, dz = z - look.focus.z, across = dx * this.right.x + dz * this.right.z, upward = dx * this.up.x + dz * this.up.z;
    const flat = radius * this.lookFrom.y; // a circle on the ground looks squashed
    return Math.max(Math.abs(across) - look.wide / 2 - radius, upward - look.tall / 2 - flat, -upward - look.tall / 2 - flat - height * this.up.y);
  }

  /** Where one of them stands and how big it is. tilt: how far it has fallen, from 0 to 1. */
  private put(out: THREE.Matrix4, shape: Shape, item: Scenery, tilt = 0, stub = false) {
    const shrink = tilt > 0.8 ? Math.max(0.01, (1 - tilt) / 0.2) : 1;
    TURN.setFromAxisAngle(this.away, tilt * 1.5); SIZE.setScalar(item.size * shrink);
    if (shape === 'trunk' || shape === 'soil' || shape === 'stump') { const own = stanceOf(item); TURN.multiply(ABOUT.setFromAxisAngle(UP, own.turn)); SIZE.x *= own.thick; SIZE.z *= own.thick; if (shape === 'soil') SIZE.y *= own.heap; }
    out.compose(PLACE.set(item.x, this.highAt(item), item.z), TURN, SIZE);
    if (stub) { out.elements[7] = -CUT; return out; }
    const held = shape === 'soil' || shape === 'stump' || shape === 'hollowstump' ? undefined : this.held.get(item.id);
    if (held) return this.lean(out, item, held);
    const shaken = shape === 'soil' || shape === 'stump' || shape === 'hollowstump' ? undefined : this.struck.get(item.id);
    if (shaken) {
      // It leans over more the higher up, and its foot stays where it is. The free corner of the first column tells the leaves how much to rustle.
      const e = out.elements;
      e[4]! += shaken.x * SIZE.y; e[6]! += shaken.z * SIZE.y; e[3] = shaken.rustle;
    }
    return out;
  }

  private readonly lows = new WeakMap<THREE.BufferGeometry, Float32Array>();
  highAt({ x, z, look }: Scenery) { return look !== undefined && look >= RARE_LOOKS && this.land.beyond(x, z) ? heightAt(x, z) : this.wild.raised?.(x, z) ?? 0; }
  private lean(out: THREE.Matrix4, item: Scenery, { size, lean, dir, x, z, rustle, parted, off, fade = 0, wide = 1, tall = 1 }: Held) {
    const e = out.elements, high = parted ? CUT * item.size : 0, sink = lean > 0.75 ? Math.min(1, (lean - 0.75) / 0.6) * high * 0.6 : 0;
    // Around the place where the trunk parts, and down beside the stump at the end.
    e[4]! += x * item.size; e[6]! += z * item.size;
    const foot = PLACE.set(e[12]!, e[13]!, e[14]!).clone();
    out.setPosition(0, -high, 0).premultiply(LEAN.makeScale(size * wide, size * tall, size * wide)).premultiply(LEAN.makeRotationAxis(SIZE.set(Math.cos(dir), 0, -Math.sin(dir)), lean));
    out.elements[12]! += foot.x + Math.sin(dir) * off; out.elements[13]! += foot.y + high - sink; out.elements[14]! += foot.z + Math.cos(dir) * off;
    e[3] = rustle; e[7] = parted ? CUT : 0; e[11] = fade;
    return out;
  }

  /** Something strikes a tree, a bush or a mushroom. way: which way it is pushed. hard: 1 is a cut with the sword. Only for looks. */
  strike(item: Scenery, way: number, hard: number) {
    if (item.kind === 'pine') { this.mountain?.strike(item, way, hard); return; }
    if (item.kind === 'mushroom' || item.kind === 'odd') { this.hollow?.strike(item, way, hard); return; }
    if (item.kind === 'grand') { this.areas?.strike(item, way, hard); return; }
    const own = isTree(item) ? SHAKES.tree : item.kind === 'bush' ? SHAKES.bush : null;
    if (!own) return;
    let shaken = this.struck.get(item.id);
    if (!shaken) this.struck.set(item.id, shaken = { ...own, item, x: 0, z: 0, speedX: 0, speedZ: 0, rustle: 0 });
    shaken.speedX += Math.sin(way) * own.push * hard; shaken.speedZ += Math.cos(way) * own.push * hard;
    const fast = Math.hypot(shaken.speedX, shaken.speedZ), most = own.push * 2;
    if (fast > most) { shaken.speedX *= most / fast; shaken.speedZ *= most / fast; }
    shaken.rustle = Math.min(own.rustles * 1.6, Math.max(shaken.rustle, own.rustles * hard));
  }
  /** Where a level line meets the bark of a tree or the face of a rock: `at` and which way it faces there. False where it misses. from: where the line begins, with the height over its ground. */
  surface(item: Scenery, from: THREE.Vector3, way: THREE.Vector3, at: THREE.Vector3, out: THREE.Vector3): boolean {
    const kind = shapeOf(item), shape = kind === 'oak' ? 'trunk' : kind === 'hollowtree' || kind === 'rock' || kind === 'hollowrock' ? kind : null, g = shape && this.shapes[shape][this.version(item, shape)];
    if (!g) return false;
    let low = this.lows.get(g);
    if (!low) this.lows.set(g, low = lowPart(g));
    const own = shape === 'trunk' ? stanceOf(item) : null, up = this.highAt(item);
    TURN.setFromAxisAngle(UP, own?.turn ?? 0); SIZE.setScalar(item.size); if (own) { SIZE.x *= own.thick; SIZE.z *= own.thick; }
    const place = LEAN.compose(PLACE.set(item.x, up, item.z), TURN, SIZE), back = BACK.copy(place).invert();
    RAY.origin.copy(from).setY(from.y + up).applyMatrix4(back); RAY.direction.copy(way).transformDirection(back);
    let least = Infinity;
    for (let i = 0; i < low.length; i += 9) {
      A.fromArray(low, i); B.fromArray(low, i + 3); C.fromArray(low, i + 6);
      if (!RAY.intersectTriangle(A, B, C, false, MET)) continue;
      const far = MET.distanceToSquared(RAY.origin);
      if (far < least) { least = far; at.copy(MET); out.subVectors(B, A).cross(C.sub(A)); }
    }
    if (least === Infinity) return false;
    at.applyMatrix4(place); out.transformDirection(place); if (out.dot(way) > 0) out.negate();
    return true;
  }
  /** Elements go through the plants, see `Kindle.touch`. */
  kindle(...touch: Parameters<Tread['kindle']['touch']>) { this.tread.kindle.touch(...touch); }
  /** What a blow meets on the ground here. */
  groundAt(x: number, z: number): Ground {
    const { shore, coast } = this.wild;
    if (this.above(x, z)) return 'land';
    if (this.land.beyond(x, z)) { const { u, v } = onMountain(x, z); return snowIn(u, v) ? 'snow' : 'land'; }
    if (shore(x, z) < -0.05 || (coast && coast.land(x, z) < 0)) return 'water';
    return coast && coast.sand(x, z) > 0.2 ? 'sand' : SKY.uWet.value > 0.5 ? 'wet' : 'land';
  }
  /** Whether there is water here to splash. Rivers and ponds get a ring too, the open sea shows none. size: how far it runs out, in tiles. */
  splash(x: number, z: number, size?: number) { if (this.inWater(x, z)) this.ripples.strike(x, z, size); return this.groundAt(x, z) === 'water'; }
  /** Something heavy came down: the grass there lies flat for a while. */
  flatten(x: number, z: number, reach: number) { this.tread.flatten(x, z, reach, LIES); }
  /** Flapkins fly off from a blow. */
  startle(x: number, z: number, reach: number) { this.flapkins.startle(x, z, reach); }
  /** The wind of a blow reaches lamps, fires and fireflies. burns: it is made of fire, which makes flames flare up. */
  waft(x: number, z: number, reach: number, burns: boolean) { if (SKY.uDark.value <= 0) return; this.fireflies.scatter(x, z, reach); this.drafts.push({ x, z, reach: reach + 1, age: 0, burns }); if (this.drafts.length > 6) this.drafts.shift(); }
  /** A light as the wind of a blow leaves it for a moment: a flame ducks and comes back unevenly. Other lights stay as they are. */
  inWind(lamp: Lamp): Lamp {
    if (!this.drafts.length || lamp.color !== LAMPLIGHT.gold) return lamp;
    let k = 1;
    for (const { x, z, reach, age, burns } of this.drafts) { const near = 1 - Math.hypot(lamp.x - x, lamp.z - z) / reach; if (near > 0) k += MORE.flicker * Math.min(1, near * 2.5) * Math.exp(-age * 4.2) * (burns ? 0.55 * Math.cos(age * 13) : -0.6 * Math.cos(age * 17)); }
    k = Math.max(0.25, k); return k === 1 ? lamp : { ...lamp, color: [lamp.color[0] * k, lamp.color[1] * k, lamp.color[2] * k] };
  }
  private drafts: { x: number; z: number; reach: number; age: number; burns: boolean }[] = [];
  /** The map of `kindle`, for what stands on the land. */
  get kindled() { return this.tread.kindle.map; }
  /** A gust over the plants, see `Tread.gust`. */
  gust(...gust: Parameters<Tread['gust']>) {
    this.tread.gust(...gust);
    // The next moments of a swing or a dash belong to the same gust, unless it gets too long.
    const [x, z, reach] = gust, same = this.gusts.find(g => Math.hypot(g.x - x, g.z - z) + reach < Math.max(g.reach, 3.5));
    if (same) { same.reach = Math.max(same.reach, Math.hypot(same.x - x, same.z - z) + reach); same.left = BLOWS; } else this.gusts.push({ x, z, reach, left: BLOWS });
  }
  /** The small plants that someone comes past on their way from one place to another, this far to each side: where, the color of their petals, or null for grass and leaves, and that of their leaves, or null for grass, which has the color of the ground. */
  *passed(from: { x: number; z: number }, to: { x: number; z: number }, wide: number): Generator<Grown & { petal: number | null }> {
    const dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz), chunkOf = (v: number) => Math.floor(v / CHUNK);
    if (!long) return;
    for (let cz = chunkOf(Math.min(from.z, to.z) - wide); cz <= chunkOf(Math.max(from.z, to.z) + wide); cz++) for (let cx = chunkOf(Math.min(from.x, to.x) - wide); cx <= chunkOf(Math.max(from.x, to.x) + wide); cx++) {
      const bed = this.chunks.get(this.key(cx, cz))?.bed;
      if (bed) for (let i = 0; i < bed.upTo.at(-1)! * NUMBERS; i += NUMBERS) {
        const x = (cx + bed.data[i]! / 65535) * CHUNK, z = (cz + bed.data[i + 1]! / 65535) * CHUNK, ahead = ((x - from.x) * dx + (z - from.z) * dz) / long;
        if (ahead <= 0 || ahead > long || Math.abs((x - from.x) * dz - (z - from.z) * dx) / long > wide) continue;
        const code = bed.data[i + 2]!, kind = PLANTS[code >> 2]!;
        if (kind !== 'boulder' && kind !== 'pad') yield { x, z, petal: STYLE.plants[kind].petals[code & 3] ?? null, leaf: kind === 'grass' ? null : STYLE.plants[kind].leaf };
      }
    }
  }
  /** Whether the ground here is painted as grass, and not as earth, sand, stones or a floor. It asks the map that the paint reads. */
  private painted(x: number, z: number) {
    const { coast, stony } = this.wild, dot = (v: number) => Math.floor((v + this.margin * CHUNK) * this.fine), at = (dot(z) * this.along * CHUNK * this.fine + dot(x)) * 4;
    return !this.land.beyond(x, z) && !this.land.inMarket(x, z) && this.dots[at + 1]! < 50 && this.dots[at + 2]! < 115 && !(coast && coast.sand(x, z) > -0.2) && !((stony?.(x, z) ?? 0) > 0.05) && !floorAt(this.land, { x, z });
  }
  /** Something strikes the ground, and a few of the plants that grow there fly off: blades, scraps of leaves and petals. False where nothing grows, such as on sand, stone, a floor or a dirt path, and there nothing flies. soil: crumbs of the earth below come along, in these colors.
   * dir, spread and speed: which way they fly, and how fast. wide: how far around the place they begin. */
  mow(x: number, z: number, many: number, dir: number, spread: number, speed: number, wide = 0.35, soil?: readonly number[]): boolean {
    if (this.groundAt(x, z) === 'water' || this.above(x, z)) return false;
    let grown: (Grown & { petal: number | null })[] = [...this.passed({ x, z: z - wide }, { x, z: z + wide }, wide)];
    if (grown.length < wide * wide * SPARSE) {
      // Where people cleared the ground, grass is only painted, but it is grass all the same.
      if (!this.painted(x, z)) return false;
      grown = Array.from({ length: many }, () => ({ x: x + (Math.random() * 2 - 1) * wide, z: z + (Math.random() * 2 - 1) * wide, petal: null, leaf: null }));
    }
    for (let i = 0, first = Math.floor(Math.random() * 60); i < many; i++) {
      const n = first + i, at = grown[Math.floor(Math.random() * grown.length)]!, { petal } = at, all = spread >= Math.PI, sort = petal !== null && n % 3 ? 'petal' : soil && n % 4 === 3 ? 'crumb' : n % 5 < 2 ? 'blade' : 'leaf';
      // From a blow that goes out all around, each flies away from the middle.
      this.clippings.cut(sort === 'petal' ? { ...at, leaf: petal } : sort === 'crumb' ? { ...at, leaf: soil![n % soil!.length]! } : at, all ? Math.atan2(at.x - x, at.z - z) : dir, all ? 0.5 : spread, speed, 0.1, sort);
    }
    return true;
  }
  /** Something full of leaves bursts: whole leaves of these colors fly out all around, and some of what lies or grows on the ground here comes along. In the Mushroom Hollow these are spores too. */
  bursts(x: number, z: number, leaves: number, colors: readonly number[], ground: number, speed: number, wide: number, bits: Bits) {
    const first = Math.random() * 7;
    // Clippings are painted like the meadow, which isn't drawn up on the mountain.
    if (this.land.beyond(x, z)) bits.fling({ ...LOOSE.leaf, size: [0.085, 0.125] }, leaves, x, z, 0, Math.PI, speed, colors, 0.35, wide);
    else for (let i = 0; i < leaves; i++) {
      // Evenly around, or a few would leave a gap on one side.
      const a = first + (i / leaves) * 2 * Math.PI, off = wide * Math.random();
      this.clippings.cut({ x: x + Math.sin(a) * off, z: z + Math.cos(a) * off, leaf: colors[i % colors.length]! }, a, 0.35, speed, 0.3, 'leaf', 1.25 + 0.5 * Math.random());
    }
    bits.throw('dust', ground, x, z, 0, Math.PI, speed * 0.7, CRUMBS, 0.08, wide + 0.35);
    if (!this.above(x, z) && (this.wild.hollow?.(x, z) ?? 0) > 0.5) bits.throw('spore', Math.ceil(ground / 2), x, z, 0, Math.PI, speed * 0.7, SPORES, 0.35, wide);
  }
  /** The firs of the mountain near a place, which only its drawing knows one by one. */
  firsNear(x: number, z: number, far: number): readonly Scenery[] { return this.mountain?.firsNear(x, z, far) ?? []; }

  /** Moves what was struck on by a moment. Only those few are put in their place again. */
  private shake(elapsed: number) {
    if (!this.struck.size && !this.moved.size) return;
    for (const [id, m] of this.moved) if (!m.left--) this.moved.delete(id);
    const over: number[] = [];
    for (const [id, s] of this.struck) {
      // In short steps, so that a slow picture can't make it swing wildly.
      for (let left = Math.min(elapsed, 0.1); left > 0; left -= 0.016) {
        const t = Math.min(left, 0.016);
        s.speedX -= (s.x * s.stiff + s.speedX * s.slows) * t; s.speedZ -= (s.z * s.stiff + s.speedZ * s.slows) * t;
        s.x += s.speedX * t; s.z += s.speedZ * t;
      }
      s.rustle *= Math.exp(-elapsed * 4.5);
      if (Math.hypot(s.x, s.z) < s.push * 0.002 && Math.hypot(s.speedX, s.speedZ) < s.push * 0.02 && s.rustle < 0.002) { over.push(id); s.x = s.z = s.rustle = 0; }
    }
    const spot = new THREE.Matrix4();
    for (const { shape, mesh, list } of this.stands) {
      if (shape === 'soil' || shape === 'stump' || shape === 'hollowstump' || !mesh.visible) continue;
      for (let i = 0; i < mesh.count; i++) {
        const { item, tilt, stub } = list[i]!;
        if (stub || !this.struck.has(item.id) && !this.held.has(item.id)) continue;
        this.put(spot, shape, item, tilt); if ((shape === 'oak' || shape === 'hollowtree') && this.thinned.has(item.id)) spot.elements[15] = 2;
        mesh.setMatrixAt(i, spot);
        mesh.instanceMatrix.addUpdateRange(i * 16, 16); mesh.instanceMatrix.needsUpdate = true;
      }
    }
    for (const id of over) this.struck.delete(id);
  }

  /** Puts every tree, bush and rock that can be seen in its place. */
  private arrange(look: Look) {
    this.stale = false; this.arranged++;
    this.drawnAt = { x: look.focus.x, z: look.focus.z, wide: look.wide, tall: look.tall };
    const spot = new THREE.Matrix4();
    const lists = new Map<string, Copy[]>();
    const { me } = look, all = this.settings.leafSize !== 1;
    /** Whether a tree can open now, with room for the steps until all this is worked out again. */
    const opens = (s: Scenery) => {
      const near = (at: { x: number; z: number }, middle: number, share: number) => {
        const dx = s.x - at.x, dz = s.z - at.z, across = dx * this.right.x + dz * this.right.z, upward = dx * this.up.x + dz * this.up.z + (CROWN * s.size - middle) * this.up.y;
        return Math.hypot(across, upward) < this.settings.open * share * 1.2 + 4.5 * s.size + ROOM + 1;
      };
      return (this.opened && me !== null && near(me, MIDDLE, this.fighting && !making.on ? IN_FIGHT : 1)) || (this.wim.opened && look.wim !== null && near(look.wim, look.wim.y, WIM.share));
    };
    const add = (shape: Shape, item: Scenery, tilt = 0, stub = false) => {
      const version = this.version(item, shape), whole = !this.closed.has(this.shapes[shape][version]!) || all || tilt > 0 || stub || this.held.has(item.id) || this.thinned.has(item.id) || (shape !== 'bush' && shape !== 'hollowbush' && opens(item));
      const key = shape + version + whole, list = lists.get(key);
      if (list) list.push({ item, tilt, stub }); else lists.set(key, [{ item, tilt, stub }]);
    };
    for (const chunk of this.chunks.values()) for (const item of chunk.scenery) {
      if (this.onScreen(item.x, item.z, 3.5, look) > this.beyond) continue;
      const kind = shapeOf(item), fall = this.falling.get(item.id);
      const bare = this.isBare(chunk.cx, chunk.cz, item);
      if (!kind || bare && !this.held.get(item.id)?.parted) continue;
      if (kind === 'oak' && !bare) add('soil', item); // it stays when the tree is felled
      const held = this.held.get(item.id), stands = this.isStanding(chunk.cx, chunk.cz, item) && !held?.parted;
      if (stands || held) { add(kind, item); if (kind === 'oak') add('trunk', item); }
      if (stands || held && !held.parted || bare) continue; // bare: people cleared its stump while the tree still falls
      if (fall) for (const part of kind === 'oak' ? [kind, 'trunk'] as const : [kind]) add(part, item, (fall.seconds / FALL_SECONDS) ** 2.2);
      if (isTree(item)) add(kind === 'oak' ? 'stump' : 'hollowstump', item);
      if (kind === 'hollowtree') add(kind, item, 0, true);
    }
    for (const { item, up } of this.rares) {
      const high = up ? heightAt(item.x, item.z) * this.up.y : 0, held = this.held.get(item.id), oak = item.kind === 'oak', stands = !held?.parted;
      if (this.onScreen(item.x + this.up.x * high / (this.up.x ** 2 + this.up.z ** 2), item.z + this.up.z * high / (this.up.x ** 2 + this.up.z ** 2), 5, look) > this.beyond) continue;
      if (oak && !up) add('soil', item);
      if (stands || held) { add(oak ? 'oak' : 'hollowtree', item); if (oak) add('trunk', item); }
    }
    for (const tree of this.canopy) if (this.onScreen(tree.x, tree.z, 3.5, look) <= this.beyond) add('oak', tree);
    for (const stand of this.stands) {
      const { shape, version, whole, mesh } = stand, list = lists.get(shape + version + whole) ?? [];
      // Nearest first, for the same reason as the leaves.
      list.sort((a, b) => b.item.x + b.item.z - a.item.x - a.item.z);
      stand.list = list;
      mesh.count = Math.min(list.length, mesh.instanceMatrix.count);
      for (let i = 0; i < mesh.count; i++) {
        const { item, tilt, stub } = list[i]!;
        this.put(spot, shape, item, tilt, stub); if ((shape === 'oak' || shape === 'hollowtree') && !stub && this.thinned.has(item.id)) spot.elements[15] = 2;
        mesh.setMatrixAt(i, spot);
      }
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Leaves out one of the big parts of the picture, for the speed test. */
  show(part: 'ground' | 'plants' | 'trees', shown: boolean) { this.paint[part].visible = shown; if (part === 'trees') this.paint.tops.visible = shown; if (part === 'ground') this.paint.bank.visible = shown; if (part === 'plants') this.paint.bankPlants.visible = shown; }

  apply(change: Partial<ForestSettings>) { Object.assign(this.settings, change); this.stale = true; for (const chunk of this.chunks.values()) { if (chunk.bed.upTo.length <= Math.round(this.settings.plants)) { this.again(chunk, false); if (chunk.planted) this.due.delete(chunk); this.work(chunk, Infinity); } else this.thin(chunk); } }

  /** The tree or bush under a point of the screen, given the ground under that point. */
  pick(ground: { x: number; z: number }): Scenery | null {
    const across = (x: number, z: number) => x * this.right.x + z * this.right.z, upward = (x: number, z: number) => x * this.up.x + z * this.up.z;
    const px = across(ground.x, ground.z), py = upward(ground.x, ground.z), me = this.open.now > 0 ? this.last?.me : null;
    const open = me ? Math.hypot(px - across(me.x, me.z), py - upward(me.x, me.z) - 0.5 * this.up.y) < this.settings.open * this.wider * this.open.now * 0.9 : false;
    let best: Scenery | null = null;
    for (const chunk of this.chunks.values()) for (const s of chunk.scenery) {
      if ((!isTree(s) && s.kind !== 'bush') || !this.isStanding(chunk.cx, chunk.cz, s)) continue;
      const dx = px - across(s.x, s.z), dy = (py - upward(s.x, s.z)) / this.up.y, big = isTree(s);
      const top = !(open && big && me && s.x + s.z > me.x + me.z) && Math.hypot(dx, dy * this.up.y - (big ? CROWN : 0.45) * s.size * this.up.y) < (big ? 2.2 : 0.85) * s.size;
      const trunk = big && Math.abs(dx) < 0.5 && dy > -0.4 && dy < 3 * s.size;
      if ((top || trunk) && (!best || s.x + s.z > best.x + best.z)) best = s;
    }
    return best;
  }
  /** Everything of the land itself that shines at night. */
  lamps(): Lamp[] { return [...this.chunks.values()].flatMap(c => c.lamp ?? []).concat(this.hollow?.lamps ?? [], this.areas?.lamps ?? [], this.rareLamps, this.mountain?.lamps ?? []); }
  /** Where the moon shows in the water around a place. */
  moonsNear(x: number, z: number) {
    const far = (m: { x: number; z: number }) => Math.hypot(m.x - x, m.z - z), { moonlit } = this;
    // There are many in a large land, so those a bit further around are only looked for again after some steps.
    if (!(Math.abs(x - moonlit.x) < 8 && Math.abs(z - moonlit.z) < 8)) { moonlit.x = x; moonlit.z = z; moonlit.moons = this.moons.filter(m => Math.abs(m.x - x) < 48 && Math.abs(m.z - z) < 48); }
    return moonlit.moons.filter(m => far(m) < 40).sort((a, b) => far(a) - far(b));
  }
  private readonly moonlit = { x: Infinity, z: Infinity, moons: [] as { x: number; z: number; size: number }[] };

  /** Lights up what a tap would fell. */
  point(item: Scenery | null) { this.paint.values.uPick.value.set(item?.x ?? 1e6, item?.z ?? 1e6); }

  dispose() {
    this.gone = true;
    this.forget();
    for (const { mesh } of this.stands) { mesh.geometry.dispose(); mesh.dispose(); }
    this.hollow?.dispose(); this.waterfall?.dispose(); this.mountain?.dispose(); this.market?.dispose(); this.paint.values.uHigh.value?.dispose(); this.paint.bank.dispose(); this.paint.bankPlants.dispose(); this.bankShape.dispose(); this.unseen.dispose();
    this.fireflies.dispose(); this.flapkins.dispose(); lateShadows(null); this.lateMap.dispose();
    this.shore?.dispose(); this.drops?.dispose(); this.map.dispose(); this.tread.dispose(); this.place.dispose(); this.sea?.dispose(); this.paint.values.uTints.value.dispose(); this.paint.values.uBank.value.dispose(); this.areas?.dispose(); this.heaps?.dispose(); this.paint.values.uStamps.value.dispose(); this.paint.values.uBlades.value.dispose(); this.paint.values.uClouds.value.dispose(); this.paint.values.uRocks.value.dispose(); this.paint.values.uShore.value.dispose();
    for (const band of this.river?.children ?? []) (band as THREE.Mesh).geometry.dispose(); this.paint.river.dispose();
    this.clippings.dispose(); this.paint.clippings.dispose(); this.paint.ground.dispose(); this.paint.plants.dispose(); this.paint.trees.dispose(); this.paint.tops.dispose(); this.paint.leaves.dispose(); this.paint.nearby.dispose(); this.paint.soil.dispose(); this.groundShape.dispose(); this.card.dispose(); this.bendy.dispose();
  }
}

