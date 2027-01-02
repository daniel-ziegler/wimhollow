// Mining as people see it: your own swings, those of friends, and the rocks that crack and break. You hold, a ring closes on the rock, and you let go when it is in the band.
// Your own blow shows at once, judged by the same rules as on the server (rules/mining.ts). A rock breaks only when the server says so.
// ui/features/mining.ts brings what you press, and view/features/mining.ts draws all of this.
import { arms, countBlow, wider } from '../skills';
import * as THREE from 'three';
import type { Move } from '../../rules/land';
import { itemInfo, type ItemId } from '../../rules/items';
import { wrap } from '../../rules/features/imps';
import type { BlowNews, BrokeNews, MiningNews, ShakenNews } from '../../rules/features/mining';
import { wayAround } from '../../rules/features/way';
import { ORES, bestPick, BLOW, breaks, DONE, FINDS, firstFor, isGood, isOre, judge, pickFor, PICKS, POWER, rowAfter, TIGHT, ROCK_REACH, sweetFor, timeFor, workOf, type Ore, type PickId, type Quality, type Rarity } from '../../rules/mining';
import { RARITY_WORDS } from '../../rules/rare';
import { clamp, out3, smooth } from '../../rules/numbers';
import type { Thing } from '../../rules/things';
import { arriving } from '../arriving';
import { pressedAt } from '../pace';
import { closestIn, Seen } from '../seen';
import type { Game, Person } from '../game';
import { fly, shardShape } from '../shards';
import type { Clear } from '../keep-clear';
import { RIGHT as ACROSS, UP as UPWARD } from '../view/ruin/picture';
import { Bits } from '../view/features/bits';
import { BlowSparks, HOT, PALE } from '../view/features/blow-sparks';
import type { Near, Scene } from '../view/features/scene';
import type { ForestView } from '../view/forest/forest';
import { Batch } from '../view/ink';
import { shapeOfItem, soonShown } from '../view/items';
import { hasGround, heightAt, yours } from '../view/mountain/ground';
import { COLORS } from '../view/palette';
import { aName } from '../ui/a-name';
import type { Panel } from './panel';
import { finished, gently } from '../view/ahead';
import { Cracks, RockKind, TINTS, TO_CAMERA, type Shell } from './rock';
import { MiningSounds } from './sounds';
import { Footing } from './footing';
import { aimAt, biting, falling, flung, liftsFor, raised, takesOut, turnsBack, type Aim } from './swing';

/** The small boulders that lie everywhere, see rules/features/boulders.ts. */
const LOOSE = [[0.7, 0.68, 0.64], [0.78, 0.76, 0.7], [0.88, 0.84, 0.78]] as const;
/** Two rocks of each ore, by the `shape` that is saved with them. Of stone there are those three, and then the same three with the Hollow's blue moss (`HOLLOW` below). */
const SIZES: Record<Ore, readonly (readonly [number, number, number])[]> = { stone: [[0.86, 0.9, 0.78], [0.82, 0.92, 0.76], [0.86, 0.9, 0.78], ...LOOSE, ...LOOSE], amber: [[0.84, 0.86, 0.74], [0.78, 1, 0.74]], dawnsilver: [[0.92, 0.98, 0.8], [0.86, 1.02, 0.78]], rose_quartz: [[0.94, 1.02, 0.8], [0.88, 1.08, 0.8]], nightglass: [[0.94, 1.1, 0.8], [0.9, 1.16, 0.82]] };
const SEEDS: Record<Ore, readonly number[]> = { stone: [728, 762, 728, 711, 813, 745, 711, 813, 745], amber: [711, 796], dawnsilver: [745, 813], rose_quartz: [728, 813], nightglass: [796, 745] };

const HOLLOW = 6;

/** Every time in milliseconds. */
const FEEL = {
  /** From carrying the pickaxe to raised, for the first blow at a rock. */ raise: 165,
  /** On the way down. The point lands this long after people let go, when the pickaxe is up. */ fall: 78,
  /** How long it stays in the rock: after a blow at the wrong time, a good one, and the one that breaks it. */ holds: [190, 125, 150],
  /** Up again after a good blow, and after a bad one, where the pickaxe has to be pulled free. */ lift: 170, pulls: 330, /** As it was, see TIGHT. */ pulled: 420,
  /** Off a rock that is too hard: how long it touches it, and how long it takes to be back at the side. */ touches: 34, flung: 620,
  /** A press shorter than this only gets people ready. */ tap: 150,
  /** Held this much too long, the pickaxe comes down by itself. */ tires: 420,
  /** How long the pickaxe stays up when nothing happens. */ waits: 1600,
  /** How long a rock waits for the server's word that it is broken. */ trusts: 1500,
} as const;
/** Stamina, from 0 to 1: what a blow at the wrong time takes, what a good one gives back, and how much comes back each second when nobody strikes. Only this browser knows it: the server counts just the time between blows. */
const STAMINA = { bad: 0.05, good: 0.08, rests: 0.22, after: 800, /** How long people catch their breath once it is all gone, and what they have after it. */ winded: 1700, back: 0.6 };
/** A rock with something rare in it holds together this much longer, while light comes out of its cracks. Then the find rises, stays up there to be looked at, and comes to whoever found it. */
const REVEAL: Record<Rarity, { swells: number; rises: number; stays: number }> = { rare: { swells: 420, rises: 420, stays: 1500 }, epic: { swells: 1150, rises: 700, stays: 3000 } };
/** The light behind each find. */
const LIGHTS: { readonly [I in ItemId]?: number } = { star_iron: 0xb4c8ff, black_opal: 0x9ff5dc, blue_amber: 0x8fd0ff, sunstone: 0xffc06a, moonstone: 0xe2e8ff, star_sapphire: 0x86aaff };
const GRIT = [COLORS.stones[2], COLORS.stones[3], COLORS.stones[4]], DUST = [0xe6d9ba], CREAM = 0xfff3c0, GOLD = 0xffd45f, UP = new THREE.Vector3(0, 1, 0);
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(-40), THREE.MathUtils.degToRad(42), 0, 'YXZ'));
/** Which way right on the screen points along the ground. */
const FLAT = Math.hypot(TO_CAMERA.x, TO_CAMERA.z), RIGHT = { x: TO_CAMERA.z / FLAT, z: -TO_CAMERA.x / FLAT };
/** How a rock shudders: pushed over by a blow, and swinging back once. */
const SHUDDER = { push: 1.5, stiff: 620, slows: 26 };
/** The closing ring moves this many tiles in a millisecond, and is this wide exactly on time. It never stops, so what is left of the band is the time that is left. */
const PACE = 0.00125, MID = 0.36;
/** How far people walk to a rock that they clicked from out of reach, and how close to its middle they stop, in tiles. Within reach they strike from wherever they are. */
const WALKS = 14, BESIDE = 1.33;

interface Flat { x: number; z: number }
/** How far a place on a rock lies towards someone, both seen from the middle of the rock. A place below NEARLY is on the far side. */
const towards = (at: Flat, who: Flat) => (at.x * who.x + at.z * who.z) / (Math.hypot(who.x, who.z) || 1), NEARLY = 0.02;

/** What the screens do for it. */
export interface Links { strike(rock: number, off: number): void; say(text: string): void; onScreen(at: { x: number; y: number; z: number }): { x: number; y: number }; panel: Panel }

interface Rock {
  readonly id: number; readonly ore: Ore; readonly shape: number; readonly x: number; readonly z: number; y: number; readonly at: THREE.Group;
  /** Made once somebody is near. */ kind: RockKind | null; cracks: Cracks | null;
  /** How much of the work is done, from 0 to 1, as people see it and as the server last said. */ work: number; truth: number;
  /** How many cells fell off already. */ gone: number;
  /** Whether it is there to be seen. */ stands: boolean; /** Whether it is close enough to be drawn. */ near: boolean; grown: number;
  /** The server's word that it is broken, and when it bursts. */ broken: BrokeNews | null; bursts: number | null; /** Since when your last blow waits for that word. */ waits: number | null; find: { who: number; rarity: Rarity } | null;
  tilt: { x: number; z: number; flat: number }; speed: { x: number; z: number; flat: number };
  /** The corner that glints, and since when. */ glint: { corner: number; at: number } | null;
  /** Light in the cracks after a good blow. */ shine: number;
}
interface Blow { rock: Rock; corner: number; aim: Aim; quality: Quality; streak: number; /** How far the rock is after it. */ work: number; from: number; /** When it began, and how far the tool was up again by then. */ begun: number; had: number; strain: number; /** Which way they looked before. */ turn: number; /** It was heard coming down. */ swung?: true; /** The rock is too hard for the pickaxe. */ bounces?: true }
/** How wide a square of `squares` is, in tiles. */
const SQUARE = 16;
/** Someone with a pickaxe in their hands. */
interface Miner { /** How far the tool is out, from 0 on the back to 1 in the hand. */ out: number; /** Nothing of it shows. */ rests: boolean; pick: PickId; arm: { up: number; strain: number }; turn: number; readonly feet: Footing; blow: Blow | null; /** The last blow, while the pickaxe is still in the rock or on its way up. */ last: { aim: Aim; at: number; holds: number; lift: number; flung?: true } | null; rock: Rock | null; touched: number }
/** How far the pickaxe is out of the rock again, from 0 to 1. */
const liftedOf = (last: Miner['last'], now: number) => (last ? clamp((now - last.at - last.holds) / last.lift) : 1);
interface Flying { shell: Shell; floor: number; at: THREE.Vector3; speed: THREE.Vector3; turn: THREE.Quaternion; axis: THREE.Vector3; spin: number; age: number; life: number }
interface Drop { item: ItemId; to: number; floor: number; size: number; at: THREE.Vector3; speed: THREE.Vector3; age: number; waits: number; landed: boolean; turn: number }

const flat = (shape: THREE.BufferGeometry, color: number, order: number) => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); mesh.renderOrder = order; mesh.quaternion.copy(FACING); mesh.visible = false; mesh.frustumCulled = false; return mesh; };
/** A star with four points, for a glint. */
function starShape(thin: number) { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? thin : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return new THREE.ShapeGeometry(s); }

/** Rays around a middle, as one flat shape, clearer the further out they are. */
function rayShape(count: number) {
  const at: number[] = [], light: number[] = []; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2, w = Math.PI / count * (i % 2 ? 0.34 : 0.52); at.push(0, 0, 0, Math.sin(a + w), Math.cos(a + w), 0, Math.sin(a - w), Math.cos(a - w), 0); light.push(1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(light, 4));
}
const bandOf = (color: number, order: number) => flat(new THREE.RingGeometry(1, 2, 72, 1), color, order);
/** Gives a ring other edges, so that its line stays as thin at every size. */
function ringOf(mesh: THREE.Mesh, inner: number, outer: number) {
  const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, half = at.count / 2;
  for (let i = 0; i < half; i++) { const a = i / (half - 1) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); at.setXY(i, x * Math.max(0, inner), y * Math.max(0, inner)); at.setXY(i + half, x * outer, y * outer); }
  at.needsUpdate = true;
}

const push = (places: Map<ItemId, THREE.Matrix4[]>, item: ItemId, at: THREE.Matrix4) => { const all = places.get(item); if (all) all.push(at); else places.set(item, [at]); };

/** Tiles: farther than any picture reaches. */
const FAR_OFF = 60;
const slowKind = (ore: Ore, shape: number) => RockKind.slowly(SEEDS[ore][shape]!, ore, SIZES[ore][shape]!, ore === 'stone' && shape >= HOLLOW);

export class Mining implements Scene {
  readonly group = new THREE.Group(); readonly grounded = true; readonly early = true; readonly nudge = { x: 0, z: 0 };
  /** Bits and sparks know no height, so this moves to the height of the rock that was struck last. */
  private readonly low = new THREE.Group();
  private readonly rocks = new Map<number, Rock>(); private readonly kinds = new Map<string, RockKind>(); private listed = -1e9; private moved = true; private known = false;
  /** The same rocks by squares of the land, made again after one came or went, and those of the squares near the picture. */
  private readonly squares = new Map<string, { readonly x: number; readonly z: number; readonly rocks: Rock[] }>(); private readonly around: Rock[] = [];
  private readonly miners = new Map<number, Miner>();
  private readonly bits = new Bits(); private readonly sparks = new BlowSparks(); readonly sounds = new MiningSounds();
  private flying: Flying[] = []; private drops: Drop[] = []; private readonly items = new Map<ItemId, Batch[]>();
  private readonly stars = Array.from({ length: 4 }, () => flat(starShape(0.13), GOLD, 12));
  /** On the rock you are at: a white star over a dark one, and a ring that spreads. */
  private readonly marks = [flat(starShape(0.2), 0x2b2440, 10), flat(starShape(0.15), 0xffffff, 11), flat(new THREE.RingGeometry(0.9, 1, 40), 0xffffff, 10)] as const;
  /** The band that the closing ring has to be in: all of it is good, and the gold middle perfect. */
  private readonly band = [bandOf(0x2b2440, 9), bandOf(0xb9a9d6, 10), bandOf(GOLD, 11)] as const;
  /** The ring that closes, light over dark. */
  private readonly closing = [bandOf(0x2b2440, 12), bandOf(0xffffff, 13)] as const;
  private readonly flash = [flat(starShape(0.34), GOLD, 13), flat(starShape(0.3), CREAM, 14)]; private flashed = { at: -1e9, size: 1, perfect: false };
  /** The splinters of light that a perfect blow sends out, over their line of ink. */
  private readonly ripple = [flat(shardShape(), 0x2b2440, 12), flat(shardShape(), GOLD, 13)];
  /** Light behind a rare find: two fans of rays that turn against each other. */
  private readonly rays = [0, 1].map(() => { const m = flat(rayShape(9), GOLD, 3); Object.assign(m.material, { depthTest: true, vertexColors: true }); return m; });
  /** The rare find that everyone is looking at. */
  private shown: { item: ItemId; rarity: Rarity; to: number; at: THREE.Vector3; floor: number; from: number } | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private forest: ForestView | null = null;
  links: Links | null = null;

  /** Good blows in a row, and when the last blow was. */
  /** What stands under the word for your blow. */ private under = '';
  /** streak: how fast and strong blows are by now, of which a bad one leaves a half. inRow: how many were good without a bad one between. */ private streak = 0; private inRow = 0; private stroke = -1e9; private stamina = 1; private winded = -1e9;
  private side: 1 | -1 = 1; private going: { rock: Rock; /** Only to try it once, because it is too hard. */ tries: boolean; stuck: number; was: number; to: { x: number; z: number }; way: { x: number; z: number }; planned: number } | null = null;
  /** Since when people hold, whether the pickaxe is going up, and how long that takes. */
  private press: { at: number; started: boolean; sweet: number } | null = null; private isDown = false;
  /** When the ring locked into the gold, for this press. */ private locked = -1e9;
  private kick = { x: 0, z: 0, at: -1e9 }; private slow = -1e9; private picked = { step: 0, at: -1e9 }; private now = 0;

  constructor(private readonly game: Game) {
    this.low.add(this.bits.mesh, this.sparks.mesh);
    soonShown(Object.values(ORES).flatMap(o => Object.keys(o.gives) as ItemId[])); soonShown(Object.values(FINDS).flatMap(f => Object.values(f)));
    this.group.add(this.low, ...this.stars, ...this.marks, ...this.band, ...this.closing, ...this.flash, ...this.ripple, ...this.rays);
  }
  onLand(land: ForestView) { this.forest = land; }

  // ---- what the server says ----
  welcome() {
    for (const rock of this.rocks.values()) this.group.remove(rock.at);
    this.rocks.clear(); this.squares.clear(); this.around.length = 0; this.miners.clear(); this.flying = []; this.drops = []; this.shown = null; this.links?.panel.dims(null);
    this.listed = -1e9; this.streak = this.inRow = 0; this.stamina = 1; this.letGoOfAll(); this.moved = true;
  }
  news(sent: unknown) {
    const news = sent as MiningNews;
    this.list(true);
    if ('work' in news && Array.isArray(news.work)) { for (const [id, work] of news.work) { const rock = this.rocks.get(id); if (rock) { rock.truth = work; this.setWork(rock, work); } } return; }
    if ('blow' in news) this.heard(news); else if ('shaken' in news) this.shaken(news); else if ('broke' in news) this.broken(news);
  }
  private heard({ blow: id, by, pick, quality, streak, work }: BlowNews) {
    const rock = this.rocks.get(id), person = this.game.people.get(by);
    if (!rock) return;
    rock.truth = work;
    if (by === this.game.you) { if (!this.mine.blow && rock.waits === null && work < DONE) rock.work = Math.max(rock.work, work); return; }
    if (!person || !rock.kind || !rock.stands) { rock.work = work; return; }
    // Someone else's blow, a moment after they let go.
    const m = this.minerOf(by);
    if (m.blow) this.land(by, m, m.blow); // the last one was still on its way
    m.pick = pick; m.rock = rock; this.start(person, m, rock, quality, streak, work, 1);
  }
  /** A Shockwave of someone's hit a rock. */
  private shaken({ shaken: id, work }: ShakenNews) {
    const rock = this.rocks.get(id); if (!rock) return;
    rock.truth = work; rock.work = work;
    if (!rock.kind || !rock.stands) return;
    this.on(rock); rock.shine = 1.4; rock.speed.flat += SHUDDER.push * 1.4;
    this.bits.throw('chip', 7, rock.x, rock.z, 0, Math.PI, 2.6, GRIT, 0.5, 0.3); this.sounds.near(this.loudness(rock)); this.sounds.runs(0.08);
    if (work >= DONE) return;
    this.crackable(rock).all(this.now, Math.min(1, 0.4 + work * 0.6));
    while (rock.gone < dueAt(rock.work)) { this.shed(rock, rock.kind.first[rock.gone]!, 0); rock.gone++; this.moved = true; }
  }
  private broken(news: BrokeNews) {
    const rock = this.rocks.get(news.broke), { you } = this.game;
    if (!rock) return;
    const own = news.finds.find(([who]) => who === you) ?? news.finds[0];
    rock.broken = news; rock.find = own ? { who: own[0], rarity: own[1] } : null;
    // What you get is in your bag already, but it still has to come out of the rock.
    const got = news.helped.find(([who]) => who === you);
    if (got && rock.stands && rock.kind) for (const item of [...Object.keys(got[2]) as ItemId[], ...(own?.[0] === you ? [FINDS[rock.ore][own[1]]] : [])]) arriving.set(item, performance.now() + 8000);
    if (!rock.kind || !rock.stands) { this.vanish(rock); return; }
    if (this.miners.get(news.by)?.blow?.rock !== rock) this.shatter(rock);
  }

  // ---- the rocks ----
  /** Knows every rock in the world, and which of them are there right now. */
  private list(at_once = false) {
    if (!at_once && this.now - this.listed < 200) return;
    this.listed = this.now;
    const seen = new Set<number>();
    for (const thing of this.game.land.ofKind('ore_rock')) {
      if (!isOre(thing.state.ore)) continue;
      seen.add(thing.id);
      const rock = this.rocks.get(thing.id), stands = !thing.state.gone;
      if (!rock) { this.rocks.set(thing.id, this.make(thing, thing.state.ore, stands)); this.moved = true; this.squares.clear(); continue; }
      if (stands && !rock.stands && !rock.broken) this.grow(rock);
      else if (!stands && rock.stands && !rock.broken && rock.waits === null) this.vanish(rock);
    }
    for (const [id, rock] of this.rocks) if (!seen.has(id)) { this.group.remove(rock.at); this.rocks.delete(id); this.moved = true; this.squares.clear(); }
  }
  private make({ id, x, z, state }: Thing, ore: Ore, stands: boolean): Rock {
    const at = new THREE.Group(), y = heightAt(x, z);
    // It joins the picture once it has something to show (`crackable`): a land has more than a thousand rocks, and each picture looks at everything in it.
    at.position.set(x, y, z); at.updateMatrixWorld(true);
    return { id, ore, shape: Number(state.shape ?? 0) % SIZES[ore].length, x, z, y, at, kind: null, cracks: null, work: 0, truth: 0, gone: 0, stands, near: false, grown: -1e9, broken: null, bursts: null, waits: null, find: null, tilt: { x: 0, z: 0, flat: 0 }, speed: { x: 0, z: 0, flat: 0 }, glint: null, shine: 0 };
  }
  private grow(rock: Rock) {
    Object.assign(rock, { stands: true, grown: this.now, work: 0, truth: 0, gone: 0, glint: null, shine: 0, find: null, bursts: null, waits: null });
    rock.cracks?.reset(rock.kind!); this.moved = true;
    if (rock.kind) { this.on(rock); this.bits.throw('dust', 7, rock.x, rock.z, 0, Math.PI, 1.6, DUST, 0.08, 0.6); if (this.near(rock, 6)) { this.sounds.near(0.6); this.sounds.grows(); } }
  }
  private vanish(rock: Rock) { Object.assign(rock, { stands: false, broken: null, bursts: null, waits: null, glint: null, work: 0, truth: 0, gone: 0 }); this.moved = true; }
  /** Shows a rock as far along as it is, without anybody striking. */
  private setWork(rock: Rock, work: number) {
    rock.work = work; rock.gone = dueAt(work); this.moved = true;
    if (rock.kind && rock.cracks) { rock.cracks.reset(rock.kind); rock.glint = null; if (work > 0) rock.cracks.all(this.now, Math.min(1, 0.3 + work)); }
  }
  /** Kinds that are being made. */
  private readonly making = new Set<string>();
  /** Makes the kinds of rock that stand this close to a place, before the land has them. */
  * readies(things: readonly Thing[], { x, z }: { x: number; z: number }, near: number): Generator<void> {
    for (const { kind, state, ...at } of things) {
      if (kind !== 'ore_rock' || !isOre(state.ore) || state.gone || Math.hypot(at.x - x, at.z - z) > near) continue;
      const shape = Number(state.shape ?? 0) % SIZES[state.ore].length, key = `${state.ore} ${shape}`;
      if (!this.kinds.has(key)) this.keepKind(key, yield* slowKind(state.ore, shape));
    }
  }
  private keepKind(key: string, made: RockKind) { this.kinds.set(key, made); this.group.add(...made.bodies.flatMap(b => [b.solid.group, b.glow.group]), ...made.shells.map(s => s.batch.group)); }
  /** Builds the shape of a rock when somebody comes near: in small parts, except behind the loading screen. */
  private build(rock: Rock) {
    const key = `${rock.ore} ${rock.shape}`, kind = this.kinds.get(key);
    if (!kind) {
      if (this.making.has(key)) return;
      const work = slowKind(rock.ore, rock.shape), done = (made: RockKind) => this.keepKind(key, made);
      const { me } = this;
      // Before the first picture every rock of the world counts as near. Those far away are made in small parts once somebody comes near them.
      if (document.getElementById('loading')) { if (me && Math.hypot(rock.x - me.shown.x, rock.z - me.shown.z) > FAR_OFF) return; done(finished(work)); this.build(rock); } else { this.making.add(key); gently(work, done, () => false); }
      return;
    }
    rock.kind = kind; this.moved = true;
  }
  /** The lines along which it breaks, once it needs them. */
  private crackable(rock: Rock) { if (!rock.cracks) { rock.cracks = new Cracks(rock.kind!); rock.at.add(rock.cracks.group); this.group.add(rock.at); if (rock.work > 0) this.setWork(rock, rock.work); } return rock.cracks; }
  private on(rock: Rock) { this.low.position.y = rock.y; }

  // ---- what people press ----
  private get me() { return this.game.people.get(this.game.you); }
  private get mine() { return this.minerOf(this.game.you); }
  private minerOf(id: number): Miner { let m = this.miners.get(id); if (!m) this.miners.set(id, m = { out: 0, rests: true, pick: 'pick_stone', arm: { up: 0, strain: 0 }, turn: this.game.people.get(id)?.shown.facing ?? 0, feet: new Footing(), blow: null, last: null, rock: null, touched: -1e9 }); return m; }
  /** The pickaxe you would use, or null. */
  get pick() { return bestPick(this.game.bag); }
  /** Whether it is good enough for this rock. */
  breaks(rock: Rock) { return breaks(this.pick, rock.ore); }
  /** The rock under a point of the ground as the mouse sees it. */
  rockAt(ground: { x: number; z: number }): Rock | null {
    const from = new THREE.Vector3(ground.x, yours.lift, ground.z), off = new THREE.Vector3();
    let best: Rock | null = null, front = -Infinity;
    for (const rock of this.rocks.values()) {
      if (!rock.stands || rock.broken || !rock.kind || Math.hypot(rock.x - ground.x, rock.z - ground.z) > 4) continue;
      const { at, out } = rock.kind, under = at.some((p, i) => { if (out[i]!.dot(TO_CAMERA) < 0) return false; off.set(p.x + rock.x, p.y + rock.y, p.z + rock.z).sub(from); return off.addScaledVector(TO_CAMERA, -off.dot(TO_CAMERA)).length() < 0.16; }), near = rock.x * TO_CAMERA.x + rock.z * TO_CAMERA.z;
      if (under && near > front) { front = near; best = rock; }
    }
    return best;
  }
  /** Beside the rock you are mining, a press anywhere close to it goes on with that. */
  engaged(ground: { x: number; z: number }) { const rock = this.here(); return rock && this.now - Math.max(this.mine.touched, this.stroke) < 3500 && Math.hypot(ground.x - rock.x, ground.z - rock.z) < 3.4 ? rock : null; }
  /** Whether people swing, hold or are on their way, so that nothing else is asked of them. */
  /** While people time their blows: no card should come then. */
  get working() { return this.busy || this.now - this.mine.touched < 2500; }
  get busy() { return this.isDown || this.going !== null || this.mine.blow !== null || this.now - this.mine.touched < 900; }
  /** The closest rock to mine, and how far it is. */
  get closest(): { rock: Rock; far: number } | null {
    const { x, z } = this.game.position; let best: Rock | null = null, far: number = ROCK_REACH;
    for (const rock of this.around) { if (Math.abs(rock.x - x) >= far) continue; const d = Math.hypot(rock.x - x, rock.z - z); if (rock.stands && !rock.broken && rock.kind && d < far && this.game.land.reaches(this.game.position, rock)) { best = rock; far = d; } }
    return best && { rock: best, far };
  }
  private here() { const { rock } = this.mine; return rock && rock.stands && !rock.broken && rock.waits === null && this.breaks(rock) && this.near(rock) && this.rocks.get(rock.id) === rock ? rock : null; }
  /** Around the rock you mine, whose corners glint one after the other. Wim keeps clear of it (keep-clear.ts). */
  get clear(): Clear | null {
    const rock = this.here(); if (!rock?.kind) return null;
    let size = this.sizes.get(rock.kind);
    if (!size) { const all = rock.kind.at, up = all.map(p => p.dot(UPWARD)); this.sizes.set(rock.kind, size = { half: Math.max(...all.map(p => Math.abs(p.dot(ACROSS)))) + MID, low: Math.min(...up), high: Math.max(...up) + MID }); }
    return { at: new THREE.Vector3(rock.x, 0, rock.z), ...size };
  }
  private readonly sizes = new WeakMap<RockKind, Omit<Clear, 'at'>>();
  private near(rock: Rock, within: number = ROCK_REACH) { const { x, z } = this.game.position; return Math.hypot(x - rock.x, z - rock.z) < within && this.game.land.reaches(this.game.position, rock); }

  /** Begins to hold at a rock, or walks there first. holds: false for a tap on a button, which is over already. */
  down(rock: Rock, holds = true) {
    const { pick } = this; if (!pick) return;
    if (!breaks(pick, rock.ore)) { this.mine.pick = pick; this.press = null; this.isDown = false; if (this.near(rock)) this.tries(rock); else this.go(rock, true); return; }
    this.mine.pick = pick; this.isDown = holds;
    if (!this.near(rock)) { this.go(rock); return; }
    this.adopt(rock);
    this.going = null; this.mine.touched = this.now;
    if (holds) this.hold();
  }
  /** One blow at a rock that is too hard. Nobody is told, because nothing comes of it: the server would say no as well. */
  private tries(rock: Rock) {
    const { me, mine } = this; this.going = null;
    if (!me || mine.blow || mine.last?.flung && this.now < mine.last.at + FEEL.flung * 0.7) return;
    this.start(me, mine, rock, 'early', 0, rock.work, 0); mine.blow!.bounces = true; mine.rock = null;
  }
  /** It landed there: the pickaxe is thrown back, and the rock hardly moves. */
  private bounced(m: Miner, { rock, corner, aim }: Blow) {
    const { now } = this, target = this.world(rock, corner), y = target.y - rock.y, { x, z } = this.game.position, dir = Math.atan2(rock.x - x, rock.z - z), back = dir + Math.PI;
    m.last = { aim, at: now, holds: FEEL.touches, lift: FEEL.flung, flung: true }; this.stroke = this.hardAt = now; this.on(rock);
    rock.speed.x += Math.sin(dir) * 0.5; rock.speed.z += Math.cos(dir) * 0.5;
    // Away from the rock, unlike every other blow.
    this.jolt(back, 0.09);
    this.sparks.throw(target.x, y, target.z, back, 9, 0.8, HOT, 4); this.bits.throw('dust', 2, target.x, target.z, back, 1.2, 1, DUST, y * 0.8);
    this.sounds.near(1); this.sounds.clinks();
    const first = firstFor(m.pick, rock.ore); this.hardFor = first ? 2500 : 1700;
    this.links?.panel.tooHard(aName(itemInfo(pickFor(rock.ore)).name), first && aName(itemInfo(first).name), this.links.onScreen({ x: rock.x, y: y + 1.05, z: target.z }));
  }
  up() {
    const { press } = this, at = pressedAt();
    this.isDown = false; this.press = null; this.sounds.strain(null);
    if (press?.started && at - press.at > FEEL.tap) this.letGo(press, closestIn(this.seen.span(at), press.at + press.sweet));
  }
  /** Puts the pickaxe down without a blow, such as when an enemy comes. */
  letGoOfAll() { this.isDown = false; this.press = null; this.going = null; this.sounds.strain(null); }
  stopWalking() { this.going = null; }
  private hold() { if (this.now - this.stroke > BLOW.rests) this.streak = this.inRow = 0; this.press = { at: this.now, started: false, sweet: sweetFor(this.streak) }; }
  private readonly seen = new Seen();
  private letGo(press: { at: number; sweet: number }, at: number) {
    const rock = this.here(), { me, mine } = this;
    if (!rock || !me || mine.blow || !rock.glint || this.breathless) return;
    const off = Math.round(at - press.at - press.sweet), { blow: quality, under } = countBlow(judge(off, rock.ore, mine.pick, wider())), before = this.streak, work = Math.min(1, rock.work + workOf(off, before, rock.ore, mine.pick, quality) * arms());
    this.under = under;
    this.streak = rowAfter(before, isGood(quality)); this.inRow = isGood(quality) ? this.inRow + 1 : 0;
    this.links?.strike(rock.id, off);
    this.start(me, mine, rock, quality, this.streak, work, mine.arm.strain);
  }
  /** The rock in reach becomes the one people work at, from where they stand. */
  private adopt(rock: Rock) {
    const { x, z } = this.game.position;
    this.side = (x - rock.x) * RIGHT.x + (z - rock.z) * RIGHT.z > 0 ? 1 : -1; this.mine.rock = rock; this.crackable(rock);
    // Its glint must not be on the far side, unless that is all there is to see.
    const at = rock.glint && rock.kind!.at[rock.glint.corner]!, who = { x: x - rock.x, z: z - rock.z };
    if (!at || towards(at, who) < NEARLY) this.nextGlint(rock, this.game.position, null, this.now);
  }
  private go(rock: Rock, tries = false) { this.press = null; this.going = { rock, tries, stuck: 0, was: Infinity, to: this.standAt(rock), way: this.game.position, planned: 0 }; }
  /** The free place beside a rock that is closest to where people are. */
  private standAt(rock: Rock) {
    const { x, z } = this.game.position, dir = Math.atan2(x - rock.x, z - rock.z);
    const at = (turn: number) => ({ x: rock.x + Math.sin(dir + turn) * BESIDE, z: rock.z + Math.cos(dir + turn) * BESIDE });
    return [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI].map(at).find(to => this.game.land.isFree(to.x, to.z) && this.game.land.reaches(to, rock)) ?? at(0);
  }
  /** The step for the walk to a rock, or the one that people asked for by themselves. From the start of a swing until they let go, and the pickaxe is down, they stay where they are. */
  steer(own: Move | null): Move | null {
    const { going } = this, { x, z } = this.game.position;
    if (own) { if (!going && (this.mine.blow || this.isDown && this.here())) return null; this.going = null; return own; }
    if (!going) return null;
    const { rock, to } = going, far = Math.hypot(to.x - x, to.z - z);
    if (!rock.stands || rock.broken || far > WALKS + 4) { this.going = null; return null; }
    going.stuck = far < going.was - 0.02 ? 0 : going.stuck + 1; going.was = Math.min(far, going.was);
    if (far < 0.16 || (going.stuck > 8 && this.near(rock))) { this.going = null; if (going.tries) { this.tries(rock); return null; } this.adopt(rock); this.mine.touched = this.now; if (this.isDown) this.hold(); return null; }
    if (going.stuck > 60) { this.letGoOfAll(); this.links?.say('You can’t get there from here.'); return null; }
    if (going.planned-- <= 0 || Math.hypot(going.way.x - x, going.way.z - z) < 0.25) { going.way = wayAround(this.game.land, { x, z }, to, WALKS); going.planned = 10; }
    const dx = going.way.x - x, dz = going.way.z - z, long = Math.hypot(dx, dz);
    return long < 0.01 ? null : { dx: Math.round(dx / long * 1000) / 1000, dz: Math.round(dz / long * 1000) / 1000 };
  }
  /** While the words about a blow that bounced off are there, the button makes room for them. */
  get tellsHard() { return this.now - this.hardAt < this.hardFor; } private hardAt = -1e9; private hardFor = 1700;
  private get breathless() { return this.now < this.winded + STAMINA.winded; }

  // ---- blows ----
  private world(rock: Rock, corner: number) { return rock.kind!.at[corner]!.clone().applyMatrix4(rock.at.matrixWorld); }
  private start(who: Person, m: Miner, rock: Rock, quality: Quality, streak: number, work: number, strain: number) {
    const { at, ms } = this.game.arrival(who);
    this.crackable(rock);
    if (!rock.glint) this.nextGlint(rock, at, null, this.now);
    const { corner } = rock.glint!, target = this.world(rock, corner); target.y -= rock.y;
    m.blow = { rock, corner, aim: aimAt(m.feet.from(at), target), quality, streak, work, from: Math.max(this.now + Math.max(ms, m.arm.up < 0.95 ? FEEL.raise * (1 - m.arm.up) : 0), m.last ? m.last.at + m.last.holds + m.last.lift * 0.75 : 0), strain, turn: m.turn, begun: this.now, had: liftedOf(m.last, this.now) };
    m.touched = this.now; m.feet.blow(m.blow.aim, this.now, m.blow.from + FEEL.fall);
  }
  /** The next place that glints: where cracks meet, in sight, on the side of whoever strikes, and some way from the last one. */
  private nextGlint(rock: Rock, who: Flat, from: number | null, at: number) {
    const kind = rock.kind!, gone = kind.first.slice(0, rock.gone), seen = [...kind.cellsAt].filter(([k, cells]) => cells.size > 2 && ![...cells].some(c => gone.includes(c)) && kind.out[k]!.dot(TO_CAMERA) > 0.42 && kind.at[k]!.y > 0.22).map(([k]) => k);
    const others = seen.filter(k => k !== from), all = others.length ? others : seen, away = { x: who.x - rock.x, z: who.z - rock.z }, near = (k: number) => towards(kind.at[k]!, away);
    const good = all.filter(k => near(k) > NEARLY && near(k) < 0.52), fresh = good.filter(k => from === null || kind.at[k]!.distanceTo(kind.at[from]!) > 0.42);
    // From behind the rock, what is in sight lies on the far side, so the closest of it has to do.
    const from_ = fresh.length ? fresh : good.length ? good : all.length ? all.sort((a, b) => near(b) - near(a)).slice(0, 2) : [kind.beside.keys().next().value!];
    rock.glint = { corner: from_[Math.floor(Math.random() * from_.length)]!, at };
  }
  private land(who: number, m: Miner, blow: Blow) {
    if (blow.bounces) { m.blow = null; this.bounced(m, blow); return; }
    const { rock, corner, quality, aim, streak } = blow, { now } = this, person = this.game.people.get(who), own = who === this.game.you, kind = rock.kind!, tints = TINTS[rock.ore], pick = PICKS[m.pick], good = isGood(quality), perfect = quality === 'perfect';
    m.blow = null;
    const target = this.world(rock, corner), y = target.y - rock.y, at = person?.shown ?? this.game.position, dir = Math.atan2(rock.x - at.x, rock.z - at.z), back = dir + Math.PI;
    // How well people are doing, from 0 to 1. Everything gets a little bigger with it.
    const flow = good ? Math.min(1, (streak - 1) / (POWER.length - 1)) : 0;
    rock.work = Math.max(rock.work, blow.work);
    if (own) {
      this.stroke = now; this.stamina = clamp(this.stamina + (good ? STAMINA.good : -STAMINA.bad));
      if (this.stamina < 0.01) { this.winded = now; this.press = this.press && { ...this.press, started: false }; this.sounds.tired(); }
    }
    const breaks = rock.broken !== null || rock.work >= DONE;
    m.last = { aim, at: now, holds: FEEL.holds[breaks ? 2 : good ? 1 : 0]! * (good || breaks ? pick.heavy : 1) * (perfect ? 1.35 : 1), lift: good || breaks ? FEEL.lift : TIGHT.on ? FEEL.pulled : FEEL.pulls };
    // It is pushed over, and flattened a little by a blow from above.
    const force = SHUDDER.push * (perfect ? 2 + 0.6 * flow : good ? 1.3 + 0.5 * flow : 0.8) * pick.heavy; rock.speed.x += Math.sin(dir) * force; rock.speed.z += Math.cos(dir) * force; rock.speed.flat += force * 0.55;
    if (own) this.jolt(dir, breaks ? 0.13 : perfect ? 0.1 + 0.03 * flow : good ? 0.055 + 0.03 * flow : 0.025);
    this.on(rock);
    this.bits.throw('chip', good ? 7 + Math.round(6 * flow) : 3, target.x, target.z, back, 1.1, good ? 3 : 2.3, GRIT, y); this.bits.throw('dust', good ? 4 : 2, target.x, target.z, back, 1.4, 1.3, DUST, y * 0.8);
    this.sparks.throw(target.x, y, target.z, back, good ? 3 : 1, 0.55, PALE, perfect ? 7 : good ? 3 : 2);
    if (good) rock.shine = perfect ? 1.7 : 0.8;
    if (perfect) this.bits.throw('petal', 8, target.x, target.z, back, 2.6, 3.4, [GOLD, CREAM], y);
    this.sounds.near(own ? 1 : this.loudness(rock));
    this.sounds.strike(good ? 1 : 0, streak - 1, pick.heavy, tints.rings);
    if (own) {
      if (perfect) this.sounds.perfect(streak - 1);
      if (good) { this.flashed = { at: now, size: perfect ? 0.8 + 0.16 * flow : 0.32, perfect }; for (const f of [...this.flash, ...this.ripple]) f.position.copy(target).addScaledVector(TO_CAMERA, 0.6); }
      this.links?.panel.hit(quality, (perfect && this.under) || (this.inRow > 1 ? `${this.inRow} in a row` : ''), this.links.onScreen({ x: target.x, y: y + 0.6, z: target.z }));
    }
    const cracks = this.crackable(rock);
    if (breaks) {
      cracks.all(now, 1); rock.shine = 1.6; rock.glint = null; this.sounds.runs(0.12);
      if (rock.broken) this.shatter(rock); else rock.waits = now;
      return;
    }
    // Cracks run out from where it struck. After a good blow they go on to the next place.
    for (const [k, steps] of kind.around(corner, good ? 5 : 3)) cracks.crack(k, good ? 1 : 0.62, now + steps * 14);
    let ran = 0.08;
    if (good || !rock.glint) {
      this.nextGlint(rock, person?.shown ?? this.game.position, corner, 0);
      const way = kind.path(corner, rock.glint!.corner, kind.first.slice(0, rock.gone));
      way.forEach((k, i) => cracks.crack(k, 1, now + 15 + i * 11)); ran = 0.015 + way.length * 0.011;
      rock.glint!.at = now + Math.min(ran * 1000 + 15, 130); // before the pickaxe is up again, so that people who hold on just go on
    }
    this.sounds.runs(ran);
    // Big pieces come off on the way, and what is inside shows through.
    while (rock.gone < dueAt(rock.work)) { this.shed(rock, kind.first[rock.gone]!, dir); rock.gone++; this.moved = true; if (rock.glint && [...kind.cellsAt.get(rock.glint.corner)!].some(c => kind.first.slice(0, rock.gone).includes(c))) this.nextGlint(rock, person?.shown ?? this.game.position, corner, now + 100); }
  }
  /** What others do is quieter, the further off the more. */
  private loudness(rock: Rock) { const { x, z } = this.game.position; return 0.45 * clamp(1.15 - Math.hypot(x - rock.x, z - rock.z) / 14); }
  /** The server says that it is broken: it bursts in a moment, and one with something rare in it a little later. */
  private shatter(rock: Rock) {
    if (rock.bursts !== null) return;
    const { find } = rock, swells = find ? REVEAL[find.rarity].swells : 0, by = this.miners.get(rock.broken!.by), holds = by?.last ? Math.max(0, by.last.at + by.last.holds - this.now) : 0;
    rock.waits = null; rock.bursts = this.now + holds + swells; rock.glint = null; rock.shine = 1.6; this.crackable(rock).all(this.now, 1);
    if (!find) return;
    rock.cracks!.tint(LIGHTS[FINDS[rock.ore][find.rarity]]!); this.sounds.swells((holds + swells) / 1000, find.rarity === 'epic');
    if (find.rarity === 'epic' && this.near(rock, 8)) this.links?.panel.dims(this.links.onScreen({ x: rock.x, y: 0.7, z: rock.z }));
  }
  private shed(rock: Rock, cell: number, dir: number) {
    const shell = rock.kind!.shells.find(s => s.cell === cell); if (!shell) return;
    this.fly(rock, shell, 1.7, 1.5, dir); this.sounds.falls();
  }
  private fly(rock: Rock, shell: Shell, out: number, up: number, dir: number) {
    const at = shell.middle.clone().add(rock.at.position), way = shell.middle.clone().setY(0).normalize(), hard = 0.75 + Math.random() * 0.5;
    this.flying.push({ shell, at, floor: rock.y, speed: new THREE.Vector3(way.x * out * hard + Math.sin(dir) * 0.5, up * (0.7 + Math.random() * 0.6) + shell.middle.y * 0.9, way.z * out * hard + Math.cos(dir) * 0.5), turn: new THREE.Quaternion(), axis: new THREE.Vector3(way.z, (Math.random() - 0.5) * 0.8, -way.x).normalize(), spin: 2.5 + Math.random() * 4, age: 0, life: 1 + Math.random() * 0.5 });
  }
  private burst(rock: Rock) {
    const kind = rock.kind!, { helped, by } = rock.broken!, { you } = this.game, got = helped.find(([who]) => who === you), mine = got !== undefined, whole = (got ?? helped.find(([who]) => who === by))?.[1] ?? true, to = mine ? you : by, at = this.game.people.get(by)?.shown ?? this.game.position, dir = Math.atan2(rock.x - at.x, rock.z - at.z), { main, pale, rings } = TINTS[rock.ore];
    this.on(rock); this.sounds.near(mine ? 1 : this.loudness(rock));
    for (const shell of kind.shells) if (!kind.first.slice(0, rock.gone).includes(shell.cell)) this.fly(rock, shell, 2.5, 2.1, dir);
    this.bits.throw('dust', 16, rock.x, rock.z, 0, Math.PI, 2.8, DUST, 0.15, 0.5); this.bits.throw('chip', 14, rock.x, rock.z, 0, Math.PI, 3.6, GRIT, 0.5, 0.3); this.bits.throw('petal', 9, rock.x, rock.z, 0, Math.PI, 3, [main, pale], 0.6, 0.2);
    this.forest?.gust(rock.x, rock.z, 3, (dx, dz, away) => { const k = 13 * (1 - away / 3) ** 0.7 / Math.max(away, 0.3); return [dx * k, dz * k]; });
    if (mine) { this.jolt(dir, 0.1); this.slow = this.now; }
    this.sounds.breaks(whole, PICKS[this.minerOf(by).pick].heavy); if (rings) this.sounds.dawn();
    // Beside something rare, the usual things lie around in full sight, and go into the bag after it.
    const { find } = rock, times = find && REVEAL[find.rarity], later = times ? (times.rises + times.stays + 450) / 1000 : 0;
    // The find shows by itself.
    const taken = find && FINDS[rock.ore][find.rarity]; let n = 0;
    for (const [item, count] of Object.entries((got ?? helped.find(([who]) => who === by))?.[2] ?? {}).filter(([item]) => item !== taken) as [ItemId, number][]) for (let i = 0; i < count; i++, n++) {
      const a = Math.random() * Math.PI * 2, far = (0.5 + Math.random() * 0.6) * (times ? 1.6 : 1), ore = isOre(item) && item !== 'stone', high = ore ? 0.9 : 0;
      this.drops.push({ item, to, floor: rock.y, size: (ore ? 1.15 - 0.3 * i : 0.8) * (whole ? 1 : 0.68), at: new THREE.Vector3(rock.x, rock.y + 0.4 + high * 0.1, rock.z), speed: new THREE.Vector3(Math.sin(a) * far, 3.1 + Math.random() * 0.9 + high, Math.cos(a) * far), age: 0, waits: 0.72 + later + n * (times ? 0.13 : 0.075) + high * 0.12, landed: false, turn: Math.random() * 6 });
    }
    if (mine && !whole) this.links?.panel.chipped(this.links.onScreen({ x: rock.x, y: 1.5, z: rock.z }));
    if (find) this.reveal(rock, find.who, find.rarity);
    this.vanish(rock);
  }
  /** Something rare was in there. */
  private reveal(rock: Rock, who: number, rarity: Rarity) {
    const item = FINDS[rock.ore][rarity], epic = rarity === 'epic', times = REVEAL[rarity], { you, people } = this.game, light = LIGHTS[item]!;
    this.keep();
    this.shown = { item, rarity, to: who, at: new THREE.Vector3(rock.x, 0, rock.z), floor: rock.y, from: this.now };
    for (const m of this.rays) (m.material as THREE.MeshBasicMaterial).color.set(light);
    this.bits.throw('petal', epic ? 30 : 12, rock.x, rock.z, 0, Math.PI, epic ? 4.6 : 3.4, [light, CREAM], 0.7, 0.2);
    if (who === you) this.jolt(0, epic ? 0.2 : 0.12);
    if (!this.near(rock, 12)) return;
    // A label with its name would cover the next rock, so your own find only shines, and gathering.ts names it at the lower left once it is in the bag.
    if (who !== you) this.links?.panel.tell(itemInfo(item).name, `${RARITY_WORDS[rarity]}!`, rarity, this.links.onScreen({ x: rock.x, y: epic ? 3.1 : 2.8, z: rock.z }), times.rises + times.stays, `Found by ${people.get(who)?.name ?? 'a friend'}`);
    this.sounds.near(who === you ? 1 : 0.6); if (epic) this.sounds.epic(); else this.sounds.star();
  }
  /** What is still up there goes into the bag. */
  private keep() {
    if (!this.shown) return;
    const { rarity, item, to } = this.shown; this.shown = null;
    this.links?.panel.dims(null);
    if (to === this.game.you) { arriving.delete(item); this.sounds.near(1); this.sounds.kept(rarity === 'epic'); }
  }
  private jolt(dir: number, tiles: number) { if (!this.calm.matches) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: this.now }; }

  // ---- every picture ----
  frame(now: number, elapsed: number, near?: Near) {
    this.now = now; this.seen.frame(now, elapsed); this.list();
    const seconds = Math.max(0, Math.min(elapsed, 100)) / 1000, me = this.me;
    let any = this.flying.length + this.drops.length > 0 || this.shown !== null || this.miners.size > 1;
    if (this.known !== hasGround()) { this.known = hasGround(); for (const r of this.rocks.values()) { r.y = heightAt(r.x, r.z); r.at.position.y = r.y; r.at.updateMatrixWorld(true); } this.moved = true; }
    if (this.squares.size === 0 && this.rocks.size) for (const rock of this.rocks.values()) {
      const x = Math.floor(rock.x / SQUARE), z = Math.floor(rock.z / SQUARE), key = `${x},${z}`, square = this.squares.get(key);
      if (square) square.rocks.push(rock); else this.squares.set(key, { x: (x + 0.5) * SQUARE, z: (z + 0.5) * SQUARE, rocks: [rock] });
    }
    // Only the rocks of squares that reach the picture are asked one by one.
    this.around.length = 0;
    for (const { x, z, rocks } of this.squares.values()) {
      if (near?.(x, z, 6.1 + SQUARE * 0.7072) ?? true) this.around.push(...rocks);
      else for (const rock of rocks) if (rock.near) { rock.near = false; this.moved = true; }
    }
    for (const rock of this.around) {
      const soon = near?.(rock.x, rock.z, 6) ?? true, is = soon && (near?.(rock.x, rock.z, 1.5) ?? true);
      if (!rock.kind && soon) this.build(rock);
      if (is !== rock.near) { rock.near = is; this.moved = true; }
      if (is) { any = true; if (rock.kind) this.tend(rock, seconds); }
    }
    this.group.visible = any;
    if (!any || !me) return;
    // Time runs slowly for a moment when a rock breaks, and then catches up.
    const since = now - this.slow, tempo = since < 260 && !this.calm.matches ? 0.3 + 0.7 * smooth(clamp((since - 110) / 150)) : 1;
    this.act(seconds);
    for (const [id, m] of this.miners) {
      const person = this.game.people.get(id);
      if (!person) { this.miners.delete(id); continue; }
      if (m.blow && now >= m.blow.from + FEEL.fall) this.land(id, m, m.blow);
      this.pose(id, person, m, seconds);
    }
    this.drawRocks(); this.drawFlying(seconds * tempo); this.drawDrops(seconds * tempo); this.drawMarks();
    this.bits.frame(seconds * tempo); this.sparks.frame(seconds * tempo);
    const kicked = now - this.kick.at, k = kicked < 400 ? 1.25 * clamp((kicked + 10) / 36) * Math.exp(-kicked / 62) * Math.cos(kicked / 40) : 0;
    this.nudge.x = this.kick.x * k; this.nudge.z = this.kick.z * k;
    const tired = this.stamina < 0.995 && now - Math.max(this.stroke, this.mine.touched) < 6000 || this.breathless;
    this.links?.panel.stamina(this.stamina, this.breathless, tired ? this.links.onScreen({ x: me.shown.x, y: 1.55, z: me.shown.z }) : null, this.side);
  }
  private act(seconds: number) {
    const { now, press, mine } = this, { blow, last } = mine;
    // Whoever walks up to a rock with a pickaxe has it in view before the first swing.
    if (!this.going && !this.isDown && !blow && this.pick) { const next = this.closest?.rock; if (next && this.breaks(next) && next !== this.here()) this.adopt(next); }
    const rock = this.here();
    if (now - Math.max(this.stroke, mine.touched) > STAMINA.after || this.breathless) this.stamina = clamp(this.stamina + seconds * (this.breathless ? STAMINA.back * 1000 / STAMINA.winded : STAMINA.rests));
    if (!blow && rock && !this.breathless && !(last && now < last.at + last.holds)) {
      const free = !last || now > last.at + last.holds + last.lift * 0.75;
      if (press && !press.started && free && rock.glint && now > rock.glint.at) { press.started = true; press.at = now; press.sweet = sweetFor(this.streak); }
      if (press?.started) {
        mine.touched = now;
        const share = clamp((now - press.at) / press.sweet), over = now - press.at - press.sweet - timeFor(rock.ore, mine.pick).right;
        // Held for too long, the arms get tired, and soon the pickaxe comes down by itself.
        mine.arm.strain = over > 0 ? Math.max(0.35, 1 - over / 400) : out3(share);
        this.sounds.near(1); this.sounds.strain(over > 0 ? null : share);
        if (over > FEEL.tires) { this.letGo(press, now); this.hold(); }
      }
    }
    if (!rock) this.sounds.strain(null);
    // Someone who holds on goes to the next rock in reach, or waits for this one to come apart.
    if (!this.isDown) this.press = null;
  }
  private pose(id: number, who: Person, m: Miner, seconds: number) {
    const { now } = this, { blow, last, arm } = m, own = id === this.game.you, rock = own ? this.here() : m.rock?.stands ? m.rock : null, press = own ? this.press : null;
    const wants = !(own && this.breathless) && (blow || (rock && !(own && this.going) && now - m.touched < FEEL.waits) || press && rock);
    if (!blow && !press?.started) arm.strain = Math.max(0, arm.strain - seconds * 5);
    arm.up = clamp(arm.up + (wants ? blow ? 1000 / FEEL.raise : 4.5 : -2.6) * seconds);
    const lifts = last?.flung ? liftedOf(last, now) : liftsFor(liftedOf(last, now), now, blow);
    who.lunge = null;
    if (!blow && lifts >= 1 && arm.up <= 0 && (m.rests || m.out <= 0) && !(own && this.breathless)) { m.rests = true; m.out = who.drawn; if (!own && now - m.touched > 4000) this.miners.delete(id); m.turn = who.shown.facing; m.feet.rest(); return; }
    if (own && this.pick) m.pick = this.pick;
    m.rests = false; m.out = takesOut(m.out, !!(wants || blow) || lifts < 1 || arm.up > 0.6, seconds);
    who.holds = m.pick; who.drawn = m.out; who.off = null;
    if (rock && wants && !blow && !(own && this.going)) { const to = Math.atan2(rock.x - who.shown.x, rock.z - who.shown.z); if (!last || now > last.at + last.holds) m.turn += wrap(to - m.turn) * (1 - Math.exp(-seconds * 12)); } else if (!blow) m.turn += wrap(who.shown.facing - m.turn) * (1 - Math.exp(-seconds * 14));
    let lean = 0;
    if (blow && now >= blow.from) {
      // It may have to be raised first, so the air is heard only as it comes down.
      if (own && !blow.swung) { blow.swung = true; this.sounds.near(1); this.sounds.swing(PICKS[m.pick].heavy); }
      const t = clamp((now - blow.from) / FEEL.fall); lean = t;
      arm.up = 1; m.turn = blow.turn + wrap(blow.aim.turn - blow.turn) * smooth(t); who.pose = falling(t, blow.aim, blow.strain, m.turn);
    } else if (last && now < last.at + last.holds) { who.pose = biting(last.aim, (now - last.at) / last.holds); m.turn = last.aim.turn; lean = 1; arm.up = 1; }
    else if (last?.flung && lifts < 1) { arm.up = blow ? Math.max(0.02, clamp(1 - (blow.from - now) / FEEL.raise)) : 0.02; who.pose = flung(last.aim, lifts, m.turn, blow ? arm.up : 0); lean = 1 - 1.5 * out3(clamp(lifts / 0.3)) + 0.5 * smooth(clamp((lifts - 0.45) / 0.55)); }
    else if (last && lifts < 1) { if (!blow) arm.up = 1; /* It comes all the way up, also when the rock is gone, and only then goes down. */ who.pose = raised(arm, m.turn, now, last.aim, lifts); lean = 1 - smooth(lifts); }
    else { who.pose = raised(arm, blow || wants ? m.turn : turnsBack(m.turn, who.shown.facing, m.out), now, null, 1); if (who.walking || lifts >= 1) m.last = null; }
    if (own && this.breathless) who.pose = { ...who.pose, asleep: true };
    m.feet.put(who, now, seconds, !!blow || !who.walking && (!!wants || lifts < 1), rock ? Math.atan2(rock.x - who.shown.x, rock.z - who.shown.z) : m.turn, (blow ?? last)?.aim.lunge, lean, arm.up);
  }
  /** What a rock does by itself: shudders, and breaks. */
  private tend(rock: Rock, seconds: number) {
    const { now } = this, { tilt, speed } = rock;
    if (rock.waits !== null && now - rock.waits > FEEL.trusts) { rock.waits = null; this.setWork(rock, Math.min(rock.truth, 0.97)); }
    if (rock.bursts !== null && now >= rock.bursts) { this.burst(rock); return; }
    if (!rock.stands || !rock.cracks) return;
    if (Math.abs(tilt.x) + Math.abs(tilt.z) + Math.abs(tilt.flat) + Math.abs(speed.x) + Math.abs(speed.z) + Math.abs(speed.flat) > 1e-4) {
      this.moved = true;
      for (let left = seconds; left > 1e-6; left -= 0.008) for (const k of ['x', 'z', 'flat'] as const) { const step = Math.min(left, 0.008); speed[k] -= (tilt[k] * SHUDDER.stiff + speed[k] * SHUDDER.slows) * step; tilt[k] += speed[k] * step; }
    }
    if (rock.bursts === null) rock.shine = Math.max(0, rock.shine - seconds * 2.4);
    const swells = rock.find && rock.bursts !== null ? 0.06 + 0.07 * clamp(1 - (rock.bursts - now) / REVEAL[rock.find.rarity].swells) : rock.broken || rock.waits !== null ? 0.06 : 0.026 + 0.03 * rock.work;
    rock.cracks.frame(now, seconds, rock.kind!.first.slice(0, rock.gone), swells, rock.shine);
  }
  private drawRocks() {
    const { now } = this;
    const lively = this.around.some(r => r.bursts !== null || now - r.grown < 600); // none of the others is drawn
    if (!this.moved && !lively) return;
    this.moved = lively;
    const places = new Map<Batch, { at: THREE.Matrix4[]; ids: number[] }>(), tip = new THREE.Vector3();
    for (const { bodies } of this.kinds.values()) for (const { solid, glow } of bodies) for (const b of [solid, glow]) places.set(b, { at: [], ids: [] });
    for (const rock of this.rocks.values()) {
      if (rock.cracks) rock.cracks.group.visible = rock.stands;
      if (!rock.stands || !rock.kind || !rock.near) continue;
      const { at, tilt } = rock, up = clamp((now - rock.grown) / 420), rise = up < 1 ? 1 - (1 - up) ** 3 + 0.12 * Math.sin(up * Math.PI) : 1, squash = 1 - clamp(tilt.flat * 0.9), wide = 1 / Math.sqrt(squash);
      at.quaternion.setFromAxisAngle(tip.crossVectors(UP, tip.set(tilt.x, 0, tilt.z)).normalize(), Math.hypot(tilt.x, tilt.z)); if (!Number.isFinite(at.quaternion.x)) at.quaternion.identity();
      // Just before it breaks it swells, as if something inside pushed.
      const left = rock.bursts === null ? Infinity : rock.bursts - now, swells = 1 + 0.05 * clamp(1 - left / 120), late = rock.find && !this.calm.matches ? clamp(1 - left / (REVEAL[rock.find.rarity].swells + 150)) : 0;
      at.position.set(rock.x + Math.sin(now / 11) * 0.022 * late, rock.y, rock.z + Math.cos(now / 13) * 0.022 * late);
      at.scale.set(wide * swells, Math.max(0.01, squash * rise * swells), wide * swells); at.updateMatrixWorld(true);
      const { solid, glow } = rock.kind.bodies[rock.gone]!;
      for (const b of [solid, glow]) { const p = places.get(b)!; p.at.push(at.matrix.clone()); p.ids.push(rock.id); }
    }
    for (const [batch, { at, ids }] of places) batch.place(at, ids);
  }
  private drawFlying(seconds: number) {
    const places = new Map<Batch, THREE.Matrix4[]>(), more = new THREE.Quaternion();
    this.flying = this.flying.filter(f => f.age < f.life);
    for (const f of this.flying) {
      f.age += seconds; f.speed.y -= 11 * seconds; f.at.addScaledVector(f.speed, seconds); f.turn.premultiply(more.setFromAxisAngle(f.axis, f.spin * seconds));
      const low = f.floor + f.shell.size * 0.34;
      if (f.at.y < low) {
        if (f.speed.y < -1.2) this.bits.throw('dust', 1, f.at.x, f.at.z, 0, Math.PI, 0.8, DUST);
        f.at.y = low; f.speed.set(f.speed.x * 0.5, f.speed.y < -0.8 ? -f.speed.y * 0.3 : 0, f.speed.z * 0.5); f.spin *= 0.45;
      }
      const size = clamp((f.life - f.age) / 0.28);
      const all = places.get(f.shell.batch) ?? []; places.set(f.shell.batch, all); all.push(new THREE.Matrix4().compose(f.at, f.turn, new THREE.Vector3().setScalar(Math.max(0.001, size * 0.82))));
    }
    for (const { shells } of this.kinds.values()) for (const { batch } of shells) batch.place(places.get(batch) ?? []);
  }
  /** Where things fly to when someone gets them. */
  private chestOf(who: number, floor: number) { const { x, z } = this.game.people.get(who)?.shown ?? this.game.position; return new THREE.Vector3(x, floor + 0.6, z); }
  private batchesOf(item: ItemId): Batch[] {
    let made = this.items.get(item);
    if (!made) { const { solid, glow } = shapeOfItem(item); made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; this.items.set(item, made); this.group.add(...made.map(b => b.group)); }
    return made;
  }
  private drawDrops(seconds: number) {
    const places = new Map<ItemId, THREE.Matrix4[]>(), away = new THREE.Vector3(), turn = new THREE.Quaternion();
    let shown = 0;
    for (const d of [...this.drops]) {
      d.age += seconds;
      let { size } = d;
      if (d.age > d.waits) {
        // To whoever mined it, faster and faster.
        const q = d.age - d.waits, far = away.subVectors(this.chestOf(d.to, d.floor), d.at).length(), step = (1.5 + q * 26) * seconds;
        size *= clamp(0.45 + far * 0.6);
        if (far < step + 0.12) { this.drops.splice(this.drops.indexOf(d), 1); this.collect(d); continue; }
        d.at.addScaledVector(away, step / far); d.at.y += seconds * 1.2 * clamp(1 - q * 4);
      } else {
        d.speed.y -= 12 * seconds; d.at.addScaledVector(d.speed, seconds);
        if (d.at.y < d.floor + 0.02) { d.at.y = d.floor + 0.02; d.speed.set(d.speed.x * 0.4, d.speed.y < -1.6 ? -d.speed.y * 0.34 : 0, d.speed.z * 0.4); d.landed = true; }
      }
      turn.setFromEuler(new THREE.Euler(-0.2, 0.733 + (d.landed ? 0.3 * Math.sin(d.turn) : (d.age * 5 + d.turn) * (d.age < d.waits ? 1 : 0)), 0, 'YXZ'));
      push(places, d.item, new THREE.Matrix4().compose(d.at, turn, new THREE.Vector3().setScalar(size)));
      if (d.item !== 'stone' && d.size > 1 && shown < this.stars.length) {
        const s = this.stars[shown++]!; s.visible = true; s.position.copy(d.at); s.position.y += 0.3 * size;
        s.position.addScaledVector(TO_CAMERA, 0.6); s.scale.setScalar(0.16 * Math.sin(Math.PI * ((this.now / 480) % 1)) + 0.001);
      }
    }
    shown = this.drawShown(places, shown);
    for (; shown < this.stars.length; shown++) this.stars[shown]!.visible = false;
    for (const item of places.keys()) this.batchesOf(item);
    for (const [item, all] of this.items) for (const batch of all) batch.place(places.get(item) ?? []);
  }
  /** The rare find in the air, with its light. Says how many stars are in use. */
  private drawShown(places: Map<ItemId, THREE.Matrix4[]>, stars: number): number {
    const { shown, now } = this;
    for (const m of this.rays) m.visible = !!shown;
    if (!shown) return stars;
    const { rarity, item, from, floor } = shown, { rises, stays } = REVEAL[rarity], epic = rarity === 'epic', age = now - from, up = out3(clamp(age / rises)), leaves = clamp((age - rises - stays) / 380);
    if (leaves >= 1) { this.keep(); for (const m of this.rays) m.visible = false; return stars; }
    const at = shown.at.clone(), to = this.chestOf(shown.to, shown.floor); at.y = floor + 0.45 + 0.75 * up + 0.05 * Math.sin(now / 420) * up; at.lerp(to, leaves * leaves);
    const pop = 1 + 0.35 * Math.sin(Math.PI * clamp(age / rises)), size = (epic ? 1.9 : 1.55) * (0.4 + 0.6 * up) * pop * (1 - 0.7 * leaves * leaves);
    // Seen from the front, and swaying a little, so that people see what it is.
    const spins = (1 - up) * Math.PI * 4;
    push(places, item, new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.733 + 0.35 * Math.sin(now / 700) + spins, 0, 'YXZ')), new THREE.Vector3().setScalar(size)));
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
  private collect({ item, to }: Drop) {
    if (to !== this.game.you) return;
    arriving.delete(item);
    this.picked = { step: this.now - this.picked.at < 400 ? this.picked.step + 1 : 0, at: this.now };
    this.sounds.near(1); this.sounds.pick(this.picked.step, item !== 'stone');
  }
  /** The glint, the rings and the flash of a good blow. */
  private drawMarks() {
    const { now, press, mine } = this, rock = this.going || !this.pick ? null : this.here(), [inkStar, star, halo] = this.marks;
    const glints = rock?.glint && now > rock.glint.at && !mine.blow, charging = rock?.glint && press?.started && !mine.blow ? now - press.at - press.sweet : null;
    for (const m of this.marks) m.visible = !!glints;
    for (const m of [...this.band, ...this.closing]) m.visible = charging !== null;
    if (rock && glints) {
      const age = now - rock.glint!.at, size = press?.started ? 0.75 : 1.25, pop = size * (age < 120 ? out3(age / 120) * (1 + 0.5 * Math.sin(age / 120 * Math.PI)) : 1), beat = 1 + 0.13 * Math.sin(now / 150), at = this.world(rock, rock.glint!.corner).addScaledVector(TO_CAMERA, 0.5), q = (now % 1100) / 1100;
      for (const m of this.marks) m.position.copy(at);
      inkStar.scale.setScalar(0.25 * pop * beat + 0.02); star.scale.setScalar(0.215 * pop * beat);
      halo.scale.setScalar(size * (0.1 + 0.22 * out3(q))); (halo.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - q) * clamp(age / 200);
    }
    if (rock && charging !== null) {
      const at = this.world(rock, rock.glint!.corner).addScaledVector(TO_CAMERA, 0.5), { right, perfect } = timeFor(rock.ore, mine.pick, wider()), late = charging > right, inside = Math.abs(charging) <= right, best = Math.abs(charging) <= perfect, size = Math.max(0.03, MID - lockedIn(charging, perfect) * PACE), seen = clamp((now - press!.at) / 90);
      // It snaps into the gold and stays locked there for as long as a blow is perfect.
      if (best && now - this.locked > 400) { this.locked = now; this.sounds.lock(); }
      const pop = best ? Math.exp(-(now - this.locked) / 45) : 0, thick = best ? 1.75 + 0.9 * pop : 1;
      const [under, band, middle] = this.band, [dark, light] = this.closing, paint = (m: THREE.Mesh, color: number, opacity: number) => { const to = m.material as THREE.MeshBasicMaterial; to.color.set(color); to.opacity = opacity; };
      for (const m of [...this.band, ...this.closing]) m.position.copy(at);
      paint(under, 0x2b2440, 0.75 * seen); paint(band, late ? 0x8f6f86 : inside ? CREAM : 0xb9a9d6, (inside ? 0.85 : 0.6) * seen); paint(middle, late ? 0xa88874 : GOLD, seen);
      ringOf(under, MID - right * PACE - 0.026, MID + right * PACE + 0.026); ringOf(band, MID - right * PACE, MID + right * PACE); ringOf(middle, MID - perfect * PACE, MID + perfect * PACE);
      for (const m of [...this.band, ...this.closing]) m.scale.setScalar(1 + 0.2 * pop);
      ringOf(dark, size - 0.023 * thick - 0.021, size + 0.023 * thick + 0.021); ringOf(light, size - 0.023 * thick, size + 0.023 * thick); paint(dark, 0x2b2440, seen); paint(light, late ? 0xf0876a : best ? pop > 0.35 ? 0xffffff : 0xffe58a : 0xffffff, seen);
      const [, star, halo] = this.marks;
      if (best) { star.scale.setScalar(0.34 + 0.3 * pop); this.marks[0].scale.setScalar(0.39 + 0.3 * pop); }
      const out = clamp((now - this.locked) / 170);
      if (out < 1) { halo.visible = true; halo.position.copy(at); halo.scale.setScalar(MID * (1.1 + 1.1 * out3(out))); (halo.material as THREE.MeshBasicMaterial).opacity = 1 - out; }
    }
    const { perfect } = this.flashed, w = perfect ? (now - this.flashed.at) / 380 : 1;
    this.ripple.forEach((m, i) => fly(m, w, i ? 0 : 0.016));
    const q = (now - this.flashed.at) / (perfect ? 260 : 150);
    this.flash.forEach((f, i) => { f.visible = q < 1; f.scale.setScalar(this.flashed.size * (i ? 0.62 : 1) * (q < 0.3 ? 0.6 + q * 1.5 : 1.05 - (q - 0.3) * 1.4)); });
  }
}
/** Where in its time the ring shows itself: it is pulled into the gold in the last moment before, holds still there, and then catches up. */
function lockedIn(off: number, perfect: number) {
  const PULL = 55, far = Math.abs(off) - perfect;
  if (far <= 0) return 0;
  return far >= PULL ? off : off * smooth(far / PULL);
}
/** How many big pieces have come off a rock by then. */
const dueAt = (work: number) => (work > 0.62 ? 2 : work > 0.3 ? 1 : 0);

const all = new WeakMap<Game, Mining>();
export function miningOf(game: Game): Mining { let mining = all.get(game); if (!mining) all.set(game, mining = new Mining(game)); return mining; }
