// Cutting wood as people see it: the light that swings past a trunk, your own blows and those of friends, and trees that open, lean and fall. You press when the light is on the gold.
// Your own blow shows at once, judged by the same rules as on the server (rules/chopping.ts). A tree falls, and something shakes loose, only when the server says so.
// ui/features/chopping.ts brings what you press, and view/features/chopping.ts draws all of this.
import * as THREE from 'three';
import { AXES, bestAxe, cuts, DONE, FINDS, givesOf, gradeOf, HELD, isBig, isGood, isWood, newPace, PACE, TREE_REACH, windowsOf, WOOD_IDS, workOf, type AxeId, type Grade, type Rarity, type Wood } from '../../rules/chopping';
import type { BlowNews, ChoppingNews, FellNews } from '../../rules/features/chopping';
import { wrap } from '../../rules/features/imps';
import { wayAround } from '../../rules/features/way';
import { itemInfo, type ItemId } from '../../rules/items';
import type { Move } from '../../rules/land';
import { clamp, out3, smooth } from '../../rules/numbers';
import type { Thing } from '../../rules/things';
import { arriving } from '../arriving';
import type { Game, Person } from '../game';
import { TO_CAMERA } from '../mining/rock';
import { Bits } from '../view/features/bits';
import type { Near, Scene } from '../view/features/scene';
import type { ForestView } from '../view/forest/forest';
import { Batch } from '../view/ink';
import { ITEM_SHAPES } from '../view/items';
import { hasGround, heightAt } from '../view/mountain/ground';
import type { Panel } from './panel';
import { WoodSounds } from './sounds';
import { aimAt, biting, ready, swinging, type Aim } from './swing';
import { Kind, LOOKS, TOP } from './trees';

/** Every time in milliseconds. raise: from carrying the axe to ready. fall: how fast it comes down. bites: how long it stays in the wood. lift: until it is ready again. hangs: how long a tree still stands after the last blow. trusts: how long it waits for the server's word that it falls. stump: how long that stays. */
const FEEL = { raise: 170, fall: 45, bites: 110, lift: 190, hangs: 520, trusts: 1500, stump: 5000 } as const;
/** How far to each side the light swings, in tiles. */
const REACH = { quick: 0.78, big: 1.05 } as const;
/** Where the notch is, and how steep the cuts from above and below are, in radians on the screen. */
const NOTCH = { high: 0.8, slant: 0.5, tall: 0.5 };
/** How each find shows itself, once it has fallen out of the tree. tall: with a pillar of light, while the world steps back. */
const REVEAL: Record<Rarity, { says: string; light: number; rises: number; stays: number; size: number; rays: number; petals: number; jolt: number; tall: boolean }> = {
  uncommon: { says: 'Uncommon', light: 0xa6ecc4, rises: 300, stays: 900, size: 1.25, rays: 0.8, petals: 6, jolt: 0, tall: false },
  rare: { says: 'Rare!', light: 0x8fc4ff, rises: 420, stays: 1600, size: 1.55, rays: 1.4, petals: 14, jolt: 0.1, tall: false },
  superb: { says: 'Very rare!', light: 0xc79bff, rises: 560, stays: 2400, size: 1.75, rays: 1.9, petals: 24, jolt: 0.15, tall: true },
  epic: { says: 'Extremely rare!', light: 0xffd45f, rises: 800, stays: 3800, size: 2.05, rays: 2.5, petals: 34, jolt: 0.2, tall: true },
};
/** The color of each axe's slashes. */
const EDGES: Record<AxeId, number> = { axe_stone: 0xffe2a0, axe_amber: 0xff9a3c, axe_silver: 0xf39ad0 };
const MISSED = 0xf0705c, INK = 0x2b2440, GOLD = 0xffd45f, CREAM = 0xfff3c0, DUST = [0xe6d9ba], LIES = 1.38;
/** How far people walk to a tree that they clicked, how close they come, and the most trees near each other. */
const WALKS = 14, STOPS = 1.35, MOST = 24;
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ')), OUT = new THREE.Vector3(0, 0, 1);
const RIGHT = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING), HIGHER = new THREE.Vector3(0, 1, 0).applyQuaternion(FACING);
/** Which way down on the screen points along the ground, and that as an angle. */
const FLAT = Math.hypot(TO_CAMERA.x, TO_CAMERA.z), DOWN = { x: TO_CAMERA.x / FLAT, z: TO_CAMERA.z / FLAT }, FRONT = Math.atan2(DOWN.x, DOWN.z);

/** What the screens do for it. */
export interface Links { strike(tree: number, off: number, long: number): void; say(text: string): void; onScreen(at: { x: number; y: number; z: number }): { x: number; y: number }; panel: Panel }

interface Cut { y: number; tall: number; slant: number }
interface Tree {
  readonly id: number; readonly wood: Wood; readonly x: number; readonly z: number; y: number; state: 'stands' | 'falls' | 'lies' | 'gone'; since: number; grown: number;
  /** How much of the work is done, from 0 to 1, as people see it and as the server last said. */ work: number; truth: number;
  /** The server's word that it falls, and since when your last blow waits for that. */ fell: FellNews | null; waits: number | null;
  /** Which way it falls, how far it has gone and how fast. */ dir: number; lean: number; speed: number; landed: number | null; /** Where the trunk parts. */ cut: number;
  cuts: Cut[]; /** The last good blow came from above (1) or from below (-1). */ came: number; /** Which way its notch faces, or null before the first blow. */ face: number | null;
  sway: { x: number; z: number }; pull: { x: number; z: number }; rustle: number;
}
interface Blow { tree: Tree; aim: Aim; target: THREE.Vector3; grade: Grade; big: boolean; streak: number; /** How far the tree is after it. */ work: number; came: 1 | -1; side: 1 | -1; from: number; turn: number }
/** Someone with an axe in their hands. */
interface Cutter { axe: AxeId; arm: number; turn: number; blow: Blow | null; last: { aim: Aim; at: number } | null; tree: Tree | null; touched: number }
/** at: from the middle of the tree. floor: how high the ground is there. */
interface Drop { item: ItemId; to: number; floor: number; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }
/** Something on its way out of a treetop. */
interface Loose { item: ItemId; rarity: Rarity; to: number; floor: number; at: THREE.Vector3; speed: THREE.Vector3; from: number }
interface Slash { at: THREE.Vector3; turn: number; from: number; size: number; color: number }

const paint = (m: THREE.Mesh, color: number, opacity: number) => { const to = m.material as THREE.MeshBasicMaterial; to.color.set(color); to.opacity = opacity; };

const flat = (shape: THREE.BufferGeometry, color: number, order: number, turn: THREE.Quaternion | null = FACING) => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); mesh.renderOrder = order; if (turn) mesh.quaternion.copy(turn); mesh.visible = false; mesh.frustumCulled = false; return mesh; };
function starShape(thin: number) { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? thin : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ShapeGeometry(s); }
function rayShape(count: number) {
  const at: number[] = [], light: number[] = []; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2, w = Math.PI / count * (i % 2 ? 0.34 : 0.52); at.push(0, 0, 0, Math.sin(a + w), Math.cos(a + w), 0, Math.sin(a - w), Math.cos(a - w), 0); light.push(1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(light, 4));
}
/** The bright trace of an axe: thin at both ends, two tiles long, bulging up. */
function slashShape(thick: number) { const s = new THREE.Shape(); s.moveTo(-1, -0.12); s.quadraticCurveTo(0, 0.12 + thick, 1, -0.12); s.quadraticCurveTo(0, 0.12 - thick, -1, -0.12); return new THREE.ShapeGeometry(s, 18); }
/** A light that stands on the ground and fades towards its top and sides. */
function pillarShape() { const at: number[] = [], light: number[] = []; for (const s of [-1, 1]) for (const [x, y, l] of [[0, 0, 1], [s, 0, 0], [s, 1, 0], [0, 0, 1], [s, 1, 0], [0, 1, 0]] as const) { at.push(x * 0.5, y, 0); light.push(1, 1, 1, l); } return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(light, 4)); }
const upright = (spin: number) => new THREE.Quaternion().copy(FACING).multiply(new THREE.Quaternion().setFromAxisAngle(OUT, spin));

export class Chopping implements Scene {
  readonly group = new THREE.Group(); readonly grounded = true; readonly early = true; readonly nudge = { x: 0, z: 0 };
  /** Bits know no height, so this moves to the height of the tree that was struck last. */
  private readonly low = new THREE.Group();
  private readonly trees = new Map<number, Tree>(); private readonly kinds: Record<Wood, Kind>; private listed = -1e9; private known = false;
  /** Those that show now or could soon. */ private close: Tree[] = [];
  private readonly cutters = new Map<number, Cutter>(); private readonly bits = new Bits(); readonly sounds = new WoodSounds();
  private readonly items = new Map<ItemId, Batch[]>(); private drops: Drop[] = []; private loose: Loose[] = [];
  /** Flat bars that face the camera, for the track of the light. */
  private readonly bars = Array.from({ length: 32 }, () => flat(new THREE.PlaneGeometry(1, 1), 0xffffff, 12)); private barsUsed = 0;
  private readonly cutsShown = Array.from({ length: 4 }, () => [flat(slashShape(0.2), GOLD, 17), flat(slashShape(0.09), 0xffffff, 18)] as const); private slashes: Slash[] = [];
  private readonly wedges: { at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; age: number; wood: Wood; size: number; tall: number; floor: number }[] = [];
  private readonly flash = [flat(starShape(0.34), GOLD, 16), flat(starShape(0.3), CREAM, 17)]; private flashed = { at: -1e9, size: 1 };
  private readonly wave = flat(new THREE.RingGeometry(0.9, 1, 40), CREAM, 16);
  private readonly dot = [flat(new THREE.CircleGeometry(0.085, 20), INK, 14), flat(new THREE.CircleGeometry(0.055, 20), CREAM, 15)]; private readonly glint = flat(starShape(0.2), 0xffffff, 16);
  private readonly rays = [0, 1].map(() => { const m = flat(rayShape(9), GOLD, 3); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  private readonly pillar = [0, 1].map(() => { const m = flat(pillarShape(), GOLD, 2, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(42))); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  private readonly stars = Array.from({ length: 4 }, () => flat(starShape(0.13), GOLD, 12));
  /** The find that everyone is looking at. */
  private shown: { item: ItemId; rarity: Rarity; to: number; floor: number; at: THREE.Vector3; from: number; rained: number } | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private forest: ForestView | null = null;
  links: Links | null = null;

  /** From one time through the trunk to the next, in milliseconds. It stays until a blow hits. */ private long = newPace(0, Math.random); private reach: number = REACH.quick;
  /** How often the light has passed the trunk. It passes on every whole number. */ private q = 0.5; private ran = 0;
  /** The last pass that was used up, and the last one that was heard. */ private taken = -1; private heard = -1;
  /** Where the light stopped when you struck, and the speed it goes on with. */ private held: { until: number; grade: Grade; next: number } | null = null;
  /** Perfect ones in a row, and when the last blow was. */ private streak = 0; private stroke = -1e9;
  private echo: { tree: Tree; at: number; target: THREE.Vector3; slant: number } | null = null;
  private going: { tree: Tree; stuck: number; was: number; way: { x: number; z: number }; planned: number } | null = null;
  private kick = { x: 0, z: 0, at: -1e9 }; private slow = { at: -1e9, takes: 0 }; private picked = { step: 0, at: -1e9 }; private now = 0;

  constructor(private readonly game: Game) {
    this.kinds = Object.fromEntries(WOOD_IDS.map(wood => [wood, new Kind(wood, MOST)])) as Record<Wood, Kind>;
    this.low.add(this.bits.mesh);
    this.group.add(this.low, ...WOOD_IDS.flatMap(w => [...this.kinds[w].batches.map(b => b.group), this.kinds[w].leaves]), ...this.bars, ...this.cutsShown.flat(), ...this.flash, this.wave, ...this.dot, this.glint, ...this.rays, ...this.pillar, ...this.stars);
  }
  get leafy() { return WOOD_IDS.map(w => this.kinds[w].leaves); }
  onLand(land: ForestView) { this.forest = land; }

  // ---- what the server says ----
  welcome() {
    this.trees.clear(); this.cutters.clear(); this.drops = []; this.loose = []; this.shown = null; this.echo = null; this.held = null; this.links?.panel.dims(null);
    this.listed = -1e9; this.streak = 0; this.going = null;
  }
  news(sent: unknown) {
    const news = sent as ChoppingNews;
    this.list(true);
    if ('work' in news && Array.isArray(news.work)) { for (const [id, work] of news.work) { const tree = this.trees.get(id); if (tree) { tree.truth = tree.work = work; if (!work) Object.assign(tree, { cuts: [], came: 0, face: null }); } } return; }
    if ('blow' in news) this.hears(news); else if ('fell' in news) this.falls(news);
  }
  private hears({ blow: id, by, axe, grade, long, streak, work, find }: BlowNews) {
    const tree = this.trees.get(id), person = this.game.people.get(by), own = by === this.game.you;
    if (!tree) return;
    tree.truth = work;
    const seen = person && this.close.includes(tree) && tree.state === 'stands';
    if (own) { if (!this.mine.blow && tree.waits === null && work < DONE) tree.work = Math.max(tree.work, work); }
    else if (!seen) tree.work = work;
    else {
      // Someone else's blow, a moment after they struck.
      const c = this.cutterOf(by); if (c.blow) this.land(by, c, c.blow); // the last one was still on its way
      c.axe = axe; this.start(person, c, tree, grade, isBig(long), streak, work);
    }
    if (find && (own || seen)) this.shakes(tree, FINDS[tree.wood][find], find, by);
  }
  private falls(news: FellNews) {
    const tree = this.trees.get(news.fell); if (!tree) return;
    tree.fell = news; tree.waits = null;
    if (!this.close.includes(tree) || tree.state !== 'stands') { this.vanish(tree); return; }
    // What you get is in your bag already, but the tree has to come down first.
    const got = news.helped.find(([who]) => who === this.game.you);
    if (got) for (const item of Object.keys(givesOf(tree.wood, got[1])) as ItemId[]) arriving.set(item, performance.now() + 8000);
    if (this.cutters.get(news.by)?.blow?.tree !== tree) this.timber(tree);
  }

  // ---- the trees ----
  /** Knows every tree to cut in the world, and which of them are there right now. */
  private list(atOnce = false) {
    if (!atOnce && this.now - this.listed < 200) return;
    this.listed = this.now;
    const seen = new Set<number>();
    for (const thing of this.game.land.things.values()) {
      if (thing.kind !== 'wood_tree' || !isWood(thing.state.wood)) continue;
      seen.add(thing.id);
      const tree = this.trees.get(thing.id), stands = !thing.state.gone;
      if (!tree) { this.trees.set(thing.id, this.make(thing, thing.state.wood, stands)); continue; }
      if (stands && tree.state === 'gone') this.grow(tree); else if (!stands && tree.state === 'stands' && !tree.fell && tree.waits === null) this.vanish(tree);
    }
    for (const id of this.trees.keys()) if (!seen.has(id)) this.trees.delete(id);
  }
  private make({ id, x, z }: Thing, wood: Wood, stands: boolean): Tree { return { id, wood, x, z, y: heightAt(x, z), state: stands ? 'stands' : 'gone', since: -1e9, ...this.whole(-1e9) }; }
  private whole(grown: number) { return { grown, work: 0, truth: 0, fell: null, waits: null, dir: 0, lean: 0, speed: 0, landed: null, cut: NOTCH.high, cuts: [] as Cut[], came: 0, face: null, sway: { x: 0, z: 0 }, pull: { x: 0, z: 0 }, rustle: 0 }; }
  private grow(t: Tree) {
    Object.assign(t, this.whole(this.now), { state: 'stands', since: this.now });
    if (this.close.includes(t)) { this.on(t); this.bits.throw('leaf', 8, t.x, t.z, 0, Math.PI, 1.6, LOOKS[t.wood].leaves.slice(0, 4), 0.8, 0.4); if (this.near(t, 6)) { this.sounds.near(0.6); this.sounds.grows(); } }
  }
  private vanish(t: Tree) { Object.assign(t, this.whole(-1e9), { state: 'gone', since: -1e9 }); }
  private on(t: Tree) { this.low.position.y = t.y; }

  // ---- what people press ----
  private get me() { return this.game.people.get(this.game.you); }
  private get mine() { return this.cutterOf(this.game.you); }
  private cutterOf(id: number): Cutter { let c = this.cutters.get(id); if (!c) this.cutters.set(id, c = { axe: 'axe_stone', arm: 0, turn: 0, blow: null, last: null, tree: null, touched: -1e9 }); return c; }
  /** The axe you would use, or null. */
  get axe() { return bestAxe(this.game.bag); }
  cuttable(t: Tree) { return cuts(this.axe, t.wood); }
  /** The tree under a point of the ground as the mouse sees it: its trunk, and close by also its treetop. The front one first. */
  treeAt(ground: { x: number; z: number }): Tree | null {
    const deep = Math.tan(THREE.MathUtils.degToRad(40)); let best: Tree | null = null, front = -Infinity;
    for (const t of this.close) {
      if (t.state !== 'stands') continue;
      const dx = ground.x - t.x, dz = ground.z - t.z, a = dx * DOWN.z - dz * DOWN.x, up = -(dx * DOWN.x + dz * DOWN.z) * deep, low = t.x * DOWN.x + t.z * DOWN.z; // up: how high on the tree
      if ((Math.abs(a) < 0.45 && up > -0.35 && up < 2 || this.near(t) && Math.abs(a) < 0.85 && up >= 1.8 && up < 3.9) && low > front) { front = low; best = t; }
    }
    return best;
  }
  /** Beside the tree you are cutting, a press anywhere close to it goes on with that. While it falls, such a press does nothing, because nobody means to walk off. */
  engaged(ground: { x: number; z: number }): Tree | null {
    const t = this.mine.tree; if (!t || t.state === 'gone' || !this.near(t, TREE_REACH + 0.3)) return null;
    const away = Math.hypot(ground.x - t.x, ground.z - t.z);
    return away < (this.now - Math.max(this.mine.touched, this.stroke) < 3500 ? 3.4 : 1.6) && this.cuttable(t) ? t : null;
  }
  /** Whether people strike or are on their way, so that nothing else is asked of them. */
  get busy() { return this.going !== null || this.mine.blow !== null || this.now - this.mine.touched < 900; }
  /** The closest tree in reach, and how far it is. */
  get closest(): { tree: Tree; far: number } | null {
    const { x, z } = this.game.position; let best: Tree | null = null, far: number = TREE_REACH;
    for (const t of this.close) { const d = Math.hypot(t.x - x, t.z - z); if (t.state === 'stands' && d < far) { best = t; far = d; } }
    return best && { tree: best, far };
  }
  private here() { const { tree: t } = this.mine; return t && t.state === 'stands' && !t.fell && t.waits === null && this.near(t) && this.cuttable(t) ? t : null; }
  private near(t: Tree, within: number = TREE_REACH) { const { x, z } = this.game.position; return Math.hypot(x - t.x, z - t.z) < within; }

  /** A press on a tree: a blow from wherever people stand, if it is in reach. Otherwise they walk there first. */
  down(t: Tree) {
    if (!this.cuttable(t) || t.state !== 'stands') return;
    const { mine } = this;
    if (!this.near(t)) { this.going = { tree: t, stuck: 0, was: Infinity, way: this.game.position, planned: 0 }; return; }
    this.going = null;
    // The first press at another tree only brings the light there, because nobody could see it yet.
    if (t !== mine.tree) { this.adopt(t); mine.touched = this.now; return; }
    mine.touched = this.now;
    if (this.now > t.grown + 400) this.strike();
  }
  stopWalking() { this.going = null; }
  private adopt(t: Tree) { const { mine } = this; if (mine.tree !== t) { mine.tree = t; this.held = null; this.q = 0.5; this.taken = this.heard = -1; } }
  /** The step for the walk to a tree, or the one that people asked for by themselves. While the axe comes down, they stay where they are. */
  steer(own: Move | null): Move | null {
    const { going } = this, { x, z } = this.game.position;
    if (own) { if (!going && this.mine.blow) return null; this.going = null; return own; }
    if (!going) return null;
    const { tree } = going, away = Math.hypot(x - tree.x, z - tree.z);
    if (tree.state !== 'stands' || away > WALKS + 4) { this.going = null; return null; }
    going.stuck = away < going.was - 0.02 ? 0 : going.stuck + 1; going.was = Math.min(away, going.was);
    if (away < STOPS + 0.1 || going.stuck > 8 && this.near(tree)) { this.going = null; this.adopt(tree); this.mine.touched = this.now; return null; }
    if (going.stuck > 60) { this.going = null; this.links?.say('You can’t get there from here.'); return null; }
    if (going.planned-- <= 0 || Math.hypot(going.way.x - x, going.way.z - z) < 0.25) { going.way = wayAround(this.game.land, { x, z }, { x: tree.x + (x - tree.x) / away * STOPS, z: tree.z + (z - tree.z) / away * STOPS }, WALKS); going.planned = 10; }
    const dx = going.way.x - x, dz = going.way.z - z, long = Math.hypot(dx, dz);
    return long < 0.01 ? null : { dx: Math.round(dx / long * 1000) / 1000, dz: Math.round(dz / long * 1000) / 1000 };
  }

  // ---- blows ----
  /** A blow right now. The light stops exactly where the last picture showed it, and then goes back out from there. */
  private strike() {
    const t = this.here(), { me, mine, axe, q, long } = this, near = Math.round(q);
    if (!t || !me || !axe || this.held || near === this.taken) return;
    if (mine.blow) this.land(this.game.you, mine, mine.blow);
    if (this.now - this.stroke > HELD.rests) this.streak = 0;
    const off = (q - near) * long, grade = gradeOf(off, long, t.wood, axe), good = isGood(grade), before = this.streak;
    // Swinging out from the trunk, the light passes the same spot as on its way in, so it turns around there without a jump.
    this.q = off < 0 ? near - 1 + (near - q) : q; this.taken = Math.floor(this.q);
    // After a miss it keeps its speed, so that people can learn it.
    this.held = { until: this.now + (good ? HELD.hit : HELD.miss), grade, next: good ? newPace(long, Math.random) : long };
    this.streak = grade === 'perfect' ? before + 1 : grade === 'good' ? before : 0; this.stroke = this.now; mine.axe = axe;
    this.links?.strike(t.id, Math.round(off), Math.round(long));
    this.start(me, mine, t, grade, isBig(long), this.streak, Math.min(1, t.work + workOf(grade, long, before, t.wood, axe)));
    this.sounds.near(1); this.sounds.swing(1);
  }
  /** Which way the notch of a tree faces, and so where it will fall: to the front, where people see it, and not onto whoever cuts it. */
  private faceFrom(t: Tree, at: { x: number; z: number }) { const p = wrap(Math.atan2(at.x - t.x, at.z - t.z) - FRONT); return FRONT - (p >= 0 ? 1 : -1) * (Math.abs(p) < 0.9 ? 0.95 : Math.abs(p) > 2.2 ? 0.2 : 0.4); }
  private start(who: Person, c: Cutter, t: Tree, grade: Grade, big: boolean, streak: number, work: number) {
    const { r } = this.kinds[t.wood], at = who.shown, came = t.came > 0 ? -1 : 1, to = Math.atan2(at.x - t.x, at.z - t.z), side = (at.x - t.x) * DOWN.z - (at.z - t.z) * DOWN.x > 0 ? 1 : -1;
    t.face ??= this.faceFrom(t, at);
    // The axe goes in as close to the notch as it reaches around the trunk from there.
    const a = to + Math.max(-1.6, Math.min(1.6, wrap(t.face - to))), target = new THREE.Vector3(t.x + Math.sin(a) * r, NOTCH.high + 0.05 * came, t.z + Math.cos(a) * r);
    c.blow = { tree: t, target, aim: aimAt(at, target, came < 0), grade, big, streak, work, came, side, from: Math.max(this.now + FEEL.raise * (1 - c.arm), c.last ? c.last.at + FEEL.bites + FEEL.lift * 0.5 : 0), turn: c.arm > 0.05 ? c.turn : at.facing };
    c.tree = t; c.touched = this.now;
  }
  private land(who: number, c: Cutter, blow: Blow) {
    const { tree: t, target: from, aim, grade, big, streak, came, side } = blow, { now } = this, own = who === this.game.you, at = this.game.people.get(who)?.shown ?? this.game.position, dir = Math.atan2(t.x - at.x, t.z - at.z), look = LOOKS[t.wood], perfect = grade === 'perfect', good = isGood(grade), slant = side * came * NOTCH.slant;
    c.blow = null; c.last = { aim, at: now };
    if (t.state !== 'stands') return;
    const strength = clamp((good ? PACE[big ? 'big' : 'quick'].hard * (perfect ? 1 : 0.6) : 0.4) / 3), y = NOTCH.high, target = from.clone(); target.y += t.y;
    t.work = Math.max(t.work, blow.work); this.on(t);
    t.pull.x += Math.sin(dir) * (0.35 + 0.7 * strength); t.pull.z += Math.cos(dir) * (0.35 + 0.7 * strength); t.rustle = 0.05 + 0.07 * strength;
    if (own) { this.jolt(dir, good ? 0.03 + 0.06 * strength : 0.015); if (perfect) this.slow = { at: now, takes: 70 + 60 * strength }; }
    this.sounds.near(own ? 1 : this.loudness(t));
    this.bits.throw('chip', good ? 7 + Math.round(8 * strength) : 3, target.x, target.z, dir + Math.PI, 1.1, 2.6 + strength, [look.wood, look.ring, look.bark[0]], y); this.leavesOff(t, good ? 3 + Math.round(9 * strength) : 1);
    if (good) { if (t.came && came !== t.came) { this.wedgeOut(t, y, 0.14 + 0.2 * t.work + 0.1 * strength); this.sounds.splits(0.4 + 0.5 * strength); } t.came = came; }
    this.cutInto(t, came, slant);
    this.sounds.chop(strength); if (good) this.sounds.slash(strength);
    if (perfect) {
      const edge = EDGES[c.axe];
      this.sounds.perfect(Math.min(streak - 1, 7)); this.spark(target, 0.22 + 0.35 * strength); this.slashAt(target, slant, 0.75 + 0.5 * strength, edge);
      this.bits.throw('petal', 3, target.x, target.z, 0, Math.PI, 2.6, [edge, CREAM], y); if (c.axe === 'axe_amber') this.bits.throw('spore', 10, target.x, target.z, 0, Math.PI, 1.4, [0xff9a3c, 0xffd45f, 0xff6a3c], y, 0.25);
      if (AXES[c.axe].twice) this.echo = { tree: t, at: now + 240, target, slant: -slant };
    } else if (good) { this.sounds.note(Math.min(streak, 7)); this.slashAt(target, slant, 0.6, 0xffffff); }
    if (own) this.links?.panel.hit(perfect ? big ? 'Big one!' : 'Perfect!' : grade === 'good' ? 'Good' : grade === 'early' ? 'Too early' : 'Too late', perfect ? 'perfect' : good ? 'good' : 'miss', perfect && streak > 1 ? `${streak} in a row` : '', this.links.onScreen({ x: t.x, y: y + 0.75 + (own ? this.above * 0.8 : 0), z: t.z }));
    if (t.fell) this.timber(t); else if (own && t.work >= DONE) t.waits = now;
  }
  /** The second strike of a silver axe, by itself. The server counted it with the first. */
  private again() {
    const { tree: t, target, slant } = this.echo!; this.echo = null; if (t.state !== 'stands') return;
    this.on(t); this.slashAt(target, slant, 0.95, 0xffffff); this.sounds.slash(1, true); this.leavesOff(t, 5); this.cutInto(t, t.came > 0 ? -1 : 1, slant); t.rustle = 0.09;
    this.bits.throw('petal', 7, target.x, target.z, 0, Math.PI, 2.8, [0xf39ad0, 0xffffff], NOTCH.high);
  }
  /** What others do is quieter, the further off the more. */
  private loudness(t: Tree) { const { x, z } = this.game.position; return 0.45 * clamp(1.15 - Math.hypot(x - t.x, z - t.z) / 14); }
  private cutInto(t: Tree, came: number, slant: number) { t.cuts.push({ y: NOTCH.high + came * (0.05 + NOTCH.tall * 0.42 * t.work), tall: 0.05, slant: Math.max(-0.9, Math.min(0.9, Math.tan(slant))) }); if (t.cuts.length > 2) t.cuts.shift(); }
  private wedgeOut(t: Tree, y: number, tall: number) {
    const a = t.face ?? 0, { r } = this.kinds[t.wood];
    this.wedges.push({ at: new THREE.Vector3(t.x + Math.sin(a) * r, t.y + y, t.z + Math.cos(a) * r), speed: new THREE.Vector3(Math.sin(a) * 1.7, 2.4, Math.cos(a) * 1.7), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), axis: new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), age: 0, wood: t.wood, size: r / 0.24, tall, floor: t.y });
    this.bits.throw('chip', 6, t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, a, 0.9, 3, [LOOKS[t.wood].wood, LOOKS[t.wood].ring], y);
  }
  private spark(at: THREE.Vector3, size: number) { this.flashed = { at: this.now, size }; for (const f of [...this.flash, this.wave]) f.position.copy(at).addScaledVector(TO_CAMERA, 1.2); }
  private slashAt(at: THREE.Vector3, turn: number, size: number, color: number) { this.slashes.push({ at: at.clone().addScaledVector(TO_CAMERA, 1.3), turn, size, color, from: this.now }); if (this.slashes.length > this.cutsShown.length) this.slashes.shift(); }
  private leavesOff(t: Tree, count: number) { this.bits.throw('leaf', count, t.x, t.z, 0, Math.PI, 1.2, LOOKS[t.wood].leaves.slice(0, 4), 2.3, 0.6); }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches && tiles) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- falling ----
  /** The last blow. For a moment the tree stands as if nothing had happened, and then it falls to the side of the notch. */
  private timber(t: Tree) {
    const { helped } = t.fell!, mine = helped.some(([who]) => who === this.game.you), face = new THREE.Vector3(t.x, t.y + NOTCH.high, t.z), dir = t.face ?? FRONT - 0.4;
    Object.assign(t, { state: 'falls', since: this.now, dir, speed: 0.3, cut: NOTCH.high, lean: this.bends(t), cuts: [] }); this.echo = null;
    this.on(t); this.sounds.near(mine ? 1 : this.loudness(t));
    this.slashAt(face, 0, 1.7, 0xffffff); this.spark(face, 0.9); this.sounds.slash(1); this.sounds.creaks();
    if (mine) { this.slow = { at: this.now, takes: 260 }; this.links?.panel.hit('Timber!', 'perfect', '', this.links.onScreen({ x: t.x, y: 2, z: t.z })); }
  }
  /** Whether its treetop hides you, so that it has to open. */
  private covers(t: Tree) { const { x, z } = this.me?.shown ?? this.game.position, back = (t.x - x) * DOWN.x + (t.z - z) * DOWN.z; return t.state === 'stands' && back > 1 && back < 4.4 && Math.abs((x - t.x) * DOWN.z - (z - t.z) * DOWN.x) < 0.9; }
  /** How much higher the light goes when you stand in front of the trunk, where you would hide it. */
  get above() { const t = this.mine.tree, { x, z } = this.game.position; return t && (x - t.x) * DOWN.x + (z - t.z) * DOWN.z > 0.5 && Math.abs((x - t.x) * DOWN.z - (z - t.z) * DOWN.x) < 0.75 ? 0.7 : 0; }
  /** Cut more than half through, a tree begins to lean. */
  private bends(t: Tree) { return 0.07 * smooth(clamp((t.work - 0.5) / 0.5)); }
  private topple(t: Tree, seconds: number) {
    if (t.landed !== null) { t.lean += t.speed * seconds; t.speed -= 9 * seconds * (t.lean < LIES ? -1 : 1); if (t.lean >= LIES && t.speed > 0) { t.lean = LIES; t.speed *= -0.25; } if (this.now > t.landed + 430) this.split(t); return; }
    if (this.now < t.since + FEEL.hangs) return;
    const leaves = LOOKS[t.wood].leaves; this.on(t);
    t.speed += 4.6 * Math.sin(t.lean + 0.09) * seconds; t.lean += t.speed * seconds; t.rustle = 0.05 + 0.03 * t.speed;
    if (Math.random() < seconds * 40) this.bits.throw('leaf', 1, t.x + Math.sin(t.dir) * 2.4 * Math.sin(t.lean), t.z + Math.cos(t.dir) * 2.4 * Math.sin(t.lean), 0, Math.PI, 0.8, leaves.slice(0, 4), 0.6 + 2 * Math.cos(t.lean), 0.6);
    if (t.lean < LIES) return;
    t.lean = LIES; t.speed = -0.9; t.landed = this.now; t.state = 'lies';
    const x = t.x + Math.sin(t.dir) * 2.3, z = t.z + Math.cos(t.dir) * 2.3, close = this.near(t, 5);
    this.sounds.near(close ? 1 : this.loudness(t)); this.sounds.lands(); if (close) this.jolt(t.dir, 0.12); this.bits.throw('dust', 18, x, z, 0, Math.PI, 2.6, DUST, 0.12, 0.8); this.bits.throw('leaf', 34, x, z, 0, Math.PI, 3.2, leaves.slice(0, 5), 0.6, 0.7);
    this.forest?.gust(x, z, 3, (dx, dz, away) => { const k = 11 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
  }
  /** On the ground, it comes apart into wood, which flies to you if you helped, and otherwise to whoever felled it. */
  private split(t: Tree) {
    const { wood, dir } = t, { helped, by } = t.fell!, got = helped.find(([who]) => who === this.game.you), whose = got ?? helped.find(([who]) => who === by), to = got ? this.game.you : by, gives = Object.entries(givesOf(wood, whose?.[1] ?? false)) as [ItemId, number][], all = gives.flatMap(([item, count]) => Array<ItemId>(count).fill(item));
    this.on(t);
    all.forEach((item, i) => {
      const far = 0.6 + i * 2.4 / all.length, a = Math.random() * 6.283;
      this.drops.push({ item, to, floor: t.y, size: item === 'branch' ? 0.75 : 1.05, at: new THREE.Vector3(t.x + Math.sin(dir) * far, t.y + 0.35, t.z + Math.cos(dir) * far), speed: new THREE.Vector3(Math.sin(a) * 0.6, 2.8 + Math.random(), Math.cos(a) * 0.6), age: 0, waits: 0.75 + i * 0.07, landed: false, turn: a });
    });
    for (const far of [1, 2.2, 3]) this.bits.throw('leaf', 12, t.x + Math.sin(dir) * far, t.z + Math.cos(dir) * far, 0, Math.PI, 2.2, LOOKS[wood].leaves.slice(0, 5), 0.5, 0.5);
    this.bits.throw('dust', 10, t.x + Math.sin(dir) * 1.9, t.z + Math.cos(dir) * 1.9, 0, Math.PI, 1.8, DUST, 0.15, 0.9); this.sounds.falls();
    Object.assign(t, { state: 'gone', since: this.now, fell: null, waits: null });
  }

  // ---- what falls out ----
  /** A blow shook something loose. It falls out of the treetop to the front, beside the trunk. */
  private shakes(t: Tree, item: ItemId, rarity: Rarity, to: number) {
    const at = this.game.people.get(to)?.shown ?? this.game.position, side = (at.x - t.x) * DOWN.z - (at.z - t.z) * DOWN.x > 0 ? -1 : 1;
    if (to === this.game.you) arriving.set(item, performance.now() + 9000);
    const x = DOWN.x * 0.9 + DOWN.z * side * 0.85, z = DOWN.z * 0.9 - DOWN.x * side * 0.85;
    this.loose.push({ item, rarity, to, floor: t.y, at: new THREE.Vector3(t.x + x * 0.45, t.y + 2.9, t.z + z * 0.45), speed: new THREE.Vector3(x * 0.75, 0.6, z * 0.75), from: this.now + 160 });
    t.rustle = 0.14;
  }
  private reveal({ item, rarity, to, floor, at }: Loose) {
    const look = REVEAL[rarity], { you, people } = this.game;
    this.keep(); this.shown = { item, rarity, to, floor, at: at.clone(), from: this.now, rained: 0 };
    this.low.position.y = floor; this.bits.throw('petal', look.petals, at.x, at.z, 0, Math.PI, 3 + look.rays, [look.light, CREAM], 0.5, 0.2); if (to === you) this.jolt(0, look.jolt);
    this.links?.panel.tell(itemInfo(item).name, look.says, rarity, this.links.onScreen({ x: at.x, y: 1.95 + look.size * 0.45, z: at.z }), look.rises + look.stays, to === you ? '' : `Found by ${people.get(to)?.name ?? 'a friend'}`);
    this.sounds.near(to === you ? 1 : 0.6); if (rarity === 'epic') this.sounds.epic(); else if (rarity === 'uncommon') this.sounds.nice(); else { this.sounds.star(); if (rarity === 'superb') this.sounds.nice(); }
  }
  /** What is still up there goes into the bag. */
  private keep() {
    if (!this.shown) return;
    const { rarity, item, to } = this.shown; this.shown = null; this.links?.panel.dims(null);
    if (to === this.game.you) { arriving.delete(item); this.sounds.near(1); this.sounds.kept(rarity === 'epic'); }
  }

  // ---- every picture ----
  frame(now: number, elapsed: number, near?: Near) {
    this.now = now; this.list();
    if (this.held && now >= this.held.until) { this.long = this.held.next; this.held = null; this.heard = -1; }
    if (!this.held) { this.q += Math.min(200, now - (this.ran || now)) / this.long; this.reach += (REACH[isBig(this.long) ? 'big' : 'quick'] - this.reach) * Math.min(1, elapsed / 130); }
    this.ran = now;
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, { me } = this;
    if (this.known !== hasGround()) { this.known = hasGround(); for (const t of this.trees.values()) t.y = heightAt(t.x, t.z); }
    this.close = [];
    for (const t of this.trees.values()) if (this.close.length < MOST && (near?.(t.x, t.z, 4.5) ?? true)) this.close.push(t); else if (t.state === 'falls' || t.state === 'lies') this.vanish(t);
    if (this.forest) this.forest.covers = this.close.some(t => this.covers(t));
    const any = this.close.length + this.drops.length + this.loose.length > 0 || this.shown !== null || this.cutters.size > 1;
    this.group.visible = any;
    if (!any || !me) return;
    const since = now - this.slow.at, tempo = since < this.slow.takes && !this.calm.matches ? 0.2 : 1;
    this.act();
    for (const [id, c] of this.cutters) {
      const person = this.game.people.get(id);
      if (!person) { this.cutters.delete(id); continue; }
      if (c.blow && now >= c.blow.from + FEEL.fall) this.land(id, c, c.blow);
      this.pose(id, person, c, seconds);
    }
    for (const t of this.close) this.tend(t, seconds * (t.state === 'stands' ? tempo : 1));
    this.drawTrees(); this.drawWedges(seconds * tempo); this.drawDrops(seconds * tempo); this.drawMarks(); this.bits.frame(seconds * tempo);
    const kicked = now - this.kick.at, push = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    this.nudge.x = this.kick.x * push; this.nudge.z = this.kick.z * push;
  }
  private act() {
    const { now, mine } = this;
    if (this.echo && now >= this.echo.at) this.again();
    // Whoever walks up to a tree with a good enough axe sees the light before the first blow.
    if (!this.going && !mine.blow && !this.here()) { const next = this.closest?.tree; if (next && this.cuttable(next)) this.adopt(next); }
    if (!this.here() || this.going || this.held) return;
    // The next pass is told to the sounds a little early, so that they play it at exactly the right time.
    const pass = Math.ceil(this.q), left = (pass - this.q) * this.long;
    if (left < 25 && pass !== this.heard && now - mine.touched < 4000) { this.heard = pass; this.sounds.near(1); this.sounds.beat(left / 1000, pass, this.streak, isBig(this.long)); }
  }
  private pose(id: number, who: Person, c: Cutter, seconds: number) {
    const { now } = this, { blow, last } = c, own = id === this.game.you, t = own ? this.here() : c.tree?.state === 'stands' ? c.tree : null;
    const wants = blow || t && !(own && this.going) && now - c.touched < (own ? 3500 : 2000), lifts = last ? clamp((now - last.at - FEEL.bites) / FEEL.lift) : 1;
    c.arm = clamp(c.arm + (wants ? blow ? 1000 / FEEL.raise : 5 : -2.8) * seconds); who.lunge = null;
    if (!blow && lifts >= 1 && c.arm <= 0) { if (!own && now - c.touched > 4000) this.cutters.delete(id); return; }
    who.holds = c.axe; who.drawn = 1; who.off = null;
    if (t && !blow && !(own && this.going)) { const to = Math.atan2(t.x - who.shown.x, t.z - who.shown.z); if (!last || now > last.at + FEEL.bites) c.turn += wrap(to - c.turn) * (1 - Math.exp(-seconds * 12)); } else if (!blow) c.turn = who.shown.facing;
    const lunge = (blow ?? last)?.aim.lunge; let lean = 0;
    if (blow && now >= blow.from) { const q = clamp((now - blow.from) / FEEL.fall); lean = q; c.arm = 1; c.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(q); who.pose = swinging(q, blow.aim, c.turn); }
    else if (last && now < last.at + FEEL.bites) { who.pose = biting(last.aim, (now - last.at) / FEEL.bites); c.turn = last.aim.turn; lean = 1; c.arm = 1; }
    else if (last && lifts < 1 && !who.walking) { who.pose = ready(c.arm, c.turn, now, last.aim, lifts); lean = 1 - smooth(lifts); }
    else { who.pose = ready(c.arm, c.turn, now, null, 1); if (who.walking || lifts >= 1) c.last = who.walking ? null : last; }
    if (lunge && lean > 0) who.lunge = { x: lunge.x * lean, z: lunge.z * lean };
  }
  /** What a tree does by itself: sways and falls. */
  private tend(t: Tree, seconds: number) {
    if (t.waits !== null && this.now - t.waits > FEEL.trusts) { t.waits = null; t.work = Math.min(t.truth, 0.97); }
    for (let left = seconds; left > 1e-6; left -= 0.008) for (const k of ['x', 'z'] as const) { const step = Math.min(left, 0.008); t.pull[k] -= (t.sway[k] * 230 + t.pull[k] * 7) * step; t.sway[k] += t.pull[k] * step; }
    t.rustle *= Math.exp(-seconds * 4);
    if (t.state === 'falls' || t.state === 'lies') this.topple(t, seconds);
  }
  private drawTrees() {
    const { now } = this, tip = new THREE.Vector3(), turn = new THREE.Quaternion(), more = new THREE.Quaternion(), M = () => new THREE.Matrix4();
    for (const wood of WOOD_IDS) {
      const kind = this.kinds[wood], feet: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [], stumps: THREE.Matrix4[] = [], ends: THREE.Matrix4[] = [], hearts: THREE.Matrix4[] = [], gashes: THREE.Matrix4[] = [], slits: THREE.Matrix4[] = [];
      const ids: number[] = []; let count = 0;
      for (const t of this.close) {
        if (t.wood !== wood) continue;
        const up = clamp((now - t.grown) / 620), size = up < 1 ? Math.max(0.02, out3(up) + 0.1 * Math.sin(up * Math.PI)) : 1, base = M().makeTranslation(t.x, t.y, t.z), parted = t.state === 'falls' || t.state === 'lies';
        // The stump sinks away a little after the wood is gone.
        const sinks = t.state === 'gone' ? 1 - clamp((now - t.since - FEEL.stump) / 700) : 1;
        if (sinks <= 0) continue;
        ids.push(t.id); feet.push(base.clone().scale(tip.set(size, size * sinks, size)));
        // A slanted cut is pushed up on one side and down on the other, so it stays on the bark.
        const gash = (c: Cut, where: THREE.Matrix4) => { for (const [list, tall] of [[gashes, c.tall], [slits, c.tall + 0.03]] as const) list.push(where.clone().multiply(M().makeTranslation(0, c.y, 0)).multiply(M().makeRotationY((t.face ?? 0))).multiply(M().set(1, 0, 0, 0, c.slant, tall, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))); };
        if (parted || t.state === 'gone') { trunks.push(base.clone().scale(tip.set(1, t.cut * sinks, 1))); stumps.push(base.clone().multiply(M().makeTranslation(0, t.cut * sinks, 0))); }
        if (t.state === 'gone') continue;
        // The upper part first slides along the cut, then turns around it. Near the ground it leaves the stump.
        const slides = smooth(clamp((t.lean - 0.75) / 0.6)), off = 0.5 * slides + (parted ? 0.11 * smooth(clamp((now - t.since) / FEEL.hangs)) : 0);
        turn.setFromAxisAngle(tip.set(Math.cos(parted ? t.dir : (t.face ?? 0)), 0, -Math.sin(parted ? t.dir : (t.face ?? 0))), parted ? t.lean : this.bends(t)); more.setFromEuler(new THREE.Euler(t.sway.z, 0, -t.sway.x)); turn.multiply(more);
        const cut = parted ? t.cut : 0, whole = M().compose(new THREE.Vector3(t.x + Math.sin(t.dir) * off, t.y + cut - slides * (cut - kind.r), t.z + Math.cos(t.dir) * off), turn, new THREE.Vector3(size, size, size)).multiply(M().makeTranslation(0, -cut, 0));
        trunks.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)).scale(tip.set(1, TOP - cut, 1)));
        if (parted) ends.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)));
        // The leaves have a dark middle of their own that opens with them. This one is for what shows as a tree falls.
        if (parted || !this.forest?.opening || !this.near(t, 7)) hearts.push(whole);
        const leafy = whole.clone(); leafy.elements[3] = t.rustle; kind.leaves.setMatrixAt(count++, leafy);
        if (parted) continue;
        if (t.work > 0) gash({ y: NOTCH.high, tall: 0.09 + NOTCH.tall * Math.min(1, t.work), slant: 0 }, whole);
        for (const c of t.cuts) gash(c, whole);
      }
      kind.foot.place(feet, ids); kind.trunk.place(trunks); kind.stumpEnd.place(stumps); kind.trunkEnd.place(ends); kind.heart.place(hearts); kind.gash.place(gashes); kind.slit.place(slits);
      kind.leaves.count = count; kind.leaves.instanceMatrix.needsUpdate = true;
    }
  }
  /** The wedges that split out. */
  private drawWedges(seconds: number) {
    const more = new THREE.Quaternion(), places = { birch: [], oak: [], redwood: [] } as Record<Wood, THREE.Matrix4[]>;
    for (const w of [...this.wedges]) {
      w.age += seconds; if (w.age > 1.3) { this.wedges.splice(this.wedges.indexOf(w), 1); continue; }
      w.speed.y -= 11 * seconds; w.at.addScaledVector(w.speed, seconds); w.turn.premultiply(more.setFromAxisAngle(w.axis, seconds * 7 * (w.at.y > w.floor + 0.1 ? 1 : 0)));
      if (w.at.y < w.floor + 0.08) { w.at.y = w.floor + 0.08; w.speed.set(w.speed.x * 0.5, w.speed.y < -1 ? -w.speed.y * 0.35 : 0, w.speed.z * 0.5); }
      const k = clamp((1.3 - w.age) / 0.25); places[w.wood].push(new THREE.Matrix4().compose(w.at, w.turn, new THREE.Vector3(0.42 * w.size * k + 0.001, Math.max(0.35, w.tall / 0.3) * k * 0.6 + 0.001, 0.8 * k + 0.001)));
    }
    for (const wood of WOOD_IDS) this.kinds[wood].wedge.place(places[wood]);
  }
  /** Where things fly to when someone gets them. */
  private chestOf(who: number, floor: number) { const { x, z } = this.game.people.get(who)?.shown ?? this.game.position; return new THREE.Vector3(x, floor + 0.6, z); }
  private batchesOf(item: ItemId): Batch[] {
    let made = this.items.get(item);
    if (!made) { const { solid, glow } = ITEM_SHAPES[item](); made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    return made;
  }
  private drawDrops(seconds: number) {
    const places = new Map<ItemId, THREE.Matrix4[]>(), away = new THREE.Vector3(), turn = new THREE.Quaternion(), put = (item: ItemId, at: THREE.Matrix4) => { const all = places.get(item); if (all) all.push(at); else places.set(item, [at]); };
    for (const d of [...this.drops]) {
      d.age += seconds; let { size } = d;
      if (d.age > d.waits) {
        const q = d.age - d.waits, far = away.subVectors(this.chestOf(d.to, d.floor), d.at).length(), step = (1.5 + q * 26) * seconds; size *= clamp(0.45 + far * 0.6);
        if (far < step + 0.12) { this.drops.splice(this.drops.indexOf(d), 1); if (d.to === this.game.you) { arriving.delete(d.item); this.picked = { step: this.now - this.picked.at < 400 ? this.picked.step + 1 : 0, at: this.now }; this.sounds.near(1); this.sounds.pick(this.picked.step, false); } continue; }
        d.at.addScaledVector(away, step / far); d.at.y += seconds * 1.2 * clamp(1 - q * 4);
      } else { d.speed.y -= 12 * seconds; d.at.addScaledVector(d.speed, seconds); if (d.at.y < d.floor + 0.02) { d.at.y = d.floor + 0.02; d.speed.set(d.speed.x * 0.4, d.speed.y < -1.6 ? -d.speed.y * 0.34 : 0, d.speed.z * 0.4); d.landed = true; } }
      turn.setFromEuler(new THREE.Euler(d.landed ? 0 : d.age * 6, d.turn + (d.landed ? 0 : d.age * 4), 0, 'YXZ')); put(d.item, new THREE.Matrix4().compose(d.at, turn, new THREE.Vector3().setScalar(size)));
    }
    for (const m of [...this.rays, ...this.pillar, ...this.stars]) m.visible = false;
    for (const l of [...this.loose]) {
      if (this.now < l.from) continue;
      l.speed.y -= 8 * seconds; l.at.addScaledVector(l.speed, seconds);
      if (l.at.y <= l.floor + 0.1) { l.at.y = l.floor; this.loose.splice(this.loose.indexOf(l), 1); this.reveal(l); continue; }
      const look = REVEAL[l.rarity], age = this.now - l.from;
      if (Math.random() < seconds * 45) { this.low.position.y = l.floor; this.bits.throw('petal', 1, l.at.x, l.at.z, 0, Math.PI, 0.7, [look.light, CREAM], l.at.y - l.floor); }
      put(l.item, new THREE.Matrix4().compose(l.at, turn.setFromEuler(new THREE.Euler(-0.45, 0.733 + age / 170, 0.3 * Math.sin(age / 130), 'YXZ')), new THREE.Vector3().setScalar(look.size * 0.7)));
      if (!this.shown) this.rays.forEach((m, i) => { m.visible = true; paint(m, look.light, 0.7); m.position.copy(l.at); m.position.y += 0.2; m.position.addScaledVector(TO_CAMERA, -0.3); m.quaternion.copy(upright(this.now / 900 * (i ? -1 : 1))); m.scale.setScalar(look.rays * (0.6 - 0.15 * i)); });
    }
    this.drawShown(put);
    for (const item of places.keys()) this.batchesOf(item);
    for (const [item, all] of this.items) for (const batch of all) batch.place(places.get(item) ?? []);
  }
  /** The find in the air, with its light. From very rare on there is a pillar of it, and for the rarest, golden leaves rain over everything. */
  private drawShown(put: (item: ItemId, at: THREE.Matrix4) => void) {
    const { shown, now } = this; if (!shown) return;
    const { rarity, item, from, floor } = shown, { rises, stays, size: big, rays, light, tall } = REVEAL[rarity], age = now - from, up = out3(clamp(age / rises)), leaves = clamp((age - rises - stays) / 380);
    if (leaves >= 1) { this.keep(); return; }
    const at = shown.at.clone(), to = this.chestOf(shown.to, floor); at.y = floor + 0.1 + 1.1 * up + 0.05 * Math.sin(now / 420) * up; at.lerp(to, leaves * leaves);
    const size = big * (0.7 + 0.3 * up) * (1 + 0.35 * Math.sin(Math.PI * clamp(age / rises))) * (1 - 0.7 * leaves * leaves);
    put(item, new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.733 + 0.35 * Math.sin(now / 700) + (1 - up) * Math.PI * 4, 0, 'YXZ')), new THREE.Vector3().setScalar(size)));
    this.rays.forEach((m, i) => { m.visible = true; paint(m, light, 0.75 * (1 - leaves)); m.position.copy(at); m.position.y += 0.28 * size; m.position.addScaledVector(TO_CAMERA, -0.55); m.quaternion.copy(upright(now / (tall ? 2600 : 3400) * (i ? -1 : 1))); m.scale.setScalar((rays - 0.3 * i) * (up + 0.12 * Math.sin(now / 260 + i * 2)) * (1 - leaves) + 0.001); });
    if (tall) this.pillar.forEach((m, i) => { m.visible = true; paint(m, light, (i ? 0.85 : 0.5) * (1 - leaves)); m.position.set(shown.at.x, 0, shown.at.z).addScaledVector(TO_CAMERA, -0.8); m.position.y = floor; m.scale.set((i ? 0.7 : rarity === 'epic' ? 2.4 : 1.6) * (1 + 0.07 * Math.sin(now / 180 + i)), 7 * up + 0.01, 1); });
    this.stars.forEach((s, i) => { const a = now / 620 + i * 1.57, q = (now / 700 + i * 0.27) % 1; s.visible = true; paint(s, light, 1); s.position.copy(at); s.position.x += Math.sin(a) * 0.5; s.position.z += Math.cos(a) * 0.5; s.position.y += 0.3 * size + 0.2 * Math.sin(a * 1.7); s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.2 * Math.sin(Math.PI * q) * (1 - leaves) + 0.001); });
    if (rarity === 'epic' && !leaves && !this.calm.matches) for (; shown.rained < age / 28; shown.rained++) this.bits.throw('leaf', 1, at.x, at.z, 0, Math.PI, 0.7, [GOLD, 0xffe9a0, 0xf2b63d], 3.4, 3.4);
    if (tall && shown.to === this.game.you) this.links?.panel.dims(leaves ? null : this.links.onScreen({ x: at.x, y: 1.6, z: at.z }));
  }

  // ---- what shows you when ----
  /** A place beside the middle of a trunk, right and up on the screen, in front of everything. */
  private beside(t: Tree, y: number, u: number, v: number) { return new THREE.Vector3(t.x, t.y + y, t.z).addScaledVector(TO_CAMERA, 1.4).addScaledVector(RIGHT, u).addScaledVector(HIGHER, v); }
  private bar(at: THREE.Vector3, wide: number, tall: number, color: number, opacity = 1, order = 12, spin = 0) { const m = this.bars[this.barsUsed++]; if (!m) return; m.visible = true; m.position.copy(at); m.scale.set(Math.max(0.001, wide), Math.max(0.001, tall), 1); if (spin) m.quaternion.copy(upright(spin)); else m.quaternion.copy(FACING); m.renderOrder = order; paint(m, color, opacity); }
  private drawMarks() {
    const { now, me } = this, t = this.here(); this.barsUsed = 0; for (const m of [...this.bars, ...this.dot, this.glint]) m.visible = false;
    // Not for someone who only walks past.
    if (t && !this.going && this.links && now > t.grown + 500 && (!me?.walking || now - this.mine.touched < 2500)) this.drawSwing(t);
    const q = (now - this.flashed.at) / 260;
    this.flash.forEach((f, i) => { f.visible = q < 1; f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
    const w = (now - this.flashed.at) / 380; this.wave.visible = w < 1; this.wave.scale.setScalar(this.flashed.size * (0.4 + 1.3 * out3(clamp(w)))); paint(this.wave, CREAM, 0.8 * (1 - clamp(w)));
    this.cutsShown.forEach((pair, i) => { const s = this.slashes[i], p = s ? (now - s.from) / 300 : 1; pair.forEach((m, k) => { m.visible = !!s && p < 1; if (!s || p >= 1) return; const goes = out3(clamp(p / 0.35)), fades = 1 - clamp((p - 0.35) / 0.65); m.position.copy(s.at); m.quaternion.copy(upright(s.turn)); m.scale.set(s.size * (0.25 + 0.75 * goes), s.size * (0.25 + 0.75 * fades), 1); paint(m, k ? 0xffffff : s.color, Math.min(1, fades * 1.6)); }); });
  }
  /** The track of the light, gold where it cuts, and the light itself with its tail. */
  private drawSwing(t: Tree) {
    const { above } = this;
    const { q, long } = this, big = isBig(long), parts = big ? 16 : 12, held = this.held?.grade, { gold } = windowsOf(long, t.wood, this.axe!), edge = gold / long, near = held ? held === 'perfect' : Math.abs(q - Math.round(q)) <= edge, place = (k: number) => { const u = this.reach * Math.sin(k * Math.PI); return { u, v: 0.2 * (u / 0.82) ** 2 - 0.02 + above }; }, spot = (u: number, v: number) => this.beside(t, NOTCH.high, u, v);
    const piece = (a: number, b: number, share: number, thick: number, color: number, opacity: number, order: number) => { const p = place(a), e = place(b), far = Math.hypot(e.u - p.u, e.v - p.v); this.bar(spot((p.u + e.u) / 2, (p.v + e.v) / 2), far * share + (share === 1 ? 0.02 : 0), thick, color, opacity, order, Math.atan2(e.v - p.v, e.u - p.u) || 1e-6); };
    // Gold exactly as far as a blow is perfect.
    for (const from of [-0.5, edge]) for (let i = 0; i < parts / 2; i++) { const step = (0.5 - edge) / (parts / 2); piece(from + i * step, from + (i + 1) * step, 0.62, 0.05, CREAM, 0.7, 11); }
    for (let i = 0; i < 6; i++) piece(edge * (i / 3 - 1), edge * ((i + 1) / 3 - 1), 1, 0.075, near ? 0xffffff : GOLD, 0.95, 11);
    if (!held) for (let i = 5; i > 0; i--) { const step = 16 / long; piece(q - i * step, q - (i - 1) * step, 1, 0.15 - 0.022 * i, GOLD, 0.7 - 0.1 * i, 12); }
    const { u, v } = place(q), at = spot(u, v); this.dot.forEach((m, k) => { m.visible = true; m.position.copy(at); m.renderOrder = held ? 20 + k : 14 + k; /* never hidden behind the flash of a hit */ m.scale.setScalar((big ? 1.7 : 1.25) * (held ? 1.25 : 1)); paint(m, k ? held && !isGood(held) ? MISSED : held === 'perfect' || !held && big ? GOLD : 0xffffff : INK, 1); });
    this.glint.visible = near && !held; this.glint.position.copy(at); this.glint.scale.setScalar(big ? 0.32 : 0.22);
  }
}

const all = new WeakMap<Game, Chopping>();
export function choppingOf(game: Game): Chopping { let chopping = all.get(game); if (!chopping) all.set(game, chopping = new Chopping(game)); return chopping; }
