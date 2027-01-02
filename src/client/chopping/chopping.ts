// Cutting wood as people see it: the light that swings past a trunk, your own blows and those of friends, and trees that open, lean and fall. You press when the light is on the gold.
// Your own blow shows at once, judged by the same rules as on the server (rules/chopping.ts). A tree falls, and something shakes loose, only when the server says so.
// ui/features/chopping.ts brings what you press, and view/features/chopping.ts draws all of this.
import { KNACK } from '../../rules/professions';
import { arms, countBlow, wider } from '../skills';
import * as THREE from 'three';
import { AXES, axeFor, FINDS, WOOD_IDS, WOODS, bestAxe, cuts, DONE, givesOf, gradeOf, HELD, isBig, isGood, isHeld, newPace, PACE, reachOf, isCut, isRare, rareTreesOf, STUMP, treeBy, treesOf, windowsOf, woodOf, workOf, type AxeId, type Grade, type Rarity, type Tree as Grown } from '../../rules/chopping';
import { RARITY_WORDS } from '../../rules/rare';
import type { BlowNews, ChoppingNews, FadesNews, FellNews, FledNews, ShakenNews, StumpNews } from '../../rules/features/chopping';
import { wrap } from '../../rules/features/imps';
import { itemInfo, type ItemId } from '../../rules/items';
import type { Move } from '../../rules/land';
import { clamp, out3, smooth } from '../../rules/numbers';
import { arriving } from '../arriving';
import { pressedAt } from '../pace';
import { closestIn, Seen } from '../seen';
import type { Game, Person } from '../game';
import type { Clear } from '../keep-clear';
import { fly, shardShape } from '../shards';
import { TO_CAMERA } from '../mining/rock';
import { Footing } from '../mining/footing';
import { liftsFor, takesOut, turnsBack } from '../mining/swing';
import { Bits, under } from '../view/features/bits';
import { BlowSparks, HOT } from '../view/features/blow-sparks';
import type { Near, Scene } from '../view/features/scene';
import type { ForestView } from '../view/forest/forest';
import { gripOf } from '../view/forest/held';
import { Batch } from '../view/ink';
import { shapeOfItem, soonShown } from '../view/items';
import { hasGround, heightAt } from '../view/mountain/ground';
import { aName } from '../ui/a-name';
import { Fissures } from '../view/features/fissure';
import type { Panel } from './panel';
import { WoodSounds } from './sounds';
import { ABOVE, aimAt, BELOW, biting, falling, flung, lowering, ready, rising, swinging, type Aim } from './swing';
import { ENDS, follow, fresh, heldAs, isPlain, Rings, type Shown } from './leaving';
import { leavesOf, lookOf, LOOKS, Marks, TREE_LOOKS, type TreeLook } from './trees';

/** Every time in milliseconds. raise: from carrying the axe to ready. fall: how fast it comes down. bites: how long it stays in the wood. lift: until it is ready again. hangs: how long a tree still stands after the last blow. trusts: how long it waits for the server's word that it falls. */
/** A Shockwave is seen this long after the server says so, in milliseconds, so that it comes with the blow that sent it. */
const QUAKE = { comes: 90, /** How long it takes to its edge. */ lasts: 420, /** How often it throws something up on its way, and on how many ways it goes. */ steps: 9, ways: 7, /** Its cracks: half as wide as they get at the start, how much of each way they cover, and how long until they have closed again. */ crack: { wide: 0.065, covers: 0.66, stays: 1100 } } as const;
/** Dark enough to count as earth, so that grass flies up with it (bits.ts). */
const EARTH = [0x8a5f48, 0xb08660, 0x6e4a38];
/** One way that a Shockwave goes. bends: by how much it turns until its end, in radians. far: how much of the reach it covers. until: how much of that is free, before something solid stands there. */
interface Way { readonly dir: number; readonly bends: number; readonly far: number; readonly until: number; /** The line of its crack, as far as the ground there is level, dry and free. */ readonly line: readonly (readonly [number, number])[] }
const wayOut = (x: number, z: number, reach: number, high: number, isFree: (x: number, z: number) => boolean, toward: number): Way => {
  const { covers } = QUAKE.crack, dir = toward + Math.random() * 0.6 * Math.PI * 2 / QUAKE.ways, bends = (Math.random() - 0.5) * 0.7, far = 0.75 + Math.random() * 0.25, line: [number, number][] = [];
  const on = (away: number, a: number) => [x + Math.sin(a) * away, z + Math.cos(a) * away] as [number, number];
  // It begins under what the blow hit, so only what stands there after the first free spot is in its way.
  let until = 1, out = false;
  for (let k = 1; k <= 18 && until === 1; k++) { const free = isFree(...on(reach * far * k / 18, dir + bends * k / 18)); if (out && !free) until = (k - 1) / 18; out ||= free; }
  for (let k = 0; k <= 12; k++) {
    const q = k / 12, away = 0.35 + (reach * far * Math.min(covers, until) - 0.35) * q, at = on(away, dir + bends * Math.min(covers, until) * q + (k && k < 12 ? (Math.random() - 0.5) * 0.3 / away : 0));
    if (under.at?.(...at) === 'water' || Math.abs(heightAt(...at) - high) > 0.05) break;
    line.push(at);
  }
  return { dir, bends, far, until, line };
};
/** Of a few tries for each way, the one that gets furthest: so it finds the gaps between what stands there. */
const waysOut = (x: number, z: number, reach: number, isFree: (x: number, z: number) => boolean): readonly Way[] => {
  const first = Math.random() * 7, high = heightAt(x, z);
  return Array.from({ length: QUAKE.ways }, (_, i) => [0, 1, 2].map(() => wayOut(x, z, reach, high, isFree, first + i * Math.PI * 2 / QUAKE.ways)).reduce((best, way) => way.until > best.until ? way : best));
};
const FEEL = { raise: 170, fall: 45, bites: 110, lift: 190, hangs: 520, trusts: 1500, /** Off a tree that is too hard: how long the axe touches it, and how long it takes to be back at the side. */ touches: 30, flung: 620 } as const;
/** How far to each side the light swings, in tiles. */
const REACH = { quick: 0.78, big: 1.05 } as const;
/** How steep the cuts from above and below are, in radians on the screen, how tall the notch gets next to its height over the ground, and how high an axe strikes at most. */
const NOTCH = { slant: 0.5, tall: 0.75, reach: 0.95 };
/** How each find shows itself, once it has fallen out of the tree. tall: with a pillar of light, while the world steps back. */
const REVEAL: Record<Rarity, { light: number; rises: number; stays: number; size: number; rays: number; petals: number; jolt: number; tall: boolean }> = {
  uncommon: { light: 0xa6ecc4, rises: 300, stays: 900, size: 1.25, rays: 0.8, petals: 6, jolt: 0, tall: false },
  rare: { light: 0x8fc4ff, rises: 420, stays: 1600, size: 1.55, rays: 1.4, petals: 14, jolt: 0.1, tall: false },
  superb: { light: 0xc79bff, rises: 560, stays: 2400, size: 1.75, rays: 1.9, petals: 24, jolt: 0.15, tall: true },
  epic: { light: 0xffd45f, rises: 800, stays: 3800, size: 2.05, rays: 2.5, petals: 34, jolt: 0.2, tall: true },
};
/** The swings at a stump, in milliseconds, while people hold on: up for the first one, down, in the wood, and up again for the next, or down to the side after the last. trusts: how long it waits for the server's word that the stump is gone. */
const HEW = { raise: 240, fall: 170, bites: 60, lift: 300, lowers: 460, trusts: 1500 } as const;
/** From one swing at a stump to the next. */
const EVERY = HEW.fall + HEW.bites + HEW.lift;
/** What a falling tree gives. clear: at least this far from where it falls, in radians. wide: over how much of a circle it spreads. waits, each: how long the first piece lies there before it flies into the bag, and how much longer each after it, in seconds. */
const SPILLS = { clear: 1.1, wide: 1.1, waits: 0.6, each: 0.06 } as const;
/** The color of each axe's slashes. */
const EDGES: Record<AxeId, number> = { axe_stone: 0xffe2a0, axe_amber: 0xff9a3c, axe_silver: 0xf39ad0, axe_rose: 0xff8fb8, axe_night: 0x9a8cff };
const MISSED = 0xf0705c, INK = 0x2b2440, GOLD = 0xffd45f, TEAL = 0x7fe8d2, CREAM = 0xfff3c0, DUST = [0xe6d9ba], LIES = 1.34;
/** The light comes by itself once people stand this close to the bark of a tree, in tiles. A press works from a little further off. */
const BESIDE = 0.8;
/** In milliseconds. A stump can be cleared while its tree still falls. From the last blow until settles after the tree has come apart, only a press that people hold for this long counts, so that nobody clears it by going on chopping. */
const FRESH = { settles: 1200, holds: 180 } as const;
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ')), OUT = new THREE.Vector3(0, 0, 1);
const RIGHT = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING), HIGHER = new THREE.Vector3(0, 1, 0).applyQuaternion(FACING);
/** Which way down on the screen points along the ground, and that as an angle. */
const FLAT = Math.hypot(TO_CAMERA.x, TO_CAMERA.z), DOWN = { x: TO_CAMERA.x / FLAT, z: TO_CAMERA.z / FLAT }, FRONT = Math.atan2(DOWN.x, DOWN.z);

/** What the screens do for it. */
export interface Links { strike(tree: number, off: number, long: number): void; clear(stump: number): void; say(text: string): void; onScreen(at: { x: number; y: number; z: number }): { x: number; y: number }; /** Whether an enemy asks for all attention. */ danger(): boolean; panel: Panel }

interface Cut { y: number; tall: number; slant: number }
interface Tree {
  readonly it: Grown; readonly look: TreeLook; readonly leaves: readonly number[]; readonly x: number; readonly z: number; y: number;
  /** How wide the trunk is where it is cut, how high that is, and how long the rest of it is. */ readonly r: number; readonly high: number; readonly long: number;
  state: 'stands' | 'falls' | 'lies' | 'gives' | 'flees' | 'gone' | 'stump'; since: number; grown: number;
  /** How much of the work is done, from 0 to 1, as people see it and as the server last said. */ work: number; truth: number; /** The same as it is drawn: it closes slowly. */ shown: number;
  /** What a rare tree shows, see leaving.ts. */ rare: Shown | null; /** Since when it fades and for how long. */ fades: { from: number; lasts: number } | null;
  /** The server's word that it falls, and since when your last blow waits for that. */ fell: FellNews | null; waits: number | null;
  /** Which way it falls, how far it has gone and how fast. */ dir: number; lean: number; speed: number; landed: number | null;
  cuts: Cut[]; /** The last good blow came from above (1) or from below (-1). */ came: number; /** Which way its notch faces, or null before the first blow. */ face: number | null;
  sway: { x: number; z: number }; pull: { x: number; z: number }; rustle: number;
  /** Whether the forest draws it as this says, and not by itself. */ held: boolean;
}
interface Blow { tree: Tree; aim: Aim; target: THREE.Vector3; grade: Grade; big: boolean; streak: number; /** How far the tree is after it. */ work: number; came: 1 | -1; side: 1 | -1; from: number; /** When it began, and how far the tool was up again by then. */ begun: number; had: number; turn: number; /** It was heard coming down. */ swung?: true; /** The tree is too hard for the axe. */ bounces?: true; /** One of the swings in a row at a stump. begun: when it was asked for. */ row?: { begun: number; ends: boolean; heard: boolean } }
/** Someone with an axe in their hands. */
interface Cutter { /** How far the tool is out, from 0 on the back to 1 in the hand. */ out: number; /** Nothing of it shows. */ rests: boolean; axe: AxeId; arm: number; turn: number; readonly feet: Footing; /** How far into a blow the body is, 1 as it lands. */ leans: number; blow: Blow | null; last: { aim: Aim; at: number; row?: Blow['row']; flung?: true } | null; tree: Tree | null; touched: number }
/** at: from the middle of the tree. floor: how high the ground is there. */
interface Drop { item: ItemId; to: number; floor: number; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }
/** Something on its way out of a treetop. */
interface Loose { item: ItemId; rarity: Rarity; to: number; floor: number; at: THREE.Vector3; speed: THREE.Vector3; from: number }
interface Slash { at: THREE.Vector3; turn: number; from: number; size: number; color: number }

/** How far the axe is out of the wood again, from 0 to 1. */
const liftedOf = (last: Cutter['last'], now: number) => (last ? last.flung ? clamp((now - last.at - FEEL.touches) / FEEL.flung) : clamp((now - last.at - FEEL.bites) / FEEL.lift) : 1);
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
  /** Those that someone is at work on, or that fall or grow. All others are none of its business. */
  private readonly trees = new Map<number, Tree>(); private readonly marks: Record<TreeLook, Marks>; private inView: Near = () => true;
  /** Stumps that someone strikes. at: the last blow. left: how many it still takes, as the server last said. sent: your blows that it hasn't answered yet. over: it was the last one that it took, and by whom. */
  private readonly stumps = new Map<number, { t: Tree; at: number; left: number; sent: number; over: number | null }>();
  /** The stump that you hold on to. struck: a blow at it has begun. let: people let go, but the first blow always comes. */
  private hewing: { it: Grown; /** When they pressed. */ since: number; struck: boolean; let: boolean } | null = null;
  /** Those that are gone, which the forest looks at too, and since when a tree lies that you saw fall. */ private readonly bare = new Set<number>(); private readonly fallen = new Map<number, number>();
  private readonly rings = new Rings(); /** When a rare tree that you cut got away, until Wim has said something about it (ui/features/companion.ts). */ private lost: number | null = null;
  get lostFor() { return this.lost === null ? null : this.now - this.lost; }
  forgets() { this.lost = null; }
  private readonly cutters = new Map<number, Cutter>(); private readonly bits = new Bits(); private readonly flecks = new BlowSparks(); readonly sounds = new WoodSounds();
  private readonly items = new Map<ItemId, Batch[]>(); private drops: Drop[] = []; private loose: Loose[] = [];
  /** Flat bars that face the camera, for the track of the light. */
  private readonly bars = Array.from({ length: 32 }, () => flat(new THREE.PlaneGeometry(1, 1), 0xffffff, 12)); private barsUsed = 0;
  private readonly cutsShown = Array.from({ length: 4 }, () => [flat(slashShape(0.2), GOLD, 17), flat(slashShape(0.09), 0xffffff, 18)] as const); private slashes: Slash[] = [];
  private readonly wedges: { at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; age: number; look: TreeLook; size: number; tall: number; floor: number }[] = [];
  private readonly flash = [flat(starShape(0.34), GOLD, 16), flat(starShape(0.3), CREAM, 17)]; private flashed = { at: -1e9, size: 1 };
  private readonly wave = flat(shardShape(), CREAM, 16);
  /** The Shockwave that runs over the ground: what it tears up on its way, and the cracks behind it. */
  private readonly cracks = new Fissures();
  private rolls = { x: 0, z: 0, reach: 1, at: -1e9, ways: [] as readonly Way[], thrown: 0 };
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
  /** Your blows that the server hasn't answered yet, the oldest first, and how much each one should cut. */ private sent: { tree: Tree; long: number; adds: number }[] = [];
  private quaked: { x: number; z: number; reach: number; at: number } | null = null; private waves: { tree: Tree; at: number }[] = [];
  /** What stands under the word for your blow. */ private says = '';
  private echo: { tree: Tree; at: number; target: THREE.Vector3; slant: number } | null = null;
  /** What is in reach, worked out once for each picture. */ private around: { at: number; all: Grown[] } = { at: -1, all: [] };
  private raise = 0;
  private kick = { x: 0, z: 0, at: -1e9 }; private slow = { at: -1e9, takes: 0 }; private picked = { step: 0, at: -1e9 }; private now = 0;

  constructor(private readonly game: Game) {
    this.marks = Object.fromEntries(TREE_LOOKS.map(look => [look, new Marks(look)])) as Record<TreeLook, Marks>;
    this.low.add(this.bits.mesh, this.flecks.mesh);
    soonShown([...WOOD_IDS.flatMap(w => [...Object.keys(givesOf(w, true)) as ItemId[], ...Object.values(FINDS[w])]), 'clover']);
    this.group.add(this.cracks.mesh, this.rings.group, this.low, ...TREE_LOOKS.flatMap(w => this.marks[w].batches.map(b => b.group)), ...this.bars, ...this.cutsShown.flat(), ...this.flash, this.wave, ...this.dot, this.glint, ...this.rays, ...this.pillar, ...this.stars);
  }
  onLand(land: ForestView) { this.forest = land; land.bare = this.bare; land.unearthed(this.bare); land.grew = id => this.grow(id); }

  // ---- what the server says ----
  welcome() {
    for (const t of this.trees.values()) if (t.held) this.forest?.hold(t.it.item, null);
    this.trees.clear(); this.stumps.clear(); this.fallen.clear(); this.cutters.clear(); this.drops = []; this.loose = []; this.shown = null; this.echo = null; this.held = null; this.links?.panel.dims(null);
    this.streak = 0; this.sent = []; this.hewing = null;
  }
  news(sent: unknown) {
    const news = sent as ChoppingNews;
    if ('work' in news && Array.isArray(news.work)) { for (const [id, work] of news.work) { const tree = this.treeOf(id); if (tree) { tree.truth = tree.work = work; if (!work) this.begun.delete(id); if (!work) Object.assign(tree, { cuts: [], came: 0, face: null, fades: null }); } } return; }
    if ('fades' in news) this.fades(news); else if ('fled' in news) this.flees(news); else if ('blow' in news) this.hears(news); else if ('shaken' in news) this.quakes(news); else if ('fell' in news) this.falls(news); else if ('stump' in news) this.hews(news);
    else if ('bare' in news) { // Only around those that came or went. Everyone hears of all of them on coming in, and growing the same ground again made people wait.
      const now = new Set(news.bare), changed = [...now].filter(id => !this.bare.has(id)).concat([...this.bare].filter(id => !now.has(id)));
      this.bare.clear(); for (const id of now) this.bare.add(id); this.forest?.unearthed(changed); }
  }
  /** Someone struck a stump. Your own blow shows already. */
  private hews({ stump: id, by, axe, left }: StumpNews) {
    const it = treeBy(this.game.land, id), person = this.game.people.get(by); if (!it) return;
    const s = this.stumpOf(it);
    s.left = left; if (by === this.game.you) s.sent = Math.max(0, s.sent - 1);
    if (by !== this.game.you && person && this.shows(s.t)) { const c = this.cutterOf(by); if (c.blow) this.land(by, c, c.blow); c.axe = axe; this.swingAt(person, c, s.t, left); }
    if (left > 0) return;
    s.over = by; if (by === this.game.you) { const { wood } = WOODS[it.wood]; arriving.set(wood, Math.max(arriving.get(wood) ?? 0, performance.now() + 4000)); }
  }
  private hears({ blow: id, by, axe, grade, long, streak, work, find, item }: BlowNews) {
    const tree = this.treeOf(id), person = this.game.people.get(by), own = by === this.game.you;
    if (!tree) return;
    // The server does the blows in order, and leaves out any that it doesn't believe.
    if (own) this.sent.splice(0, this.sent.findIndex(s => s.tree === tree && s.long === long) + 1);
    tree.truth = work;
    const seen = person && this.shows(tree) && tree.state === 'stands';
    if (own) { if (this.mine.blow?.tree === tree) this.mine.blow.work = this.expects(tree); else this.settles(tree); }
    else if (!seen) tree.work = work;
    else {
      // Someone else's blow, a moment after they struck.
      const c = this.cutterOf(by); if (c.blow) this.land(by, c, c.blow); // the last one was still on its way
      c.axe = axe; this.start(person, c, tree, grade, isBig(long), streak, work);
      this.settles(tree);
    }
    if (find && item && (own || seen)) this.shakes(tree, item, find, by);
  }
  /** A Shockwave of someone's hit a tree. The blow that sent it is on its way, so this comes a moment later. */
  private quakes({ shaken: id, by, work, find, item }: ShakenNews) {
    const tree = this.treeOf(id); if (!tree) return;
    tree.truth = work;
    if (by === this.game.you) this.settles(tree); else tree.work = work;
    if (tree.state !== 'stands' || !this.shows(tree)) return;
    this.begun.add(id); this.on(tree);
    this.waves.push({ tree, at: this.now + QUAKE.comes });
    if (find && item) this.shakes(tree, item, find, by);
  }
  /** Where a Shockwave began. The grass leans away from it all around. */
  quake({ x, z }: { x: number; z: number }) {
    const { reach } = KNACK.wave;
    if (this.inView(x, z, 5)) this.quaked = { x, z, reach, at: this.now + QUAKE.comes };
  }
  /** What a Shockwave does to be seen: the ground and every trunk that it passes give a jolt. */
  private quaking() {
    const { quaked, now } = this;
    if (quaked && now >= quaked.at) {
      const { x, z, reach } = quaked; this.quaked = null; this.rolls = { x, z, reach, at: now, ways: waysOut(x, z, reach, (x, z) => this.game.land.isFree(x, z, 0.1)), thrown: 0 };
      this.forest?.gust(x, z, reach + 0.6, (dx, dz, away) => { const k = 15 * (1 - away / (reach + 0.6)) ** 0.5 / Math.max(away, 0.3); return [dx * k, dz * k]; });
      this.bits.throw('dust', 10, x, z, 0, Math.PI, 3, EARTH, 0.1, 0.4);
    }
    for (const { tree: t } of this.waves.filter(w => now >= w.at)) {
      if (t.state !== 'stands') continue;
      t.rustle = 0.13; this.leavesOff(t, 7); this.bits.throw('chip', 5, t.x, t.z, 0, Math.PI, 2.4, [LOOKS[t.look].wood, LOOKS[t.look].bark], 0.5, t.r); this.slashAt(new THREE.Vector3(t.x, t.y + 0.75, t.z), 0, 0.6, CREAM);
    }
    this.waves = this.waves.filter(w => now < w.at);
  }
  /** A rare tree begins to fade. */
  private fades({ fades: id, lasts, over }: FadesNews) { const t = this.treeOf(id); if (t) t.fades = { from: this.now - over, lasts }; }
  /** How far it has faded, from 0 to 1. */
  private fadedOf(t: Tree) { return t.fades ? clamp((this.now - t.fades.from) / t.fades.lasts) : 0; }
  /** People were too slow: it turns into light and is gone. Nothing here may show where it is now: no trail, no direction, no sound from there. */
  private flees({ fled: id }: FledNews) {
    const old = this.trees.get(id);
    if (this.begun.delete(id)) this.lost = this.now; this.sent = this.sent.filter(s => s.tree !== old);
    if (!old || !isRare(old.it.wood)) return;
    if (!this.shows(old)) { this.drop(old); return; }
    const mine = this.mine.tree === old;
    Object.assign(old, { state: 'flees', since: this.now, cuts: [], work: 0 }); old.rare!.flees = this.now; old.rustle = 0.12; this.hold(old);
    this.sounds.near(mine ? 1 : this.loudness(old)); this.sounds.flees(ENDS.rings / 1000);
    if (mine) this.links?.panel.hit('It got away!', 'good', 'It is somewhere else now', this.links.onScreen({ x: old.x, y: old.y + 3, z: old.z }));
  }
  /** How far along a tree is, with the blows of yours that the server hasn't answered yet. */
  private expects(t: Tree) { return this.sent.reduce((sum, s) => (s.tree === t ? Math.min(1, sum + s.adds) : sum), t.truth); }
  /** If a tree that seemed done isn't, the work goes on at once. */
  private settles(t: Tree) { const work = this.expects(t); if (t.waits !== null && work < DONE) t.waits = null; if (t.waits === null && work < DONE) t.work = work; }
  private falls(news: FellNews) {
    const tree = this.treeOf(news.fell); if (!tree) return;
    tree.fell = news; tree.waits = null; this.begun.delete(news.fell);
    const got = news.helped.find(([who]) => who === this.game.you);
    if (got) this.felled = tree;
    if (!this.shows(tree) || tree.state !== 'stands') { this.drop(tree); return; }
    this.hold(tree); // before the forest hears that it is down
    // What you get is in your bag already, but the last blow has to land first.
    if (got) for (const item of Object.keys(got[2]) as ItemId[]) arriving.set(item, performance.now() + 8000);
    if (this.cutters.get(news.by)?.blow?.tree !== tree) this.timber(tree);
  }

  /** The last tree that you helped to cut, until it is down and has come apart. */
  private felled: Tree | null = null;
  get isFelling() { const is = this.felled !== null; if (this.felled?.state === 'gone') this.felled = null; return is; }

  // ---- the trees ----
  /** A tree by its number, once something happens to it. */
  private treeOf(id: number): Tree | null {
    const known = this.trees.get(id), it = known?.it ?? treeBy(this.game.land, id);
    if (known || !it) return known ?? null;
    const made = this.made(it); this.trees.set(id, made);
    return made;
  }
  private made(it: Grown): Tree {
    const { item, x, z } = it;
    return { it, look: isRare(it.wood) ? it.wood : lookOf(item), leaves: isRare(it.wood) ? LOOKS[it.wood].leaves : leavesOf(item), x, z, y: heightAt(x, z), ...gripOf(item), state: 'stands', since: -1e9, grown: -1e9, work: 0, truth: 0, shown: 0, rare: isRare(it.wood) ? fresh() : null, fades: null, fell: null, waits: null, dir: 0, lean: 0, speed: 0, landed: null, cuts: [], came: 0, face: null, sway: { x: 0, z: 0 }, pull: { x: 0, z: 0 }, rustle: 0, held: false };
  }

  // ---- stumps ----
  private stumpOf(it: Grown) { let s = this.stumps.get(it.id); if (!s) this.stumps.set(it.id, s = { t: { ...this.made(it), state: 'stump' }, at: this.now, left: STUMP.blows, sent: 0, over: null }); s.at = this.now; return s; }
  /** The stumps in reach that you could strike, the closest first. Also one whose tree still falls. */
  private get stumpsHere(): Grown[] {
    const { land, position: { x, z } } = this.game, trees = treesOf(land), all: { t: Grown; far: number }[] = [];
    for (const id of land.felled) {
      const t = trees.get(id); if (!t || Math.abs(t.x - x) > 4 || Math.abs(t.z - z) > 4 || this.bare.has(id) || this.trees.get(id)?.state === 'stands' || this.stumps.get(id)?.over != null) continue;
      if (this.near(t)) all.push({ t, far: Math.hypot(t.x - x, t.z - z) - t.wide });
    }
    return all.sort((p, q) => p.far - q.far).map(o => o.t);
  }
  /** The one that people stand right beside, and how far its bark is. */
  get closestStump(): { tree: Grown; far: number } | null {
    const { x, z } = this.game.position, tree = this.stumpsHere.find(t => cuts(this.axe, t.wood)); if (!tree) return null;
    const far = Math.hypot(tree.x - x, tree.z - z) - tree.wide; return far < BESIDE ? { tree, far } : null;
  }
  /** The stump under a press. Beside the tree that you just felled, a press anywhere close is for its stump. */
  stumpAt(ground: { x: number; z: number }) { const all = this.stumpsHere, going = this.engaged(ground); return this.under(all, ground, 0.75) ?? all.find(t => t === going) ?? null; }
  /** Whether you are at work on a stump. */
  get hewn() { return this.hewing?.it ?? null; }
  /** People hold on to a stump: one swing after the other, until it bursts or they let go. Without the light. */
  hew(it: Grown) { if (this.hewing?.it.id === it.id) this.hewing.let = false; else if (cuts(this.axe, it.wood)) this.hewing = { it, since: this.now, struck: false, let: false }; }
  /** They let go. A swing that has begun still lands, and a short press is one blow. */
  letGo() { if (this.hewing) this.hewing.let = true; }
  private goOn() {
    const { hewing, mine, me, axe } = this; if (!hewing) return;
    const { it } = hewing, s = this.stumps.get(it.id);
    if (!me || !axe || this.bare.has(it.id) || !this.near(it, 0.3) || this.links?.danger() || hewing.let && hewing.struck) { this.hewing = null; return; }
    const tree = this.trees.get(it.id);
    if (!hewing.struck && (tree || this.now - (this.fallen.get(it.id) ?? -1e9) < FRESH.settles)) {
      if (hewing.let) { this.hewing = null; return; }
      if (this.now < Math.max(hewing.since + FRESH.holds, (tree?.since ?? 0) + FEEL.hangs)) return;
    }
    mine.touched = this.now; if (mine.blow || s?.over != null) return;
    const since = this.now - this.stroke; if (s && since > HEW.trusts) s.sent = 0; // what isn't answered by now was never counted
    const left = s ? s.left - s.sent : STUMP.blows;
    if (since < EVERY || left < 1) return;
    const own = this.stumpOf(it); this.stroke = this.now; this.streak = 0; mine.axe = axe; hewing.struck = true; own.sent++;
    this.swingAt(me, mine, own.t, left - 1);
    // After the blow has begun, because a world of your own answers at once.
    this.links?.clear(it.id);
  }
  /** A swing at a stump that takes so many more after it. All of them are the same swing. */
  private swingAt(who: Person, c: Cutter, t: Tree, left: number) {
    const { at, ms } = this.game.arrival(who), a = Math.atan2(at.x - t.x, at.z - t.z), r = t.r * 0.9, { last } = c, { now } = this;
    this.start(who, c, t, 'good', true, 0, 0);
    const blow = c.blow!; blow.target.set(t.x + Math.sin(a) * r, Math.min(t.high, NOTCH.reach), t.z + Math.cos(a) * r);
    blow.aim = aimAt(c.feet.from(at), blow.target, ABOVE); blow.came = 1; blow.row = { begun: now, ends: left < 1, heard: false };
    blow.from = Math.max(now + Math.max(ms, HEW.raise * (1 - c.arm)), last ? last.at + (last.row ? HEW.bites + HEW.lift : FEEL.bites + FEEL.lift) : 0);
    c.feet.blow(blow.aim, now, blow.from + HEW.fall);
  }
  /** Chips fly from a stump. */
  private chips(who: number, t: Tree, at: THREE.Vector3, dir: number, side: number) {
    t.face = Math.atan2(at.x - t.x, at.z - t.z); this.wedgeOut(t, at.y, 0.2);
    const own = who === this.game.you, { wood, ring, bark } = LOOKS[t.look]; this.on(t);
    this.bits.throw('chip', 13, at.x, at.z, dir + Math.PI, 1.2, 3.2, [wood, ring, bark], at.y); this.bits.throw('dust', 5, t.x, t.z, 0, Math.PI, 1.2, DUST, 0.1, 0.6);
    this.sounds.near(own ? 1 : this.loudness(t)); this.sounds.chop(0.7); this.sounds.splits(0.5); this.slashAt(at.clone().setY(at.y + t.y), side * NOTCH.slant, 0.7, 0xffffff); if (own) this.jolt(dir, 0.06);
  }
  /** After the last blow it bursts, once that has landed. */
  private burst(id: number, t: Tree, by: number) {
    this.stumps.delete(id); this.bare.add(id); this.forest?.unearthed([id]);
    const item = WOODS[t.it.wood].wood; if (!this.shows(t)) { if (by === this.game.you) arriving.delete(item); return; }
    const { wood, ring, bark } = LOOKS[t.look], own = by === this.game.you, top = new THREE.Vector3(t.x, t.y + t.high * 0.7, t.z), size = Math.max(1, t.r * 1.4); this.on(t);
    // Pieces of it fly to all sides, and the grass around bends away.
    for (let i = 0; i < 9; i++) {
      const a = (i + Math.random() * 0.7) / 9 * Math.PI * 2, out = 1.5 + Math.random() * 1.3;
      this.wedges.push({ at: new THREE.Vector3(t.x + Math.sin(a) * t.r * 0.5, t.y + t.high * 0.5, t.z + Math.cos(a) * t.r * 0.5), speed: new THREE.Vector3(Math.sin(a) * out, 3 + Math.random() * 1.8, Math.cos(a) * out), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), axis: new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), age: 0, look: t.look, size: Math.min(2.4, t.r / 0.24), tall: 0.3 + Math.random() * 0.25, floor: t.y });
    }
    this.bits.throw('chip', 34, t.x, t.z, 0, Math.PI, 3.8, [wood, ring, bark], 0.35); this.bits.throw('dust', 22, t.x, t.z, 0, Math.PI, 2.6, DUST, 0.15, 1.2);
    this.forest?.gust(t.x, t.z, 2.4, (dx, dz, away) => { const k = 9 * (1 - away / 2.4) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
    this.spark(top, 0.75); this.slashAt(top, Math.PI / 2, 1.3 * size, 0xffffff);
    this.sounds.near(own ? 1 : this.loudness(t)); this.sounds.splits(1); this.sounds.lands(); this.sounds.falls();
    if (own) { this.slow = { at: this.now, takes: 200 }; this.jolt(Math.atan2(t.x - this.game.position.x, t.z - this.game.position.z), 0.12); }
    this.drops.push({ item, to: by, floor: t.y, size: 1.05, at: new THREE.Vector3(t.x, t.y + 0.35, t.z), speed: new THREE.Vector3(0, 3.2, 0), age: 0, waits: 0.75, landed: false, turn: 0 });
  }
  private shows(t: Tree) { return this.inView(t.x, t.z, 5); }
  /** One that is back, for whoever sees it. */
  private grow(id: number) {
    this.bare.delete(id); this.stumps.delete(id); const old = this.trees.get(id); if (old) this.drop(old);
    const t = this.treeOf(id); if (!t || !this.shows(t)) return;
    t.grown = this.now; this.hold(t); this.on(t); this.bits.throw('leaf', 8, t.x, t.z, 0, Math.PI, 1.6, t.leaves, 0.8, 0.4);
    if (this.near(t.it, 4)) { this.sounds.near(0.6); this.sounds.grows(); }
  }
  /** From here on it stands or lies as the land says. */
  private drop(t: Tree) { if (t.fell) this.fallen.set(t.it.id, this.now); if (t.held) this.forest?.hold(t.it.item, null); t.held = false; t.state = 'gone'; this.trees.delete(t.it.id); }
  private on(t: Tree) { this.low.position.y = t.y; }

  // ---- what people press ----
  private get me() { return this.game.people.get(this.game.you); }
  private get mine() { return this.cutterOf(this.game.you); }
  private cutterOf(id: number): Cutter { let c = this.cutters.get(id); if (!c) this.cutters.set(id, c = { out: 0, rests: true, axe: 'axe_stone', arm: 0, turn: this.game.people.get(id)?.shown.facing ?? 0, feet: new Footing(), leans: 0, blow: null, last: null, tree: null, touched: -1e9 }); return c; }
  /** The axe you would use, or null. */
  get axe() { return bestAxe(this.game.bag); }
  cuttable(t: Grown) { return cuts(this.axe, t.wood) && !isHeld(this.game.land, t); }
  /** Whether an axe bounces off, whatever else holds the tree. */
  tooHard(t: Grown) { return this.axe !== null && !cuts(this.axe, t.wood) && !isHeld(this.game.land, t); }
  /** The trees in reach, the closest first. */
  get reachable(): readonly Grown[] {
    const { land, position: { x, z } } = this.game;
    if (this.around.at === this.now) return this.around.all;
    const all: { t: Grown; far: number }[] = [], trees = treesOf(land);
    if (trees.size) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) for (const s of land.standing(Math.floor(x) + a, Math.floor(z) + b)) {
      const t = woodOf(s) && trees.get(s.id); if (!t) continue;
      const d = Math.hypot(t.x - x, t.z - z); if (d < reachOf(t) && land.reaches(this.game.position, t)) all.push({ t, far: d - t.wide });
    }
    for (const t of rareTreesOf(land)) { const d = Math.hypot(t.x - x, t.z - z); if (d < reachOf(t) && !isCut(land, t.id) && land.reaches(this.game.position, t)) all.push({ t, far: d - t.wide }); }
    this.around = { at: this.now, all: all.sort((p, q) => p.far - q.far).map(o => o.t) };
    return this.around.all;
  }
  /** The tree in reach under a point of the ground as the mouse sees it, by its trunk. The front one first. */
  treeAt(ground: { x: number; z: number }): Grown | null { return this.under(this.reachable, ground, 3); }
  /** high: how far up it can be pressed. */
  private under(all: readonly Grown[], ground: { x: number; z: number }, high: number): Grown | null {
    const deep = Math.tan(THREE.MathUtils.degToRad(40)); let best: Grown | null = null, front = -Infinity;
    for (const t of all) {
      const dx = ground.x - t.x, dz = ground.z - t.z, a = dx * DOWN.z - dz * DOWN.x, up = -(dx * DOWN.x + dz * DOWN.z) * deep, low = t.x * DOWN.x + t.z * DOWN.z; // up: how high on the tree
      if (Math.abs(a) < t.wide + 0.12 && up > -0.35 - t.wide * deep && up < high && low > front) { front = low; best = t; }
    }
    return best;
  }
  /** Beside the tree you are cutting, a press anywhere close to it goes on with that. While it falls, such a press does nothing, because nobody means to walk off. */
  engaged(ground: { x: number; z: number }): Grown | null {
    const t = this.mine.tree; if (!t || t.state === 'gone' || t.state === 'stump' || !this.near(t.it, 0.3)) return null;
    const away = Math.hypot(ground.x - t.x, ground.z - t.z) - t.it.wide;
    return away < (this.now - Math.max(this.mine.touched, this.stroke) < 3500 ? 2.9 : 0.9) && this.cuttable(t.it) ? t.it : null;
  }
  /** Whether people strike, so that nothing else is asked of them. */
  get busy() { return this.hewing !== null || this.mine.blow !== null || this.now - this.mine.touched < 900; }
  /** Whether the light swings, so that the next press is a blow. */
  /** While people time their blows: no card should come then. */
  get working() { return this.mine.tree !== null || this.hewn !== null; }
  get swings() { return this.here() !== null; }
  /** The tree that people stand right beside, or that they are cutting, and how far its bark is. */
  get closest(): { tree: Grown; far: number } | null {
    const { x, z } = this.game.position, own = this.here(), tree = own ? own.it : this.mine.tree?.waits != null ? null : this.reachable.find(t => this.cuttable(t) && this.trees.get(t.id)?.fell == null);
    if (!tree) return null;
    const far = Math.hypot(tree.x - x, tree.z - z) - tree.wide;
    return far < BESIDE || tree === own?.it ? { tree, far } : null;
  }
  /** The tree right beside you that your axe only bounces off, while there is none to cut. */
  get hardest(): { tree: Grown; far: number } | null {
    const { x, z } = this.game.position, tree = this.reachable.find(t => this.tooHard(t) && this.trees.get(t.id)?.fell == null); if (!tree) return null;
    const far = Math.hypot(tree.x - x, tree.z - z) - tree.wide; return far < BESIDE ? { tree, far } : null;
  }
  private here() { const { tree: t } = this.mine; return t && t.state === 'stands' && !t.fell && t.waits === null && this.near(t.it) && this.cuttable(t.it) ? t : null; }
  /** more: this much further than in reach. */
  private near(t: Grown, more = 0) { const { x, z } = this.game.position; return Math.hypot(x - t.x, z - t.z) < reachOf(t) + more && this.game.land.reaches(this.game.position, t); }

  /** A press on a tree in reach: a blow from wherever people stand. */
  down(it: Grown) {
    const { mine } = this, t = this.cuttable(it) && this.near(it, 0.3) ? this.treeOf(it.id) : null;
    if (t?.state !== 'stands') return;
    // The first press at a tree only brings the light there, because nobody could see it yet.
    if (t !== mine.tree) { this.adopt(t); mine.touched = this.now; return; }
    mine.touched = this.now;
    if (this.now > t.grown + 400) this.strike();
  }
  /** One blow at a tree that is too hard. Nobody is told, because nothing comes of it: the server would say no as well. */
  tries(it: Grown) {
    const { me, mine, axe } = this, t = this.near(it, 0.3) ? this.treeOf(it.id) : null;
    if (!me || !axe || t?.state !== 'stands' || mine.blow || mine.last?.flung && this.now < mine.last.at + FEEL.flung * 0.7) return;
    const { face } = t; mine.axe = axe;
    this.start(me, mine, t, 'early', false, 0, t.work); mine.blow!.bounces = true; mine.tree = null; t.face = face; this.stroke = this.now;
  }
  /** It landed there: the axe is thrown back, and the tree hardly moves. */
  private bounced(c: Cutter, { tree: t, target: at, aim }: Blow) {
    const { now } = this, { x, z } = this.game.position, dir = Math.atan2(t.x - x, t.z - z), back = dir + Math.PI, look = LOOKS[t.look];
    c.last = { aim, at: now, flung: true }; this.hardAt = now; this.on(t);
    t.pull.x += Math.sin(dir) * 0.12; t.pull.z += Math.cos(dir) * 0.12; t.rustle = 0.03;
    // Away from the tree, unlike every other blow.
    this.jolt(back, 0.09);
    this.flecks.throw(at.x, at.y, at.z, back, 7, 0.7, HOT, 4); this.bits.throw('chip', 2, at.x, at.z, back, 1, 2, [look.bark], at.y);
    this.sounds.near(1); this.sounds.knocks();
    this.links?.panel.tooHard(aName(itemInfo(axeFor(t.it.wood)).name), this.links.onScreen({ x: at.x, y: at.y + t.y + 1, z: at.z }));
  }
  /** While the words about a blow that bounced off are there, the button makes room for them. */
  get tellsHard() { return this.now - this.hardAt < 1700; } private hardAt = -1e9;
  private adopt(t: Tree) { const { mine } = this; if (mine.tree !== t) { mine.tree = t; this.held = null; this.q = 0.5; this.taken = this.heard = -1; } }
  /** While the axe comes down, people stay where they are. */
  steer(own: Move | null): Move | null { return this.mine.blow || this.hewing ? null : own; }

  // ---- blows ----
  /** Where the light was for whoever pressed: where the last picture showed it, or on its way from there. */
  private struck() {
    const { q, long, ran } = this, [from, to] = this.seen.span(pressedAt()), near = Math.round(q + Math.max(0, to - ran) / long);
    if (near === this.taken) return q;
    // Never back to a pass that is over.
    return Math.max(this.taken + 0.5, q + (closestIn([from, to], ran + (near - q) * long) - ran) / long);
  }
  private readonly seen = new Seen();
  /** The trees that you have struck, until they are whole again. */
  private readonly begun = new Set<number>();
  /** A blow right now. The light stops where people struck, and then goes back out from there. */
  private strike() {
    const t = this.here(), { me, mine, axe, long } = this, q = this.struck(), near = Math.round(q);
    if (!t || !me || !axe || this.held || near === this.taken) return;
    if (mine.blow) this.land(this.game.you, mine, mine.blow);
    if (this.now - this.stroke > HELD.rests) this.streak = 0;
    const off = (q - near) * long, before = this.streak, { blow: grade, under } = countBlow(gradeOf(off, long, t.it.wood, axe, wider())), good = isGood(grade);
    this.says = under;
    this.begun.add(t.it.id);
    // Swinging out from the trunk, the light passes the same spot as on its way in, so it turns around there without a jump.
    this.q = off < 0 ? near - 1 + (near - q) : q; this.taken = Math.floor(this.q);
    // After a miss it keeps its speed, so that people can learn it.
    this.held = { until: this.now + (good ? HELD.hit : HELD.miss), grade, next: good ? newPace(long, Math.random) : long };
    this.streak = grade === 'perfect' ? before + 1 : grade === 'good' ? before : 0; this.stroke = this.now; mine.axe = axe;
    this.sent.push({ tree: t, long: Math.round(long), adds: workOf(grade, long, before, t.it.wood, axe) * arms() });
    this.start(me, mine, t, grade, isBig(long), this.streak, this.expects(t));
    // After the start, because a world of your own answers at once.
    this.links?.strike(t.it.id, Math.round(off), Math.round(long));
  }
  /** Which way the notch of a tree faces, and so where it will fall: to the front, where people see it, and not onto whoever cuts it. */
  private faceFrom(t: Tree, at: { x: number; z: number }) { const p = wrap(Math.atan2(at.x - t.x, at.z - t.z) - FRONT); return FRONT - (p >= 0 ? 1 : -1) * (Math.abs(p) < 0.9 ? 0.95 : Math.abs(p) > 2.2 ? 0.2 : 0.4); }
  private start(who: Person, c: Cutter, t: Tree, grade: Grade, big: boolean, streak: number, work: number) {
    const { r } = t, { at, ms } = this.game.arrival(who), came = t.came > 0 ? -1 : 1, to = Math.atan2(at.x - t.x, at.z - t.z), side = (at.x - t.x) * DOWN.z - (at.z - t.z) * DOWN.x > 0 ? 1 : -1;
    t.face ??= this.faceFrom(t, at);
    // The axe goes in as close to the notch as it reaches around the trunk from there.
    const a = to + Math.max(-0.45 / r, Math.min(0.45 / r, wrap(t.face - to))), target = new THREE.Vector3(t.x + Math.sin(a) * r, Math.min(t.high, NOTCH.reach) + 0.05 * came, t.z + Math.cos(a) * r);
    c.blow = { tree: t, target, aim: aimAt(c.feet.from(at), target, came < 0 ? BELOW : ABOVE), grade, big, streak, work, came, side, from: Math.max(this.now + Math.max(ms, FEEL.raise * (1 - c.arm)), c.last ? c.last.at + FEEL.bites + FEEL.lift * 0.5 : 0), turn: c.turn, begun: this.now, had: liftedOf(c.last, this.now) };
    c.tree = t; c.touched = this.now; if (t.state !== 'stump') c.feet.blow(c.blow.aim, this.now, c.blow.from + FEEL.fall);
  }
  private land(who: number, c: Cutter, blow: Blow) {
    if (blow.bounces) { c.blow = null; this.bounced(c, blow); return; }
    const { tree: t, target: from, aim, grade, big, streak, came, side } = blow, { now } = this, own = who === this.game.you, at = this.game.people.get(who)?.shown ?? this.game.position, dir = Math.atan2(t.x - at.x, t.z - at.z), look = LOOKS[t.look], perfect = grade === 'perfect', good = isGood(grade), slant = side * came * NOTCH.slant;
    c.blow = null; c.last = { aim, at: now, row: blow.row };
    if (t.state === 'stump') { this.chips(who, t, from, dir, side * came); t.came = came; return; }
    if (t.state !== 'stands') return;
    const strength = clamp((good ? PACE[big ? 'big' : 'quick'].hard * (perfect ? 1 : 0.6) : 0.4) / 3), y = from.y, target = from.clone(); target.y += t.y;
    t.work = own ? blow.work : Math.max(t.work, blow.work); this.on(t);
    t.pull.x += Math.sin(dir) * (0.35 + 0.7 * strength); t.pull.z += Math.cos(dir) * (0.35 + 0.7 * strength); t.rustle = 0.05 + 0.07 * strength;
    if (own) { this.jolt(dir, good ? 0.03 + 0.06 * strength : 0.015); if (perfect) this.slow = { at: now, takes: 70 + 60 * strength }; }
    this.sounds.near(own ? 1 : this.loudness(t));
    this.bits.throw('chip', good ? 7 + Math.round(8 * strength) : 3, target.x, target.z, dir + Math.PI, 1.1, 2.6 + strength, [look.wood, look.ring, look.bark], y); this.leavesOff(t, good ? 3 + Math.round(9 * strength) : 1);
    if (good) { if (t.came && came !== t.came) { this.wedgeOut(t, y, 0.14 + 0.2 * t.work + 0.1 * strength); this.sounds.splits(0.4 + 0.5 * strength); } t.came = came; }
    this.cutInto(t, came, slant);
    this.sounds.chop(strength); if (good) this.sounds.slash(strength);
    if (perfect) { if (t.rare) t.rare.knock = 1;
      const edge = EDGES[c.axe];
      this.sounds.perfect(Math.min(streak - 1, 7)); this.spark(target, 0.22 + 0.35 * strength); this.slashAt(target, slant, 0.75 + 0.5 * strength, edge);
      this.bits.throw('petal', 3, target.x, target.z, 0, Math.PI, 2.6, [edge, CREAM], y); if (c.axe === 'axe_amber') this.bits.throw('spore', 10, target.x, target.z, 0, Math.PI, 1.4, [0xff9a3c, 0xffd45f, 0xff6a3c], y, 0.25);
      if ('twice' in AXES[c.axe]) this.echo = { tree: t, at: now + 240, target, slant: -slant };
    } else if (good) { this.sounds.note(Math.min(streak, 7)); this.slashAt(target, slant, 0.6, 0xffffff); }
    if (own) this.links?.panel.hit(perfect ? big ? 'Big one!' : 'Perfect!' : grade === 'good' ? 'Good' : grade === 'early' ? 'Too early' : 'Too late', perfect ? 'perfect' : good ? 'good' : 'miss', perfect ? this.says || (streak > 1 ? `${streak} in a row` : '') : '', this.links.onScreen({ x: this.anchor(t).x, y: y + 0.75 + (own ? this.above * 0.8 : 0), z: this.anchor(t).z }));
    if (t.fell) this.timber(t); else if (own && t.work >= DONE) t.waits = now;
  }
  /** The second strike of a silver axe, by itself. The server counted it with the first. */
  private again() {
    const { tree: t, target, slant } = this.echo!; this.echo = null; if (t.state !== 'stands') return;
    this.on(t); this.slashAt(target, slant, 0.95, 0xffffff); this.sounds.slash(1, true); this.leavesOff(t, 5); this.cutInto(t, t.came > 0 ? -1 : 1, slant); t.rustle = 0.09;
    this.bits.throw('petal', 7, target.x, target.z, 0, Math.PI, 2.8, [0xf39ad0, 0xffffff], target.y - t.y);
  }
  /** What others do is quieter, the further off the more. */
  private loudness(t: Tree) { const { x, z } = this.game.position; return 0.45 * clamp(1.15 - Math.hypot(x - t.x, z - t.z) / 14); }
  private cutInto(t: Tree, came: number, slant: number) { t.cuts.push({ y: t.high + came * (0.05 + NOTCH.tall * t.high * 0.42 * t.work), tall: 0.05, slant: Math.max(-0.9, Math.min(0.9, Math.tan(slant))) / Math.max(1, t.r / 0.5) }); if (t.cuts.length > 2) t.cuts.shift(); }
  private wedgeOut(t: Tree, y: number, tall: number) {
    const a = t.face ?? 0, { r } = t;
    this.wedges.push({ at: new THREE.Vector3(t.x + Math.sin(a) * r, t.y + y, t.z + Math.cos(a) * r), speed: new THREE.Vector3(Math.sin(a) * 1.7, 2.4, Math.cos(a) * 1.7), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), axis: new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), age: 0, look: t.look, size: Math.min(2.2, r / 0.3), tall, floor: t.y });
    this.bits.throw('chip', 6, t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, a, 0.9, 3, [LOOKS[t.look].wood, LOOKS[t.look].ring], y);
  }
  private spark(at: THREE.Vector3, size: number) { this.flashed = { at: this.now, size }; for (const f of [...this.flash, this.wave]) f.position.copy(at).addScaledVector(TO_CAMERA, 1.2); }
  private slashAt(at: THREE.Vector3, turn: number, size: number, color: number) { this.slashes.push({ at: at.clone().addScaledVector(TO_CAMERA, 1.3), turn, size, color, from: this.now }); if (this.slashes.length > this.cutsShown.length) this.slashes.shift(); }
  private leavesOff(t: Tree, count: number) { this.bits.throw('leaf', count, t.x, t.z, 0, Math.PI, 1.2, t.leaves, 2.8, 1.2); }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches && tiles) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- falling ----
  /** The last blow. For a moment the tree stands as if nothing had happened, and then it falls to the side of the notch. */
  private timber(t: Tree) {
    if (isRare(t.it.wood)) { this.gives(t); return; }
    const { helped } = t.fell!, mine = helped.some(([who]) => who === this.game.you), face = this.anchor(t).add(new THREE.Vector3(0, t.high, 0));
    const dir = t.it.item.kind === 'grand' ? this.side(t) : t.face ?? FRONT - 0.4;
    Object.assign(t, { state: 'falls', since: this.now, dir, speed: 0.25, lean: this.bends(t), cuts: [] }); this.echo = null;
    this.on(t); this.spills(t); this.sounds.near(mine ? 1 : this.loudness(t));
    this.slashAt(face, 0, 1.7 * Math.max(1, t.r * 0.8), 0xffffff); this.spark(face, 0.9); this.sounds.slash(1); this.sounds.creaks();
    if (mine) { this.slow = { at: this.now, takes: 260 }; this.links?.panel.hit('Timber!', 'perfect', '', this.links.onScreen({ x: t.x, y: 2, z: t.z })); }
  }
  /** A rare tree never falls. It turns to gold and bursts into its wood. */
  private gives(t: Tree) {
    const { helped, by } = t.fell!, got = helped.find(([who]) => who === this.game.you), whose = got ?? helped.find(([who]) => who === by), to = got ? this.game.you : by, face = this.anchor(t).add(new THREE.Vector3(0, t.high, 0));
    Object.assign(t, { state: 'gives', since: this.now, cuts: [], work: 0 }); t.rare!.gives = this.now; this.echo = null;
    this.on(t); this.spark(face, 0.9); this.leavesOff(t, 16); t.rustle = 0.12; this.sounds.near(got ? 1 : this.loudness(t)); this.sounds.gives();
    if (got) this.links?.panel.hit('A gift!', 'perfect', '', this.links.onScreen({ x: t.x, y: t.y + 3, z: t.z }));
    const all = (Object.entries(whose?.[2] ?? {}) as [ItemId, number][]).flatMap(([item, count]) => Array<ItemId>(count).fill(item));
    all.forEach((item, i) => {
      const a = FRONT + (i - (all.length - 1) / 2) * 0.55;
      this.drops.push({ item, to, floor: t.y, size: 1.05, at: new THREE.Vector3(t.x + DOWN.x * (t.r + 1.1), t.y + t.high + 0.8, t.z + DOWN.z * (t.r + 1.1)), speed: new THREE.Vector3(Math.sin(a) * 1.3, 3.4, Math.cos(a) * 1.3), age: -(ENDS.pops + 60 + i * 40) / 1000, waits: 0.95, landed: false, turn: a });
    });
  }
  /** How large it is as it goes, and as it comes. */
  private sizeOf(up: number) {
    if (up >= 1) return 1;
    return Math.max(0.02, out3(up) + 0.1 * Math.sin(up * Math.PI));
  }
  /** How much higher the light goes when you stand in front of the trunk, where you would hide it. */
  get above() { const t = this.mine.tree; return t ? this.rises(t) : 0; }
  private rises(t: { x: number; z: number }) { const { x, z } = this.game.position;
    const front = (x - t.x) * DOWN.x + (z - t.z) * DOWN.z > 0.5 && Math.abs((x - t.x) * DOWN.z - (z - t.z) * DOWN.x) < 0.75;
    return front ? 0.95 : 0.25;
  }
  /** Around the track of the light and the word over a blow. Wim keeps clear of it (keep-clear.ts), and already once you could strike, so that it is out of the way before the light comes. */
  get clear(): Clear | null {
    const it = this.closest?.tree; if (!it) return null;
    const t = this.trees.get(it.id) ?? this.made(it), up = this.rises(t);
    return { at: this.beside(t, Math.min(t.high, NOTCH.reach) - t.y, 0, 0), half: REACH.big + 0.1, low: up - 0.25, high: up + 0.85 };
  }
  /** Where the button for it is. */
  offerAt(it: Grown) { const t = this.trees.get(it.id), at = t ? this.anchor(t) : new THREE.Vector3(it.x, 0, it.z); return { x: at.x, y: 1.75 + this.above, z: at.z }; }
  /** Cut more than half through, a tree begins to lean. */
  private bends(t: Tree) { return 0.05 * smooth(clamp((t.shown - 0.5) / 0.5)); }
  private topple(t: Tree, seconds: number) {
    if (t.landed !== null) { t.lean += t.speed * seconds; t.speed -= 9 * seconds * (t.lean < LIES ? -1 : 1); if (t.lean >= LIES && t.speed > 0) { t.lean = LIES; t.speed *= -0.25; } if (this.now > t.landed + 430) this.split(t); return; }
    if (this.now < t.since + FEEL.hangs) return;
    const { leaves, long } = t, far = 0.6 * Math.min(8, long); this.on(t);
    t.speed += 22 / long * Math.sin(t.lean + 0.09) * seconds; t.lean += t.speed * seconds; t.rustle = 0.05 + 0.03 * t.speed;
    if (Math.random() < seconds * 40) this.bits.throw('leaf', 1, t.x + Math.sin(t.dir) * far * Math.sin(t.lean), t.z + Math.cos(t.dir) * far * Math.sin(t.lean), 0, Math.PI, 0.8, leaves, 0.6 + far * Math.cos(t.lean), 1.2);
    if (t.lean < LIES) return;
    t.lean = LIES; t.speed = -0.9; t.landed = this.now; t.state = 'lies';
    const x = t.x + Math.sin(t.dir) * far, z = t.z + Math.cos(t.dir) * far, close = this.near(t.it, 4);
    this.sounds.near(close ? 1 : this.loudness(t)); this.sounds.lands(); if (close) this.jolt(t.dir, 0.13);
    this.bits.throw('dust', 18, x, z, 0, Math.PI, 3, DUST, 0.12, 1.4); this.bits.throw('leaf', 40, x, z, 0, Math.PI, 3.4, leaves, 0.6, 1.4);
    this.forest?.gust(x, z, 3, (dx, dz, away) => { const k = 11 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
  }
  /** As soon as it begins to fall, all that it gives pops out of the cut to the front, where people see it, and never under the trunk. It flies to you if you helped, and otherwise to whoever felled it. */
  private spills(t: Tree) {
    const { helped, by } = t.fell!, got = helped.find(([who]) => who === this.game.you), whose = got ?? helped.find(([who]) => who === by), to = got ? this.game.you : by;
    const all = (Object.entries(whose?.[2] ?? {}) as [ItemId, number][]).flatMap(([item, count]) => Array<ItemId>(count).fill(item)), off = wrap(FRONT - t.dir), toward = t.dir + (off < 0 ? -1 : 1) * Math.max(SPILLS.clear, Math.abs(off) + 0.35);
    all.forEach((item, i) => {
      const a = toward + (all.length > 1 ? i / (all.length - 1) - 0.5 : 0) * SPILLS.wide, far = t.r + 0.15, speed = 1.2 + Math.random() * 0.5;
      this.drops.push({ item, to, floor: t.y, size: item === 'branch' ? 0.75 : 1.05, at: new THREE.Vector3(t.x + Math.sin(a) * far, t.y + Math.min(t.high, NOTCH.reach), t.z + Math.cos(a) * far), speed: new THREE.Vector3(Math.sin(a) * speed, 2.6 + Math.random(), Math.cos(a) * speed), age: 0, waits: SPILLS.waits + i * SPILLS.each, landed: false, turn: a });
    });
  }
  /** On the ground, it comes apart. What it gives is long in the bag. */
  private split(t: Tree) {
    const { dir, leaves } = t, along = Math.min(6, t.long * 0.55);
    this.on(t);
    for (const far of [0.3, 0.7, 1].map(k => t.r + k * along)) this.bits.throw('leaf', 12, t.x + Math.sin(dir) * far, t.z + Math.cos(dir) * far, 0, Math.PI, 2.2, leaves, 0.5, 0.9);
    this.bits.throw('dust', 10, t.x + Math.sin(dir) * along * 0.6, t.z + Math.cos(dir) * along * 0.6, 0, Math.PI, 1.8, DUST, 0.15, 0.9); this.sounds.falls();
    this.drop(t);
  }

  // ---- what falls out ----
  /** A blow shook something loose. It falls out of the treetop to the front, beside the trunk. */
  private shakes(t: Tree, item: ItemId, rarity: Rarity, to: number) {
    const at = this.game.people.get(to)?.shown ?? this.game.position, side = (at.x - t.x) * DOWN.z - (at.z - t.z) * DOWN.x > 0 ? -1 : 1;
    if (to === this.game.you) arriving.set(item, performance.now() + 9000);
    const x = DOWN.x * 0.9 + DOWN.z * side * 0.85, z = DOWN.z * 0.9 - DOWN.x * side * 0.85;
    this.loose.push({ item, rarity, to, floor: t.y, at: new THREE.Vector3(t.x + x * (0.45 + t.r), t.y + 2.9, t.z + z * (0.45 + t.r)), speed: new THREE.Vector3(x * 0.75, 0.6, z * 0.75), from: this.now + 160 });
    t.rustle = 0.14;
  }
  private reveal({ item, rarity, to, floor, at }: Loose) {
    const look = REVEAL[rarity], { you, people } = this.game;
    this.keep(); this.shown = { item, rarity, to, floor, at: at.clone(), from: this.now, rained: 0 };
    this.low.position.y = floor; this.bits.throw('petal', look.petals, at.x, at.z, 0, Math.PI, 3 + look.rays, [look.light, CREAM], 0.5, 0.2); if (to === you) this.jolt(0, look.jolt);
    // A label with its name would cover the light, so your own find only shines, and gathering.ts names it at the lower left once it is in the bag.
    if (to !== you) this.links?.panel.tell(itemInfo(item).name, `${RARITY_WORDS[rarity]}${rarity === 'uncommon' ? '' : '!'}`, rarity, this.links.onScreen({ x: at.x, y: 1.95 + look.size * 0.45, z: at.z }), look.rises + look.stays, `Found by ${people.get(to)?.name ?? 'a friend'}`);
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
    this.now = now; this.seen.frame(now, elapsed); if (near) this.inView = near;
    if (this.held && now >= this.held.until) { this.long = this.held.next; this.held = null; this.heard = -1; }
    if (!this.held) { this.q += Math.min(200, now - (this.ran || now)) / this.long; this.reach += (REACH[isBig(this.long) ? 'big' : 'quick'] - this.reach) * Math.min(1, elapsed / 130); }
    this.ran = now; this.quaking();
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, { me } = this;
    for (const t of this.trees.values()) {
      if (hasGround()) t.y = heightAt(t.x, t.z);
      const down = t.state !== 'flees' && isCut(this.game.land, t.it.id) && !t.fell && t.waits === null;
      if (!this.shows(t) ? t.state !== 'stands' || down : down) this.drop(t);
    }
    const any = this.trees.size + this.stumps.size + this.drops.length + this.loose.length > 0 || this.shown !== null || this.cutters.size > 1 || now - this.rolls.at < QUAKE.crack.stays + 100;
    this.group.visible = any;
    if (!me) return;
    const since = now - this.slow.at, tempo = since < this.slow.takes && !this.calm.matches ? 0.2 : 1;
    this.act();
    for (const [id, c] of this.cutters) {
      const person = this.game.people.get(id);
      if (!person) { this.cutters.delete(id); continue; }
      if (c.blow && now >= c.blow.from + (c.blow.row ? HEW : FEEL).fall) this.land(id, c, c.blow);
      this.pose(id, person, c, seconds);
    }
    for (const [id, s] of this.stumps) if (![...this.cutters.values()].some(c => c.blow?.tree === s.t)) { if (s.over !== null) this.burst(id, s.t, s.over); else if (now - s.at > 4000) this.stumps.delete(id); }
    for (const t of this.trees.values()) this.tend(t, seconds * (t.state === 'stands' ? tempo : 1));
    this.drawTrees(); this.rings.draw(this.trees.values(), now); this.drawWedges(seconds * tempo); this.drawDrops(seconds * tempo); this.drawMarks(); this.bits.frame(seconds * tempo); this.flecks.frame(seconds * tempo);
    const kicked = now - this.kick.at, push = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    // The picture moves up while you are at a rare tree, so that its whole crown is on it.
    const lifts = [...this.trees.values()].some(t => t === this.mine.tree && isRare(t.it.wood) || t.state === 'gives' || t.state === 'flees'); this.raise += ((lifts ? 1 : 0) - this.raise) * (1 - Math.exp(-seconds * 3));
    this.nudge.x = this.kick.x * push - DOWN.x * 4.2 * this.raise; this.nudge.z = this.kick.z * push - DOWN.z * 4.2 * this.raise;
  }
  private act() {
    const { now, mine, me } = this;
    this.goOn();
    if (this.echo && now >= this.echo.at) this.again();
    // The light only comes with a press, and goes once people walk off, or do nothing for long.
    if (mine.tree && !mine.blow && !this.held && now - mine.touched > 1200 && (me?.walking || this.links?.danger() || now - mine.touched > HELD.rests || mine.tree.waits === null && !this.here())) mine.tree = null;
    if (!this.here() || this.held) return;
    // The next pass is told to the sounds a little early, so that they play it at exactly the right time.
    const pass = Math.ceil(this.q), left = (pass - this.q) * this.long;
    if (left < 25 && pass !== this.heard && now - mine.touched < 4000) { this.heard = pass; this.sounds.near(1); this.sounds.beat(left / 1000, pass, this.streak, isBig(this.long)); }
  }
  private pose(id: number, who: Person, c: Cutter, seconds: number) {
    const { now } = this, { blow, last } = c, own = id === this.game.you, t = own ? this.hewing ? this.stumps.get(this.hewing.it.id)?.t ?? null : this.here() : c.tree?.state === 'stands' ? c.tree : null;
    const wants = blow || t && now - c.touched < (own ? 3500 : 2000), lifts = last?.flung ? liftedOf(last, now) : liftsFor(liftedOf(last, now), now, blow?.row ? null : blow);
    c.arm = clamp(c.arm + (wants ? blow ? 1000 / FEEL.raise : 5 : -2.8) * seconds); who.lunge = null; c.leans = 0;
    const stands = () => c.feet.put(who, now, seconds, !!blow || !who.walking && (!!wants || lifts < 1), t ? Math.atan2(t.x - who.shown.x, t.z - who.shown.z) : c.turn, (blow ?? last)?.aim.lunge, c.leans, c.arm);
    if (!blow && lifts >= 1 && c.arm <= 0 && (c.rests || c.out <= 0)) { c.rests = true; c.out = who.drawn; if (!own && now - c.touched > 4000) this.cutters.delete(id); c.turn = who.shown.facing; c.feet.rest(); return; }
    c.rests = false; c.out = takesOut(c.out, !!wants || lifts < 1 || c.arm > 0.6, seconds);
    who.holds = c.axe; who.drawn = c.out; who.off = null;
    if (t && wants && !blow) { const to = Math.atan2(t.x - who.shown.x, t.z - who.shown.z); if (!last || now > last.at + FEEL.bites) c.turn += wrap(to - c.turn) * (1 - Math.exp(-seconds * 12)); } else if (!blow) c.turn += wrap(who.shown.facing - c.turn) * (1 - Math.exp(-seconds * 14));
    if ((blow?.row || last?.row && !blow) && this.inRow(who, c, own)) { stands(); return; }
    let lean = 0;
    // It may have to be raised first, so the air is heard only as it comes down.
    if (own && blow && now >= blow.from && !blow.swung) { blow.swung = true; this.sounds.near(1); this.sounds.swing(1); }
    if (blow && now >= blow.from) { const q = clamp((now - blow.from) / FEEL.fall); lean = q; c.arm = 1; c.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(q); who.pose = swinging(q, blow.aim, c.turn); }
    else if (last?.flung && lifts < 1) { c.arm = blow ? Math.max(0.02, clamp(1 - (blow.from - now) / FEEL.raise)) : 0.02; who.pose = flung(last.aim, lifts, c.turn, blow ? c.arm : 0); lean = 1 - 1.5 * out3(clamp(lifts / 0.3)) + 0.5 * smooth(clamp((lifts - 0.45) / 0.55)); }
    else if (last && !last.flung && now < last.at + FEEL.bites) { who.pose = biting(last.aim, (now - last.at) / FEEL.bites); c.turn = last.aim.turn; lean = 1; c.arm = 1; }
    else if (last && lifts < 1) { if (!blow) c.arm = 1; /* All the way up first, also when the tree is gone. */ who.pose = ready(c.arm, c.turn, now, last.aim, lifts); lean = 1 - smooth(lifts); }
    else { who.pose = ready(c.arm, blow || wants ? c.turn : turnsBack(c.turn, who.shown.facing, c.out), now, null, 1); if (who.walking || lifts >= 1) c.last = who.walking ? null : last; }
    c.leans = lean; stands();
  }
  /** The swings in a row at a stump. False once the axe only waits for the next one. */
  private inRow(who: Person, c: Cutter, own: boolean): boolean {
    const { now } = this, { blow, last } = c;
    if (last?.row) {
      const { aim } = last, ends = last.row.ends && !blow, t = clamp((now - last.at - HEW.bites) / (ends ? HEW.lowers : HEW.lift)), to = aim.turn;
      if (t < 1) {
        c.arm = 1; c.turn = ends ? to + wrap(who.shown.facing - to) * smooth(t) : to; c.leans = 1 - smooth(t);
        who.pose = ends ? lowering(aim, t, c.turn) : rising(aim, t, c.turn); return true;
      }
      if (ends) { c.arm = 0; c.last = null; return true; }
    }
    if (!blow?.row) return false;
    const { row, aim, from } = blow, q = clamp((now - from) / HEW.fall);
    c.turn = blow.turn + wrap(aim.turn - blow.turn) * smooth(clamp((now - row.begun) / (from + HEW.fall * 0.5 - row.begun)));
    if (!q) { who.pose = ready(c.arm, c.turn, now, null, 1); return true; }
    if (!row.heard) { row.heard = true; if (own) { this.sounds.near(1); this.sounds.swing(row.ends ? 1.4 : 1); } }
    c.arm = 1; c.leans = q * q; who.pose = falling(aim, q, c.turn); return true;
  }
  /** What a tree does by itself: sways and falls. */
  private tend(t: Tree, seconds: number) {
    if (t.waits !== null && this.now - t.waits > FEEL.trusts) { t.waits = null; t.work = t.truth; this.sent = this.sent.filter(s => s.tree !== t); }
    for (let left = seconds; left > 1e-6; left -= 0.008) for (const k of ['x', 'z'] as const) { const step = Math.min(left, 0.008); t.pull[k] -= (t.sway[k] * 230 + t.pull[k] * 7) * step; t.sway[k] += t.pull[k] * step; }
    t.rustle *= Math.exp(-seconds * 4);
    t.shown = t.shown < t.work ? t.work : Math.max(t.work, t.shown - Math.max(0.35, t.shown - t.work) * 2.2 * seconds);
    if (t.rare) follow(t.rare, this.fadedOf(t), t.work, seconds);
    if (t.state === 'gives' || t.state === 'flees') { if (this.now > t.since + ENDS[t.state]) { this.drop(t); return; } this.hold(t); return; }
    if (t.state === 'falls' || t.state === 'lies') this.topple(t, seconds);
    if (t.state === 'gone') return;
    // The forest has it back as soon as nothing of it moves any more.
    const still = t.state === 'stands' && t.work <= 0.5 && t.shown <= 0.5 && !t.fades && (!t.rare || isPlain(t.rare)) && this.now - t.grown > 700 && t.rustle < 0.002 && Math.abs(t.sway.x) + Math.abs(t.sway.z) + (Math.abs(t.pull.x) + Math.abs(t.pull.z)) * 0.05 < 0.002;
    if (!still) this.hold(t); else if (t.held) { t.held = false; this.forest?.hold(t.it.item, null); }
    if (still && !t.work && !t.shown && !t.fell && t.waits === null && t !== this.mine.tree && ![...this.cutters.values()].some(c => c.tree === t || c.blow?.tree === t)) this.trees.delete(t.it.id);
  }
  /** Tells the forest how it stands or lies right now. */
  private hold(t: Tree) {
    const up = clamp((this.now - t.grown) / 620), parted = t.state === 'falls' || t.state === 'lies';
    t.held = true;
    if (t.rare && isRare(t.it.wood)) {
      const { rare } = t; this.forest?.hold(t.it.item, { size: this.sizeOf(up), lean: this.bends(t), dir: t.face ?? 0, x: t.sway.x * 0.6, z: t.sway.z * 0.6, rustle: t.rustle, parted: false, off: 0, ...heldAs(rare, t.it.wood, this.now) });
      if (rare.gives !== null && this.now - rare.gives > ENDS.pops && !rare.popped) { rare.popped = true; this.bits.throw('leaf', 46, t.x, t.z, 0, Math.PI, 3.4, t.leaves, 3.4, 1.6); this.bits.throw('petal', 22, t.x, t.z, 0, Math.PI, 3.2, [GOLD, CREAM], 2.6, 1.4); this.bits.throw('chip', 14, t.x, t.z, 0, Math.PI, 2.6, [LOOKS[t.look].wood, GOLD], 0.8); }
      return;
    }
    this.forest?.hold(t.it.item, {
      size: this.sizeOf(up), lean: parted ? t.lean : this.bends(t), dir: parted ? t.dir : t.it.item.kind === 'grand' ? this.side(t) : t.face ?? 0,
      x: t.sway.x * 0.6, z: t.sway.z * 0.6, rustle: t.rustle, parted, off: this.slid(t),
    });
  }
  private slid(t: Tree) { return t.state !== 'falls' && t.state !== 'lies' ? 0 : 0.5 * smooth(clamp((t.lean - 0.75) / 0.6)) + 0.11 * smooth(clamp((this.now - t.since) / FEEL.hangs)); }
  /** Which way the painted ones fall: to one side of the screen, away from whoever cuts them. */
  private side(t: Tree) { return FRONT + (wrap((t.face ?? FRONT - 0.4) - FRONT) > 0 ? 1 : -1) * Math.PI / 2; }
  /** The notch, and the wood inside a trunk that falls. */
  private drawTrees() {
    const tip = new THREE.Vector3(), M = () => new THREE.Matrix4(), lists = Object.fromEntries(TREE_LOOKS.map(l => [l, { gash: [], slit: [], end: [] }])) as unknown as Record<TreeLook, Record<'gash' | 'slit' | 'end', THREE.Matrix4[]>>;
    for (const t of this.trees.values()) {
      const { r, high, look, dir } = t, own = lists[look], parted = t.state === 'falls' || t.state === 'lies', painted = t.it.item.kind === 'grand';
      if (parted) {
        if (painted) continue;
        const sink = smooth(clamp((t.lean - 0.75) / 0.6)) * high * 0.6, off = this.slid(t);
        own.end.push(M().makeTranslation(t.x + Math.sin(dir) * off, t.y + high - sink, t.z + Math.cos(dir) * off).multiply(M().makeRotationAxis(tip.set(Math.cos(dir), 0, -Math.sin(dir)), t.lean)).scale(tip.set(r * 0.97, 1, r * 0.97)));
        continue;
      }
      if (!t.shown || t.state === 'flees' || t.state === 'gives') continue;
      const a = t.face ?? 0, whole = M().makeTranslation(t.x + t.sway.x * 0.6 * high, t.y, t.z + t.sway.z * 0.6 * high).multiply(M().makeRotationAxis(tip.set(Math.cos(a), 0, -Math.sin(a)), painted ? 0 : this.bends(t)));
      // A slanted cut is pushed up on one side and down on the other, so it stays on the bark.
      const gash = (c: Cut) => { for (const [list, tall] of [[own.gash, c.tall], [own.slit, c.tall + 0.03]] as const) list.push(whole.clone().multiply(M().makeTranslation(0, c.y, 0)).multiply(M().makeRotationY(a)).multiply(M().set(r, 0, 0, 0, c.slant * r, tall, 0, 0, 0, 0, r, 0, 0, 0, 0, 1))); };
      gash({ y: high, tall: 0.09 + NOTCH.tall * high * Math.min(1, t.shown), slant: 0 });
      for (const c of t.cuts) gash(c);
    }
    for (const look of TREE_LOOKS) { const { gash, slit, end } = this.marks[look]; gash.place(lists[look].gash); slit.place(lists[look].slit); end.place(lists[look].end); }
  }
  /** The wedges that split out. */
  private drawWedges(seconds: number) {
    const more = new THREE.Quaternion(), places = Object.fromEntries(TREE_LOOKS.map(l => [l, []])) as unknown as Record<TreeLook, THREE.Matrix4[]>;
    for (const w of [...this.wedges]) {
      w.age += seconds; if (w.age > 1.3) { this.wedges.splice(this.wedges.indexOf(w), 1); continue; }
      w.speed.y -= 11 * seconds; w.at.addScaledVector(w.speed, seconds); w.turn.premultiply(more.setFromAxisAngle(w.axis, seconds * 7 * (w.at.y > w.floor + 0.1 ? 1 : 0)));
      if (w.at.y < w.floor + 0.08) { w.at.y = w.floor + 0.08; w.speed.set(w.speed.x * 0.5, w.speed.y < -1 ? -w.speed.y * 0.35 : 0, w.speed.z * 0.5); }
      const k = clamp((1.3 - w.age) / 0.25); places[w.look].push(new THREE.Matrix4().compose(w.at, w.turn, new THREE.Vector3(0.42 * w.size * k + 0.001, Math.max(0.35, w.tall / 0.3) * k * 0.6 + 0.001, 0.8 * k + 0.001)));
    }
    for (const look of TREE_LOOKS) this.marks[look].wedge.place(places[look]);
  }
  /** Where things fly to when someone gets them. */
  private chestOf(who: number, floor: number) { const { x, z } = this.game.people.get(who)?.shown ?? this.game.position; return new THREE.Vector3(x, floor + 0.6, z); }
  private batchesOf(item: ItemId): Batch[] {
    let made = this.items.get(item);
    if (!made) { const { solid, glow } = shapeOfItem(item); made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    return made;
  }
  private drawDrops(seconds: number) {
    const places = new Map<ItemId, THREE.Matrix4[]>(), away = new THREE.Vector3(), turn = new THREE.Quaternion(), put = (item: ItemId, at: THREE.Matrix4) => { const all = places.get(item); if (all) all.push(at); else places.set(item, [at]); };
    for (const d of [...this.drops]) {
      d.age += seconds; let { size } = d; if (d.age < 0) continue; // it is still to come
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
  /** The find in the air, with its light. From epic (`superb`) on there is a pillar of it, and for the rarest, golden leaves rain over everything. */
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
  /** Where the work is: the middle of a trunk. */
  private anchor(t: Tree) { return new THREE.Vector3(t.x, t.y, t.z); }
  /** A place beside the middle of a trunk, right and up on the screen, in front of everything. */
  private beside(t: Tree, y: number, u: number, v: number) { return this.anchor(t).add(new THREE.Vector3(0, y, 0)).addScaledVector(TO_CAMERA, 1.4).addScaledVector(RIGHT, u).addScaledVector(HIGHER, v); }
  private bar(at: THREE.Vector3, wide: number, tall: number, color: number, opacity = 1, order = 12, spin = 0) { const m = this.bars[this.barsUsed++]; if (!m) return; m.visible = true; m.position.copy(at); m.scale.set(Math.max(0.001, wide), Math.max(0.001, tall), 1); if (spin) m.quaternion.copy(upright(spin)); else m.quaternion.copy(FACING); m.renderOrder = order; paint(m, color, opacity); }
  /** The Shockwave goes out like roots, each on its own bent way and not equally far, and throws up earth and grass where it is. */
  private tearsUp() {
    const { rolls, now, cracks } = this, goes = (now - rolls.at) / QUAKE.lasts, { wide, stays } = QUAKE.crack, closes = clamp((now - rolls.at - QUAKE.lasts) / (stays - QUAKE.lasts));
    cracks.begin();
    if (goes >= 0 && closes < 1) {
      cracks.mesh.position.y = heightAt(rolls.x, rolls.z);
      const to = out3(clamp(goes)) * 1.15;
      for (const { line } of rolls.ways) if (line.length > 2) cracks.split(line, i => { const q = i / (line.length - 1); return wide * clamp((to - q) * 6) * (1 - q * 0.75) * clamp(q * 9 + 0.15) * (i < line.length - 1 ? 1 : 0) * (1 - closes ** 2); }, 0);
    }
    cracks.end();
    if (goes < 0 || rolls.thrown >= QUAKE.steps) return;
    for (const to = Math.min(QUAKE.steps, Math.ceil(goes * QUAKE.steps)); rolls.thrown < to; rolls.thrown++) {
      const q = (rolls.thrown + 1) / QUAKE.steps;
      for (const { dir, bends, far, until } of rolls.ways) {
        if (out3(q) > until) continue;
        const away = rolls.reach * far * out3(q), a = dir + bends * out3(q);
        this.bits.throw('dust', q < 0.5 ? 5 : 4, rolls.x + Math.sin(a) * away, rolls.z + Math.cos(a) * away, a, 0.55, 2.7 - 1.3 * q, EARTH, 0.06, 0.14);
      }
    }
  }
  private drawMarks() {
    const { now, me } = this, t = this.here(); this.barsUsed = 0; for (const m of [...this.bars, ...this.dot, this.glint]) m.visible = false;
    // Not for someone who only walks past.
    if (t && this.links && now > t.grown + 500 && (!me?.walking || now - this.mine.touched < 2500)) this.drawSwing(t);
    const q = (now - this.flashed.at) / 260;
    this.flash.forEach((f, i) => { f.visible = q < 1; f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
    this.tearsUp();
    fly(this.wave, (now - this.flashed.at) / 380); this.wave.scale.setScalar(this.flashed.size * 1.7);
    this.cutsShown.forEach((pair, i) => { const s = this.slashes[i], p = s ? (now - s.from) / 300 : 1; pair.forEach((m, k) => { m.visible = !!s && p < 1; if (!s || p >= 1) return; const goes = out3(clamp(p / 0.35)), fades = 1 - clamp((p - 0.35) / 0.65); m.position.copy(s.at); m.quaternion.copy(upright(s.turn)); m.scale.set(s.size * (0.25 + 0.75 * goes), s.size * (0.25 + 0.75 * fades), 1); paint(m, k ? 0xffffff : s.color, Math.min(1, fades * 1.6)); }); });
  }
  /** The track of the light: gold where a blow is perfect, teal where it is good and thin dashes where it misses, and the light itself with its tail. Every part is exactly as wide as the rules say. */
  private drawSwing(t: Tree) {
    const { above, q, long } = this, big = isBig(long), held = this.held?.grade, { gold, right } = windowsOf(long, t.it.wood, this.axe!, wider()), edge = gold / long, good = right / long, off = Math.abs(q - Math.round(q));
    const perfect = held ? held === 'perfect' : off <= edge, lands = held ? isGood(held) : off <= good;
    const place = (k: number) => { const u = this.reach * Math.sin(k * Math.PI); return { u, v: 0.2 * (u / 0.82) ** 2 - 0.02 + above }; }, spot = (u: number, v: number) => this.beside(t, Math.min(t.high, NOTCH.reach), u, v);
    const piece = (a: number, b: number, share: number, thick: number, color: number, opacity: number, order: number) => { const p = place(a), e = place(b), far = Math.hypot(e.u - p.u, e.v - p.v); this.bar(spot((p.u + e.u) / 2, (p.v + e.v) / 2), far * share + (share === 1 ? 0.02 : 0), thick, color, opacity, order, Math.atan2(e.v - p.v, e.u - p.u) || 1e-6); };
    const row = (from: number, to: number, count: number, share: number, thick: number, color: number, opacity: number, order: number) => { for (let i = 0; i < count; i++) piece(from + (to - from) * i / count, from + (to - from) * (i + 1) / count, share, thick, color, opacity, order); };
    for (const side of [-1, 1]) {
      if (good < 0.496) row(side * good, side * 0.5, big ? 5 : 4, 0.62, 0.05, CREAM, 0.7, 11);
      if (good > edge) row(side * edge, side * good, 3, 1, 0.068, TEAL, 1, 11);
    }
    row(-edge, edge, 6, 1, 0.09, perfect ? 0xffffff : GOLD, 0.95, 12);
    if (!held) for (let i = 5; i > 0; i--) { const step = 16 / long; piece(q - i * step, q - (i - 1) * step, 1, 0.15 - 0.022 * i, GOLD, 0.7 - 0.1 * i, 13); }
    const { u, v } = place(q), at = spot(u, v), color = held && !lands ? MISSED : held === 'perfect' || !held && big ? GOLD : lands && !perfect ? TEAL : 0xffffff;
    this.dot.forEach((m, k) => { m.visible = true; m.position.copy(at); m.renderOrder = held ? 20 + k : 14 + k; /* never hidden behind the flash of a hit */ m.scale.setScalar((big ? 1.7 : 1.25) * (held ? 1.25 : 1)); paint(m, k ? color : INK, 1); });
    this.glint.visible = perfect && !held; this.glint.position.copy(at); this.glint.scale.setScalar(big ? 0.32 : 0.22);
  }
}

const all = new WeakMap<Game, Chopping>();
export function choppingOf(game: Game): Chopping { let chopping = all.get(game); if (!chopping) all.set(game, chopping = new Chopping(game)); return chopping; }
