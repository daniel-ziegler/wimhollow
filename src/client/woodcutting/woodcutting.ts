// A page for trying to cut wood: SHOW=woodcutting with WORLD=forest. Five ways to do it with an axe, side by side. In all of them you swipe through the trunk along with a light, on a beat.
// They follow how a tree is really cut: one blow from above and one from below open a notch, a wedge of wood falls out, and the tree leans and falls to the side of the notch.
// All of them share the rest: better axes, streaks, the last blow, and what a tree can hold.
// Nothing here is part of the game yet. It draws over the forest's own world and tells the rules nothing but where you walk.
import * as THREE from 'three';
import type { Move } from '../../rules/land';
import { wrap } from '../../rules/features/imps';
import { clamp, mix, out3, smooth } from '../../rules/numbers';
import type { Game } from '../game';
import { TO_CAMERA } from '../mining/rock';
import { Bits } from '../view/features/bits';
import { Batch } from '../view/ink';
import { ITEM_SHAPES } from '../view/items';
import type { View } from '../view/view';
import { Panel, WAYS, type Way } from './panel';
import { WoodSounds } from './sounds';
import { aimAt, biting, ready, swinging, type Aim } from './swing';
import { makeTools, oddsOf, RARITIES, roll, TIERS, TOOLS, WOODS, type Luck, type Rarity, type ToolName, type Wood } from './tools';
import { Kind, LOOKS, TOP } from './trees';

/** The middle of the grove, in a clearing of the forest, and where you begin. */
const GROVE = { x: 117.6, z: 59.2 };
/** Where the trees are from there, to the right and down on the screen, in tiles. They stand in a zigzag, so that no treetop hides the next trunk. */
const SPOTS: readonly (readonly [number, number, Wood])[] = [[-6.6, 0.3, 'oak'], [-3.8, -1.3, 'birch'], [-0.95, 0.35, 'oak'], [1.9, -1.3, 'oak'], [4.7, 0.3, 'birch'], [7.5, -1.3, 'redwood']];
/** Every time in milliseconds. hangs: how long a tree still stands after the last blow. */
const FEEL = { raise: 170, bites: 110, lift: 190, hangs: 520, /** Until the trees come back. */ grows: 3200, still: 1500 } as const;
/** Good work that an oak takes. */
const NEEDS = 18;
/** No single strike does more of a tree than this, so that the best axe still has a few to enjoy. */
const MOST = 0.3;
/** gold and right: how far beside the beat still counts, in milliseconds. before: how far a swipe comes from before the middle of the trunk, in tiles. fall: how fast the axe comes down, so that you hear it on the beat. */
const BEAT = { gold: 112, right: 230, before: 0.28, fall: 45 } as const;
/** How a light moves past the trunk. u goes to the right and v up, in tiles, and it passes the middle on every whole q that cuts. */
interface Swing {
  /** How long a beat takes, in milliseconds. */ long(streak: number): number;
  /** Which beats cut, and which of those are big. */ cuts(beat: number): boolean; big(beat: number): boolean;
  /** How hard a perfect one is, and a big one. */ hard: readonly [number, number];
  /** Only swipes away from you count. */ oneWay?: boolean;
  at(q: number, side: number): { u: number; v: number }; /** From where to where its track is drawn, in beats, and in how many pieces. */ track: readonly [number, number, number];
}
const fourth = (beat: number) => beat % 4 === 0, always = () => true, bow = (u: number) => ({ u, v: 0.2 * (u / 0.82) ** 2 - 0.02 }), pendulum = (q: number) => bow(0.82 * Math.sin(q * Math.PI));
const SWINGS: Record<Way, Swing> = {
  eight: { long: () => 640, cuts: always, big: fourth, hard: [1.5, 3], at: q => ({ u: 0.82 * Math.sin(q * Math.PI), v: -0.21 * Math.sin(q * 2 * Math.PI) }), track: [0, 2, 20] },
  side: { long: () => 640, cuts: always, big: fourth, hard: [1.5, 3], at: pendulum, track: [-0.5, 0.5, 12] },
  // One round for each blow: through the trunk away from you, and back above it, as an axe really goes.
  heavy: { long: () => 1000, cuts: always, big: fourth, hard: [2.6, 4.4], oneWay: true, at: (q, side) => ({ u: -side * 0.8 * Math.sin(q * 2 * Math.PI), v: 0.36 * (1 - Math.cos(q * 2 * Math.PI)) - 0.02 }), track: [0, 1, 20] },
  // Three blows in four beats. After the second quick one, the light goes further out for the big one.
  quick: {
    long: () => 520, cuts: beat => beat % 4 !== 3, big: fourth, hard: [1.3, 3.6], track: [-0.5, 0.5, 14],
    at: q => { const bar = Math.floor(q / 4), r = q - bar * 4, i = Math.min(2, Math.floor(r)), way = (bar * 3 + i) % 2 ? -1 : 1; return bow(way * (i === 2 ? 1.05 * Math.sin((r - 2) / 2 * Math.PI) : 0.78 * Math.sin((r - i) * Math.PI))); },
  },
  faster: { long: streak => Math.max(400, 780 * 0.94 ** streak), cuts: always, big: () => false, hard: [1.7, 1.7], at: pendulum, track: [-0.5, 0.5, 12] },
};
/** How much stronger each perfect one in a row makes the next. */
const POWER = [1, 1.25, 1.5, 1.8, 2.1];
/** Where the notch is, and how steep the cuts from above and below are, in radians on the screen. */
const NOTCH = { high: 0.8, slant: 0.5, tall: 0.5 };
const REVEAL: Record<Rarity, { rises: number; stays: number; size: number; rays: number; petals: number; jolt: number }> = {
  uncommon: { rises: 300, stays: 1000, size: 1.35, rays: 0.8, petals: 6, jolt: 0 }, rare: { rises: 420, stays: 1600, size: 1.6, rays: 1.4, petals: 14, jolt: 0.1 },
  superb: { rises: 560, stays: 2400, size: 1.8, rays: 1.9, petals: 24, jolt: 0.15 }, epic: { rises: 800, stays: 3800, size: 2.1, rays: 2.5, petals: 34, jolt: 0.2 },
};
const INK = 0x2b2440, GOLD = 0xffd45f, CREAM = 0xfff3c0, DUST = [0xe6d9ba], REACH = 1.6, SOLID = 0.82, LIES = 1.38;
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ')), COS = Math.cos(THREE.MathUtils.degToRad(40));
const RIGHT = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING), HIGHER = new THREE.Vector3(0, 1, 0).applyQuaternion(FACING), OUT = new THREE.Vector3(0, 0, 1);

type State = 'stands' | 'falls' | 'lies' | 'gone';
type Grade = 'weak' | 'good' | 'perfect';
interface Cut { y: number; tall: number; slant: number }
interface Tree {
  x: number; z: number; wood: Wood; state: State; since: number; grown: number;
  /** How much of the work is done, from 0 to 1. */ work: number; from: number | null; /** How long it took. */ took: number;
  /** Good pieces of work on it and all of them, for the odds. */ goods: number; tries: number;
  /** Where the trunk parts. */ cut: number; /** What it holds, known from the last blow on. */ find: Rarity | null; /** Perfect hits, which waste less of the wood. */ logs: number;
  /** Which way it falls, how far it has gone and how fast. */ dir: number; lean: number; speed: number; landed: number | null;
  cuts: Cut[]; /** The last good blow came from above (1) or from below (-1). */ came: number; /** Which way its cuts face. */ face: number;
  sway: { x: number; z: number }; pull: { x: number; z: number }; rustle: number;
}
/** What a press was worth. It is known at once, and the axe then carries it out. slant: how the cut goes, in radians on the screen. */
interface Plan { grade: Grade; hard: number; word: string; slant: number }
interface Blow { tree: Tree; plan: Plan; aim: Aim; target: THREE.Vector3; from: number; turn: number }
interface Drop { item: string; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }
interface Slash { at: THREE.Vector3; turn: number; from: number; size: number; color: number }

const within = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));
const flat = (shape: THREE.BufferGeometry, color: number, order: number, turn: THREE.Quaternion | null = FACING) => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); mesh.renderOrder = order; if (turn) mesh.quaternion.copy(turn); mesh.visible = false; mesh.frustumCulled = false; return mesh; };
const paint = (m: THREE.Mesh, color: number, opacity: number) => { const to = m.material as THREE.MeshBasicMaterial; to.color.set(color); to.opacity = opacity; };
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

export class Woodcutting {
  private readonly trees: Tree[]; private readonly kinds = {} as Record<Wood, Kind>;
  private readonly bits = new Bits(); private readonly sounds = new WoodSounds(); private readonly panel: Panel; private readonly group = new THREE.Group();
  private readonly items = new Map<string, Batch[]>(); private drops: Drop[] = [];
  /** Flat bars that face the camera, for lines and bands. */
  private readonly bars = Array.from({ length: 64 }, () => flat(new THREE.PlaneGeometry(1, 1), 0xffffff, 12)); private barsUsed = 0;
  private readonly cutsShown = Array.from({ length: 4 }, () => [flat(slashShape(0.2), GOLD, 17), flat(slashShape(0.09), 0xffffff, 18)] as const); private slashes: Slash[] = [];
  private readonly wedges: { at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; age: number; wood: Wood; size: number; tall: number }[] = [];
  private readonly flash = [flat(starShape(0.34), GOLD, 16), flat(starShape(0.3), CREAM, 17)]; private flashed = { at: -1e9, size: 1 };
  private readonly wave = flat(new THREE.RingGeometry(0.9, 1, 40), CREAM, 16);
  private readonly dots = [0, 1].map(() => [flat(new THREE.CircleGeometry(0.085, 20), INK, 14), flat(new THREE.CircleGeometry(0.055, 20), CREAM, 15)] as const); private readonly glint = flat(starShape(0.2), 0xffffff, 16);
  private readonly rays = [0, 1].map(() => { const m = flat(rayShape(9), GOLD, 3); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  private readonly pillar = [0, 1].map(() => { const m = flat(pillarShape(), GOLD, 2, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(42))); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  private readonly stars = Array.from({ length: 4 }, () => flat(starShape(0.13), GOLD, 12));
  private shown: { wood: Wood; rarity: Rarity; at: THREE.Vector3; from: number; rained: number } | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  private way: Way = 'eight'; private tool: ToolName = 'stone'; private luck: Luck = 0; private wanted: Rarity | null = null;
  private tree: Tree | null = null; private going: { tree: Tree; stuck: number; was: number } | null = null; private side: 1 | -1 = -1;
  /** Perfect ones in a row. */ private streak = 0; private best = 0;
  private blow: Blow | null = null; private queued: { tree: Tree; plan: Plan } | null = null; private echo: { tree: Tree; at: number; target: THREE.Vector3; hard: number; slant: number } | null = null;
  private last: { aim: Aim; at: number } | null = null; private arm = 0; private turn = 0; private lunge = { x: 0, z: 0 };
  private isDown = false; private touched = -1e9; private still = -1e9; private started = false;
  private readonly keys = new Set<string>(); private now = 0; private drawn = 0; private cleared = false;
  /** The beat, which runs on by itself: a whole number is a beat. */ private q = 0; private ran = 0;
  /** The last beat that was used up, and the last one that was heard. */ private taken = -1; private heard = -1;
  /** Where the finger or mouse has been, beside the middle of the trunk and in tiles, and whether it has come far enough for another cut. */
  private path: { u: number; v: number; at: number }[] = []; private armed = false; private swipes = false;
  private kick = { x: 0, z: 0, at: -1e9 }; private slow = { at: -1e9, takes: 0 }; private picked = { step: 0, at: -1e9 };

  constructor(private readonly game: Game, private readonly view: View, canvas: HTMLCanvasElement, private readonly clear: (x: number, z: number) => void) {
    makeTools();
    const { right, down } = view.axes;
    this.trees = SPOTS.map(([a, b, wood]) => ({ x: GROVE.x + right.x * a + down.x * b, z: GROVE.z + right.z * a + down.z * b, wood, ...this.fresh(-1e9) }));
    for (const wood of Object.keys(WOODS) as Wood[]) { const kind = this.kinds[wood] = new Kind(wood, SPOTS.length); this.group.add(...kind.batches.map(b => b.group), kind.leaves); view.leafy.push(kind.leaves); }
    for (const item of Object.values(WOODS).flatMap(w => [w.log, ...TIERS.map(r => w.finds[r].item)])) { const { solid, glow } = (ITEM_SHAPES as Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }>)[item]!(), made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    this.group.add(this.bits.mesh, ...this.bars, ...this.cutsShown.flat(), ...this.flash, this.wave, ...this.dots.flat(), this.glint, ...this.rays, ...this.pillar, ...this.stars);
    view.things.group.add(this.group); view.paintEarth(); view.prepare(this.group);
    this.panel = new Panel({
      way: way => { this.way = way; this.rest(); for (const t of this.trees ?? []) if (t.state === 'stands') Object.assign(t, { work: 0, goods: 0, tries: 0, logs: 0, from: null, cuts: [] }); this.tellOdds(); },
      tool: tool => { this.tool = tool; this.tellOdds(); }, luck: luck => { this.luck = luck; this.tellOdds(); }, next: r => { this.wanted = r; }, sound: on => { this.sounds.on = on; }, wake: () => this.sounds.wake(),
    });
    this.tellOdds(); this.listen(canvas);
    (globalThis as { woodcutting?: Woodcutting }).woodcutting = this; // for trying it from a script
  }
  static start(view: View) { const { right, down } = view.axes, [a, b] = SPOTS[2]!; return { x: GROVE.x + right.x * (a - 1.02) + down.x * (b + 0.35), z: GROVE.z + right.z * (a - 1.02) + down.z * (b + 0.35) }; }
  private fresh(grown: number) { return { state: 'stands' as State, since: grown, grown, work: 0, from: null, took: 0, goods: 0, tries: 0, cut: 0.6, find: null, logs: 0, dir: 0, lean: 0, speed: 0, landed: null, cuts: [] as Cut[], came: 0, face: 0, sway: { x: 0, z: 0 }, pull: { x: 0, z: 0 }, rustle: 0 }; }
  private rest() { this.isDown = false; this.blow = this.queued = this.echo = this.last = null; this.streak = 0; this.path = []; this.armed = false; this.q = 0.5; this.taken = this.heard = -1; }
  /** The time right now, not that of the last picture, so that a press is judged by when it came. */
  private clock() { return this.now + within(performance.now() - this.drawn, 0, 20); }

  // ---- what you press ----
  private listen(canvas: HTMLCanvasElement) {
    // Before the game's own listeners, which would walk there.
    window.addEventListener('pointerdown', e => {
      this.sounds.wake();
      if (e.target !== canvas || e.button !== 0 || !e.isPrimary) return;
      const hit = this.under(e.clientX, e.clientY), g = this.view.ground(e.clientX, e.clientY), here = this.here(), close = here && Math.hypot(g.x - here.x, g.z - here.z) < 2.3;
      // Someone still swiping while their tree falls doesn't want to walk off.
      if (!hit && !close && this.trees.some(t => (t.state === 'falls' || t.state === 'lies') && Math.hypot(g.x - t.x, g.z - t.z) < 2.3)) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (!hit && !close) { this.going = null; return; } // the ground: walk there
      e.stopImmediatePropagation(); e.preventDefault(); window.focus();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* already up again */ }
      // A swipe may begin on the next tree, so close to this one it stays with it.
      const tree = close ? here : hit ?? here; this.swipes = true; this.path = []; this.armed = false;
      this.down(tree); this.trace(e);
    }, true);
    window.addEventListener('pointermove', e => { if (this.swipes && this.isDown && e.isPrimary) for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this.trace(p); }, true);
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.isPrimary && !this.keys.size) this.up(); }, true);
    window.addEventListener('blur', () => { this.keys.clear(); this.up(); });
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Digit[1-5]$/.test(e.code)) { e.stopImmediatePropagation(); this.panel.choose((Object.keys(WAYS) as Way[])[Number(e.code[5]) - 1]!); return; }
      if (e.code !== 'KeyE' && e.code !== 'Space') return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat || this.keys.size) return;
      this.sounds.wake(); this.keys.add(e.code); this.swipes = false; this.down(this.here() ?? this.nearest());
    }, true);
    window.addEventListener('keyup', e => { if (this.keys.delete(e.code)) this.up(); }, true);
  }
  /** The standing tree whose trunk or treetop is under a point of the screen, the front one first. */
  private under(x: number, y: number): Tree | null {
    const g = this.view.ground(x, y), { right, down } = this.view.axes, deep = Math.sin(THREE.MathUtils.degToRad(40));
    let best: Tree | null = null, front = -Infinity;
    for (const t of this.trees) {
      if (t.state !== 'stands') continue;
      const dx = g.x - t.x, dz = g.z - t.z, a = dx * right.x + dz * right.z, b = -(dx * down.x + dz * down.z) * deep / COS, low = t.x * down.x + t.z * down.z; // b: how high on the tree
      if ((Math.abs(a) < 0.45 && b > -0.35 && b < 2 || Math.abs(a) < 0.85 && b >= 1.8 && b < 3.9) && low > front) { front = low; best = t; }
    }
    return best;
  }
  private near(t: Tree) { const { x, z } = this.game.position; return Math.hypot(x - t.x, z - t.z) < REACH; }
  private here() { return this.tree && this.tree.state === 'stands' && this.near(this.tree) ? this.tree : null; }
  private nearest() { const { x, z } = this.game.position; return this.trees.filter(t => t.state === 'stands').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null; }
  private down(tree: Tree | null) {
    this.touched = this.now; this.started = true;
    if (!tree) return;
    this.isDown = true;
    if (!this.near(tree) || this.awkward(tree)) { this.go(tree); return; }
    if (tree !== this.tree) this.adopt(tree);
    this.going = null;
    if (this.now < tree.grown + 400) return;
    // Without a mouse or finger, a press is the blow.
    if (!this.swipes) this.onBeat(tree, this.clock(), this.other(tree));
  }
  private up() { this.isDown = false; this.path = []; }
  /** Behind the trunk, or right in front of it, where one of the two hides the other. */
  private awkward(t: Tree) { const { x, z } = this.game.position, { right, down } = this.view.axes, side = (x - t.x) * right.x + (z - t.z) * right.z, front = (x - t.x) * down.x + (z - t.z) * down.z; return Math.abs(side) < 0.7 || front < -0.4 || Math.abs(front) > 0.95; }
  private adopt(t: Tree) { this.sideOf(t); this.tree = t; this.tellOdds(); }
  private sideOf(t: Tree) { const { x, z } = this.game.position, { right } = this.view.axes; this.side = (x - t.x) * right.x + (z - t.z) * right.z > 0 ? 1 : -1; }
  private go(t: Tree) { this.still = this.near(t) ? this.now : -1e9; this.adopt(t); this.blow = null; this.going = { tree: t, stuck: 0, was: Infinity }; }
  private standAt(t: Tree) { const { right, down } = this.view.axes; return { x: t.x + right.x * this.side * 1.05 + down.x * 0.36, z: t.z + right.z * this.side * 1.05 + down.z * 0.36 }; }
  /** The step for the walk to a tree, or the one that people asked for by themselves. Trunks stop both. */
  steer(own: Move | null): Move | null {
    const { x, z } = this.game.position;
    if (own && !this.going && this.tree && (this.blow || this.isDown && this.near(this.tree))) return null;
    let move = own;
    if (own) { this.going = null; this.touched = this.still = -1e9; }
    else if (this.going) {
      const to = this.standAt(this.going.tree), dx = to.x - x, dz = to.z - z, far = Math.hypot(dx, dz);
      this.going.stuck = far < this.going.was - 0.02 ? 0 : this.going.stuck + 1; this.going.was = Math.min(far, this.going.was);
      if (far < 0.16 || this.going.stuck > 6 && this.near(this.going.tree)) { this.tree = this.going.tree; this.going = null; this.touched = this.now; return null; }
      if (this.going.stuck > 40) { this.going = null; return null; }
      move = { dx: dx / far, dz: dz / far };
    }
    if (!move) return null;
    for (const t of this.trees) {
      const dx = x - t.x, dz = z - t.z, far = Math.hypot(dx, dz) || 1, into = -(move.dx * dx + move.dz * dz) / far;
      if (t.state === 'gone' || far > SOLID || into <= 0) continue;
      const sx: number = move.dx + dx / far * into, sz: number = move.dz + dz / far * into, left = Math.hypot(sx, sz), way = left > 0.05 ? 1 / left : 0;
      move = way ? { ...move, dx: sx * way, dz: sz * way } : { ...move, dx: -dz / far, dz: dx / far };
    }
    return { ...move, dx: Math.round(move.dx * 1000) / 1000, dz: Math.round(move.dz * 1000) / 1000 };
  }
  get facing(): number | null { return this.here() && !this.going && this.now - this.touched < 5000 ? this.turn : null; }

  // ---- the three ways ----
  /** How much more time and room the tool and the wood leave, together. */
  private eases(t: Tree) { return TOOLS[this.tool].steady * WOODS[t.wood].eases; }
  /** The way of a cut from above (1) or below (-1), on the side where you stand. */
  private slantOf(came: number) { return this.side * came * NOTCH.slant; }
  /** The next blow comes from the other side of the notch than the last one. */
  private other(t: Tree) { return this.slantOf(t.came > 0 ? -1 : 1); }
  /** A blow at this time, judged by the beat next to it. Each beat counts once. */
  private onBeat(t: Tree, at: number, slant: number) {
    const { cuts, big, hard } = SWINGS[this.way], long = this.long, q = this.q + (at - this.now) / long, near = this.beatBy(q), off = (q - near) * long, wide = this.eases(t); if (!cuts(near) || near === this.taken) return;
    this.taken = near; const strong = hard[big(near) ? 1 : 0];
    if (Math.abs(off) <= Math.min(BEAT.gold * wide, long * 0.24)) this.plan(t, { grade: 'perfect', hard: strong, word: big(near) ? 'Big one!' : 'Perfect!', slant });
    else if (Math.abs(off) <= Math.min(BEAT.right * wide, long * 0.4)) this.plan(t, { grade: 'good', hard: strong * 0.6, word: 'Good', slant });
    else this.plan(t, { grade: 'weak', hard: 0.4, word: off < 0 ? 'Too early' : 'Too late', slant });
  }
  /** How long a beat takes now, in milliseconds. */
  private get long() { return SWINGS[this.way].long(this.streak); }
  /** The beat next to a time that cuts. */
  private beatBy(q: number) { const { cuts } = SWINGS[this.way], first = Math.floor(q) - 1; let best = Math.round(q), least = Infinity; for (let b = first; b < first + 4; b++) if (cuts(b) && Math.abs(q - b) < least) { least = Math.abs(q - b); best = b; } return best; }
  /** The axe strikes as soon as the finger passes the middle of the trunk. */
  private passes(t: Tree) {
    const b = this.path.at(-1)!, a = this.path.at(-2); if (Math.abs(b.u) > BEAT.before) this.armed = true;
    if (!a || !this.armed || a.u * b.u > 0 || a.u === b.u) return;
    const k = a.u / (a.u - b.u); if (Math.abs(mix(a.v, b.v, k)) > 0.5 || SWINGS[this.way].oneWay && (b.u - a.u) * this.side > 0) return;
    const from = [...this.path].reverse().find(p => Math.abs(p.u) > BEAT.before) ?? a, at = mix(a.at, b.at, k), slant = within(Math.atan((b.v - from.v) / (b.u - from.u || 0.01)), -0.95, 0.95);
    if (b.at - from.at > 420) return; // resting on the trunk is not a swipe
    this.armed = Math.abs(b.u) > BEAT.before;
    // A level swipe still cuts from above and from below in turn, or no notch would open.
    this.onBeat(t, at, Math.abs(slant) < 0.25 || SWINGS[this.way].oneWay ? this.other(t) : slant);
  }
  /** Follows the finger. */
  private trace(e: { clientX: number; clientY: number }) {
    const t = this.here(); if (!t || this.going || this.now < t.grown + 400) { this.path = []; return; }
    const high = NOTCH.high, middle = this.view.onScreen({ x: t.x, y: high, z: t.z }), aside = this.view.onScreen({ x: t.x + RIGHT.x, y: high + RIGHT.y, z: t.z + RIGHT.z }), tile = Math.hypot(aside.x - middle.x, aside.y - middle.y) || 1;
    this.touched = this.now;
    this.path.push({ u: (e.clientX - middle.x) / tile, v: -(e.clientY - middle.y) / tile, at: this.clock() }); if (this.path.length > 160) this.path.shift();
    this.passes(t);
  }

  // ---- working at a tree ----
  private tellOdds(t: Tree | null = this.tree) { this.panel?.odds(oddsOf(t?.wood ?? 'oak', this.tool, this.luck, t ? this.share(t) : 0)); }
  /** How well a tree was cut, from 0 to 1. */
  private share(t: Tree) { return t.tries ? t.goods / t.tries : 0; }
  /** Which way the notch of a tree faces, and so where it will fall: to the front, a little away from you. */
  private faceOf() { const { right, down } = this.view.axes, k = -this.side * 0.4; return Math.atan2(right.x * k + down.x, right.z * k + down.z); }
  private plan(tree: Tree, plan: Plan) { this.touched = this.now; if (this.blow) this.queued ??= { tree, plan }; else this.strike(tree, plan); }
  private strike(t: Tree, plan: Plan) {
    const { r } = this.kinds[t.wood]; t.from ??= this.now;
    if (!t.work && !t.cuts.length) t.face = this.faceOf();
    const target = new THREE.Vector3(t.x + Math.sin(t.face) * r, NOTCH.high + (plan.slant * this.side < 0 ? -0.05 : 0.05), t.z + Math.cos(t.face) * r);
    this.blow = { tree: t, plan, target, aim: aimAt(this.game.position, target, plan.slant * this.side < 0), from: Math.max(this.now + FEEL.raise * (1 - this.arm), this.last ? this.last.at + FEEL.bites + FEEL.lift * 0.5 : 0), turn: this.turn };
    this.sounds.swing(1);
  }
  private land(blow: Blow) {
    const { tree: t, target, plan } = blow, { grade, hard, word, slant } = plan, dir = Math.atan2(t.x - this.game.position.x, t.z - this.game.position.z), look = LOOKS[t.wood], perfect = grade === 'perfect', tool = TOOLS[this.tool], at = this.view.onScreen({ x: t.x, y: NOTCH.high + 0.75, z: t.z });
    this.blow = null; this.last = { aim: blow.aim, at: this.now }; t.tries++; t.goods += perfect ? 1 : grade === 'good' ? 0.35 : 0;
    if (perfect) this.streak++; else if (grade === 'weak') this.streak = 0;
    this.best = Math.max(this.best, this.streak);
    const strength = clamp(hard / 3), power = POWER[perfect ? Math.min(this.streak - 1, POWER.length - 1) : 0]!;
    this.shove(t, dir, 0.35 + 0.7 * strength); t.rustle = 0.05 + 0.07 * strength; this.jolt(dir, grade === 'weak' ? 0.015 : 0.03 + 0.06 * strength); if (perfect) this.slow = { at: this.now, takes: 70 + 60 * strength };
    this.bits.throw('chip', grade === 'weak' ? 3 : 7 + Math.round(8 * strength), target.x, target.z, dir + Math.PI, 1.1, 2.6 + strength, [look.wood, look.ring, look.bark[0]], NOTCH.high); this.leavesOff(t, grade === 'weak' ? 1 : 3 + Math.round(9 * strength));
    if (grade !== 'weak') {
      const came = slant * this.side < 0 ? -1 : 1; if (t.came && came !== t.came) { this.wedgeOut(t, NOTCH.high, 0.14 + 0.2 * t.work + 0.1 * strength); this.sounds.splits(0.4 + 0.5 * strength); } t.came = came;
    }
    this.cutInto(t, slant);
    this.sounds.chop(strength); if (grade !== 'weak') this.sounds.slash(strength);
    if (perfect) {
      this.sounds.perfect(Math.min(this.streak - 1, 7)); this.spark(target, 0.22 + 0.35 * strength); this.slashAt(target, slant, 0.75 + 0.5 * strength, tool.edge);
      this.bits.throw('petal', 3, target.x, target.z, 0, Math.PI, 2.6, [tool.edge, CREAM], NOTCH.high); if (this.tool === 'amber') this.bits.throw('spore', 10, target.x, target.z, 0, Math.PI, 1.4, [0xff9a3c, 0xffd45f, 0xff6a3c], NOTCH.high, 0.25);
      if (tool.twice) this.echo = { tree: t, at: this.now + this.long / 2, target, hard: hard * power * tool.twice, slant: -slant || 0.3 };
      t.logs++;
    } else if (grade === 'good') { this.sounds.note(Math.min(this.streak, 7)); this.slashAt(target, slant, 0.6, 0xffffff); }
    if (word) this.panel.hit(word, perfect && this.streak > 1 ? `${this.streak} in a row` : '', perfect ? 'perfect' : grade === 'good' ? 'good' : '', at);
    this.works(t, hard * power * tool.bite);
  }
  private works(t: Tree, units: number) { t.work += Math.min(MOST, units / (NEEDS * WOODS[t.wood].tough)); if (t.state === 'stands' && t.work >= 1) this.timber(t); else this.tellOdds(t); }
  /** The second strike of a silver axe, by itself. */
  private again() {
    const e = this.echo!; this.echo = null; if (e.tree.state !== 'stands') return;
    this.slashAt(e.target, e.slant, 0.95, 0xffffff); this.sounds.slash(1, true); this.shove(e.tree, this.turn, 0.4); this.leavesOff(e.tree, 5); this.cutInto(e.tree, e.slant);
    this.bits.throw('petal', 7, e.target.x, e.target.z, 0, Math.PI, 2.8, [0xf39ad0, 0xffffff], e.target.y); this.works(e.tree, e.hard * TOOLS[this.tool].bite);
  }
  private cutInto(t: Tree, slant: number) { t.cuts.push({ y: NOTCH.high + (slant * this.side < 0 ? -1 : 1) * (0.05 + NOTCH.tall * 0.42 * t.work), tall: 0.05, slant: within(Math.tan(slant), -0.9, 0.9) }); if (t.cuts.length > 2) t.cuts.shift(); }
  private wedgeOut(t: Tree, y: number, tall: number) {
    const a = t.face, { r } = this.kinds[t.wood];
    this.wedges.push({ at: new THREE.Vector3(t.x + Math.sin(a) * r, y, t.z + Math.cos(a) * r), speed: new THREE.Vector3(Math.sin(a) * 1.7, 2.4, Math.cos(a) * 1.7), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), axis: new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), age: 0, wood: t.wood, size: r / 0.24, tall });
    this.bits.throw('chip', 6, t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, a, 0.9, 3, [LOOKS[t.wood].wood, LOOKS[t.wood].ring], y);
  }
  private spark(at: THREE.Vector3, size: number) { this.flashed = { at: this.now, size }; for (const f of [...this.flash, this.wave]) f.position.copy(at).addScaledVector(TO_CAMERA, 1.2); }
  private slashAt(at: THREE.Vector3, turn: number, size: number, color: number) { this.slashes.push({ at: at.clone().addScaledVector(TO_CAMERA, 1.3), turn, size, color, from: this.now }); if (this.slashes.length > this.cutsShown.length) this.slashes.shift(); }

  // ---- falling ----
  /** The last blow. For a moment the tree stands as if nothing had happened, and light in the color of what it holds comes out of the cut. Then it falls to the side of the notch. */
  private timber(t: Tree) {
    const find = this.wanted ?? roll(oddsOf(t.wood, this.tool, this.luck, this.share(t))); if (this.wanted) { this.wanted = null; this.panel.nextAgain(); }
    const face = new THREE.Vector3(t.x, NOTCH.high, t.z), color = find ? RARITIES[find].light : 0xffffff;
    Object.assign(t, { state: 'falls', since: this.now, took: this.now - (t.from ?? this.now), dir: t.face, speed: 0.3, find, cut: NOTCH.high, lean: this.bends(t), cuts: [] });
    this.queued = this.echo = null; this.isDown = false; this.path = []; this.still = this.touched = this.now; this.slow = { at: this.now, takes: 260 };
    this.slashAt(face, 0, 1.7, color); this.spark(face, 0.9); this.sounds.slash(1); this.sounds.creaks(); this.tellOdds(t);
    this.panel.hit('Timber!', this.streak > 1 ? `${this.streak} perfect in a row` : '', 'perfect', this.view.onScreen({ x: t.x, y: 2, z: t.z }));
  }
  /** Cut more than half through, a tree begins to lean. */
  private bends(t: Tree) { return 0.07 * smooth(clamp((t.work - 0.5) / 0.5)); }
  private topple(t: Tree, seconds: number) {
    if (t.landed !== null) { t.lean += t.speed * seconds; t.speed -= 9 * seconds * (t.lean < LIES ? -1 : 1); if (t.lean >= LIES && t.speed > 0) { t.lean = LIES; t.speed *= -0.25; } if (this.now > t.landed + 430) this.split(t); return; }
    if (this.now < t.since + FEEL.hangs) return;
    t.speed += (4.6 * Math.sin(t.lean + 0.09)) * seconds; t.lean += t.speed * seconds; t.rustle = 0.05 + 0.03 * t.speed;
    if (Math.random() < seconds * 40) this.bits.throw('leaf', 1, t.x + Math.sin(t.dir) * 2.4 * Math.sin(t.lean), t.z + Math.cos(t.dir) * 2.4 * Math.sin(t.lean), 0, Math.PI, 0.8, LOOKS[t.wood].leaves.slice(0, 4), 0.6 + 2 * Math.cos(t.lean), 0.6);
    if (t.lean < LIES) return;
    t.lean = LIES; t.speed = -0.9; t.landed = this.now; t.state = 'lies';
    const x = t.x + Math.sin(t.dir) * 2.3, z = t.z + Math.cos(t.dir) * 2.3;
    this.sounds.lands(); this.jolt(t.dir, 0.12); this.bits.throw('dust', 18, x, z, 0, Math.PI, 2.6, DUST, 0.12, 0.8); this.bits.throw('leaf', 34, x, z, 0, Math.PI, 3.2, LOOKS[t.wood].leaves.slice(0, 5), 0.6, 0.7);
    this.view.forest?.gust(x, z, 3, (dx, dz, away) => { const k = 11 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
  }
  private shove(t: Tree, dir: number, hard: number) { t.pull.x += Math.sin(dir) * hard; t.pull.z += Math.cos(dir) * hard; }
  private leavesOff(t: Tree, count: number) { this.bits.throw('leaf', count, t.x, t.z, 0, Math.PI, 1.2, LOOKS[t.wood].leaves.slice(0, 4), 2.3, 0.6); }
  /** On the ground, it comes apart into logs. */
  private split(t: Tree) {
    const { wood, find } = t, logs = 3 + Math.min(5, Math.ceil(t.logs / 2)); Object.assign(t, { state: 'gone', since: this.now });
    const spot = (far: number) => ({ x: t.x + Math.sin(t.dir) * far, z: t.z + Math.cos(t.dir) * far }), middle = spot(1.9);
    for (let i = 0; i < logs; i++) { const p = spot(0.6 + i * 2.2 / logs), a = Math.random() * 6.283; this.drops.push({ item: WOODS[wood].log, size: 1, at: new THREE.Vector3(p.x, 0.35, p.z), speed: new THREE.Vector3(Math.sin(a) * 0.6, 2.8 + Math.random(), Math.cos(a) * 0.6), age: 0, waits: 0.75 + this.drops.length * 0.06, landed: false, turn: a }); }
    for (const far of [1, 2.2, 3]) { const p = spot(far); this.bits.throw('leaf', 12, p.x, p.z, 0, Math.PI, 2.2, LOOKS[wood].leaves.slice(0, 5), 0.5, 0.5); }
    this.bits.throw('dust', 10, middle.x, middle.z, 0, Math.PI, 1.8, DUST, 0.15, 0.9); this.sounds.falls();
    this.panel.felled(this.way, `last ${(t.took / 1000).toFixed(1)} s`);
    const what = `${logs} ${WOODS[wood].name}`;
    if (find) this.reveal(wood, find, middle, what); else if (!this.shown) this.panel.tell(what, '', t.logs > 1 ? 'good' : '', this.view.onScreen({ x: middle.x, y: 1.1, z: middle.z }), 1400);
  }
  private reveal(wood: Wood, rarity: Rarity, at: { x: number; z: number }, what: string) {
    const { name } = WOODS[wood].finds[rarity], { light } = RARITIES[rarity], look = REVEAL[rarity];
    this.keep(); this.shown = { wood, rarity, at: new THREE.Vector3(at.x, 0.45, at.z), from: this.now, rained: 0 };
    for (const m of [...this.rays, ...this.pillar]) (m.material as THREE.MeshBasicMaterial).color.set(light);
    this.bits.throw('petal', look.petals, at.x, at.z, 0, Math.PI, 3 + look.rays, [light, CREAM], 0.7, 0.2); this.jolt(0, look.jolt);
    this.panel.tell(name, `${RARITIES[rarity].name}${rarity === 'uncommon' ? ',' : '! And'} ${what}`, rarity, this.view.onScreen({ x: at.x, y: 1.9 + look.size * 0.45, z: at.z }), look.rises + look.stays);
    if (rarity === 'epic') this.sounds.epic(); else if (rarity === 'uncommon') this.sounds.nice(); else { this.sounds.star(); if (rarity === 'superb') this.sounds.nice(); }
  }
  private keep() { if (!this.shown) return; const { rarity } = this.shown; this.shown = null; this.panel.add(rarity); this.panel.dims(null); this.sounds.kept(rarity === 'epic'); }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches && tiles) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- every picture ----
  frame(now: number, elapsed: number) {
    this.q += Math.min(200, now - (this.ran || now)) / this.long; this.ran = now;
    this.now = now; this.drawn = performance.now();
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, me = this.game.me;
    if (!me) return;
    if (!this.cleared) { this.cleared = true; for (const t of this.trees) for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) this.clear(Math.floor(t.x + a), Math.floor(t.z + b)); }
    if (!this.tree && !this.started) { this.tree = this.trees[2]!; this.side = -1; this.tellOdds(); }
    const since = now - this.slow.at, tempo = since < this.slow.takes && !this.calm.matches ? 0.2 : 1, falling = this.trees.some(t => t.state === 'falls' || t.state === 'lies');
    if (this.blow || this.isDown && this.here() && !this.going || falling) this.still = now;
    if (!this.going && !this.isDown && !this.blow && !falling && now - this.still > FEEL.still) { const next = this.nearest(); if (next && next !== this.tree && this.near(next)) this.adopt(next); }
    this.act(); this.pose(me, seconds);
    for (const t of this.trees) this.tend(t, seconds * (t.state === 'stands' ? tempo : 1));
    this.drawTrees(); this.drawWedges(seconds * tempo); this.drawDrops(seconds * tempo, me.shown); this.drawMarks(); this.bits.frame(seconds * tempo);
    const kicked = now - this.kick.at, push = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    this.view.nudge.x = this.kick.x * push; this.view.nudge.z = this.kick.z * push;
    this.camera(me.shown); this.panel.frame(now);
  }
  private camera(me: { x: number; z: number }) {
    const { x, z } = this.going ? this.standAt(this.going.tree) : me, { down } = this.view.axes, at = this.tree ?? GROVE, near = Math.hypot(x - at.x, z - at.z) < 5 ? 0.6 : 0.25, zoom = this.view.zoomed / (innerWidth < innerHeight ? 14 : 16) * 0.72;
    // Nothing moves on the screen while people work and trees fall, except for the jolt of a hit.
    if (this.now - this.still < FEEL.still && this.view.look) { this.view.look = { ...this.view.look, pace: 1e9 }; return; }
    // A little above the feet, since trees are tall.
    this.view.look = { x: x + (at.x - x) * near - down.x * 0.5, z: z + (at.z - z) * near - down.z * 0.5, wide: 6 * zoom, deep: 12 * zoom, pace: 380 };
  }
  private act() {
    const { now } = this, t = this.here();
    if (this.echo && now >= this.echo.at) this.again();
    if (this.blow) { if (now >= this.blow.from + BEAT.fall) this.land(this.blow); }
    if (!t || this.going) return;
    if (!this.blow && this.queued) { const { tree, plan } = this.queued; this.queued = null; if (tree === t) this.strike(t, plan); }
    // The next beat is told to the sounds a little early, so that they play it at exactly the right time.
    const beat = Math.ceil(this.q), left = (beat - this.q) * this.long;
    if (left < 70 && beat !== this.heard && this.touched > 0 && now - this.touched < 4000) { this.heard = beat; this.sounds.beat(left / 1000, this.long / 1000, beat, this.streak, SWINGS[this.way].big(beat)); }
  }
  private pose(me: NonNullable<Game['me']>, seconds: number) {
    const { now, blow, last } = this, t = this.here();
    me.holds = TOOLS[this.tool].axe; me.drawn = 1; me.flash = 0;
    if (t && !blow && !this.going) { const to = Math.atan2(t.x - me.shown.x, t.z - me.shown.z); if (!last || now > last.at + FEEL.bites) this.turn += wrap(to - this.turn) * (1 - Math.exp(-seconds * 12)); } else if (!blow) this.turn = me.shown.facing;
    const wants = blow || t && !this.going && now - this.touched < 5000 && this.touched > 0;
    this.arm = clamp(this.arm + (wants ? blow ? 1000 / FEEL.raise : 5 : -2.8) * seconds);
    const lifts = last ? clamp((now - last.at - FEEL.bites) / FEEL.lift) : 1; let lean = 0;
    if (blow && now >= blow.from) { const q = clamp((now - blow.from) / BEAT.fall); lean = q; this.arm = 1; this.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(q); me.pose = swinging(q, blow.aim, this.turn); this.lunge = blow.aim.lunge; }
    else if (last && now < last.at + FEEL.bites) { me.pose = biting(last.aim, (now - last.at) / FEEL.bites); this.turn = last.aim.turn; lean = 1; this.arm = 1; }
    else if (last && lifts < 1 && !me.walking) { me.pose = ready(this.arm, this.turn, now, last.aim, lifts); lean = 1 - smooth(lifts); }
    else { me.pose = this.arm > 0.01 ? ready(this.arm, this.turn, now, null, 1) : null; if (me.walking) this.last = null; }
    me.shown.x += this.lunge.x * lean; me.shown.z += this.lunge.z * lean;
  }
  /** What a tree does by itself: sways, falls, and comes back. */
  private tend(t: Tree, seconds: number) {
    const { now } = this;
    for (let left = seconds; left > 1e-6; left -= 0.008) for (const k of ['x', 'z'] as const) { const step = Math.min(left, 0.008); t.pull[k] -= (t.sway[k] * 230 + t.pull[k] * 7) * step; t.sway[k] += t.pull[k] * step; }
    t.rustle *= Math.exp(-seconds * 4);
    if (t.state === 'falls' || t.state === 'lies') this.topple(t, seconds);
    // Never under anyone's feet.
    if (t.state === 'gone' && now > t.since + FEEL.grows && Math.hypot(this.game.position.x - t.x, this.game.position.z - t.z) > 0.7) { Object.assign(t, this.fresh(now)); this.bits.throw('leaf', 8, t.x, t.z, 0, Math.PI, 1.6, LOOKS[t.wood].leaves.slice(0, 4), 0.8, 0.4); if (this.near(t)) this.sounds.grows(); }
  }
  private drawTrees() {
    const { now } = this, tip = new THREE.Vector3(), turn = new THREE.Quaternion(), more = new THREE.Quaternion(), M = () => new THREE.Matrix4();
    for (const wood of Object.keys(WOODS) as Wood[]) {
      const kind = this.kinds[wood], feet: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [], stumps: THREE.Matrix4[] = [], ends: THREE.Matrix4[] = [], hearts: THREE.Matrix4[] = [], gashes: THREE.Matrix4[] = [], slits: THREE.Matrix4[] = [];
      let count = 0;
      for (const t of this.trees) {
        if (t.wood !== wood) continue;
        const up = clamp((now - t.grown) / 620), size = up < 1 ? Math.max(0.02, out3(up) + 0.1 * Math.sin(up * Math.PI)) : 1, base = M().makeTranslation(t.x, 0, t.z), parted = t.state === 'falls' || t.state === 'lies';
        // The stump sinks away once the wood is gone.
        const sinks = t.state === 'gone' ? 1 - clamp((now - t.since - FEEL.grows + 700) / 600) : 1;
        if (sinks <= 0) continue;
        feet.push(base.clone().scale(tip.set(size, size * sinks, size)));
        // A slanted cut is pushed up on one side and down on the other, so it stays on the bark.
        const gash = (c: Cut, where: THREE.Matrix4) => { for (const [list, tall] of [[gashes, c.tall], [slits, c.tall + 0.03]] as const) list.push(where.clone().multiply(M().makeTranslation(0, c.y, 0)).multiply(M().makeRotationY(t.face)).multiply(M().set(1, 0, 0, 0, c.slant, tall, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))); };
        if (parted || t.state === 'gone') { trunks.push(base.clone().scale(tip.set(1, t.cut * sinks, 1))); stumps.push(base.clone().multiply(M().makeTranslation(0, t.cut * sinks, 0))); }
        if (t.state === 'gone') continue;
        // The upper part first slides along the cut, then turns around it. Near the ground it leaves the stump.
        const slides = smooth(clamp((t.lean - 0.75) / 0.6)), off = 0.5 * slides + (parted ? 0.11 * smooth(clamp((now - t.since) / FEEL.hangs)) : 0);
        turn.setFromAxisAngle(tip.set(Math.cos(parted ? t.dir : t.face), 0, -Math.sin(parted ? t.dir : t.face)), parted ? t.lean : this.bends(t)); more.setFromEuler(new THREE.Euler(t.sway.z, 0, -t.sway.x)); turn.multiply(more);
        const cut = parted ? t.cut : 0, whole = M().compose(new THREE.Vector3(t.x + Math.sin(t.dir) * off, cut - slides * (cut - kind.r), t.z + Math.cos(t.dir) * off), turn, new THREE.Vector3(size, size, size)).multiply(M().makeTranslation(0, -cut, 0));
        trunks.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)).scale(tip.set(1, TOP - cut, 1)));
        if (parted) ends.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)));
        hearts.push(whole);
        const leafy = whole.clone(); leafy.elements[3] = t.rustle; kind.leaves.setMatrixAt(count++, leafy);
        if (parted) continue;
        if (t.work > 0) gash({ y: NOTCH.high, tall: 0.09 + NOTCH.tall * Math.min(1, t.work), slant: 0 }, whole);
        for (const c of t.cuts) gash(c, whole);
      }
      kind.foot.place(feet); kind.trunk.place(trunks); kind.stumpEnd.place(stumps); kind.trunkEnd.place(ends); kind.heart.place(hearts); kind.gash.place(gashes); kind.slit.place(slits);
      kind.leaves.count = count; kind.leaves.instanceMatrix.needsUpdate = true;
    }
  }
  /** The wedges that split out. */
  private drawWedges(seconds: number) {
    const more = new THREE.Quaternion(), places = { birch: [], oak: [], redwood: [] } as Record<Wood, THREE.Matrix4[]>;
    for (const w of [...this.wedges]) {
      w.age += seconds; if (w.age > 1.3) { this.wedges.splice(this.wedges.indexOf(w), 1); continue; }
      w.speed.y -= 11 * seconds; w.at.addScaledVector(w.speed, seconds); w.turn.premultiply(more.setFromAxisAngle(w.axis, seconds * 7 * (w.at.y > 0.1 ? 1 : 0)));
      if (w.at.y < 0.08) { w.at.y = 0.08; w.speed.set(w.speed.x * 0.5, w.speed.y < -1 ? -w.speed.y * 0.35 : 0, w.speed.z * 0.5); }
      const k = clamp((1.3 - w.age) / 0.25); places[w.wood].push(new THREE.Matrix4().compose(w.at, w.turn, new THREE.Vector3(0.42 * w.size * k + 0.001, Math.max(0.35, w.tall / 0.3) * k * 0.6 + 0.001, 0.8 * k + 0.001)));
    }
    for (const wood of Object.keys(places) as Wood[]) this.kinds[wood].wedge.place(places[wood]);
  }
  private drawDrops(seconds: number, me: { x: number; z: number }) {
    const places = new Map<string, THREE.Matrix4[]>([...this.items.keys()].map(k => [k, []])), to = new THREE.Vector3(me.x, 0.6, me.z), away = new THREE.Vector3(), turn = new THREE.Quaternion();
    for (const d of [...this.drops]) {
      d.age += seconds; let size = d.size;
      if (d.age > d.waits) {
        const q = d.age - d.waits, far = away.subVectors(to, d.at).length(), step = (1.5 + q * 26) * seconds; size *= clamp(0.45 + far * 0.6);
        if (far < step + 0.12) { this.drops.splice(this.drops.indexOf(d), 1); this.picked = { step: this.now - this.picked.at < 400 ? this.picked.step + 1 : 0, at: this.now }; this.sounds.pick(this.picked.step, false); this.panel.add(Object.entries(WOODS).find(([, w]) => w.log === d.item)![0]); continue; }
        d.at.addScaledVector(away, step / far); d.at.y += seconds * 1.2 * clamp(1 - q * 4);
      } else { d.speed.y -= 12 * seconds; d.at.addScaledVector(d.speed, seconds); if (d.at.y < 0.02) { d.at.y = 0.02; d.speed.set(d.speed.x * 0.4, d.speed.y < -1.6 ? -d.speed.y * 0.34 : 0, d.speed.z * 0.4); d.landed = true; } }
      turn.setFromEuler(new THREE.Euler(d.landed ? 0 : d.age * 6, d.turn + (d.landed ? 0 : d.age * 4), 0, 'YXZ')); places.get(d.item)!.push(new THREE.Matrix4().compose(d.at, turn, new THREE.Vector3().setScalar(size)));
    }
    this.drawShown(places, to);
    for (const [item, all] of places) for (const batch of this.items.get(item)!) batch.place(all);
  }
  /** The find in the air, with its light. From very rare on, a pillar of it, and for the rarest golden leaves rain over everything. */
  private drawShown(places: Map<string, THREE.Matrix4[]>, to: THREE.Vector3) {
    const { shown, now } = this; for (const m of [...this.rays, ...this.stars, ...this.pillar]) m.visible = !!shown;
    if (!shown) { this.leak(); return; }
    const { rarity, wood, from } = shown, { rises, stays, size: big, rays } = REVEAL[rarity], tall = rarity === 'superb' || rarity === 'epic', age = now - from, up = out3(clamp(age / rises)), leaves = clamp((age - rises - stays) / 380);
    if (leaves >= 1) { this.keep(); return; }
    const at = shown.at.clone(), { light } = RARITIES[rarity]; at.y = 0.45 + 0.75 * up + 0.05 * Math.sin(now / 420) * up; at.lerp(to, leaves * leaves);
    const size = big * (0.4 + 0.6 * up) * (1 + 0.35 * Math.sin(Math.PI * clamp(age / rises))) * (1 - 0.7 * leaves * leaves);
    places.get(WOODS[wood].finds[rarity].item)!.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.733 + 0.35 * Math.sin(now / 700) + (1 - up) * Math.PI * 4, 0, 'YXZ')), new THREE.Vector3().setScalar(size)));
    this.rays.forEach((m, i) => { m.position.copy(at); m.position.y += 0.28 * size; m.position.addScaledVector(TO_CAMERA, -0.55); m.quaternion.copy(upright(now / (tall ? 2600 : 3400) * (i ? -1 : 1))); m.scale.setScalar((rays - 0.3 * i) * (up + 0.12 * Math.sin(now / 260 + i * 2)) * (1 - leaves) + 0.001); (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - leaves); });
    this.pillar.forEach((m, i) => { m.visible = tall; m.position.set(shown.at.x, 0, shown.at.z).addScaledVector(TO_CAMERA, -0.8); m.position.y = 0; m.scale.set((i ? 0.7 : rarity === 'epic' ? 2.4 : 1.6) * (1 + 0.07 * Math.sin(now / 180 + i)), 7 * up + 0.01, 1); (m.material as THREE.MeshBasicMaterial).opacity = (i ? 0.85 : 0.5) * (1 - leaves); });
    this.stars.forEach((s, i) => { const a = now / 620 + i * 1.57, q = (now / 700 + i * 0.27) % 1; paint(s, light, 1); s.position.copy(at); s.position.x += Math.sin(a) * 0.5; s.position.z += Math.cos(a) * 0.5; s.position.y += 0.3 * size + 0.2 * Math.sin(a * 1.7); s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.2 * Math.sin(Math.PI * q) * (1 - leaves) + 0.001); });
    if (rarity === 'epic' && !leaves && !this.calm.matches) for (; shown.rained < age / 28; shown.rained++) this.bits.throw('leaf', 1, at.x, at.z, 0, Math.PI, 0.7, [GOLD, 0xffe9a0, 0xf2b63d], 3.4, 3.4);
    this.panel.dims(tall && !leaves ? this.view.onScreen({ x: at.x, y: at.y + 0.4, z: at.z }) : null);
  }
  /** Before a tree falls, light in the color of what it holds comes out of the cut. */
  private leak() {
    const t = this.trees.find(o => o.state === 'falls' && o.find); if (!t) return;
    const age = this.now - t.since, k = clamp(age / 200) * clamp((FEEL.hangs + 500 - age) / 300), light = RARITIES[t.find!].light; if (k <= 0) return;
    this.rays.forEach((m, i) => { m.visible = true; paint(m, light, 0.85 * k); m.position.set(t.x, t.cut, t.z).addScaledVector(TO_CAMERA, 0.6); m.quaternion.copy(upright(this.now / 900 * (i ? -1 : 1))); m.scale.setScalar(REVEAL[t.find!].rays * (0.75 - 0.2 * i) * k + 0.001); });
  }

  // ---- what shows you when ----
  /** A place beside the middle of a trunk, right and up on the screen, in front of everything. */
  private beside(t: Tree, y: number, u: number, v: number) { return new THREE.Vector3(t.x, y, t.z).addScaledVector(TO_CAMERA, 1.4).addScaledVector(RIGHT, u).addScaledVector(HIGHER, v); }
  private bar(at: THREE.Vector3, wide: number, tall: number, color: number, opacity = 1, order = 12, spin = 0) { const m = this.bars[this.barsUsed++]; if (!m) return; m.visible = true; m.position.copy(at); m.scale.set(Math.max(0.001, wide), Math.max(0.001, tall), 1); if (spin) m.quaternion.copy(upright(spin)); else m.quaternion.copy(FACING); m.renderOrder = order; paint(m, color, opacity); }
  private drawMarks() {
    const { now } = this; this.barsUsed = 0; for (const m of [...this.bars, ...this.dots.flat(), this.glint]) m.visible = false;
    const t = this.here();
    if (t && !this.going && now > t.grown + 500) { this.drawSwing(t); this.drawTrace(t); }
    const q = (now - this.flashed.at) / 260;
    this.flash.forEach((f, i) => { f.visible = q < 1; f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
    const w = (now - this.flashed.at) / 380; this.wave.visible = w < 1; this.wave.scale.setScalar(this.flashed.size * (0.4 + 1.3 * out3(clamp(w)))); paint(this.wave, CREAM, 0.8 * (1 - clamp(w)));
    this.cutsShown.forEach((pair, i) => { const s = this.slashes[i], p = s ? (now - s.from) / 300 : 1; pair.forEach((m, k) => { m.visible = !!s && p < 1; if (!s || p >= 1) return; const goes = out3(clamp(p / 0.35)), fades = 1 - clamp((p - 0.35) / 0.65); m.position.copy(s.at); m.quaternion.copy(upright(s.turn)); m.scale.set(s.size * (0.25 + 0.75 * goes), s.size * (0.25 + 0.75 * fades), 1); paint(m, k ? 0xffffff : s.color, Math.min(1, fades * 1.6)); }); });
  }
  /** The track of the light, gold where it cuts, and the light itself with its tail. */
  private drawSwing(t: Tree) {
    const { q, long } = this, { at: where, track: [from, to, parts], big } = SWINGS[this.way], next = this.beatBy(q + 0.12), off = Math.abs(q - this.beatBy(q)) * long, near = off <= Math.min(BEAT.gold * this.eases(t), long * 0.24), place = (k: number) => where(k, this.side), spot = (u: number, v: number) => this.beside(t, NOTCH.high, u, v);
    const piece = (a: number, b: number, share: number, thick: number, color: number, opacity: number, order: number) => { const p = place(a), e = place(b), far = Math.hypot(e.u - p.u, e.v - p.v); this.bar(spot((p.u + e.u) / 2, (p.v + e.v) / 2), far * share + (share === 1 ? 0.02 : 0), thick, color, opacity, order, Math.atan2(e.v - p.v, e.u - p.u) || 1e-6); };
    for (let i = 0; i < parts; i++) { const a = mix(from, to, i / parts), b = mix(from, to, (i + 1) / parts), p = place((a + b) / 2), cuts = Math.abs(p.u) < 0.26 && Math.abs(p.v) < 0.3; piece(a, b, 0.62, cuts ? 0.065 : 0.05, cuts ? near ? 0xffffff : GOLD : CREAM, cuts ? 0.95 : 0.7, 11); }
    for (let i = 5; i > 0; i--) { const step = 16 / long; piece(q - i * step, q - (i - 1) * step, 1, 0.15 - 0.022 * i, GOLD, 0.7 - 0.1 * i, 12); }
    const { u, v } = place(q), at = spot(u, v), strong = big(next); this.dots[0]!.forEach((m, k) => { m.visible = true; m.position.copy(at); m.scale.setScalar(strong ? 1.7 : 1.25); paint(m, k ? strong ? GOLD : 0xffffff : INK, 1); });
    this.glint.visible = near; this.glint.position.copy(at); this.glint.scale.setScalar(strong ? 0.32 : 0.22);
  }
  /** The trace of the finger. */
  private drawTrace(t: Tree) {
    const { now } = this, y = NOTCH.high, trace = this.path.filter(p => now - p.at < 170).slice(-22), edge = TOOLS[this.tool].edge;
    for (let i = 1; i < trace.length; i++) { const a = trace[i - 1]!, b = trace[i]!, far = Math.hypot(b.u - a.u, b.v - a.v); if (far < 0.004) continue; this.bar(this.beside(t, y, (a.u + b.u) / 2, (a.v + b.v) / 2), far + 0.03, 0.13 * (i / trace.length), i > trace.length * 0.6 ? 0xffffff : edge, 0.95, 16, Math.atan2(b.v - a.v, b.u - a.u) || 1e-6); }
  }
}
