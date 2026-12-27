// A page for trying to mine: SHOW=mining with WORLD=forest. You follow the crack from glint to glint, with one big blow for each. Bad timing costs time. The wrong spot throws the pickaxe back, and costs stamina, wear and some of the ore.
// Nothing here is part of the game yet. It draws over the forest's own world and tells the rules nothing but where you walk.
import * as THREE from 'three';
import type { Move } from '../../rules/land';
import { clamp, out3, smooth } from '../../rules/numbers';
import type { Game } from '../game';
import { Bits } from '../view/features/bits';
import { BlowSparks, PALE } from '../view/features/blow-sparks';
import { Batch } from '../view/ink';
import { ITEM_SHAPES } from '../view/items';
import { COLORS } from '../view/palette';
import type { View } from '../view/view';
import { wrap } from '../../rules/features/imps';
import { makeTreasures, oddsOf, roll, TREASURES, type Rarity, type Treasure } from './finds';
import { Panel, type Luck, type Way } from './panel';
import { makePicks, PICKS, type PickName } from './picks';
import { Cracks, isOre, ORES, RockKind, TO_CAMERA, type Ore, type Shell } from './rock';
import { MiningSounds } from './sounds';
import { aimAt, biting, falling, raised, type Aim } from './swing';

/** The middle of the quarry, in a clearing of the forest. */
const QUARRY = { x: 117.4, z: 59.4 };
/** Where you begin: beside the first rock, not in front of it. */
export const START = { x: 115.42, z: 59.06 };
/** Where the rocks are from there, to the right and down on the screen, in tiles. */
const SPOTS = [[-3.1, -1.3], [0.1, -2], [3.3, -1.2], [1.4, 1.9]] as const;
const KINDS: readonly (readonly [Ore, readonly [number, number, number]])[] = [['amber', [0.84, 0.86, 0.74]], ['stone', [0.86, 0.9, 0.78]], ['dawnsilver', [0.92, 0.98, 0.8]], ['stone', [0.82, 0.92, 0.76]], ['stone', [0.88, 0.84, 0.76]], ['amber', [0.78, 1, 0.74]], ['dawnsilver', [0.86, 1.02, 0.78]]];

/** Every time in milliseconds. */
const FEEL = {
  /** From carrying the pickaxe to raised, for the first blow at a rock. */ raise: 165,
  /** On the way down. The point lands this long after a press, when the pickaxe is up. */ fall: 78,
  /** How long it stays in the rock: after a plain blow, a good one, and the one that breaks it. */ holds: [190, 125, 150],
  /** Up again after a good blow, and after a plain one, where the pickaxe has to be pulled free. */ lift: 170, pulls: 420,
  /** On the wrong spot it hardly bites, and is thrown back for this long. */ bites: 40, thrown: 560, /** How long people wince. */ winces: 620,
  /** Plain blows while the button stays down. */ steady: 60,
  /** How long to hold for a big blow, how much shorter for each good one before it, at least, and how far off is still right. */ strain: 820, quicker: 0.8, least: 340, right: 95, /** So close is perfect. */ perfect: 42,
  /** A press shorter than this is a plain blow. */ tap: 150,
  /** How long the pickaxe stays up when nothing happens. */ waits: 1600,
  /** Until a new rock comes up. */ grows: 2300,
} as const;
/** How much harder each good blow in a row hits than the first. It carries on from rock to rock, until a blow goes wrong or people rest for this long. */
const POWER = [1, 1.35, 1.8, 2.4, 3], RESTS = 6000;
/** What a good blow does, next to a plain one: held for as long as it takes, or only a press in the right place. */
const GOOD = 3;
/** How far from the glint people may point, in tiles on the screen: with a mouse, and with a finger. With timing only, it doesn't matter. */
const AIMS = { timing: [Infinity, Infinity], easy: [0.62, 0.7], exact: [0.27, 0.36], mouse: [0.27, 0.36] } as const;
/** Stamina, from 0 to 1: what a blow at the wrong time takes and one on the wrong spot, what a good one gives back, and how much comes back each second when nobody strikes. */
const STAMINA = { late: 0.05, wrong: 0.17, good: 0.08, rests: 0.22, after: 800, /** How long people catch their breath once it is all gone, and what they have after it. */ winded: 1700, back: 0.6 };
/** A perfect blow hits this much harder than a good one. */
const PERFECT = 1.25;
/** What each blow wears off a pickaxe, out of `lasts` in picks.ts. A blunt one does half as much until it is sharpened. */
const WEAR = { good: 1, late: 1, wrong: 5 };
/** A rock with something rare in it holds together this much longer, while light comes out of its cracks. Then the find rises, stays up there to be looked at, and comes to you. */
const REVEAL: Record<Rarity, { swells: number; rises: number; stays: number }> = { rare: { swells: 420, rises: 420, stays: 1500 }, epic: { swells: 1150, rises: 700, stays: 3000 } };
const GRIT = [COLORS.stones[2], COLORS.stones[3], COLORS.stones[4]], DUST = [0xe6d9ba], CREAM = 0xfff3c0, GOLD = 0xffd45f, UP = new THREE.Vector3(0, 1, 0), REACH = 1.75;
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ'));
/** How a rock shudders: pushed over by a blow, and swinging back once. */
const SHUDDER = { push: 1.5, stiff: 620, slows: 26 };

/** How long after the last swing the camera still stands still, in milliseconds. */
const STILL = 1500;
/** The closing ring moves this many tiles in a millisecond, and is this wide exactly on time. It never stops, so what is left of the band is the time that is left. */
const PACE = 0.00095, MID = 0.26;

/** What comes out of a rock. */
export type Find = 'stone' | Ore | Treasure;
interface Rock {
  x: number; z: number; kind: RockKind; cracks: Cracks; at: THREE.Group;
  /** How much of the work is done, from 0 to 1. */ work: number;
  /** How many cells fell off already. */ gone: number;
  /** Whether no blow hit a wrong spot. */ clean: boolean;
  /** Its blows so far, and how many were perfect. */ blows: number; perfects: number; /** The rare thing it turned out to hold. */ find: Rarity | null;
  /** When people began with it. */ from: number | null;
  /** When it broke, or null while it stands. */ broke: number | null; grown: number;
  tilt: { x: number; z: number; flat: number }; speed: { x: number; z: number; flat: number };
  /** The corner that glints, and since when. */ glint: { corner: number; at: number } | null;
  /** Light in the cracks after a good blow. */ shine: number;
}
/** late: on the glint, but not at the right moment. wrong: anywhere else. */
type Quality = 'good' | 'late' | 'wrong';
interface Blow { rock: Rock; corner: number; target: THREE.Vector3; aim: Aim; quality: Quality; perfect: boolean; /** At the right place but not the right moment: what people did. */ off: 'early' | 'late' | null; from: number; strain: number; /** Which way they looked before. */ turn: number }
interface Flying { shell: Shell; at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; spin: number; age: number; life: number }
interface Drop { item: Find; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }

const flat = (shape: THREE.BufferGeometry, color: number, order: number) => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); mesh.renderOrder = order; mesh.quaternion.copy(FACING); mesh.visible = false; mesh.frustumCulled = false; return mesh; };
/** A star with four points, for a glint. */
function starShape(thin: number) { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? thin : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ShapeGeometry(s); }

/** Rays around a middle, as one flat shape, clearer the further out they are. */
function rayShape(count: number) {
  const at: number[] = [], light: number[] = []; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2, w = Math.PI / count * (i % 2 ? 0.34 : 0.52); at.push(0, 0, 0, Math.sin(a + w), Math.cos(a + w), 0, Math.sin(a - w), Math.cos(a - w), 0); light.push(1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(light, 4));
}
/** Gives a ring other edges, so that its line stays as thin at every size. */
function ringOf(mesh: THREE.Mesh, inner: number, outer: number) {
  const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, half = at.count / 2;
  for (let i = 0; i < half; i++) { const a = i / (half - 1) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); at.setXY(i, x * Math.max(0, inner), y * Math.max(0, inner)); at.setXY(i + half, x * outer, y * outer); }
  at.needsUpdate = true;
}

export class Mining {
  private readonly rocks: Rock[] = [];
  private readonly kinds: RockKind[];
  private readonly bits = new Bits(); private readonly sparks = new BlowSparks(); private readonly sounds = new MiningSounds();
  private readonly panel: Panel;
  private readonly group = new THREE.Group();
  private flying: Flying[] = []; private drops: Drop[] = [];
  private readonly items = new Map<Find, Batch[]>();
  private readonly stars = Array.from({ length: 4 }, () => flat(starShape(0.13), GOLD, 12));
  /** For each rock: a white star over a dark one, and a ring that spreads. */
  private readonly glints = SPOTS.map(() => [flat(starShape(0.2), 0x2b2440, 10), flat(starShape(0.15), 0xffffff, 11), flat(new THREE.RingGeometry(0.9, 1, 40), 0xffffff, 10)] as const);
  /** The band that the closing ring has to be in: all of it is good, and the gold middle perfect. */
  private readonly band = [0x2b2440, 0xb9a9d6, GOLD].map((c, i) => flat(new THREE.RingGeometry(1, 2, 64, 1), c, 9 + i));
  /** The ring that closes, light over dark. */
  private readonly closing = [new THREE.Color(0x2b2440), new THREE.Color(0xffffff)].map((c, i) => { const m = flat(new THREE.RingGeometry(1, 2, 72, 1), c.getHex(), 12 + i); return m; });
  private readonly dot = [[0.05, 0x2b2440], [0.03, 0xffffff]].map(([size, c], i) => flat(new THREE.CircleGeometry(size, 20), c!, 14 + i));
  private readonly flash = [flat(starShape(0.34), GOLD, 13), flat(starShape(0.3), CREAM, 14)];
  private flashed = { at: -1e9, size: 1, perfect: false };
  /** A ring that a perfect blow sends out. */
  private readonly ripple = [flat(new THREE.RingGeometry(0.8, 1.05, 56), 0x2b2440, 12), flat(new THREE.RingGeometry(0.84, 1, 56), GOLD, 13)];
  /** Light behind a rare find: two fans of rays that turn against each other. */
  private readonly rays = [0, 1].map(() => { const m = flat(rayShape(9), GOLD, 3); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  /** The rare find that everyone is looking at. */
  private shown: { ore: Ore; rarity: Rarity; at: THREE.Vector3; from: number } | null = null;
  /** The page can ask for the next rock to hold one. */ private wanted: Rarity | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  way: Way = 'timing'; private tires = true;
  /** Good blows in a row, and when the last one was. */
  private streak = 0; private stroke = -1e9;
  private stamina = 1; private readonly wear: Record<PickName, number> = { stone: 0, amber: 0, silver: 0 }; private winded = -1e9; private winced = -1e9; private pick: PickName = 'stone'; private luck: Luck = 0;
  /** The rock you are at, or on the way to, and what you asked for when you get there. */
  private rock: Rock | null = null; private going: { rock: Rock; stuck: number; was: number } | null = null;
  private side: 1 | -1 = 1;
  /** When people last swung or charged. The camera stands still from then on, until they rest or walk. */ private still = -1e9;
  private arm = { up: 0, strain: 0 }; private turn = 0;
  private blow: Blow | null = null;
  /** The last blow, while the pickaxe is still in the rock or on its way up. */
  private last: { aim: Aim; at: number; holds: number; lift: number; thrown: boolean } | null = null;
  private lunge = { x: 0, z: 0 };
  /** The button or key that is down: since when, whether the pickaxe is going up, and how long that takes. */
  private press: { at: number; started: boolean; sweet: number } | null = null;
  private touched = -1e9; private kick = { x: 0, z: 0, at: -1e9 }; private slow = -1e9; private strikes = 0; private picked = { step: 0, at: -1e9 };
  /** How much the ring on the mouse snaps to the glint, from 0 to 1, and how loose it is right now. Null before it shows. */
  private snap = 0.5; private slack: number | null = null;
  private started = false; private isDown = false; private keyed = false; private cleared = false; private mouse: { x: number; y: number } | null = null; private readonly keys = new Set<string>(); private now = 0;

  constructor(private readonly game: Game, private readonly view: View, private readonly canvas: HTMLCanvasElement, /** Takes the tall plants off the ground there. */ private readonly clear: (x: number, z: number) => void) {
    makePicks(); makeTreasures();
    this.kinds = KINDS.map(([ore, size], i) => new RockKind(711 + i * 17, ore, size));
    const { right, down } = view.axes;
    SPOTS.forEach(([a, b], i) => {
      const kind = this.kinds[i]!, at = new THREE.Group(), x = QUARRY.x + right.x * a + down.x * b, z = QUARRY.z + right.z * a + down.z * b, cracks = new Cracks(kind);
      at.position.set(x, 0, z); at.add(cracks.group); this.group.add(at);
      this.rocks.push({ x, z, kind, cracks, at, work: 0, gone: 0, clean: true, blows: 0, perfects: 0, find: null, from: null, broke: null, grown: -1e9, tilt: { x: 0, z: 0, flat: 0 }, speed: { x: 0, z: 0, flat: 0 }, glint: null, shine: 0 });
    });
    for (const { bodies, shells } of this.kinds) this.group.add(...bodies.flatMap(b => [b.solid.group, b.glow.group]), ...shells.map(s => s.batch.group));
    for (const item of ['stone', 'amber', 'dawnsilver', ...Object.values(TREASURES).flatMap(t => [t.rare.item, t.epic.item])] as const) { const { solid, glow } = (ITEM_SHAPES as Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }>)[item]!(), made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    this.group.add(this.bits.mesh, this.sparks.mesh, ...this.stars, ...this.glints.flat(), ...this.band, ...this.closing, ...this.dot, ...this.flash, ...this.ripple, ...this.rays);
    view.things.group.add(this.group); view.prepare(this.group);
    this.panel = new Panel({
      way: way => { this.way = way; this.sounds.strain(null); for (const r of this.rocks) { r.glint = null; r.from = null; } this.streak = 0; this.press = null; },
      pick: pick => { this.pick = pick; this.tellOdds(); }, snap: share => { this.snap = share; }, luck: luck => { this.luck = luck; this.tellOdds(); }, next: rarity => { this.wanted = rarity; }, sharpen: () => { this.wear[this.pick] = 0; this.panel.wear(this.pick, 0); this.sounds.wake(); this.sounds.sharpen(); }, tires: on => { this.tires = on; this.stamina = 1; this.winded = -1e9; }, sound: on => { this.sounds.on = on; if (!on) this.sounds.strain(null); }, wake: () => this.sounds.wake(),
    });
    this.tellOdds();
    this.listen(canvas);
    (globalThis as { mining?: Mining }).mining = this; // for trying it from a script
  }

  // ---- what you press ----
  private listen(canvas: HTMLCanvasElement) {
    // Before the game's own listeners, which would walk there.
    window.addEventListener('pointerdown', e => {
      this.sounds.wake();
      if (e.target !== canvas || e.button !== 0 || !e.isPrimary) return;
      this.mouse = { x: e.clientX, y: e.clientY }; this.keyed = false;
      const hit = this.under(e.clientX, e.clientY);
      if (!hit && !this.engaged(e.clientX, e.clientY)) { this.going = null; return; } // the ground: walk there
      e.stopImmediatePropagation(); e.preventDefault(); window.focus();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* already up again */ }
      this.down(hit?.rock ?? this.rock!);
    }, true);
    window.addEventListener('pointermove', e => { if (e.isPrimary) this.mouse = { x: e.clientX, y: e.clientY }; }, true);
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.isPrimary && !this.keys.size) this.up(); }, true);
    window.addEventListener('blur', () => { this.keys.clear(); this.isDown = false; this.press = null; this.sounds.strain(null); });
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Digit[1234]$/.test(e.code)) { e.stopImmediatePropagation(); this.panel.choose((['timing', 'easy', 'exact', 'mouse'] as const)[Number(e.code[5]) - 1]!); return; }
      if (e.code !== 'KeyE' && e.code !== 'Space') return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat || this.keys.size) return;
      this.sounds.wake(); this.keys.add(e.code); this.keyed = true;
      const near = this.here() ?? this.nearest();
      if (near) this.down(near);
    }, true);
    window.addEventListener('keyup', e => { if (this.keys.delete(e.code)) this.up(); }, true);
  }
  /** The rock under a point of the screen, and where on it. */
  private under(x: number, y: number): { rock: Rock; point: THREE.Vector3 } | null {
    const ground = this.view.ground(x, y), from = new THREE.Vector3(ground.x, 0, ground.z), v = new THREE.Vector3(), off = new THREE.Vector3();
    let best: { rock: Rock; point: THREE.Vector3 } | null = null, front = -Infinity;
    for (const rock of this.rocks) {
      if (rock.broke !== null || Math.hypot(rock.x - ground.x, rock.z - ground.z) > 3) continue;
      let least = 0.16, corner = -1;
      rock.kind.at.forEach((p, i) => {
        if (rock.kind.out[i]!.dot(TO_CAMERA) < 0) return;
        v.set(p.x + rock.x, p.y, p.z + rock.z); off.subVectors(v, from);
        const far = off.addScaledVector(TO_CAMERA, -off.dot(TO_CAMERA)).length();
        if (far < least) { least = far; corner = i; }
      });
      const near = rock.x * TO_CAMERA.x + rock.z * TO_CAMERA.z;
      if (corner >= 0 && near > front) { front = near; best = { rock, point: rock.kind.at[corner]!.clone().add(rock.at.position) }; }
    }
    return best;
  }
  /** Beside a rock, a press close to it means the rock too. */
  private engaged(x: number, y: number) { const rock = this.here(); if (!rock) return false; const g = this.view.ground(x, y); return Math.hypot(g.x - rock.x, g.z - rock.z) < (this.way === 'timing' ? 3 : 1.9); }
  private here() { return this.rock && this.rock.broke === null && this.near(this.rock) ? this.rock : null; }
  private near(rock: Rock) { const { x, z } = this.game.position; return Math.hypot(x - rock.x, z - rock.z) < REACH; }
  private nearest() { const { x, z } = this.game.position; return this.rocks.filter(r => r.broke === null).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] ?? null; }

  private down(rock: Rock) {
    this.touched = this.now; this.started = this.isDown = true;
    if (!this.near(rock) || this.awkward(rock)) { this.go(rock); return; }
    if (rock !== this.rock) this.adopt(rock);
    this.going = null;
    this.hold();
  }
  /** Behind the rock, or right in front of it, where one of the two hides the other. */
  private awkward(rock: Rock) { const { x, z } = this.game.position, { right, down } = this.view.axes, side = (x - rock.x) * right.x + (z - rock.z) * right.z, front = (x - rock.x) * down.x + (z - rock.z) * down.z; return Math.abs(side) < 0.75 || front < -0.35; }
  private hold() { this.press = { at: this.now, started: false, sweet: Math.max(FEEL.least, FEEL.strain * FEEL.quicker ** Math.min(this.streak, POWER.length)) }; }
  private up() {
    const { press } = this;
    this.isDown = false; this.press = null; this.sounds.strain(null);
    // A press that is too short to charge anything only gets people ready.
    if (press?.started && this.now - press.at > FEEL.tap) this.letGo(press);
  }
  /** How far off a blow may be to be good or perfect, in milliseconds: less on a harder rock, and more with a better pickaxe. */
  private timeFor(rock: Rock) { const wide = ORES[rock.kind.ore].eases * PICKS[this.pick].steady; return { right: FEEL.right * wide, perfect: FEEL.perfect * wide }; }
  /** Lets a raised pickaxe fall on whatever people point at now, however long ago they pressed. Pointing away from the rock lowers it again. */
  private letGo(press: NonNullable<Mining['press']>) {
    const off = this.now - press.at - press.sweet, rock = this.here(), aim = rock && this.aim(rock);
    if (!aim || this.blow) return;
    const { right, perfect } = this.timeFor(rock), good = Math.abs(off) <= right;
    this.start(rock, aim.point, !aim.on ? 'wrong' : good ? 'good' : 'late', this.arm.strain, aim.on && Math.abs(off) <= perfect, !aim.on || good ? null : off < 0 ? 'early' : 'late');
  }
  /** Where on this rock people point, and whether that is the glint. Keys without a mouse on the rock take the glint. */
  private aim(rock: Rock): { point: THREE.Vector3; on: boolean } | null {
    const { glint } = rock;
    if (this.way === 'timing') return glint && { point: this.world(rock, glint.corner), on: true };
    const hit = this.mouse && this.under(this.mouse.x, this.mouse.y), mine = hit?.rock === rock ? hit.point : null;
    if (this.keyed && !mine) return glint && { point: this.world(rock, glint.corner), on: true };
    const on = !!this.mouse && this.onGlint(rock, this.way === 'mouse' && glint ? this.ringAt(rock, this.loose(rock)) : this.pointed(this.mouse));
    return on ? { point: this.world(rock, glint!.corner), on } : mine && { point: mine, on };
  }
  /** How much of the way from the glint to the mouse the ring on the mouse keeps: 0 when it snaps to the glint, 1 when it is right at the mouse. More snapping reaches further, and all of it takes the whole rock. */
  private loose(rock: Rock) {
    if (this.snap === 0) return 1;
    if (this.snap === 1 && this.under(this.mouse!.x, this.mouse!.y)?.rock === rock) return 0;
    const far = this.fromGlint(rock).length(), snaps = 0.22 + 0.9 * this.snap;
    // Around the place where it snaps, it comes along with the mouse again little by little.
    return clamp((far - snaps) / 0.3);
  }
  /** The way from the glint to the mouse, as it looks on the screen. */
  private fromGlint(rock: Rock) { const off = this.pointed(this.mouse!).sub(this.world(rock, rock.glint!.corner)); return off.addScaledVector(TO_CAMERA, -off.dot(TO_CAMERA)); }
  /** Where the ring on the mouse is, with this much of the way left. */
  private ringAt(rock: Rock, loose: number) { return this.world(rock, rock.glint!.corner).addScaledVector(this.fromGlint(rock), loose); }
  /** A point of the ground that lies under this one of the screen. Only good for comparing on the screen, with `apart`. */
  private pointed(at: { x: number; y: number }) { const g = this.view.ground(at.x, at.y); return new THREE.Vector3(g.x, 0, g.z); }
  /** Whether a press was on the glint. */
  private onGlint(rock: Rock, at: THREE.Vector3 | null) { return !!rock.glint && !!at && this.apart(at, this.world(rock, rock.glint.corner)) < AIMS[this.way][matchMedia('(pointer: coarse)').matches ? 1 : 0]; }
  /** The rock in reach becomes the one people work at, from where they stand. */
  private adopt(rock: Rock) {
    this.sideOf(rock); this.rock = rock; this.tellOdds();
    // Its glint must not be behind them.
    const { right } = this.view.axes, at = rock.glint && rock.kind.at[rock.glint.corner]!;
    if (at && Math.abs(at.x * right.x + at.z * right.z) > 0.52) this.nextGlint(rock, null, this.now);
  }
  private sideOf(rock: Rock) { const { x, z } = this.game.position, { right } = this.view.axes; this.side = (x - rock.x) * right.x + (z - rock.z) * right.z > 0 ? 1 : -1; }
  private go(rock: Rock) {
    // A step to its side is no reason for the camera to move. A walk from further away is.
    this.still = this.near(rock) ? this.now : -1e9;
    this.sideOf(rock);
    this.rock = rock; this.tellOdds(); this.blow = null; this.press = null; this.going = { rock, stuck: 0, was: Infinity };
  }
  private standAt(rock: Rock) { const { right, down } = this.view.axes; return { x: rock.x + right.x * this.side * 1.36 + down.x * 0.42, z: rock.z + right.z * this.side * 1.36 + down.z * 0.42 }; }
  /** The step for the walk to a rock, or the one that people asked for by themselves. Rocks stop both. */
  steer(own: Move | null): Move | null {
    const { x, z } = this.game.position;
    // From the start of a swing until people let go, and the pickaxe is down, they stay where they are.
    if (own && !this.going && this.rock && (this.blow || this.isDown && this.near(this.rock))) return null;
    let move = own;
    if (own) { this.going = null; this.touched = this.still = -1e9; }
    else if (this.going) {
      const to = this.standAt(this.going.rock), dx = to.x - x, dz = to.z - z, far = Math.hypot(dx, dz);
      this.going.stuck = far < this.going.was - 0.02 ? 0 : this.going.stuck + 1; this.going.was = Math.min(far, this.going.was);
      if (far < 0.16 || (this.going.stuck > 6 && this.near(this.going.rock))) { this.arrive(); return null; }
      if (this.going.stuck > 40) { this.going = null; return null; }
      move = { dx: dx / far, dz: dz / far };
    }
    if (!move) return null;
    for (const rock of this.rocks) {
      const dx = x - rock.x, dz = z - rock.z, far = Math.hypot(dx, dz) || 1, into = -(move.dx * dx + move.dz * dz) / far;
      if (rock.broke !== null && this.now > rock.broke || far > 1.16 || into <= 0) continue;
      // Around it instead of into it.
      const sx: number = move.dx + dx / far * into, sz: number = move.dz + dz / far * into, left = Math.hypot(sx, sz), way = left > 0.05 ? 1 / left : 0;
      move = way ? { ...move, dx: sx * way, dz: sz * way } : { ...move, dx: -dz / far, dz: dx / far };
    }
    return { ...move, dx: Math.round(move.dx * 1000) / 1000, dz: Math.round(move.dz * 1000) / 1000 };
  }
  private arrive() {
    const { rock } = this.going!;
    this.going = null; this.rock = rock; this.touched = this.now;
    // People who still hold the button go on with that. Any other press only brought them here.
    if (this.isDown) this.hold();
  }

  // ---- blows ----
  /** How far apart two points look on the screen, in tiles. */
  private apart(a: THREE.Vector3, b: THREE.Vector3) { const d = a.clone().sub(b); return d.addScaledVector(TO_CAMERA, -d.dot(TO_CAMERA)).length(); }
  private world(rock: Rock, corner: number) { return rock.kind.at[corner]!.clone().applyMatrix4(rock.at.matrixWorld); }
  private start(rock: Rock, at: THREE.Vector3 | null, quality: Quality, strain: number, perfect = false, off: Blow['off'] = null) {
    if (this.breathless) return;
    const { kind } = rock, corner = quality !== 'wrong' && rock.glint ? rock.glint.corner : kind.nearest((at ?? this.world(rock, this.favorite(rock))).clone().sub(rock.at.position)), target = at && quality === 'wrong' ? at.clone() : this.world(rock, corner);
    this.blow = { rock, corner, target, aim: aimAt(this.game.position, target), quality, perfect, off, from: Math.max(this.now + (this.arm.up < 0.95 ? FEEL.raise * (1 - this.arm.up) : 0), this.last ? this.last.at + this.last.holds + this.last.lift : 0), strain, turn: this.turn };
    rock.from ??= this.now;
    this.touched = this.now;
    this.sounds.swing(PICKS[this.pick].heavy);
  }
  private tellOdds(rock: Rock | null = this.rock) { const from = rock?.blows ? rock : null; this.panel.odds(oddsOf(rock?.kind.ore ?? 'stone', this.pick, this.luck, from ? from.perfects / from.blows : 0, from?.clean ?? true)); }
  private get breathless() { return this.now < this.winded + STAMINA.winded; }
  /** Where a blow lands that nobody aimed: high on the side that you and the camera see. */
  private favorite(rock: Rock): number {
    const { right } = this.view.axes, gone = rock.kind.first.slice(0, rock.gone); let best = -1, most = -Infinity;
    for (const [k, cells] of rock.kind.cellsAt) {
      const p = rock.kind.at[k]!, n = rock.kind.out[k]!;
      if (n.dot(TO_CAMERA) < 0.3 || [...cells].some(c => gone.includes(c))) continue;
      const worth = p.y * 0.8 + (p.x * right.x + p.z * right.z) * this.side * 0.5 + n.dot(TO_CAMERA) * 0.4 + 0.25 * Math.sin(k * 5.1 + this.strikes * 2.4);
      if (worth > most) { most = worth; best = k; }
    }
    return best;
  }
  /** The next place that glints: where cracks meet, in sight, and some way from the last one. */
  private nextGlint(rock: Rock, from: number | null, at: number) {
    const { kind } = rock, gone = kind.first.slice(0, rock.gone), { right } = this.view.axes, seen = [...kind.cellsAt].filter(([k, cells]) => cells.size > 2 && ![...cells].some(c => gone.includes(c)) && kind.out[k]!.dot(TO_CAMERA) > 0.42 && kind.at[k]!.y > 0.22).map(([k]) => k);
    const free = seen.filter(k => k !== from && (from === null || kind.at[k]!.distanceTo(kind.at[from]!) > 0.42)), close = this.way === 'easy' && from !== null ? free.filter(k => kind.at[k]!.distanceTo(kind.at[from]!) < 0.8) : [], wide = close.length ? close : free.length ? free : seen;
    if (!wide.length) { rock.glint = { corner: this.favorite(rock), at }; return; }
    // Not behind the player, who stands at one side.
    const clear = wide.filter(k => (kind.at[k]!.x * right.x + kind.at[k]!.z * right.z) * this.side < 0.52 && (kind.at[k]!.x * right.x + kind.at[k]!.z * right.z) * this.side > -0.52);
    const all = clear.length ? clear : wide;
    rock.glint = { corner: all[Math.floor(Math.random() * all.length)]!, at };
  }

  private land(blow: Blow) {
    const { rock, corner, target, quality, aim, perfect } = blow, pick = PICKS[this.pick], good = quality === 'good', wrong = quality === 'wrong', { kind } = rock, dir = Math.atan2(rock.x - this.game.position.x, rock.z - this.game.position.z), back = dir + Math.PI;
    if (this.now - this.stroke > RESTS) this.streak = 0;
    const power = good ? GOOD * POWER[Math.min(this.streak, POWER.length - 1)]! * (perfect ? PERFECT : 1) : 1 + 0.5 * blow.strain, blunt = this.wear[this.pick] >= pick.lasts;
    this.streak = good ? this.streak + 1 : 0; this.stroke = this.now; this.strikes++;
    // How well people are doing, from 0 to 1. Everything gets a little bigger with it.
    const flow = good ? Math.min(1, (this.streak - 1) / (POWER.length - 1)) : 0;
    if (wrong) rock.clean = false;
    rock.blows++; if (perfect) rock.perfects++;
    this.tellOdds(rock);
    rock.work += power * (blunt ? 0.5 : 1) / (pick.plain * ORES[kind.ore].tough) + 0.001;
    this.wear[this.pick] = Math.min(pick.lasts, this.wear[this.pick] + WEAR[quality]); this.panel.wear(this.pick, this.wear[this.pick] / pick.lasts);
    if (this.tires) {
      this.stamina = clamp(this.stamina + (good ? STAMINA.good : -STAMINA[quality]));
      if (this.stamina < 0.01) { this.winded = this.now; this.press = this.press && { ...this.press, started: false }; this.sounds.tired(); }
    }
    const breaks = rock.work >= 0.995, hard = good ? 1 : 0;
    this.last = { aim, at: this.now, holds: wrong && !breaks ? FEEL.bites : FEEL.holds[breaks ? 2 : hard] * (good || breaks ? pick.heavy : 1) * (perfect ? 1.35 : 1), lift: good || breaks ? FEEL.lift : wrong ? FEEL.thrown : FEEL.pulls, thrown: wrong && !breaks };
    if (wrong) this.winced = this.now;
    this.blow = null;
    // It is pushed over, and flattened a little by a blow from above.
    const push = SHUDDER.push * (perfect ? 2 + 0.6 * flow : good ? 1.3 + 0.5 * flow : 0.8) * pick.heavy; rock.speed.x += Math.sin(dir) * push; rock.speed.z += Math.cos(dir) * push; rock.speed.flat += push * 0.55;
    this.jolt(dir, breaks ? 0.13 : perfect ? 0.1 + 0.03 * flow : good ? 0.055 + 0.03 * flow : 0.025);
    this.bits.throw('chip', good ? 7 + Math.round(6 * flow) : 3, target.x, target.z, back, 1.1, good ? 3 : 2.3, GRIT, target.y); this.bits.throw('dust', good ? 4 : 2, target.x, target.z, back, 1.4, 1.3, DUST, target.y * 0.8);
    this.sparks.throw(target.x, target.y, target.z, back, good ? 3 : 1, 0.55, PALE, perfect ? 7 : good ? 3 : 2);
    if (good) { this.flashed = { at: this.now, size: perfect ? 0.62 + 0.14 * flow : 0.24, perfect }; for (const f of [...this.flash, ...this.ripple]) f.position.copy(target).addScaledVector(TO_CAMERA, 0.6); rock.shine = perfect ? 1.7 : 0.8; }
    if (perfect) { this.bits.throw('petal', 8, target.x, target.z, back, 2.6, 3.4, [GOLD, CREAM], target.y); this.sounds.perfect(this.streak - 1); }
    this.panel.hit(perfect ? 'Perfect!' : good ? 'Good' : wrong ? 'Missed' : blow.off === 'early' ? 'Too early' : 'Too late', good && this.streak > 1 ? `${this.streak} in a row` : '', perfect ? 'perfect' : good ? 'good' : wrong ? 'miss' : '', this.view.onScreen({ x: target.x, y: target.y + 0.5, z: target.z }));
    this.sounds.strike(hard, this.streak - 1, pick.heavy, ORES[kind.ore].rings);
    if (wrong) { this.sounds.clank(pick.heavy); const { x, z } = this.game.position; this.panel.missed(this.view.onScreen({ x, y: 1.5, z }), this.side, this.tires); }
    if (breaks) { rock.cracks.all(this.now, 1); 
      rock.find = this.wanted ?? roll(oddsOf(kind.ore, this.pick, this.luck, rock.perfects / rock.blows, rock.clean));
      const swells = rock.find ? REVEAL[rock.find].swells : 0;
      rock.broke = this.now + this.last.holds + swells; rock.glint = null; rock.shine = 1.6; this.sounds.runs(0.12);
      if (rock.find) { this.wanted = null; this.panel.nextAgain(); rock.cracks.tint(TREASURES[kind.ore][rock.find].light); this.sounds.swells((this.last.holds + swells) / 1000, rock.find === 'epic'); if (rock.find === 'epic') this.panel.dims(this.view.onScreen({ x: rock.x, y: 0.7, z: rock.z })); }
      return;
    }
    // Cracks run out from where it struck. After a good blow they go on to the next place.
    for (const [k, steps] of kind.around(corner, good ? 5 : 3)) rock.cracks.crack(k, good ? 1 : 0.62, this.now + steps * 14);
    let ran = 0.08;
    if (good || !rock.glint) {
      this.nextGlint(rock, corner, 0);
      const way = kind.path(corner, rock.glint!.corner, kind.first.slice(0, rock.gone));
      way.forEach((k, i) => rock.cracks.crack(k, 1, this.now + 15 + i * 11)); ran = 0.015 + way.length * 0.011;
      rock.glint!.at = this.now + Math.min(ran * 1000 + 15, 130); // before the pickaxe is up again, so that people who hold on just go on
    }
    this.sounds.runs(ran);
    // Big pieces come off on the way, and what is inside shows through.
    const due = rock.work > 0.62 ? 2 : rock.work > 0.3 ? 1 : 0;
    while (rock.gone < due) { this.shed(rock, kind.first[rock.gone]!, dir); rock.gone++; if (rock.glint && [...kind.cellsAt.get(rock.glint.corner)!].some(c => kind.first.slice(0, rock.gone).includes(c))) this.nextGlint(rock, corner, this.now + 100); }
  }
  private shed(rock: Rock, cell: number, dir: number) {
    const shell = rock.kind.shells.find(s => s.cell === cell); if (!shell) return;
    this.fly(rock, shell, 1.7, 1.5, dir); this.sounds.falls();
  }
  private fly(rock: Rock, shell: Shell, out: number, up: number, dir: number) {
    const at = shell.middle.clone().add(rock.at.position), way = shell.middle.clone().setY(0).normalize(), hard = 0.75 + Math.random() * 0.5;
    this.flying.push({ shell, at, speed: new THREE.Vector3(way.x * out * hard + Math.sin(dir) * 0.5, up * (0.7 + Math.random() * 0.6) + shell.middle.y * 0.9, way.z * out * hard + Math.cos(dir) * 0.5), turn: new THREE.Quaternion(), axis: new THREE.Vector3(way.z, (Math.random() - 0.5) * 0.8, -way.x).normalize(), spin: 2.5 + Math.random() * 4, age: 0, life: 1 + Math.random() * 0.5 });
  }
  private burst(rock: Rock) {
    const { kind } = rock, dir = Math.atan2(rock.x - this.game.position.x, rock.z - this.game.position.z), good = rock.clean, took = this.now - (rock.from ?? this.now);
    for (const shell of kind.shells) if (!kind.first.slice(0, rock.gone).includes(shell.cell)) this.fly(rock, shell, 2.5, 2.1, dir);
    this.bits.throw('dust', 16, rock.x, rock.z, 0, Math.PI, 2.8, DUST, 0.15, 0.5); this.bits.throw('chip', 14, rock.x, rock.z, 0, Math.PI, 3.6, GRIT, 0.5, 0.3);
    if (good) this.bits.throw('petal', 9, rock.x, rock.z, 0, Math.PI, 3, [ORES[kind.ore].main, ORES[kind.ore].pale], 0.6, 0.2);
    this.view.forest?.gust(rock.x, rock.z, 3, (dx, dz, away) => { const k = 13 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
    this.jolt(dir, 0.1); this.slow = this.now; this.sounds.breaks(good, PICKS[this.pick].heavy); if (kind.ore === 'dawnsilver') this.sounds.dawn();
    // Beside something rare, the usual things lie around in full sight, and go into the bag after it.
    const times = rock.find && REVEAL[rock.find], later = times ? (times.rises + times.stays + 450) / 1000 : 0;
    const hop = (item: Find, size: number, high = 0) => {
      const a = Math.random() * Math.PI * 2, far = (0.5 + Math.random() * 0.6) * (times ? 1.6 : 1);
      this.drops.push({ item, size, at: new THREE.Vector3(rock.x, 0.4 + high * 0.1, rock.z), speed: new THREE.Vector3(Math.sin(a) * far, 3.1 + Math.random() * 0.9 + high, Math.cos(a) * far), age: 0, waits: 0.72 + later + this.drops.length * (times ? 0.13 : 0.075) + high * 0.12, landed: false, turn: Math.random() * 6 });
    };
    for (let i = 0; i < 3; i++) hop('stone', 0.8);
    if (kind.ore === 'stone') { if (good) for (let i = 0; i < 2; i++) hop('stone', 0.95, 0.4); }
    else { hop(kind.ore, good ? 1.2 : 0.7, 1.1); if (good) hop(kind.ore, 0.8, 0.5); }
    this.panel.mined(this.way, took);
    if (rock.find) this.reveal(rock, rock.find);
    else { const what = this.yields(rock); this.panel.tell(what[0]!.toUpperCase() + what.slice(1), '', good ? 'good' : '', this.view.onScreen({ x: rock.x, y: rock.kind.high + 0.75, z: rock.z }), 1500); }
  }
  /** What a rock always gives, whatever else was in it. */
  private yields(rock: Rock) { const { ore } = rock.kind; return ore === 'stone' ? `${rock.clean ? 5 : 3} stones` : `${rock.clean ? 'whole' : 'chipped'} ${ORES[ore].name}`; }
  /** Something rare was in there. */
  private reveal(rock: Rock, rarity: Rarity) {
    const { ore } = rock.kind, { name, light } = TREASURES[ore][rarity], epic = rarity === 'epic', times = REVEAL[rarity];
    this.keep();
    this.shown = { ore, rarity, at: new THREE.Vector3(rock.x, 0.45, rock.z), from: this.now };
    for (const m of this.rays) (m.material as THREE.MeshBasicMaterial).color.set(light);
    this.bits.throw('petal', epic ? 30 : 12, rock.x, rock.z, 0, Math.PI, epic ? 4.6 : 3.4, [light, CREAM], 0.7, 0.2);
    this.jolt(0, epic ? 0.2 : 0.12);
    this.panel.tell(name, epic ? 'Extremely rare!' : 'Rare!', rarity, this.view.onScreen({ x: rock.x, y: epic ? 2.85 : 2.55, z: rock.z }), times.rises + times.stays, `+ ${ore === 'stone' ? '' : `${rock.clean ? 2 : 1} ${ORES[ore].name} + `}${ore === 'stone' && rock.clean ? 5 : 3} stones`);
    if (epic) this.sounds.epic(); else this.sounds.star();
  }
  /** What is still up there goes into the bag. */
  private keep() {
    if (!this.shown) return;
    const { rarity } = this.shown; this.shown = null;
    this.panel.gotRare(rarity); this.panel.dims(null); this.sounds.kept(rarity === 'epic');
  }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- every picture ----
  /** Which way you look, for as long as you are at a rock. */
  get facing(): number | null { return this.here() && !this.going && this.now - this.touched < 3000 ? this.turn : null; }

  frame(now: number, elapsed: number) {
    this.now = now;
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, me = this.game.me;
    if (!me) return;
    if (!this.cleared) { this.cleared = true; for (const r of this.rocks) this.clear(Math.floor(r.x), Math.floor(r.z)); }
    if (!this.rock && !this.started) { this.rock = this.rocks[1]!; this.side = -1; }
    // Time runs slowly for a moment when a rock breaks, and then catches up.
    const since = now - this.slow, tempo = since < 260 && !this.calm.matches ? 0.3 + 0.7 * smooth(clamp((since - 110) / 150)) : 1;
    if (this.blow || this.isDown && this.here() && !this.going) this.still = now;
    // Whoever walks up to a rock has it in view before the first swing.
    if (!this.going && !this.isDown && !this.blow && now - this.still > STILL) { const next = this.nearest(); if (next && next !== this.rock && this.near(next)) this.adopt(next); }
    this.act(seconds);
    this.pose(me, seconds);
    for (const rock of this.rocks) this.tend(rock, seconds);
    this.drawRocks();
    this.drawFlying(seconds * tempo); this.drawDrops(seconds * tempo, me.shown);
    this.drawMarks(seconds);
    this.bits.frame(seconds * tempo); this.sparks.frame(seconds * tempo);
    const kicked = now - this.kick.at, push = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    this.view.nudge.x = this.kick.x * push; this.view.nudge.z = this.kick.z * push;
    this.camera(me.shown);
    this.panel.stamina(this.stamina, this.breathless, this.tires && (this.stamina < 0.995 || this.breathless) ? this.view.onScreen({ x: me.shown.x, y: 1.55, z: me.shown.z }) : null, this.side);
    this.panel.frame(now);
  }
  private camera(me: { x: number; z: number }) {
    // On the way to a rock, it already goes to where people will stand.
    const { x, z } = this.going ? this.standAt(this.going.rock) : me;
    const at = this.rock ?? QUARRY, near = this.rock && Math.hypot(x - at.x, z - at.z) < 5 ? 0.6 : 0.25, zoom = this.view.zoomed / (innerWidth < innerHeight ? 14 : 16);
    // Nothing moves on the screen while people aim and swing, except for the jolt of a hit.
    if (this.now - this.still < STILL && this.view.look) { this.view.look = { ...this.view.look, pace: 1e9 }; return; }
    this.view.look = { x: x + (at.x - x) * near, z: z + (at.z - z) * near, wide: 5.4 * zoom, deep: 11.6 * zoom, pace: 380 };
  }
  private act(seconds: number) {
    const { now, press, blow, last } = this, rock = this.here();
    if (now - Math.max(this.stroke, this.touched) > STAMINA.after || this.breathless) this.stamina = clamp(this.stamina + seconds * (this.breathless ? STAMINA.back * 1000 / STAMINA.winded : STAMINA.rests));
    if (blow) { if (now >= blow.from + FEEL.fall) this.land(blow); }
    else if (rock && !this.breathless && !(last && now < last.at + last.holds)) {
      const free = !last || now > last.at + last.holds + last.lift * 0.75;
      if (press && !press.started && free && rock.glint && now > rock.glint.at) { press.started = true; press.at = now; rock.from ??= now; }
      if (press?.started) {
        this.touched = now;
        const share = clamp((now - press.at) / press.sweet), over = now - press.at - press.sweet - this.timeFor(rock).right;
        // Held for too long, the arms get tired, and soon the pickaxe comes down by itself.
        this.arm.strain = over > 0 ? Math.max(0.35, 1 - over / 400) : out3(share);
        this.sounds.strain(over > 0 ? null : share);
        if (over > 420) { this.letGo(press); this.hold(); }
      }
    }
    if (!blow && !press?.started) this.arm.strain = Math.max(0, this.arm.strain - seconds * 5);
    if (!rock) { if (!this.going && this.press) this.press = null; this.sounds.strain(null); }
  }
  private pose(me: NonNullable<Game['me']>, seconds: number) {
    const { now, blow, last } = this, rock = this.here();
    me.holds = PICKS[this.pick].item; me.drawn = 1; me.flash = 0;
    if (rock && !blow && !this.going) { const to = Math.atan2(rock.x - me.shown.x, rock.z - me.shown.z), gap = wrap(to - this.turn); if (!last || now > last.at + last.holds) this.turn += gap * (1 - Math.exp(-seconds * 12)); }
    else if (!blow) this.turn = me.shown.facing;
    const wants = !this.breathless && (blow || (rock && !this.going && now - this.touched < FEEL.waits) || this.press) ? 1 : 0;
    const rate = blow ? 1000 / FEEL.raise : wants ? 4.5 : 2.6;
    this.arm.up = clamp(this.arm.up + (wants ? rate : -rate) * seconds);
    const lifts = last ? clamp((now - last.at - last.holds) / last.lift) : 1;
    let lean = 0;
    if (blow && now >= blow.from) {
      const t = clamp((now - blow.from) / FEEL.fall); lean = t;
      this.arm.up = 1; this.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(t); me.pose = falling(t, blow.aim, blow.strain, this.turn); this.lunge = blow.aim.lunge;
    } else if (last && now < last.at + last.holds) { me.pose = biting(last.aim, (now - last.at) / last.holds); this.turn = last.aim.turn; lean = 1; this.arm.up = 1; }
    else if (last?.thrown && lifts < 1 && !me.walking) {
      // Thrown back over the shoulder at once, further than people meant, and then slowly steady again.
      const t = lifts, back = clamp(t / 0.22), over = t < 0.22 ? out3(back) : Math.exp(-(t - 0.22) * 5) * Math.cos((t - 0.22) * 9);
      me.pose = raised({ up: 1, strain: clamp(over) }, this.turn + 0.18 * Math.max(0, over), now, last.aim, back); lean = 1 - out3(back);
      const away = 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.15)); me.shown.x -= Math.sin(this.turn) * away; me.shown.z -= Math.cos(this.turn) * away;
    } else if (last && lifts < 1 && !me.walking) { me.pose = raised(this.arm, this.turn, now, last.aim, lifts); lean = 1 - smooth(lifts); }
    else { me.pose = this.arm.up > 0.01 ? raised(this.arm, this.turn, now, null, 1) : null; if (me.walking) this.last = null; }
    // Eyes shut for a moment after a bad blow, and while out of breath.
    if (me.pose && (now - this.winced < FEEL.winces || this.breathless)) me.pose = { ...me.pose, asleep: true };
    me.shown.x += this.lunge.x * lean; me.shown.z += this.lunge.z * lean;
  }
  /** What a rock does by itself: shudders, breaks, and comes back. */
  private tend(rock: Rock, seconds: number) {
    const { now } = this, { tilt, speed } = rock;
    for (let left = seconds; left > 1e-6; left -= 0.008) for (const k of ['x', 'z', 'flat'] as const) { const step = Math.min(left, 0.008); speed[k] -= (tilt[k] * SHUDDER.stiff + speed[k] * SHUDDER.slows) * step; tilt[k] += speed[k] * step; }
    if (rock.broke !== null) {
      if (now >= rock.broke && rock.work > 0) { this.burst(rock); rock.work = 0; }
      // Never under the feet of someone who stands there.
      if (now < rock.broke + FEEL.grows || now > rock.broke && Math.hypot(this.game.position.x - rock.x, this.game.position.z - rock.z) < 1.15) { if (now < rock.broke) rock.cracks.frame(now, seconds, rock.kind.first.slice(0, rock.gone), rock.find ? 0.06 + 0.07 * clamp(1 - (rock.broke - now) / REVEAL[rock.find].swells) : 0.06, rock.shine); return; }
      const free = this.kinds.filter(k => !this.rocks.some(r => r !== rock && r.kind === k) && k !== rock.kind && !(k.ore === 'dawnsilver' && this.rocks.some(r => r !== rock && r.kind.ore === 'dawnsilver')));
      rock.kind = free[Math.floor(Math.random() * free.length)] ?? rock.kind; rock.cracks.reset(rock.kind);
      Object.assign(rock, { broke: null, gone: 0, clean: true, blows: 0, perfects: 0, find: null, from: null, glint: null, shine: 0, grown: now }); if (rock === this.rock) this.tellOdds();
      if (this.near(rock)) this.sounds.grows();
      this.bits.throw('dust', 7, rock.x, rock.z, 0, Math.PI, 1.6, DUST, 0.08, 0.6);
    }
    if (!rock.glint && now > rock.grown + 350) this.nextGlint(rock, null, now);
    rock.shine = Math.max(0, rock.shine - seconds * 2.4);
    rock.cracks.frame(now, seconds, rock.kind.first.slice(0, rock.gone), 0.026 + 0.03 * rock.work, rock.shine);
  }
  private drawRocks() {
    const { now } = this, places = new Map<Batch, THREE.Matrix4[]>(), tip = new THREE.Vector3();
    for (const { bodies } of this.kinds) for (const { solid, glow } of bodies) { places.set(solid, []); places.set(glow, []); }
    for (const rock of this.rocks) {
      const stands = rock.broke === null || now < rock.broke, up = clamp((now - rock.grown) / 420), rise = up < 1 ? 1 - (1 - up) ** 3 + 0.12 * Math.sin(up * Math.PI) : 1;
      rock.cracks.group.visible = stands;
      if (!stands) continue;
      const { at, tilt } = rock, flat = 1 - clamp(tilt.flat * 0.9), wide = 1 / Math.sqrt(flat);
      at.quaternion.setFromAxisAngle(tip.crossVectors(UP, tip.set(tilt.x, 0, tilt.z)).normalize(), Math.hypot(tilt.x, tilt.z)); if (!Number.isFinite(at.quaternion.x)) at.quaternion.identity();
      // Just before it breaks it swells, as if something inside pushed.
      const swells = rock.broke === null ? 1 : 1 + 0.05 * clamp(1 - (rock.broke - now) / 120), late = rock.find && rock.broke !== null && !this.calm.matches ? clamp(1 - (rock.broke - now) / (REVEAL[rock.find].swells + 150)) : 0;
      at.position.set(rock.x + Math.sin(now / 11) * 0.022 * late, 0, rock.z + Math.cos(now / 13) * 0.022 * late);
      at.scale.set(wide * swells, flat * rise * swells, wide * swells); at.updateMatrix(); at.updateMatrixWorld(true);
      const { solid, glow } = rock.kind.bodies[rock.gone]!;
      places.get(solid)!.push(at.matrix.clone()); places.get(glow)!.push(at.matrix.clone());
    }
    for (const [batch, all] of places) batch.place(all);
  }
  private drawFlying(seconds: number) {
    const places = new Map<Batch, THREE.Matrix4[]>(), more = new THREE.Quaternion();
    this.flying = this.flying.filter(f => f.age < f.life);
    for (const f of this.flying) {
      f.age += seconds; f.speed.y -= 11 * seconds; f.at.addScaledVector(f.speed, seconds); f.turn.premultiply(more.setFromAxisAngle(f.axis, f.spin * seconds));
      const low = f.shell.size * 0.34;
      if (f.at.y < low) {
        if (f.speed.y < -1.2) this.bits.throw('dust', 1, f.at.x, f.at.z, 0, Math.PI, 0.8, DUST);
        f.at.y = low; f.speed.set(f.speed.x * 0.5, f.speed.y < -0.8 ? -f.speed.y * 0.3 : 0, f.speed.z * 0.5); f.spin *= 0.45;
      }
      const size = clamp((f.life - f.age) / 0.28);
      const all = places.get(f.shell.batch) ?? []; places.set(f.shell.batch, all); all.push(new THREE.Matrix4().compose(f.at, f.turn, new THREE.Vector3().setScalar(Math.max(0.001, size * 0.82))));
    }
    for (const { shells } of this.kinds) for (const { batch } of shells) batch.place(places.get(batch) ?? []);
  }
  private drawDrops(seconds: number, me: { x: number; z: number }) {
    const places = new Map<Find, THREE.Matrix4[]>([...this.items.keys()].map(k => [k, []])), to = new THREE.Vector3(me.x, 0.6, me.z), away = new THREE.Vector3(), turn = new THREE.Quaternion();
    let shown = 0;
    for (const d of [...this.drops]) {
      d.age += seconds;
      let size = d.size;
      if (d.age > d.waits) {
        // To whoever mined it, faster and faster.
        const q = d.age - d.waits, far = away.subVectors(to, d.at).length(), step = (1.5 + q * 26) * seconds;
        size *= clamp(0.45 + far * 0.6);
        if (far < step + 0.12) { this.drops.splice(this.drops.indexOf(d), 1); this.collect(d); continue; }
        d.at.addScaledVector(away, step / far); d.at.y += seconds * 1.2 * clamp(1 - q * 4);
      } else {
        d.speed.y -= 12 * seconds; d.at.addScaledVector(d.speed, seconds);
        if (d.at.y < 0.02) { d.at.y = 0.02; d.speed.set(d.speed.x * 0.4, d.speed.y < -1.6 ? -d.speed.y * 0.34 : 0, d.speed.z * 0.4); d.landed = true; }
      }
      turn.setFromEuler(new THREE.Euler(-0.2, 0.733 + (d.landed ? 0.3 * Math.sin(d.turn) : (d.age * 5 + d.turn) * (d.age < d.waits ? 1 : 0)), 0, 'YXZ'));
      places.get(d.item)!.push(new THREE.Matrix4().compose(d.at, turn, new THREE.Vector3().setScalar(size)));
      if (isOre(d.item) && d.item !== 'stone' && d.size > 1 && shown < this.stars.length) {
        const s = this.stars[shown++]!; s.visible = true; s.position.copy(d.at); s.position.y += 0.3 * size;
        s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.16 * Math.sin(Math.PI * ((this.now / 480) % 1)) + 0.001);
      }
    }
    shown = this.drawShown(places, to, shown);
    for (; shown < this.stars.length; shown++) this.stars[shown]!.visible = false;
    for (const [item, all] of places) for (const batch of this.items.get(item)!) batch.place(all);
  }
  /** The rare find in the air, with its light. Says how many stars are in use. */
  private drawShown(places: Map<Find, THREE.Matrix4[]>, to: THREE.Vector3, stars: number): number {
    const { shown, now } = this;
    for (const m of this.rays) m.visible = !!shown;
    if (!shown) return stars;
    const { rarity, ore, from } = shown, { rises, stays } = REVEAL[rarity], epic = rarity === 'epic', age = now - from, up = out3(clamp(age / rises)), leaves = clamp((age - rises - stays) / 380);
    if (leaves >= 1) { this.keep(); for (const m of this.rays) m.visible = false; return stars; }
    const at = shown.at.clone(); at.y = 0.45 + 0.75 * up + 0.05 * Math.sin(now / 420) * up; at.lerp(to, leaves * leaves);
    const pop = 1 + 0.35 * Math.sin(Math.PI * clamp(age / rises)), size = (epic ? 1.9 : 1.55) * (0.4 + 0.6 * up) * pop * (1 - 0.7 * leaves * leaves);
    // Seen from the front, and swaying a little, so that people see what it is.
    const spins = (1 - up) * Math.PI * 4;
    places.get(TREASURES[ore][rarity].item)!.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.733 + 0.35 * Math.sin(now / 700) + spins, 0, 'YXZ')), new THREE.Vector3().setScalar(size)));
    this.rays.forEach((m, i) => {
      m.position.copy(at); m.position.y += 0.28 * size; m.position.addScaledVector(TO_CAMERA, -0.55);
      m.quaternion.copy(FACING).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), now / (epic ? 2600 : 3400) * (i ? -1 : 1)));
      m.scale.setScalar(((epic ? 2.1 : 1.4) - 0.3 * i) * (up + 0.12 * Math.sin(now / 260 + i * 2)) * (1 - leaves) + 0.001); (m.material as THREE.MeshBasicMaterial).opacity = (epic ? 0.8 : 0.7) * (1 - leaves);
    });
    for (let i = 0; i < 4 && stars < this.stars.length; i++) {
      const s = this.stars[stars++]!, a = now / 620 + i * 1.57, q = (now / 700 + i * 0.27) % 1;
      s.visible = true; s.position.copy(at); s.position.x += Math.sin(a) * 0.5; s.position.z += Math.cos(a) * 0.5; s.position.y += 0.3 * size + 0.2 * Math.sin(a * 1.7); s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.2 * Math.sin(Math.PI * q) * (1 - leaves) + 0.001);
    }
    return stars;
  }
  private collect({ item }: Drop) {
    this.picked = { step: this.now - this.picked.at < 400 ? this.picked.step + 1 : 0, at: this.now };
    this.sounds.pick(this.picked.step, item !== 'stone'); this.panel.got(item);
  }
  /** The glint, the rings and the flash of a good blow. */
  private drawMarks(seconds: number) {
    const { now, press } = this, rock = this.here();
    this.rocks.forEach((r, i) => {
      const marks = this.glints[i]!, [inkStar, star, halo] = marks, shows = r.broke === null && r.glint && now > r.glint.at && !(this.blow?.rock === r);
      for (const m of marks) m.visible = !!shows;
      if (!shows) return;
      const age = now - r.glint!.at, mine = r !== rock ? 0.72 : press?.started ? 0.6 : 1, pop = mine * (age < 120 ? out3(age / 120) * (1 + 0.5 * Math.sin(age / 120 * Math.PI)) : 1), beat = 1 + 0.13 * Math.sin(now / 150 + i), at = this.world(r, r.glint!.corner).addScaledVector(TO_CAMERA, 0.5), q = ((now + i * 270) % 1100) / 1100;
      for (const m of marks) m.position.copy(at);
      inkStar.scale.setScalar(0.25 * pop * beat + 0.02); star.scale.setScalar(0.215 * pop * beat);
      halo.scale.setScalar(mine * (0.1 + 0.22 * out3(q))); (halo.material as THREE.MeshBasicMaterial).opacity = 0.75 * mine * (1 - q) * clamp(age / 200);
    });
    const charging = rock?.glint && press?.started && !this.blow ? now - press.at - press.sweet : null;
    // In one of the ways the ring closes around the mouse, which has to bring it to the band. A dot stands for the mouse meanwhile.
    const led = charging !== null && this.way === 'mouse' && !!this.mouse && !(this.keyed && this.under(this.mouse.x, this.mouse.y)?.rock !== rock);
    for (const m of [...this.band, ...this.closing]) m.visible = charging !== null;
    for (const m of this.dot) m.visible = led;
    // It glides there instead of jumping. Once there, it holds still while the mouse moves on.
    if (led) { const to = this.loose(rock!); this.slack = this.slack === null ? to : to + (this.slack - to) * Math.exp(-seconds * 35); } else this.slack = null;
    this.canvas.style.cursor = led ? 'none' : '';
    if (charging !== null && rock) {
      const at = this.world(rock, rock.glint!.corner).addScaledVector(TO_CAMERA, 0.5), { right, perfect } = this.timeFor(rock), late = charging > right, inside = Math.abs(charging) <= right, best = Math.abs(charging) <= perfect, on = !!this.aim(rock)?.on, size = Math.max(0.03, MID - charging * PACE), seen = (on ? 1 : 0.4) * clamp((now - press!.at) / 90);
      const [under, band, middle] = this.band as unknown as [THREE.Mesh, THREE.Mesh, THREE.Mesh], [dark, light] = this.closing as unknown as [THREE.Mesh, THREE.Mesh], paint = (m: THREE.Mesh, color: number, opacity: number) => { const to = m.material as THREE.MeshBasicMaterial; to.color.set(color); to.opacity = opacity; };
      const lead = led ? this.ringAt(rock, this.slack!).addScaledVector(TO_CAMERA, 0.5) : at, bright = led ? clamp((now - press!.at) / 90) : seen;
      for (const m of this.band) m.position.copy(at);
      for (const m of [...this.closing, ...this.dot]) m.position.copy(lead);
      paint(under, 0x2b2440, 0.75 * seen); paint(band, late ? 0x8f6f86 : inside ? CREAM : 0xb9a9d6, (inside ? 0.85 : 0.6) * seen); paint(middle, late ? 0xa88874 : GOLD, seen);
      ringOf(under, MID - right * PACE - 0.02, MID + right * PACE + 0.02); ringOf(band, MID - right * PACE, MID + right * PACE); ringOf(middle, MID - perfect * PACE, MID + perfect * PACE); middle.scale.setScalar(best ? 1.06 : 1);
      ringOf(dark, size - 0.032, size + 0.032); ringOf(light, size - 0.017, size + 0.017); paint(dark, 0x2b2440, bright); paint(light, late ? 0xf0876a : 0xffffff, bright);
    }
    const { perfect } = this.flashed, w = perfect ? (now - this.flashed.at) / 380 : 1;
    for (const m of this.ripple) { m.visible = w < 1; m.scale.setScalar(0.15 + 0.95 * out3(clamp(w))); (m.material as THREE.MeshBasicMaterial).opacity = 1 - clamp(w) ** 2; }
    const q = (now - this.flashed.at) / (perfect ? 260 : 150);
    this.flash.forEach((f, i) => { f.visible = q < 1; f.rotation.set(0, 0, 0); f.quaternion.copy(FACING); f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
  }
}
