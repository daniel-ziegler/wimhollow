// A page for trying to cut wood: SHOW=woodcutting with WORLD=forest. Three ways to do it, side by side.
// Domino: chop a tree through, then choose the moment and with it the way it falls, onto the next tree. Wedges: two cuts split out the wood between them. Saw: back and forth, turning around at the ends.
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
import { onBlade } from '../view/people';
import type { View } from '../view/view';
import { Panel, type Way } from './panel';
import { WoodSounds } from './sounds';
import { aimAt, biting, ready, SAW, sawing, swinging, type Aim } from './swing';
import { makeTools, oddsOf, roll, TOOLS, WOODS, type Luck, type Rarity, type ToolName, type Wood } from './tools';
import { Kind, LOOKS, TOP } from './trees';

/** The middle of the grove, in a clearing of the forest, and where you begin. */
const GROVE = { x: 117.6, z: 59.2 };
/** Where the trees are from there, to the right and down on the screen, in tiles. They stand in a zigzag, so that no treetop hides the next trunk and each is close enough to fall on. */
const SPOTS: readonly (readonly [number, number, Wood])[] = [[-4.6, 0.3, 'oak'], [-2.75, -1.25, 'birch'], [-0.95, 0.35, 'oak'], [0.95, -1.2, 'oak'], [2.75, 0.3, 'birch'], [4.6, -1.25, 'redwood']];
/** Every time in milliseconds. */
const FEEL = { raise: 170, fall: 85, bites: 110, lift: 190, /** Until the trees come back. */ grows: 3200, still: 1500 } as const;
/** In the way with falling trees. swing: how far the arrow goes to each side, in radians, and how long it takes to come back. gold and right: how far off its middle still counts. */
const DOMINO = { swing: 1.5, takes: 3900, gold: 0.13, right: 0.33, /** How far a tree reaches. */ reach: 3.05, /** The arrow comes this long after the last blow, and a press counts from then on. */ after: 380, waits: 9500, /** How far a tree leans when it hits the next. */ meets: 0.5, /** What a hit beside the gold does to a tree. */ cracks: 0.5 };
/** Two cuts. low and high: where the mark goes, in tiles above the ground. */
const WEDGE = { low: 0.32, high: 1.34, takes: 2600, least: 0.07, gold: 0.075, /** Wedges of the full width that an oak takes. */ needs: 4.2 };
/** The saw. takes: how long a stroke takes at first, right and gold: how much of a stroke before its end is the time to turn. */
const SAWS = { takes: 760, right: 0.24, gold: 0.1, quicker: 0.88, least: 400, needs: 12, high: 0.62 };
/** How much stronger each good one in a row makes the next. */
const POWER = [1, 1.25, 1.5, 1.8, 2.1];
const REVEAL: Record<Rarity, { rises: number; stays: number }> = { rare: { rises: 420, stays: 1500 }, epic: { rises: 700, stays: 3000 } };
const INK = 0x2b2440, GOLD = 0xffd45f, CREAM = 0xfff3c0, PALE = 0xe9dcff, DUST = [0xe6d9ba], UP = new THREE.Vector3(0, 1, 0), REACH = 1.6, SOLID = 0.82, LIES = 1.38;
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ')), COS = Math.cos(THREE.MathUtils.degToRad(40));

const within = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));
type State = 'stands' | 'aims' | 'leans' | 'falls' | 'lies' | 'gone';
interface Tree {
  x: number; z: number; wood: Wood; state: State; since: number; grown: number;
  /** How much of the work is done, from 0 to 1. */ work: number; from: number | null;
  /** Good pieces of work on it and all of them, for the odds. */ goods: number; tries: number;
  /** Where the trunk parts. */ cut: number;
  /** Which way it falls, how far it has gone and how fast. */ dir: number; lean: number; speed: number; landed: number | null;
  /** What it will hit. */ hits: { tree: Tree; perfect: boolean } | null; /** Leaning on this one. */ on: Tree | null; /** How many fell before it in the same row. */ chain: number;
  /** Open cuts, and the holes that wedges left. */ cuts: number[]; holes: { y: number; tall: number }[]; /** Which way its cuts face. */ face: number;
  sway: { x: number; z: number }; pull: { x: number; z: number }; rustle: number;
}
interface Blow { tree: Tree; aim: Aim; target: THREE.Vector3; y: number; from: number; turn: number }
interface Drop { item: string; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }

const flat = (shape: THREE.BufferGeometry, color: number, order: number, turn: THREE.Quaternion | null = FACING) => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); mesh.renderOrder = order; if (turn) mesh.quaternion.copy(turn); mesh.visible = false; mesh.frustumCulled = false; return mesh; };
const paint = (m: THREE.Mesh, color: number, opacity: number) => { const to = m.material as THREE.MeshBasicMaterial; to.color.set(color); to.opacity = opacity; };
function starShape(thin: number) { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? thin : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ShapeGeometry(s); }
function rayShape(count: number) {
  const at: number[] = [], light: number[] = []; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2, w = Math.PI / count * (i % 2 ? 0.34 : 0.52); at.push(0, 0, 0, Math.sin(a + w), Math.cos(a + w), 0, Math.sin(a - w), Math.cos(a - w), 0); light.push(1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(light, 4));
}
/** An arrow on the ground, from 0,0 along z, one tile long. */
function arrowShape(grow: number) { const s = new THREE.Shape(), w = 0.055 + grow, h = 0.17 + grow * 1.6; s.moveTo(-w, 0.12 - grow); s.lineTo(-w, 0.78); s.lineTo(-h, 0.78 - grow * 0.6); s.lineTo(0, 1.02 + grow * 1.6); s.lineTo(h, 0.78 - grow * 0.6); s.lineTo(w, 0.78); s.lineTo(w, 0.12 - grow); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); }
/** A piece of a ring on the ground around +z, `half` radians to each side. */
const wedgeShape = (inner: number, outer: number, half: number) => new THREE.RingGeometry(inner, outer, 14, 1, Math.PI / 2 - half, half * 2).rotateX(Math.PI / 2);

export class Woodcutting {
  private readonly trees: Tree[]; private readonly kinds = {} as Record<Wood, Kind>;
  private readonly bits = new Bits(); private readonly sounds = new WoodSounds(); private readonly panel: Panel; private readonly group = new THREE.Group();
  private readonly items = new Map<string, Batch[]>(); private drops: Drop[] = [];
  /** For the arrow: its dark edge and itself. For each tree it can reach: the band and the gold in it. */
  private readonly arrow = [flat(arrowShape(0.045), INK, 9, null), flat(arrowShape(0), 0xffffff, 10, null)];
  private readonly lanes = SPOTS.map(() => [flat(new THREE.BufferGeometry(), INK, 6, null), flat(new THREE.BufferGeometry(), PALE, 7, null), flat(new THREE.BufferGeometry(), GOLD, 8, null)] as const);
  /** A star over a tree that the arrow points at. */ private readonly over = [flat(starShape(0.2), INK, 14), flat(starShape(0.15), GOLD, 15)];
  /** Flat bars that face the camera, for the bands on a trunk, the mark and the track of the saw. */
  private readonly bars = Array.from({ length: 16 }, () => flat(new THREE.PlaneGeometry(1, 1), 0xffffff, 12)); private barsUsed = 0;
  private readonly tips = [flat(new THREE.CircleGeometry(0.105, 3), INK, 13), flat(new THREE.CircleGeometry(0.07, 3), 0xffffff, 14), flat(new THREE.CircleGeometry(0.105, 3), INK, 13), flat(new THREE.CircleGeometry(0.07, 3), 0xffffff, 14)];
  private readonly dot = [flat(new THREE.CircleGeometry(0.115, 24), INK, 14), flat(new THREE.CircleGeometry(0.08, 24), 0xffffff, 15)];
  private readonly flash = [flat(starShape(0.34), GOLD, 16), flat(starShape(0.3), CREAM, 17)]; private flashed = { at: -1e9, size: 1 };
  private readonly rays = [0, 1].map(() => { const m = flat(rayShape(9), GOLD, 3); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  private readonly stars = Array.from({ length: 4 }, () => flat(starShape(0.13), GOLD, 12));
  private readonly wedges: { at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; age: number; wood: Wood; size: number; tall: number }[] = [];
  private shown: { wood: Wood; rarity: Rarity; at: THREE.Vector3; from: number } | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  private way: Way = 'domino'; private tool: ToolName = 'stone'; private luck: Luck = 0; private wanted: Rarity | null = null;
  private tree: Tree | null = null; private going: { tree: Tree; stuck: number; was: number } | null = null; private side: 1 | -1 = -1;
  /** Good ones in a row. */ private streak = 0; private best = 0;
  private blow: Blow | null = null; private last: { aim: Aim; at: number } | null = null; private arm = 0; private turn = 0; private lunge = { x: 0, z: 0 };
  private isDown = false; private want = false; private touched = -1e9; private still = -1e9; private started = false;
  private readonly keys = new Set<string>(); private now = 0; private cleared = false;
  /** Where the mark is on its way up and down. It stands still during a blow. */ private phase = 0; private mark = 0.7;
  /** The saw. at: from -1 to 1. to: which way it goes. from: where the stroke began. */
  private stroke = { at: -1, to: 0 as -1 | 0 | 1, from: -1, speed: 0, streak: 0, jammed: true };
  private kick = { x: 0, z: 0, at: -1e9 }; private slow = -1e9; private picked = { step: 0, at: -1e9 };

  constructor(private readonly game: Game, private readonly view: View, canvas: HTMLCanvasElement, private readonly clear: (x: number, z: number) => void) {
    makeTools();
    const { right, down } = view.axes;
    this.trees = SPOTS.map(([a, b, wood]) => ({ x: GROVE.x + right.x * a + down.x * b, z: GROVE.z + right.z * a + down.z * b, wood, ...this.fresh(-1e9) }));
    for (const wood of Object.keys(WOODS) as Wood[]) { const kind = this.kinds[wood] = new Kind(wood, SPOTS.length); this.group.add(...kind.batches.map(b => b.group), kind.leaves); view.leafy.push(kind.leaves); }
    for (const item of Object.values(WOODS).flatMap(w => [w.log, w.rare.item, w.epic.item])) { const { solid, glow } = (ITEM_SHAPES as Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }>)[item]!(), made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    this.group.add(this.bits.mesh, ...this.arrow, ...this.lanes.flat(), ...this.over, ...this.bars, ...this.tips, ...this.dot, ...this.flash, ...this.rays, ...this.stars);
    view.things.group.add(this.group); view.paintEarth(); view.prepare(this.group);
    this.panel = new Panel({
      way: way => { this.way = way; this.rest(); for (const t of this.trees ?? []) if (t.state === 'stands') Object.assign(t, { work: 0, goods: 0, tries: 0, from: null, cuts: [], holes: [] }); },
      tool: tool => { this.tool = tool; this.tellOdds(); }, luck: luck => { this.luck = luck; this.tellOdds(); }, next: r => { this.wanted = r; }, sound: on => { this.sounds.on = on; }, wake: () => this.sounds.wake(),
    });
    this.tellOdds(); this.listen(canvas);
    (globalThis as { woodcutting?: Woodcutting }).woodcutting = this; // for trying it from a script
  }
  static start(view: View) { const { right, down } = view.axes, [a, b] = SPOTS[2]!; return { x: GROVE.x + right.x * (a - 1.02) + down.x * (b + 0.35), z: GROVE.z + right.z * (a - 1.02) + down.z * (b + 0.35) }; }
  private fresh(grown: number) { return { state: 'stands' as State, since: grown, grown, work: 0, from: null, goods: 0, tries: 0, cut: SAWS.high, dir: 0, lean: 0, speed: 0, landed: null, hits: null, on: null, chain: 0, cuts: [] as number[], holes: [] as { y: number; tall: number }[], face: 0, sway: { x: 0, z: 0 }, pull: { x: 0, z: 0 }, rustle: 0 }; }
  private rest() { this.isDown = this.want = false; this.blow = this.last = null; this.streak = 0; this.stroke = { at: -1, to: 0, from: -1, speed: 0, streak: 0, jammed: true }; this.sounds?.saw(0, true); }

  // ---- what you press ----
  private listen(canvas: HTMLCanvasElement) {
    // Before the game's own listeners, which would walk there.
    window.addEventListener('pointerdown', e => {
      this.sounds.wake();
      if (e.target !== canvas || e.button !== 0 || !e.isPrimary) return;
      const hit = this.under(e.clientX, e.clientY), g = this.view.ground(e.clientX, e.clientY), here = this.here(), close = here && Math.hypot(g.x - here.x, g.z - here.z) < 2.1;
      const aims = this.aiming();
      if (!aims && !hit && !close) { this.going = null; return; } // the ground: walk there
      e.stopImmediatePropagation(); e.preventDefault(); window.focus();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* already up again */ }
      // Beside a tree, a press on another one goes there, unless a tree is about to fall.
      this.down(aims ? null : hit ?? here);
    }, true);
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.isPrimary && !this.keys.size) this.isDown = false; }, true);
    window.addEventListener('blur', () => { this.keys.clear(); this.isDown = false; });
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Digit[123]$/.test(e.code)) { e.stopImmediatePropagation(); this.panel.choose((['domino', 'wedge', 'saw'] as const)[Number(e.code[5]) - 1]!); return; }
      if (e.code !== 'KeyE' && e.code !== 'Space') return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat || this.keys.size) return;
      this.sounds.wake(); this.keys.add(e.code); this.down(this.aiming() ? null : this.here() ?? this.nearest());
    }, true);
    window.addEventListener('keyup', e => { if (this.keys.delete(e.code)) this.isDown = false; }, true);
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
  private aiming() { return this.trees.find(t => t.state === 'aims') ?? null; }
  private down(tree: Tree | null) {
    this.touched = this.now; this.started = true;
    const aims = this.aiming();
    if (aims) { if (this.now > aims.since + DOMINO.after) this.release(aims); return; }
    if (!tree) return;
    this.isDown = true;
    if (!this.near(tree) || this.awkward(tree)) { this.go(tree); return; }
    if (tree !== this.tree) this.adopt(tree);
    this.going = null; this.want = true;
  }
  /** Behind the trunk, or right in front of it, where one of the two hides the other. */
  private awkward(t: Tree) { const { x, z } = this.game.position, { right, down } = this.view.axes, side = (x - t.x) * right.x + (z - t.z) * right.z, front = (x - t.x) * down.x + (z - t.z) * down.z; return Math.abs(side) < 0.7 || front < -0.4 || Math.abs(front) > 0.95; }
  private adopt(t: Tree) { this.sideOf(t); this.tree = t; this.tellOdds(); }
  private sideOf(t: Tree) { const { x, z } = this.game.position, { right } = this.view.axes; this.side = (x - t.x) * right.x + (z - t.z) * right.z > 0 ? 1 : -1; }
  private go(t: Tree) { this.still = this.near(t) ? this.now : -1e9; this.adopt(t); this.blow = null; this.want = false; this.going = { tree: t, stuck: 0, was: Infinity }; }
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
      if (far < 0.16 || this.going.stuck > 6 && this.near(this.going.tree)) { this.tree = this.going.tree; this.going = null; this.touched = this.now; if (this.isDown) this.want = this.way !== 'wedge'; return null; }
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
  get facing(): number | null { return (this.here() || this.aiming()) && !this.going && this.now - this.touched < 5000 ? this.turn : null; }

  // ---- working at a tree ----
  /** How much more time the tool and the wood leave, together. */
  private eases(t: Tree) { return TOOLS[this.tool].steady * WOODS[t.wood].eases; }
  private tellOdds(t: Tree | null = this.tree) { this.panel.odds(oddsOf(t?.wood ?? 'oak', this.tool, this.luck, t ? this.share(t) : 0)); }
  /** How well a tree was cut, from 0 to 1. For falling trees it is how many fell before it. */
  private share(t: Tree) { return this.way === 'domino' ? Math.min(1, t.chain / 3) : t.tries ? t.goods / t.tries : 0; }
  /** Which way the cuts of a tree face: between you and whoever watches. */
  private faceOf(t: Tree) { const { x, z } = this.game.position, far = Math.hypot(x - t.x, z - t.z) || 1, { down } = this.view.axes; return Math.atan2((x - t.x) / far * 0.6 + down.x, (z - t.z) / far * 0.6 + down.z); }
  private strike(t: Tree) {
    const { r } = this.kinds[t.wood]; t.from ??= this.now;
    if (!t.cuts.length && !t.holes.length && !t.work) t.face = this.faceOf(t);
    const y = this.way === 'wedge' ? this.mark : t.cut, target = new THREE.Vector3(t.x + Math.sin(t.face) * r, y, t.z + Math.cos(t.face) * r);
    this.blow = { tree: t, target, y, aim: aimAt(this.game.position, target), from: Math.max(this.now + FEEL.raise * (1 - this.arm), this.last ? this.last.at + FEEL.bites + FEEL.lift * 0.8 : 0), turn: this.turn };
    this.want = false; this.touched = this.now; this.sounds.swing(1);
  }
  private land(blow: Blow) {
    const { tree: t, target, y } = blow, dir = Math.atan2(t.x - this.game.position.x, t.z - this.game.position.z), look = LOOKS[t.wood];
    this.blow = null; this.last = { aim: blow.aim, at: this.now };
    this.shove(t, dir, 0.5); t.rustle = 0.05; this.jolt(dir, 0.035);
    this.bits.throw('chip', 7, target.x, target.z, dir + Math.PI, 1, 2.6, [look.wood, look.ring, look.bark[0]], y); this.leaves(t, 2);
    if (this.way === 'domino') {
      this.sounds.chop(0); t.work = Math.min(1, t.work + 1 / Math.max(2, Math.round(TOOLS[this.tool].blows * WOODS[t.wood].tough)));
      if (t.work > 0.999) this.through(t, dir, 0);
      return;
    }
    // Two cuts: the closest open one that is not too far away splits out with this one.
    const reach = TOOLS[this.tool].reach, others = t.cuts.map(c => ({ c, far: Math.abs(c - y) })).sort((a, b) => a.far - b.far), near = others.find(o => o.far >= WEDGE.least && o.far <= reach), at = this.view.onScreen({ x: t.x, y: y + 0.55, z: t.z });
    if (!near) {
      if (others[0] && others[0].far < WEDGE.least) { this.sounds.chop(0); this.panel.hit('Same cut', '', '', at); return; }
      this.sounds.chop(0); if (others.length) { this.streak = 0; t.tries++; this.panel.hit('Too far', '', '', at); }
      t.cuts = [y]; return; // the newest cut is the one to work from
    }
    const wide = near.far / reach, perfect = near.far >= reach - this.gold(t); t.tries++; t.goods += perfect ? 1 : wide * 0.4;
    this.streak = perfect ? this.streak + 1 : 0;
    t.cuts = []; t.holes.push({ y: (near.c + y) / 2, tall: near.far + 0.05 }); this.wedgeOut(t, (near.c + y) / 2, near.far);
    t.work += wide * (perfect ? 1.25 : 1) * POWER[Math.min(this.streak, POWER.length - 1)]! * TOOLS[this.tool].bite / (WEDGE.needs * WOODS[t.wood].tough);
    this.sounds.chop(1); this.sounds.splits(wide); if (perfect) this.sounds.perfect(this.streak); else if (wide > 0.5) this.sounds.note(0);
    if (perfect) { this.spark(target, 0.42); this.panel.hit('Perfect!', this.streak > 1 ? `${this.streak} in a row` : '', 'perfect', at); this.jolt(dir, 0.07); } else this.panel.hit(wide > 0.6 ? 'Good' : 'Small wedge', '', wide > 0.6 ? 'good' : '', at);
    this.tellOdds(t);
    if (t.work >= 1) { const h = t.holes.at(-1)!; t.cut = within(h.y, 0.4, 1.2); this.timber(t); }
  }
  /** How wide the gold part of a band is, in tiles. */
  private gold(t: Tree) { return WEDGE.gold * this.eases(t); }
  private wedgeOut(t: Tree, y: number, tall: number) {
    const a = t.face, { r } = this.kinds[t.wood];
    this.wedges.push({ at: new THREE.Vector3(t.x + Math.sin(a) * r, y, t.z + Math.cos(a) * r), speed: new THREE.Vector3(Math.sin(a) * 1.7, 2.4, Math.cos(a) * 1.7), turn: new THREE.Quaternion().setFromAxisAngle(UP, a), axis: new THREE.Vector3(Math.cos(a), 0.4, -Math.sin(a)).normalize(), age: 0, wood: t.wood, size: r / 0.24, tall });
    this.bits.throw('chip', 6, t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, a, 0.9, 3, [LOOKS[t.wood].wood, LOOKS[t.wood].ring], y);
  }
  private spark(at: THREE.Vector3, size: number) { this.flashed = { at: this.now, size }; for (const f of this.flash) f.position.copy(at).addScaledVector(TO_CAMERA, 1.2); }
  /** Pushes and pulls the saw. */
  private pull(t: Tree, seconds: number) {
    const s = this.stroke, to = this.isDown ? 1 : -1, ease = this.eases(t), right = SAWS.right * ease, gold = SAWS.gold * ease, look = LOOKS[t.wood];
    const turnOff = 1 - s.at * s.to, left = turnOff / 2; // how much of the stroke is left, from 1 to 0
    if (s.jammed ? this.want || (s.to !== 0 && to !== s.to) : to !== s.to) {
      if (s.jammed && s.to === 0 && to < 0) { this.want = false; return; } // nothing pressed yet
      const began = s.to !== 0, high = this.view.onScreen({ x: t.x, y: t.cut + 0.85, z: t.z });
      if (!t.work) { t.face = this.faceOf(t); t.from ??= this.now; }
      if (began && !s.jammed) {
        t.tries++;
        if (left <= gold) { s.streak++; t.goods++; this.sounds.perfect(s.streak - 1); this.spark(new THREE.Vector3(t.x, t.cut, t.z), 0.55); this.panel.hit('Perfect!', s.streak > 1 ? `${s.streak} in a row` : '', 'perfect', high); }
        else if (left <= right) { s.streak = Math.max(1, s.streak); t.goods += 0.4; this.sounds.note(Math.min(s.streak, 7)); this.panel.hit('Good', '', 'good', high); }
        else { s.streak = 0; this.panel.hit('Early', 'Short stroke', '', high); }
        this.tellOdds(t);
      } else if (began) s.streak = 0;
      s.to = to; s.from = s.at; s.jammed = false; this.want = false; this.shove(t, Math.atan2(t.x - this.game.position.x, t.z - this.game.position.z) + (to > 0 ? 0 : Math.PI), 0.16);
    }
    if (s.jammed) { this.sounds.saw(0, true); return; }
    const takes = Math.max(SAWS.least, SAWS.takes * SAWS.quicker ** s.streak), was = s.at;
    // It takes the saw a moment to get going.
    s.speed = 2000 / takes; s.at = clamp((s.at * s.to + s.speed * seconds + 1) / 2) * 2 - 1; s.at *= s.to;
    const moved = Math.abs(s.at - was); this.touched = this.still = this.now;
    this.sounds.saw(moved / Math.max(0.001, seconds), s.to > 0);
    t.work += moved / 2 * POWER[Math.min(s.streak, POWER.length - 1)]! * TOOLS[this.tool].bite / (SAWS.needs * WOODS[t.wood].tough); t.rustle = Math.max(t.rustle, 0.014);
    if (Math.random() < seconds * 26) { const a = this.turn + (s.to > 0 ? 0 : Math.PI); this.bits.throw('drop', 1, t.x + Math.sin(t.face) * 0.25, t.z + Math.cos(t.face) * 0.25, a, 0.6, 1.1, [look.wood, look.ring], t.cut, 0.08); }
    if (s.at * s.to >= 0.999) { s.jammed = true; if (s.streak || s.to > 0) { s.streak = 0; t.tries++; this.sounds.jams(); this.panel.hit('Late', 'It stopped', '', this.view.onScreen({ x: t.x, y: t.cut + 0.85, z: t.z })); this.tellOdds(t); } }
    if (t.work >= 1) { this.sounds.saw(0, true); this.stroke = { at: -1, to: 0, from: -1, speed: 0, streak: 0, jammed: true }; this.isDown = false; this.timber(t); }
  }

  // ---- falling ----
  /** Cut or knocked through: it stands for as long as the arrow swings. dir: the middle of that, in radians. */
  private through(t: Tree, dir: number, chain: number) {
    Object.assign(t, { state: 'aims', since: this.now, dir, chain, from: t.from ?? this.now, work: 1 }); this.isDown = this.want = false; this.still = this.touched = this.now;
    if (!t.face) t.face = this.faceOf(t);
    this.sounds.creaks(); this.tellOdds(t);
  }
  /** Where the arrow of a tree points now. */
  private points(t: Tree) { const q = (this.now - t.since - DOMINO.after) / (DOMINO.takes / (1 + 0.12 * t.chain)); return t.dir + DOMINO.swing * Math.sin(Math.max(0, q) * Math.PI * 2); }
  /** The trees that one can fall on, and which way they are. */
  private around(t: Tree) { return this.trees.filter(o => o !== t && o.state === 'stands' && Math.hypot(o.x - t.x, o.z - t.z) < DOMINO.reach).map(tree => ({ tree, dir: Math.atan2(tree.x - t.x, tree.z - t.z) })).filter(o => Math.abs(wrap(o.dir - t.dir)) < DOMINO.swing); }
  private release(t: Tree) {
    const dir = this.points(t), best = this.around(t).map(o => ({ tree: o.tree, off: Math.abs(wrap(o.dir - dir)) })).sort((a, b) => a.off - b.off)[0], wide = this.eases(t);
    t.hits = best && best.off <= DOMINO.right * wide ? { tree: best.tree, perfect: best.off <= DOMINO.gold * wide } : null;
    this.fall(t, dir);
  }
  /** In the other two ways, it always falls to the front, away from you. */
  private timber(t: Tree) { const { right, down } = this.view.axes, k = -this.side * 0.75; this.fall(t, Math.atan2(right.x * k + down.x, right.z * k + down.z)); this.sounds.creaks(); this.panel.hit('Timber!', '', 'good', this.view.onScreen({ x: t.x, y: 2, z: t.z })); }
  private fall(t: Tree, dir: number) {
    Object.assign(t, { state: 'falls', since: this.now, dir, speed: 0.35, cuts: [] }); this.blow = null; this.isDown = this.want = false; this.still = this.touched = this.now;
    for (const o of this.trees) if (o.on === t) Object.assign(o, { on: null, state: 'falls', speed: 0.3 });
  }
  private topple(t: Tree, seconds: number) {
    if (t.landed !== null) { t.lean += t.speed * seconds; t.speed -= 9 * seconds * (t.lean < LIES ? -1 : 1); if (t.lean >= LIES && t.speed > 0) { t.lean = LIES; t.speed *= -0.25; } if (this.now > t.landed + 430) this.split(t); return; }
    t.speed += (4.6 * Math.sin(t.lean + 0.09)) * seconds; t.lean += t.speed * seconds; t.rustle = 0.05 + 0.03 * t.speed;
    if (t.hits && t.lean > DOMINO.meets) this.knock(t, t.hits);
    else if (t.lean >= LIES) {
      t.lean = LIES; t.speed = -0.9; t.landed = this.now; t.state = 'lies';
      const x = t.x + Math.sin(t.dir) * 2.3, z = t.z + Math.cos(t.dir) * 2.3;
      this.sounds.lands(); this.jolt(t.dir, 0.11); this.bits.throw('dust', 16, x, z, 0, Math.PI, 2.6, DUST, 0.12, 0.8); this.bits.throw('leaf', 26, x, z, 0, Math.PI, 3, LOOKS[t.wood].leaves.slice(0, 5), 0.6, 0.7);
      this.view.forest?.gust(x, z, 3, (dx, dz, away) => { const k = 11 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
    }
  }
  /** It falls on another tree. In the gold that one goes too, beside it the wood only cracks. */
  private knock(t: Tree, { tree, perfect }: NonNullable<Tree['hits']>) {
    t.hits = null;
    const at = new THREE.Vector3(tree.x, 1.7, tree.z), goes = perfect || tree.work + DOMINO.cracks > 0.999, n = t.chain + 1, screen = this.view.onScreen({ x: tree.x, y: 2.7, z: tree.z });
    this.sounds.knocks(n, goes); this.jolt(t.dir, 0.09); this.slow = this.now; this.shove(tree, t.dir, goes ? 1.8 : 1.1); tree.rustle = 0.14; this.leaves(tree, 12); this.leaves(t, 6);
    if (!goes) { tree.work += DOMINO.cracks; if (!tree.face) tree.face = this.faceOf(tree); tree.from ??= this.now; this.panel.hit('Cracked', 'Half cut through', 'good', screen); return; }
    this.spark(at, 1); this.panel.hit(perfect ? 'Perfect!' : 'Down it goes!', `${n + 1} in a row`, 'perfect', screen); this.best = Math.max(this.best, n + 1);
    Object.assign(t, { state: 'leans', on: tree, speed: 0 }); this.through(tree, t.dir, n);
  }
  private shove(t: Tree, dir: number, hard: number) { t.pull.x += Math.sin(dir) * hard; t.pull.z += Math.cos(dir) * hard; }
  private leaves(t: Tree, count: number) { this.bits.throw('leaf', count, t.x, t.z, 0, Math.PI, 1.2, LOOKS[t.wood].leaves.slice(0, 4), 2.3, 0.6); }
  /** On the ground, it comes apart into logs. */
  private split(t: Tree) {
    const { chain, wood } = t, find = this.wanted ?? roll(oddsOf(wood, this.tool, this.luck, this.share(t))), perfect = this.share(t) > 0.6, logs = this.way === 'domino' ? 3 + chain : perfect ? 5 : 4;
    if (this.wanted) { this.wanted = null; this.panel.nextAgain(); }
    Object.assign(t, { state: 'gone', since: this.now });
    const spot = (far: number) => ({ x: t.x + Math.sin(t.dir) * far, z: t.z + Math.cos(t.dir) * far }), middle = spot(1.9);
    for (let i = 0; i < logs; i++) { const p = spot(0.6 + i * 2.2 / logs), a = Math.random() * 6.283; this.drops.push({ item: WOODS[wood].log, size: 1, at: new THREE.Vector3(p.x, 0.35, p.z), speed: new THREE.Vector3(Math.sin(a) * 0.6, 2.8 + Math.random(), Math.cos(a) * 0.6), age: 0, waits: 0.75 + this.drops.length * 0.06, landed: false, turn: a }); }
    for (const far of [1, 2.2, 3]) { const p = spot(far); this.bits.throw('leaf', 12, p.x, p.z, 0, Math.PI, 2.2, LOOKS[wood].leaves.slice(0, 5), 0.5, 0.5); }
    this.bits.throw('dust', 10, middle.x, middle.z, 0, Math.PI, 1.8, DUST, 0.15, 0.9); this.sounds.falls();
    this.panel.felled(this.way, this.way === 'domino' ? `best row ${Math.max(1, this.best)}` : `last ${((t.landed! - (t.from ?? t.landed!)) / 1000).toFixed(1)} s`);
    const { log: _, name } = WOODS[wood], what = `${logs} ${name}`;
    if (find) this.reveal(wood, find, middle, what); else if (!this.shown) this.panel.tell(what[0]!.toUpperCase() + what.slice(1), '', perfect || chain ? 'good' : '', this.view.onScreen({ x: middle.x, y: 1.1, z: middle.z }), 1400);
  }
  private reveal(wood: Wood, rarity: Rarity, at: { x: number; z: number }, what: string) {
    const { name, light } = WOODS[wood][rarity], epic = rarity === 'epic', times = REVEAL[rarity];
    this.keep(); this.shown = { wood, rarity, at: new THREE.Vector3(at.x, 0.45, at.z), from: this.now };
    for (const m of this.rays) (m.material as THREE.MeshBasicMaterial).color.set(light);
    this.bits.throw('petal', epic ? 30 : 12, at.x, at.z, 0, Math.PI, epic ? 4.6 : 3.4, [light, CREAM], 0.7, 0.2); this.jolt(0, epic ? 0.2 : 0.12);
    this.panel.tell(name, `${epic ? 'Extremely rare!' : 'Rare!'} And ${what}`, rarity, this.view.onScreen({ x: at.x, y: epic ? 2.85 : 2.55, z: at.z }), times.rises + times.stays);
    if (epic) this.sounds.epic(); else this.sounds.star();
  }
  private keep() { if (!this.shown) return; const { rarity } = this.shown; this.shown = null; this.panel.add(rarity); this.panel.dims(null); this.sounds.kept(rarity === 'epic'); }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- every picture ----
  frame(now: number, elapsed: number) {
    this.now = now;
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, me = this.game.me;
    if (!me) return;
    if (!this.cleared) { this.cleared = true; for (const t of this.trees) for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) this.clear(Math.floor(t.x + a), Math.floor(t.z + b)); }
    if (!this.tree && !this.started) { this.tree = this.trees[2]!; this.side = -1; this.tellOdds(); }
    const since = now - this.slow, tempo = since < 240 && !this.calm.matches ? 0.35 + 0.65 * smooth(clamp((since - 100) / 140)) : 1;
    if (this.blow || this.isDown && this.here() && !this.going || this.trees.some(t => ['aims', 'falls', 'lies'].includes(t.state))) this.still = now;
    if (!this.going && !this.isDown && !this.blow && !this.aiming() && now - this.still > FEEL.still) { const next = this.nearest(); if (next && next !== this.tree && this.near(next)) this.adopt(next); }
    this.act(seconds); this.pose(me, seconds);
    for (const t of this.trees) this.tend(t, seconds * tempo);
    this.drawTrees(); this.drawWedges(seconds * tempo); this.drawDrops(seconds * tempo, me.shown); this.drawMarks(); this.bits.frame(seconds * tempo);
    const kicked = now - this.kick.at, push = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    this.view.nudge.x = this.kick.x * push; this.view.nudge.z = this.kick.z * push;
    this.camera(me.shown); this.panel.frame(now);
  }
  private camera(me: { x: number; z: number }) {
    const { x, z } = this.going ? this.standAt(this.going.tree) : me, { down } = this.view.axes, at = this.tree ?? GROVE, near = Math.hypot(x - at.x, z - at.z) < 5 ? 0.6 : 0.25, tall = innerWidth < innerHeight, zoom = this.view.zoomed / (tall ? 14 : 16) * (this.way === 'domino' ? 1 : 0.72);
    // Nothing moves on the screen while people work and trees fall, except for the jolt of a hit. Only a row of falling trees takes the camera along, slowly, on a narrow screen.
    const aims = this.aiming();
    if (this.now - this.still < FEEL.still && this.view.look) { this.view.look = tall && aims?.chain ? { ...this.view.look, x: aims.x - down.x, z: aims.z - down.z, pace: 420 } : { ...this.view.look, pace: 1e9 }; return; }
    // A little above the feet, since trees are tall.
    this.view.look = { x: x + (at.x - x) * near - down.x * (this.way === 'domino' ? 0.9 : 0.5), z: z + (at.z - z) * near - down.z * (this.way === 'domino' ? 0.9 : 0.5), wide: 6 * zoom, deep: 12 * zoom, pace: 380 };
  }
  private act(seconds: number) {
    const { now, blow, last } = this, t = this.here(), aims = this.aiming();
    if (aims) { if (now > aims.since + DOMINO.waits) this.release(aims); return; }
    if (this.way === 'saw') { if (t && !this.going) this.pull(t, seconds); else this.sounds.saw(0, true); return; }
    if (blow) { if (now >= blow.from + FEEL.fall) this.land(blow); return; }
    if (!t || this.going) return;
    const free = !last || now > last.at + FEEL.bites + FEEL.lift * 0.5;
    if (this.way === 'wedge') {
      if (free) { this.phase += seconds * 1000 / (WEDGE.takes / (1 + 0.06 * Math.min(4, this.streak)) * (0.6 + 0.4 * WOODS[t.wood].eases)); const q = this.phase % 1; this.mark = mix(WEDGE.low, WEDGE.high, q < 0.5 ? q * 2 : 2 - q * 2); }
      if (this.want && free) this.strike(t); else if (!free) this.want = false;
    } else if ((this.want || this.isDown) && free && now > t.grown + 400) this.strike(t);
  }
  private pose(me: NonNullable<Game['me']>, seconds: number) {
    const { now, blow, last } = this, t = this.here(), aims = this.aiming(), saws = this.way === 'saw';
    me.holds = TOOLS[this.tool][saws ? 'saw' : 'axe']; me.drawn = 1; me.flash = 0;
    const at = aims ?? t;
    if (at && !blow && !this.going) { const to = Math.atan2(at.x - me.shown.x, at.z - me.shown.z); if (!last || now > last.at + FEEL.bites) this.turn += wrap(to - this.turn) * (1 - Math.exp(-seconds * 12)); } else if (!blow) this.turn = me.shown.facing;
    const wants = blow || t && !this.going && now - this.touched < 5000 && this.touched > 0 && (!saws || t.work > 0) ? 1 : 0;
    this.arm = clamp(this.arm + (wants ? blow ? 1000 / FEEL.raise : 5 : -2.8) * seconds);
    if (saws) {
      if (this.arm < 0.01 || me.walking) { me.pose = null; return; }
      const middle = new THREE.Vector3(), pose = sawing(0, this.turn, 1, this.side);
      onBlade(me.shown, pose, SAW.along, middle); if (t) t.cut = within(middle.y, 0.45, 0.95);
      // The blade goes in from the front, deeper with each stroke.
      if (t) { const { r } = this.kinds[t.wood], { down } = this.view.axes, off = r * (1.05 - 1.7 * t.work), x = t.x + down.x * off - middle.x, z = t.z + down.z * off - middle.z, k = smooth(this.arm) * Math.min(1, 0.75 / (Math.hypot(x, z) || 1)); me.shown.x += x * k; me.shown.z += z * k; }
      me.pose = sawing(this.stroke.at, this.turn, this.arm, this.side); return;
    }
    const lifts = last ? clamp((now - last.at - FEEL.bites) / FEEL.lift) : 1; let lean = 0;
    if (blow && now >= blow.from) { const q = clamp((now - blow.from) / FEEL.fall); lean = q; this.arm = 1; this.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(q); me.pose = swinging(q, blow.aim, this.turn); this.lunge = blow.aim.lunge; }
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
    // A row of trees comes back together, never under anyone's feet.
    if (t.state === 'gone' && now > t.since + FEEL.grows && Math.hypot(this.game.position.x - t.x, this.game.position.z - t.z) > 0.7 && !this.trees.some(o => ['aims', 'leans', 'falls', 'lies'].includes(o.state)) && (this.way !== 'domino' || this.trees.every(o => o.state !== 'gone' || now > o.since + FEEL.grows))) { Object.assign(t, this.fresh(now)); this.bits.throw('leaf', 8, t.x, t.z, 0, Math.PI, 1.6, LOOKS[t.wood].leaves.slice(0, 4), 0.8, 0.4); if (this.near(t)) this.sounds.grows(); }
  }
  private drawTrees() {
    const { now } = this, tip = new THREE.Vector3(), turn = new THREE.Quaternion(), more = new THREE.Quaternion(), M = () => new THREE.Matrix4();
    for (const wood of Object.keys(WOODS) as Wood[]) {
      const kind = this.kinds[wood], feet: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [], stumps: THREE.Matrix4[] = [], ends: THREE.Matrix4[] = [], hearts: THREE.Matrix4[] = [], gashes: THREE.Matrix4[] = [], slits: THREE.Matrix4[] = [];
      let count = 0;
      for (const t of this.trees) {
        if (t.wood !== wood) continue;
        const up = clamp((now - t.grown) / 620), size = up < 1 ? Math.max(0.02, out3(up) + 0.1 * Math.sin(up * Math.PI)) : 1, base = M().makeTranslation(t.x, 0, t.z), parted = t.lean > 0.02;
        // The stump sinks away once the wood is gone.
        const sinks = t.state === 'gone' ? 1 - clamp((now - t.since - FEEL.grows + 700) / 600) : 1;
        if (sinks <= 0) continue;
        feet.push(base.clone().scale(tip.set(size, size * sinks, size)));
        const gash = (y: number, tall: number, where = base) => { const m = where.clone().multiply(M().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromAxisAngle(UP, t.face), new THREE.Vector3(1, tall, 1))); gashes.push(m); slits.push(where.clone().multiply(M().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromAxisAngle(UP, t.face), new THREE.Vector3(1, tall + 0.03, 1)))); };
        if (parted || t.state === 'gone') { trunks.push(base.clone().scale(tip.set(1, t.cut * sinks, 1))); stumps.push(base.clone().multiply(M().makeTranslation(0, t.cut * sinks, 0))); }
        if (t.state === 'gone') continue;
        // The upper part turns around the cut. Near the ground it slides off the stump.
        const slides = smooth(clamp((t.lean - 0.75) / 0.6)), lean = t.lean, wobble = t.state === 'aims' && !this.calm.matches ? 0.02 * Math.sin(now / 90) : 0;
        turn.setFromAxisAngle(tip.set(Math.cos(t.dir), 0, -Math.sin(t.dir)), lean); more.setFromEuler(new THREE.Euler(t.sway.z + wobble, 0, -t.sway.x)); turn.multiply(more);
        const cut = parted ? t.cut : 0, whole = M().compose(new THREE.Vector3(t.x + Math.sin(t.dir) * 0.5 * slides, cut - slides * (cut - kind.r), t.z + Math.cos(t.dir) * 0.5 * slides), turn, new THREE.Vector3(size, size, size)).multiply(M().makeTranslation(0, -cut, 0));
        trunks.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)).scale(tip.set(1, TOP - cut, 1)));
        if (parted) ends.push(whole.clone().multiply(M().makeTranslation(0, cut, 0)));
        hearts.push(whole);
        const leafy = whole.clone(); leafy.elements[3] = t.rustle; kind.leaves.setMatrixAt(count++, leafy);
        if (parted) continue;
        for (const h of t.holes) gash(h.y, h.tall, whole);
        for (const c of t.cuts) gash(c, 0.045, whole);
        if (this.way === 'domino' && t.work > 0) gash(t.cut, 0.07 + 0.3 * t.work, whole);
        if (this.way === 'saw' && t.work > 0) gash(t.cut, 0.03, whole);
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
  /** The rare find in the air, with its light. */
  private drawShown(places: Map<string, THREE.Matrix4[]>, to: THREE.Vector3) {
    const { shown, now } = this; for (const m of [...this.rays, ...this.stars]) m.visible = !!shown;
    if (!shown) return;
    const { rarity, wood, from } = shown, { rises, stays } = REVEAL[rarity], epic = rarity === 'epic', age = now - from, up = out3(clamp(age / rises)), leaves = clamp((age - rises - stays) / 380);
    if (leaves >= 1) { this.keep(); return; }
    const at = shown.at.clone(); at.y = 0.45 + 0.75 * up + 0.05 * Math.sin(now / 420) * up; at.lerp(to, leaves * leaves);
    const size = (epic ? 1.9 : 1.6) * (0.4 + 0.6 * up) * (1 + 0.35 * Math.sin(Math.PI * clamp(age / rises))) * (1 - 0.7 * leaves * leaves);
    places.get(WOODS[wood][rarity].item)!.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.733 + 0.35 * Math.sin(now / 700) + (1 - up) * Math.PI * 4, 0, 'YXZ')), new THREE.Vector3().setScalar(size)));
    this.rays.forEach((m, i) => { m.position.copy(at); m.position.y += 0.28 * size; m.position.addScaledVector(TO_CAMERA, -0.55); m.quaternion.copy(FACING).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), now / (epic ? 2600 : 3400) * (i ? -1 : 1))); m.scale.setScalar(((epic ? 2.1 : 1.4) - 0.3 * i) * (up + 0.12 * Math.sin(now / 260 + i * 2)) * (1 - leaves) + 0.001); (m.material as THREE.MeshBasicMaterial).opacity = (epic ? 0.8 : 0.7) * (1 - leaves); });
    this.stars.forEach((s, i) => { const a = now / 620 + i * 1.57, q = (now / 700 + i * 0.27) % 1; s.position.copy(at); s.position.x += Math.sin(a) * 0.5; s.position.z += Math.cos(a) * 0.5; s.position.y += 0.3 * size + 0.2 * Math.sin(a * 1.7); s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.2 * Math.sin(Math.PI * q) * (1 - leaves) + 0.001); });
    this.panel.dims(epic && !leaves ? this.view.onScreen({ x: at.x, y: at.y + 0.4, z: at.z }) : null);
  }

  // ---- what shows you when ----
  private bar(at: THREE.Vector3, wide: number, tall: number, color: number, opacity = 1, order = 12) { const m = this.bars[this.barsUsed++]; if (!m) return; m.visible = true; m.position.copy(at); m.scale.set(Math.max(0.001, wide), Math.max(0.001, tall), 1); m.renderOrder = order; paint(m, color, opacity); }
  private drawMarks() {
    this.barsUsed = 0; for (const m of [...this.bars, ...this.tips, ...this.dot, ...this.arrow, ...this.lanes.flat(), ...this.over]) m.visible = false;
    const t = this.here(), aims = this.aiming();
    if (aims) this.drawArrow(aims);
    else if (t && !this.going && this.now > t.grown + 500) { if (this.way === 'wedge') this.drawBands(t); else if (this.way === 'saw') this.drawTrack(t); }
    const q = (this.now - this.flashed.at) / 260;
    this.flash.forEach((f, i) => { f.visible = q < 1; f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
  }
  private drawArrow(t: Tree) {
    const age = this.now - t.since - DOMINO.after, shows = clamp(age / 160 + 1), dir = this.points(t), wide = this.eases(t); if (shows <= 0) return;
    let over: Tree | null = null, best = false;
    this.around(t).forEach((o, i) => {
      const lane = this.lanes[i]!, far = Math.hypot(o.tree.x - t.x, o.tree.z - t.z), off = Math.abs(wrap(o.dir - dir)), inside = off <= DOMINO.right * wide, gold = off <= DOMINO.gold * wide;
      if (inside) { over = o.tree; best = gold; }
      lane.forEach((m, k) => { m.geometry.dispose(); m.geometry = k === 0 ? wedgeShape(0.5, far - 0.27, DOMINO.right * wide + 0.02) : k === 1 ? wedgeShape(0.55, far - 0.32, DOMINO.right * wide) : wedgeShape(0.55, far - 0.32, DOMINO.gold * wide); m.visible = true; m.position.set(t.x, 0.03, t.z); m.rotation.set(0, o.dir, 0); });
      paint(lane[0], INK, 0.6 * shows); paint(lane[1], inside ? CREAM : 0xcdbdf0, (inside ? 0.85 : 0.68) * shows); paint(lane[2], gold ? 0xffe9a0 : GOLD, (gold ? 1 : 0.85) * shows);
    });
    this.arrow.forEach((m, i) => { m.visible = true; m.position.set(t.x, 0.05, t.z); m.rotation.set(0, dir, 0); m.scale.set(1.35, 1, 1.75); paint(m, i ? best ? GOLD : 0xffffff : INK, shows); });
    if (over) { const o = over as Tree, at = new THREE.Vector3(o.x, 1.35, o.z).addScaledVector(TO_CAMERA, 1.5); this.over.forEach((m, i) => { m.visible = true; m.position.copy(at); m.scale.setScalar((best ? 0.42 : 0.24) * (i ? 0.86 : 1)); paint(m, i ? best ? GOLD : 0xffffff : INK, 1); }); }
  }
  /** Where a second cut would split something out, and the mark that goes up and down. */
  private drawBands(t: Tree) {
    const { r } = this.kinds[t.wood], { right } = this.view.axes, reach = TOOLS[this.tool].reach, gold = this.gold(t), wide = r * 2 + 0.16, at = (y: number, a = 0) => new THREE.Vector3(t.x + right.x * a, y, t.z + right.z * a).addScaledVector(TO_CAMERA, 1.2);
    for (const c of t.cuts) for (const s of [1, -1]) {
      const from = c + s * WEDGE.least, to = within(c + s * reach, WEDGE.low, WEDGE.high), inner = c + s * (reach - gold), inside = this.mark > Math.min(from, to) && this.mark < Math.max(from, to), best = inside && Math.abs(this.mark - c) >= reach - gold;
      if ((to - from) * s <= 0.02) continue;
      this.bar(at((from + to) / 2), wide + 0.05, (Math.abs(to - from) + 0.05) * COS, INK, 0.7, 10); this.bar(at((from + to) / 2), wide, Math.abs(to - from) * COS, inside ? CREAM : 0xb9a9d6, inside ? 0.85 : 0.6, 11);
      if ((to - inner) * s > 0.005) this.bar(at((inner + to) / 2), wide, Math.abs(to - inner) * COS, best ? 0xffe9a0 : GOLD, 1, 12);
    }
    const y = this.blow?.y ?? this.mark, half = wide / 2 + 0.07;
    this.bar(at(y), wide + 0.06, 0.075, INK, 1, 13); this.bar(at(y), wide + 0.02, 0.034, 0xffffff, 1, 14);
    this.tips.forEach((m, i) => { const s = i < 2 ? -1 : 1; m.visible = true; m.position.copy(at(y, s * half)); m.quaternion.copy(FACING).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s < 0 ? 0 : Math.PI)); });
  }
  /** The way of the saw from end to end, under the tree. */
  private drawTrack(t: Tree) {
    const { right, down } = this.view.axes, s = this.stroke, long = 1.7, ease = this.eases(t), wide = SAWS.right * ease * long, gold = SAWS.gold * ease * long, forward = -this.side;
    const at = (a: number) => new THREE.Vector3(t.x + right.x * a * forward + down.x * 0.95, 0.05, t.z + right.z * a * forward + down.z * 0.95).addScaledVector(TO_CAMERA, 1.5);
    this.bar(at(0), long + 0.12, 0.25, INK, 0.85, 10); this.bar(at(0), long, 0.13, 0x5d5480, 1, 11);
    for (const end of [1, -1] as const) {
      const heads = s.to === end && !s.jammed, left = (1 - s.at * end) / 2 * long, inside = heads && left <= wide, best = heads && left <= gold;
      this.bar(at(end * (long - wide) / 2), wide, 0.13, inside ? CREAM : 0xb9a9d6, heads ? 1 : 0.5, 12); this.bar(at(end * (long - gold) / 2), gold, 0.13, best ? 0xffe9a0 : GOLD, heads ? 1 : 0.5, 13);
    }
    for (const m of this.dot) { m.visible = true; m.position.copy(at(s.at * long / 2)); }
  }
}
