// The fights with the Seamantis and the Bellwether: how they wait at home, where they will hit, and everything that flies, falls and grows around them.
import { HIS_PARTS } from './brightbeard-shapes';
import * as THREE from 'three';
import { BOSS, BOSS_KINDS, homeOf, type BossKind, type BossNews } from '../../../rules/features/bosses';
import { CHASE, SWINGS, GUARD } from '../../../rules/features/bosses/alike';
import { RAM, SQUALL, type LambAct, ramLies } from '../../../rules/features/bosses/bellwether';
import { ahead, cross, reachOf, type Rock, type Spot, wayTo } from '../../../rules/features/bosses/marks';
import { CLONE } from '../../../rules/features/bosses/clones';
import type { WeaponName } from '../../../rules/features/combat';
import { CLOCK, DOLLS, DUSK, numsOf, TIDES, TWIN } from '../../../rules/features/bosses/last';
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { isLight, type RoamNews } from '../../../rules/features/bosses/roams';
import { PANDA } from '../../../rules/features/bosses/pandragon';
import { LARGE, MANTIS, THROW, THREAD, mantisLies } from '../../../rules/features/bosses/seamantis';
import { doll, dollArms } from './last-shapes';
import type { ItemId } from '../../../rules/items';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { BIG_BOSS, legible } from '../../legible';
import type { Element } from '../../pack/look';
import { explorer, JOINTS, outfitOf } from '../explorer';
import { Batch } from '../ink';
import { aboveYou, heightAt } from '../mountain/ground';
import { shapeOfItem, type Shape } from '../items';
import { COLORS } from '../palette';
import { bare, part, join, put } from '../shapes';
import { breath, BlownLeaves, BREATH_LASTS, type BreathOf } from '../wind/breath';
import { tintOfBody } from '../wind/looks';
import { airOf } from '../wind/wind';
import { APART, BellwetherFigure, boulderShape, chunk, lambShape } from './bellwether-figure';
import { REMADE } from '../../../rules/features/kinds/remade';
import { stormlingShape, TollstormFigure } from './tollstorm-figure';
import { BlowSparks, HOT, PALE } from './blow-sparks';
import { bar, over, type BossFigure } from './boss-figure';
import { fading, veil } from '../fused';
import { openAt, Opening } from '../opening';
import { BOSS_LINE } from './lit';
import { RingLightning } from './ground-lightning';
import { BossLightning, TOWARD } from './boss-lightning';
import { flat, Marks } from './boss-marks';
import { DazedStars } from './boss-stunned';
import { coresOf } from './cores';
import { elementsOf } from '../../elements';
import { actor, brightbeardAt, moves, whitens } from '../../others';
import { bossShake } from '../../shaking';
import { hitLook, hitsOf } from './hit-looks';
import { drivenBy } from './hit-marks';
import { acrossOf } from '../../makings/ways';
import type { FeatureView, Scene } from './scene';
import { BladeGlow } from './blade-glow';
import { POOL, pools } from './stacks';
import { BladeTrail } from './blade-trail';
import { LightMotes } from './light-motes';
import { LightTrail } from './light-trail';
import { bead, button, knot, needle, SeamantisFigure, wisp } from './seamantis-figure';
import { fallenShape, flownShape, thrownShape } from './brightbeard-shapes';
import { KnightshiftFigure } from './knightshift-figure';
import { PandragonFigure } from './pandragon-figure';
import { bun, LEAF, LEAF_PALE, ROSE_PALE, safeFlower, snackPanda, thorns } from './pandragon-shapes';
import { SilkFigure } from './seamantis-silk';
import { MIDNIGHT_AIR, WINE } from './midnight';
import { drain, ribbon, tail, web, WEB } from './seamantis-large';
import { far } from '../../../rules/numbers';

const { golds } = COLORS;
/** The moves in which Brightbeard's weapon leaves its light behind. */
const LIT_SWINGS: ReadonlySet<string> = new Set(['slices', 'thrusts', 'pounds', 'bounds', 'quakes', 'bashes', 'clock', 'rows']);
/** The moves in which her scissors slash, and leave air behind their tips. */
const SCISSORED: ReadonlySet<string> = new Set(['slash', 'swat', 'swing', 'snip', 'dart', 'great']);
/** How long after the Seamantis has stopped turning she also looks still here, in seconds. */
const SETTLES = 0.1;
type Boss = Extract<BossNews, { t: 'boss' }>;
type Hit = Extract<BossNews, { t: 'hit' }>;
interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; }
interface Boulder extends Spot { age: number; /** Seconds since it broke, or -1. */ broke: number; lean: number }
interface Ring extends Spot { radius: number; rocks: Rock[]; /** The bolts, and the blue ground under them. */ bolts: RingLightning; wake: THREE.Mesh; age: number; /** Seconds until the next spark leaps from it. */ leaps: number }
interface Seam { from: Spot; way: number; at: number; shown: number }
interface LambSeen extends Spot { facing: number; act: LambAct; age: number; heard: number; hurt: number; hops: number }
/** One of the small red pandas that bring the Pandragon snacks. left: since when it has dropped its snack and runs away, or -1. */
interface SnackerSeen extends Spot { facing: number; age: number; hurt: number; hops: number; left: number }
/** Thorns that shoot out of the ground, and sink back. Below 0, their age says how long until they come. */
interface Growth extends Spot { way: number; size: number; age: number }
interface Thread { a: number; b: number; button: Spot | null; left: number; strands: number; of: number }
interface Shade extends Spot { id: number; of: number; facing: number; age: number; swing: number; health: number; full: number; weapon?: WeaponName; move?: number; dash?: boolean }

/** The way to the camera, as in forest.ts. */
const TO_CAMERA = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42));
/** How wide each is down where the plants are, and how far out and how high a blow lands on it. */
const SIZE: Record<BossKind, { wide: number; out: number; high: number; make: (last: boolean) => BossFigure }> = {
  bellwether: { wide: 1.7, out: 1.55, high: 1.15, make: () => (REMADE.on ? new TollstormFigure() : new BellwetherFigure()).fuse() }, seamantis: { wide: 1.3, out: 1.05, high: 1.2, make: last => new SeamantisFigure(last ? 'last' : 'usual').fuse() },
  knightshift: { wide: 0.7, out: 0.45, high: 1.35, make: () => new KnightshiftFigure().fuse() }, snufferer: { wide: 1.9, out: 1.4, high: 2, make: () => new PandragonFigure().fuse() },
};
/** One of each boss that waits somewhere, made while the page waits for the land (main.ts). The world tells of all of them in its first moment. */
const ready = new Map<BossKind, BossFigure>();
export const BOSSES = [...HIS_PARTS, ...(Object.keys(SIZE) as BossKind[]).map(kind => () => { if (!ready.has(kind)) ready.set(kind, SIZE[kind].make(false)); })];
/** That one goes to whoever asks first. Later ones are made anew, because each fight changes its own. */
function bossFigure(kind: BossKind, last: boolean): BossFigure { const had = last ? undefined : ready.get(kind); if (had) ready.delete(kind); return had ?? SIZE[kind].make(last); }
/** The silk bursts this long after she has begun to move in it, in seconds. */
const BURSTS = 0.35, /** Above the grass of the mountain, which is a little uneven. */ OVER = 0.07, SEEN = 40, SIDES = 96;
/** Someone's shadow that stands up: the shape of a player, violet with a pale hem, a black face and bright eyes, so that nobody takes it for a friend or for a shadow on the ground. */
function shadeShape() {
  const dark = { cloak: 0x6c4fb0, rim: 0xd9c4ff, scarf: 0xd9c4ff, ends: 0xb79bf0, skin: 0x241a3a, eye: 0xffffff, blush: 0x241a3a, nose: 0x241a3a, hood: outfitOf(0).hood } as const, parts = explorer(dark);
  return join((['left', 'right', 'body', 'armL', 'armR', 'head'] as const).map(name => put(parts[name], JOINTS[name]))).scale(0.031, 0.031, 0.031);
}
/** Around its feet, and in a row on the ground from there to whom it belongs to. */
/** What a clone shoots: a splinter of shadow in the dark red that all of them have. */
const shadowBolt = () => join([part(new THREE.ConeGeometry(0.1, 0.62, 5).rotateX(Math.PI / 2), WINE.deep), part(new THREE.ConeGeometry(0.15, 0.26, 5).rotateX(Math.PI / 2).translate(0, 0, 0.12), WINE.light)]);
const DARKS = [WINE.rose, WINE.light, WINE.main, WINE.night].map(c => new THREE.Color(c));
const shadeRing = () => bare(part(new THREE.TorusGeometry(0.62, 0.045, 6, 40).rotateX(Math.PI / 2), 0xd9c4ff)), shadeDot = () => bare(part(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 0.4, 1), 0xb79bf0));
/** How high each jump goes, in tiles. */
const HIGH: Record<string, number> = { flops: 5, bounds: 5, leaps: 6.5, vaults: 2.2, pounces: 1.5, wiggles: 2.2, hops: 0.6, leap: RAM.leap.high, pounce: 4.3, hop: 1.6 };

/** Where the Seamantis is this many seconds after she took off, from where she knelt: once around, a little toward you so that it all shows, and off up the picture. */
function flewAt(s: number): { x: number; y: number; z: number; way: number } {
  const spot = (t: number) => {
    const wide = 2.5 * over(t, 0, 0.7) * (1 - over(t, 1.1, 1.8)), turn = 0.8 + t * 4.6, off = Math.max(0, t - 1.15), gone = 7.5 * off * off, near = 1.5 * over(t, 0, 0.8);
    return { x: Math.sin(turn) * wide + near - 0.55 * gone, y: 2.5 * over(t, 0.05, 0.9) + 0.6 * gone, z: Math.cos(turn) * wide + near - 0.8 * gone };
  };
  const now = spot(Math.max(0, s)), next = spot(Math.max(0, s) + 0.05);
  return { ...now, way: Math.atan2(next.x - now.x, next.z - now.z) };
}

/** How high the Tollstorm is on its jump: up fast, hanging there for a moment, and then straight down ever faster. */
/** The Seamantis: up, a long moment over you, and then down in a sixth of the time. */
const drops = (t: number) => (t < 0.42 ? 1 - (1 - t / 0.42) ** 2.6 : t < 0.8 ? 1 + 0.07 * Math.sin((t - 0.42) / 0.38 * Math.PI) : Math.max(0, 1 - ((t - 0.8) / 0.16) ** 1.7));
const soar = (t: number) => (t < 0.45 ? 1 - (1 - t / 0.45) ** 2.6 : t < 0.72 ? 1 + 0.06 * Math.sin((t - 0.45) / 0.27 * Math.PI) : Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2.2));

/** The scene of one of them. Both can be about at once, each in its own place. */
function sceneOf(game: Game, kind: BossKind): Scene {
  const group = new THREE.Group(), marks = new Marks(RAM.leap.runs, () => calm.matches), sparks = new BlowSparks(), fight = fightOf(game), calm = matchMedia('(prefers-reduced-motion: reduce)'), nudge = { x: 0, z: 0 };
  group.add(marks.group, sparks.mesh);
  const dazed = new DazedStars(); group.add(dazed.mesh);
  coresOf(game).bosses.push(() => (figure?.group.visible ? figure.core : silk?.group.visible ? silk.core : null));
  /** What her scissors, and those of her shadow, leave in the air. */
  let cutter: BladeTrail | null = null, twinCutter: BladeTrail | null = null, glow: BladeGlow | null = null, light: LightTrail | null = null, motes: LightMotes | null = null;
  let figure: BossFigure | null = null, silk: SilkFigure | null = null, open = false, news: Boss | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 }, clock = 0, clocked = '', lived = 0, thawed = 9, airborne = false, rises = 0, held = 0;
  // News comes ten times a second. In between it goes from where it was said to be last to where it is now, at an even speed.
  let before = { x: 0, z: 0, facing: 0 }, gap = 100;
  /** When news came again after a break in the connection. For a moment it then glides to where it is, instead of being there in one picture. */
  let again = -1e9;
  /** What Brightbeard did last out in the world, and whether he has left from there in light. */
  let errand = '', dashed: Spot = { x: 0, z: 0 };
  let shove = { x: 0, z: 0, size: 0 }, thump = 9, hard = 0, fell = false, shown = '';
  /** How high you stand, followed as View.lift does. Everything here is lifted by that, but the ram's clearing stays where it is while you are on the stairs below. */
  let lift = 0;
  const nearest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const between = (now: number) => { const t = Math.min(1, (now - heard) / gap), to = news ?? before; return { x: before.x + (to.x - before.x) * t, z: before.z + (to.z - before.z) * t, facing: before.facing + nearest(to.facing - before.facing) * t }; };
  const chunks: Bit[] = [], boulders = new Map<number, Boulder>(), rings: Ring[] = [], seams: Seam[] = [], needles: (Spot & { age: number; turn: number })[] = [], blows: { m: Hit; at: number }[] = [];
  /** Of her large attacks: the needles that fly out from her, the bands that she weaves, and the silk around her. */
  const shots: Seam[] = [], bands: (Spot & { way: number; long: number; age: number; lies?: boolean })[] = [], webs: (Spot & { age: number })[] = [];
  /** Her needle on its way, with the thread behind it. */
  let needleOut: { from: Spot; way: number; at: number } | null = null;
  /** What the clones' bows and staffs shot. */
  const shadowBolts: (Spot & { way: number; at: number })[] = [];
  let thread: Thread | null = null, tied = 0, frayed = 9, onButton = false, shades: Shade[] = [];
  const shadesAt = new Map<number, Shade & { hurt: number; speed: number }>();
  /** Her own shadow in the last fight, and what she did lately, which it does a moment later. */
  let twin: SeamantisFigure | null = null, twinAt: (Spot & { facing: number }) | null = null;
  let lately: { at: number; x: number; z: number; facing: number; act: string; age: number; high: number; more: Record<string, unknown>; inside: boolean; around: Spot | null }[] = [];
  const nums = () => numsOf(news?.more), isLast = () => news?.more.last === true;
  /** The dolls: where they stand, how far out, and when each was last hit. */
  let chain: (Spot & { r: number }) | null = null, ringOut = 0;
  const dollHurt: number[] = [];

  /** The Shadow that the last Seamantis leaves on people: the same dark pool that lies under whoever takes more from a player's Shadow, in her own red. It is below every warning on the ground. */
  let dark: ReturnType<typeof pools> | null = null;
  const dusky = new Map<number, { there: number; full: number; many: number }>();
  const dusks = (now: number, seconds: number) => {
    const on = new Map(isLast() ? news!.more.dusk as [number, number][] ?? [] : []);
    for (const [id, many] of on) {
      const was = dusky.get(id) ?? { there: 0, full: 0, many: 0 }; dusky.set(id, was);
      // A dark red cut across whoever gets one more.
      const p = many > was.many ? personAt(id) : undefined;
      if (p) { const side = Math.random() * 6.3, a = ahead(p, side, -0.9), b = ahead(p, side, 0.9), y = aboveYou(p.x, p.z); air.stab(new THREE.Vector3(a.x, y + 1.25, a.z), new THREE.Vector3(b.x, y + 0.3, b.z), 0.16 + 0.02 * many, MIDNIGHT_AIR, performance.now()); sparks.throw(p.x, 0.75, p.z, side, 9, 0.7, DARKS); burst('silk', p.x, 0.7, p.z, 5, 2, 0.8); }
      was.many = many;
    }
    if (!dusky.size && !dark?.mesh.visible) return;
    if (!dark) { dark = pools(-7, true); group.add(dark.mesh); }
    let n = 0; const ease = 1 - Math.exp(-seconds * 1000 / POOL.comes), place = new THREE.Matrix4();
    for (const [id, d] of dusky) {
      const many = on.get(id) ?? 0, p = personAt(id); d.there += ((many ? 1 : 0) - d.there) * ease; d.full += ((many || d.many) / DUSK.most - d.full) * ease;
      if (!many) d.many = 0;
      if (!p || !many && d.there < 0.02) { dusky.delete(id); continue; }
      const wide = (0.55 + 0.4 * d.full) * (0.6 + 0.4 * d.there) * 1.25; dark.mesh.setMatrixAt(n, place.makeScale(wide, 1, wide).setPosition(p.x, 0.05, p.z)); dark.own.setXYZ(n++, d.full, d.there, id % 13);
      if (n >= 24) break;
    }
    dark.uniforms.uTime.value = now / 1000 % 1000; dark.uniforms.uDark.value = POOL.dark; dark.uniforms.uRim.value = POOL.rim;
    dark.mesh.count = n; dark.mesh.visible = n > 0; if (n) { dark.mesh.instanceMatrix.needsUpdate = true; dark.own.needsUpdate = true; }
  };
  /** What she throws to people when she gives up, and the stitches that she leaves in the air as she flies off. */
  const parcels: { who: number; item: ItemId; age: number; from: THREE.Vector3; aside: number }[] = [], sewn: { at: THREE.Vector3; turn: THREE.Quaternion; age: number }[] = [];
  const tossed = new Map<ItemId, Shape>();
  let sewnTo: THREE.Vector3 | null = null, said = 0;

  const lambs = new Map<number, LambSeen>();
  const snackers = new Map<number, SnackerSeen>(), growths: Growth[] = [], /** Snacks that somebody dropped. */ falls: (Spot & { age: number })[] = [];
  /** Flowers that keep people safe, and how long each has been there, or since when it is closing. */
  const flowers = new Map<string, Spot & { age: number; off: number }>();
  /** The ground that fills with thorns, with a hole for each flower. */
  let field: THREE.Mesh | null = null, holes = '';
  const fieldLook = flat(0xff6a4c, 0);
  /** Blades of the clock on their way down, and how long each has been there. */
  const falling: (Spot & { age: number })[] = [];
  /** Brightbeard's spears of light on their way over the ground. */
  const flights: (Spot & { way: number; age: number })[] = [];
  /** So that her claws come from one side and then from the other. */
  let slices = 0;
  let shreds = 0, forked = 0, armsWay = 0, armsOn = false, armsHeard = 0, sparked = 0, dragged = 0, refilled = 0;
  // Made once there is a Bellwether, because it takes a while.
  let storm: BossLightning | null = null;
  const lightning = () => { if (!storm) { storm = new BossLightning(() => calm.matches, REMADE.on); group.add(storm.group); } return storm; };
  // Its shadow on the ground while it is up in the air.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), flat(0x3a2c4a, 0.35)); shadow.visible = false; shadow.renderOrder = -1; group.add(shadow);
  /** The rings of ground that burst one after another. */
  const quakes = PANDA.stomps.rings.map((out, n) => { const m = new THREE.Mesh(new THREE.RingGeometry(PANDA.stomps.rings[n - 1] ?? 0.01, out, 72).rotateX(-Math.PI / 2), flat(0xff6a4c, 0)); m.visible = false; m.renderOrder = -3; m.frustumCulled = false; group.add(m); return m; });

  const batches = new Map<string, Batch>();
  /** Draws all copies of one shape, which is only made once there is something to draw. */
  const place = (name: string, make: () => THREE.BufferGeometry, list: THREE.Matrix4[], bright = false) => {
    let batch = batches.get(name);
    if (!batch) { if (!list.length) return; batches.set(name, batch = new Batch(make(), bright)); group.add(batch.group); }
    batch.place(list);
  };
  const matrix = (x: number, y: number, z: number, way: number, size: number | [number, number, number], lean = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, way, 0, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size));
  /** Stones have edges and a shadow of their own. All else is the same small stuff that flies off when anything is hit (bits.ts). */
  const burst = (kind: 'ember' | 'dust' | 'chunk' | 'silk' | 'petal' | 'wool', x: number, y: number, z: number, count: number, fast: number, size = 1) => {
    if (kind !== 'chunk') { air.bits?.scatter(isLast() && (kind === 'petal' || kind === 'silk') ? 'gloom' : kind, x, y, z, count, fast, size); return; }
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 6.283 + Math.random(), speed = fast * (0.6 + Math.random() * 0.7);
      chunks.push({ x, y, z, dx: Math.sin(way) * speed, dy: 1.5 + Math.random() * 2.5, dz: Math.cos(way) * speed, age: 0, life: 0.7 + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.8) });
    }
  };
  // Rings, claws and landings are the same torn air as those of weapons, in the color of who moves it (view/wind/).
  const air = airOf(game);
  /** The last Seamantis is made of Shadow, so all the air that she moves is dark too, and Brightbeard's weapons are light. */
  const own = (body: BossKind) => (body === 'knightshift' ? 'radiance' as const : body === 'snufferer' ? 'life' as const : isLast() ? 'shadow' as const : undefined);
  /** The air that a boss moves now. The last Seamantis has her own kind of Shadow (midnight.ts). */
  const airBy = (body: BossKind) => (body === 'seamantis' && isLast() ? MIDNIGHT_AIR : tintOfBody(body, own(body)));
  const ring = (body: BossKind, x: number, z: number, far: number, lasts = 0.28) => { const at = performance.now(); air.ring({ x, z, far, at, ends: at + lasts * 1000, from: 0.3, tint: airBy(body) }); };
  /** One that carries off some of the boss. */
  const gust = (body: BossKind, x: number, z: number, far: number, lasts = 0.32, element: Element | undefined = own(body)) => { const at = performance.now(); air.burst({ body, ...(element && { element }), ...(body === 'seamantis' && isLast() && { tint: MIDNIGHT_AIR, colors: [WINE.night, WINE.dark, WINE.main, WINE.rose] }), x, z, from: 0.6, far, at, ends: at + lasts * 1000, air: 0.8, things: 0.7 }); };
  /** Light that falls from the sky, and lines of it over the ground: what Brightbeard's weapons do. */
  /** own: where he himself comes down. There it is gone sooner, because it hides him and everybody around him. */
  const pillar = ({ x, z }: Spot, size: number, own = false) => elementsOf(game).drawn.push({ element: 'radiance', ms: 700, draw: fx => fx.strike('radiance', x, z, own && legible.big ? 300 : 520, size) });
  const rays = (from: Spot, ways: readonly number[], near: number, long: number, wide: number) => { for (const w of ways) { const a = ahead(from, w, near), b = ahead(from, w, long); air.stab(new THREE.Vector3(a.x, aboveYou(from.x, from.z) + 0.5, a.z), new THREE.Vector3(b.x, aboveYou(from.x, from.z) + 0.35, b.z), wide, tintOfBody('knightshift', 'radiance'), performance.now()); } };
  /** His arrows on their way, from where he held them on his bow to the end of their line. */
  const arrows: { from: THREE.Vector3; to: THREE.Vector3; size: number; age: number; up: boolean }[] = [], FLIES = 0.15;
  const looses = (spot: Spot, way: number, up = false) => {
    const held = figure instanceof KnightshiftFigure ? figure : null, from = held && !Number.isNaN(held.arrowAt.x) ? group.worldToLocal(held.arrowAt.clone()) : new THREE.Vector3(spot.x, aboveYou(spot.x, spot.z) + 1.6, spot.z), end = ahead(spot, way, WATCH.shots.long);
    const to = up ? from.clone().add(new THREE.Vector3(Math.sin(way) * 3, 13, Math.cos(way) * 3)) : new THREE.Vector3(end.x, aboveYou(spot.x, spot.z) + 0.35, end.z);
    arrows.push({ from, to, size: held?.arrowSize ?? 1.5, age: 0, up }); air.stab(from, to, up ? 0.26 : 0.36, tintOfBody('knightshift', 'radiance'), performance.now());
  };
  /** When each of Brightbeard's swings is heard: `leads` seconds before it lands. */
  const SWUNG = [
    ...WATCH.pounds.lands.slice(0, 2).map(lands => ({ act: 'pounds', lands, leads: 0.08, heavy: true })),
    ...WATCH.slices.lands.map((lands, n) => ({ act: 'slices', lands, leads: n === 3 ? 0.13 : 0.05, heavy: n === 3 })),
    { act: 'thrusts', lands: WATCH.thrusts.lands[3]!, leads: 0.06, heavy: false },
  ];
  /** The trails of the Pandragon's paws and tail. It turns its back for the third blow on four paws. */
  const PAWS = [
    ...[0, 1].flatMap(n => [
      { act: 'bats', lands: PANDA.bats.lands[n]!, leads: 0.1, arc: PANDA.bats.arc[n]!, far: PANDA.bats.radius[n]!, y: 0.7, deep: 0.8, ms: 150, back: n === 1, heavy: false },
      // Both paws come together from the sides, for the clap.
      { act: 'swipes', lands: PANDA.swipes.lands[0], leads: 0.1, arc: 0.6, far: PANDA.swipes.radius[0], y: 1.9, deep: 0.9, ms: 130, back: n === 1, heavy: false, side: n ? -0.62 : 0.62 },
    ]),
    { act: 'bats', lands: PANDA.bats.lands[2], leads: 0.17, arc: PANDA.bats.arc[2], far: PANDA.bats.radius[2], y: 0.6, deep: 1.3, ms: 230, back: false, heavy: true, behind: true },
    { act: 'lunges', lands: PANDA.lunges.lands[3], leads: 0.17, arc: PANDA.lunges.arc, far: PANDA.lunges.radius, y: 0.6, deep: 1.3, ms: 230, back: false, heavy: true, behind: true },
  ];
  let swungAt = { act: '', age: 0 }, hauled = 0, scraped = 0; const headWas = new THREE.Vector3();
  const paws = (act: string, age: number) => {
    const from = swungAt.act === act && age >= swungAt.age ? swungAt.age : -1; swungAt = { act, age };
    if (from >= 0) for (const s of PAWS) if (s.act === act && from < s.lands - s.leads && age >= s.lands - s.leads) {
      claw('snufferer', at.x, at.z, at.facing + ('behind' in s ? Math.PI : 'side' in s ? s.side! : 0), s.arc, s.far, s);
      fight.note({ t: 'boss', sound: 'swoosh', x: at.x, z: at.z }); if (s.heavy) fight.note({ t: 'boss', sound: 'leap', x: at.x, z: at.z });
    }
  };
  /** What the Pandragon blows out of its mouth: wind, and the leaves in it. arc: how far to each side. side: half of its breadth where it goes straight ahead. */
  const BLOWN = [LEAF, LEAF_PALE, 0xb9e07a, ROSE_PALE], breaths: BreathOf[] = [], blown = new BlownLeaves(BLOWN); group.add(blown.mesh);
  const puff = (way: number, arc: number, side: number, far: number, mouth?: THREE.Vector3) => {
    if (!(figure instanceof PandragonFigure)) return;
    const from = mouth ?? group.worldToLocal(figure.mouthAt()); breaths.push({ from, way, arc, side, far, at: performance.now(), seed: Math.random(), tint: tintOfBody('snufferer', 'life') });
  };
  /** Thorns shoot up here. Many at once would hide each other and cost a lot, so there is an end to them. */
  const grow = (x: number, z: number, size: number, waits = 0) => { if (growths.length < 150) growths.push({ x, z, way: Math.random() * 6.283, size: size * (0.85 + Math.random() * 0.3), age: -waits }); };
  const swings = (figure: KnightshiftFigure, act: string, age: number, seconds: number) => {
    const from = swungAt.act === act && age >= swungAt.age ? swungAt.age : -1; swungAt = { act, age };
    const sound = (sound: string) => fight.note({ t: 'boss', sound, x: at.x, z: at.z });
    if (from >= 0) for (const s of SWUNG) if (s.act === act && from < s.lands - s.leads && age >= s.lands - s.leads) { sound('swoosh'); if (s.heavy) sound('leap'); }
    if (act === 'rains' && from >= 0) { const { first, every, shows, times } = WATCH.rains, many = times[Number(news?.more.stage ?? 1) - 1]!; for (let i = 0; i < many; i++) { const lets = first - shows + i * every; if (from < lets && age >= lets) looses(at, at.facing, true); } }
    // The hammer tears up the ground where he drags it.
    const { headAt, drags } = figure, went = Math.min(1, Math.hypot(headAt.x - headWas.x, headAt.z - headWas.z)); headWas.copy(headAt); scraped += seconds;
    if (drags < 0.8 || act === 'home') { hauled = 0; return; }
    hauled += went;
    if (hauled > 0.3) { hauled = 0; burst('dust', headAt.x, 0.12, headAt.z, 4, 1.8, 1.3); burst('chunk', headAt.x, 0.12, headAt.z, 1, 2, 0.6); if (scraped > 0.75) { scraped = 0; sound('skid'); } }
  };
  const claw = (body: BossKind, x: number, z: number, dir: number, arc: number, far: number, more: { y?: number; deep?: number; ms?: number; back?: boolean } = {}) => air.sweep({ x, z, y: 0.8, dir, arc, far, tint: airBy(body), ...more }, performance.now());
  const shake = (strong: number) => { const much = bossShake(strong, thump > 0.5 ? 0 : hard * Math.exp(-thump * 9)); if (much !== null) { thump = 0; hard = much; } };

  // ---- The ring of the bell: a band that grows, but not past a boulder ----
  const bandOf = (mesh: THREE.Mesh, r: Ring, from: number, to: number) => {
    const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= SIDES; i++) {
      const a = i / SIDES * Math.PI * 2, reach = reachOf(r, a, RAM.toll.reach, r.rocks), inner = Math.min(from, reach), outer = Math.min(to, reach);
      p.setXYZ(i * 2, Math.sin(a) * inner, 0, Math.cos(a) * inner); p.setXYZ(i * 2 + 1, Math.sin(a) * outer, 0, Math.cos(a) * outer);
    }
    p.needsUpdate = true;
  };
  const bandMesh = (color: number, opacity: number, order: number) => {
    const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SIDES + 1) * 6), 3)), index: number[] = [];
    for (let i = 0; i < SIDES; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    shape.setIndex(index);
    const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh);
    return mesh;
  };
  const dropRing = (r: Ring) => { group.remove(r.wake, r.bolts.group); r.wake.geometry.dispose(); (r.wake.material as THREE.Material).dispose(); r.bolts.dispose(); };

  // ---- The red thread ----
  const cord = (color: number, order: number) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color })); m.renderOrder = order; m.visible = false; m.frustumCulled = false; group.add(m); return m; };
  const line = cord(0xe23a42, 0), edge = cord(0x5d1c2e, 0), RED = new THREE.Color(0xe23a42), GOLD = new THREE.Color(golds[2]), RED_EDGE = new THREE.Color(0x5d1c2e), GOLD_EDGE = new THREE.Color(0x8a5a1c);
  (edge.material as THREE.MeshBasicMaterial).side = THREE.BackSide;
  const personAt = (id: number) => game.people.get(id)?.shown ?? null;
  const ends = (): [THREE.Vector3, THREE.Vector3] | null => {
    if (!thread) return null;
    const a = personAt(thread.a), b = thread.b ? personAt(thread.b) : thread.button;
    return a && b ? [new THREE.Vector3(a.x, 0.52, a.z), new THREE.Vector3(b.x, thread.b ? 0.52 : 0.26, b.z)] : null;
  };
  /** Whether her scissors will cut it where it is now. Not while she still turns, because then they may land somewhere else. */
  const caught = (a: Spot, b: Spot) => [...marks.all.values()].some(m => m.look === 'shears' && m.off < 0 && m.age > MANTIS.snip.aims + SETTLES && m.mark.shape === 'lane' && cross(a, b, at, ahead(at, at.facing + m.mark.way, m.mark.long)));

  /** The Pandragon is so tall that you would lose sight of yourself behind it, so it opens around you. These points of you count. */
  const OF_YOU = [0.2, 0.6, 1].flatMap(y => [-0.2, 0.2].map(side => [side, y] as const));
  let fade: ReturnType<typeof fading> | null = null, behind = new Opening(); const here = new THREE.Vector3();
  const clear = () => {
    if (figure) group.remove(figure.group);
    if (silk) group.remove(silk.group);
    if (twin) group.remove(twin.group);
    if (glow) { group.remove(glow.mesh); glow.mesh.geometry.dispose(); glow.mesh.material.dispose(); }
    if (light) { group.remove(light.mesh); light.dispose(); } if (motes) { group.remove(motes.mesh); motes.dispose(); motes = null; }
    light = null; glow = null; twin = null; twinCutter = cutter = null; twinAt = null; lately = []; chain = null; shades = []; shadesAt.clear(); if (kind === 'seamantis') fight.shades = [];
    if (fight.boss?.name === kind) fight.boss = null;
    figure = null; silk = null; open = false; news = null; shown = ''; thread = needleOut = null; blows.length = parcels.length = shadowBolts.length = shots.length = bands.length = webs.length = seams.length = needles.length = 0; boulders.clear(); marks.clear();
    for (const r of rings) dropRing(r); rings.length = 0;
    if (kind === 'seamantis') fight.knots.length = 0;
    dazed.clear(); storm?.clear(); armsOn = false; lambs.clear(); snackers.clear(); growths.length = falls.length = breaths.length = blown.mesh.count = 0; flowers.clear(); if (field) field.visible = false; falling.length = arrows.length = 0; shadow.visible = false;
    nudge.x = nudge.z = 0; thump = 9; line.visible = edge.visible = false;
  };
  const blow = (m: Hit) => {
    if (!news) return;
    const { out, high } = SIZE[kind], heavy = m.big || fight.isHeavy(m.by), who = personAt(m.by) ?? { x: m.x + Math.sin(at.facing), z: m.z + Math.cos(at.facing) }, way = Math.atan2(who.x - at.x, who.z - at.z), x = at.x + Math.sin(way) * out, z = at.z + Math.cos(way) * out, mine = m.by === game.you;
    fight.struck(m.by, x, z, way + Math.PI, m.blocked, heavy);
    fight.harm('boss', m.by, m.did ?? 0, at, m.far, m.extra === true, m.from ?? 'swing');
    if (!open) { silk?.hurt(0.8, 0, moves(m.by)); if (moves(m.by)) shove = { x: -Math.sin(way), z: -Math.cos(way), size: silk ? 0 : 0.12 }; burst(silk ? 'silk' : 'dust', x, high, z, 3, 1.6, 0.7); fight.note({ t: 'boss', sound: 'soft', x, z }); return; }
    if (m.blocked) { burst('dust', x, high, z, 5, 2.2, 0.8); if (!m.far) sparks.throw(x, high, z, way, 4, 0.6, PALE, 2); return; }
    // Only your own blows light it up fully, or it would be white all the time with several people around it.
    figure?.hurt(heavy ? 1.6 : 1, (calm.matches ? 0.2 : 1) * whitens(m.by), moves(m.by)); const driven = m.far ? way + Math.PI : drivenBy(way + Math.PI, acrossOf(fight.weaponOf(m.by), fight.swings.get(m.by)?.move ?? 0, fight.swings.get(m.by)?.turned)); if (moves(m.by)) shove = { x: Math.sin(driven), z: Math.cos(driven), size: heavy ? 0.45 : 0.28 };
    if (figure instanceof BellwetherFigure && moves(m.by)) figure.strike(heavy ? 0.5 : 0.25);
    if (hitLook.now === 'star') { burst(kind === 'seamantis' ? 'petal' : 'dust', x, high, z, heavy ? 10 : 5, 3, 1.1); burst('ember', x, high, z, heavy ? 8 : 4, 3.4, 1); if (!m.far) sparks.throw(x, high, z, way, (heavy ? 34 : 20) * (mine ? 1 : 0.4), (heavy ? 1.35 : 1) * (mine ? 1 : 0.75), HOT); }
    else hitsOf(game).onBoss(fight, m, { x, y: high, z }, way + Math.PI, heavy, elementsOf(game).edges.get(m.by), who);
  };

  /** Where its horns are, about. */
  const horns = () => ahead(at, at.facing, 1);
  /** A bolt from the sky onto one of its horns. */
  const charged = () => { const ram = figure; if (ram instanceof BellwetherFigure) lightning().onto(() => ram.horn(1)); };
  const did = ({ what, x, z, way = 0, long = 1, by }: Extract<BossNews, { t: 'did' }>) => {
    const note = (sound: string) => fight.note({ t: 'boss', sound, x, z });
    switch (what) {
      // The Bellwether
      case 'boulder': burst('dust', x, 0.15, z, 14, 2.4, 1.5); note('rumble'); break;
      // Its bell is knocked silent.
      case 'silent': shake(0.18); if (figure instanceof BellwetherFigure) figure.strike(1.6); burst('chunk', x, 1.6, z, 12, 3.4, 0.8); burst('dust', x, 1.2, z, 18, 3, 1.4); note('crash'); break;
      case 'butt': claw('bellwether', x, z, at.facing, RAM.butt.arc, RAM.butt.radius, { y: 0.7, deep: 0.5 }); note('swoosh'); shake(0.1);
        // Sparks fly off its horns, along the way they swung.
        for (const off of [-0.7, 0, 0.7]) { const from = ahead(at, at.facing + off * 0.5, 1.5), to = ahead(at, at.facing + off, RAM.butt.radius); lightning().spark(() => ({ x: from.x, y: 0.9, z: from.z }), () => ({ x: to.x, y: 0.25, z: to.z }), 1.1, 230, 0.2); }
        burst('dust', x + Math.sin(at.facing) * 2.2, 0.15, z + Math.cos(at.facing) * 2.2, 12, 3, 1.4);
        break;
      // One of the swings while it runs after somebody.
      case 'swing': {
        const { reach } = SWINGS[kind], ram = kind === 'bellwether';
        if (kind !== 'seamantis') claw(kind, x, z, way, CHASE.arc, reach, { back: figure?.swungBack ?? false, deep: 0.5, ms: 110, ...(ram && { y: 0.7 }) }); note('swoosh'); shake(0.08);
        const tip = ahead({ x, z }, way, reach * 0.7); burst(kind === 'seamantis' ? 'petal' : 'dust', tip.x, kind === 'seamantis' ? 0.9 : 0.15, tip.z, 7, 2.6, 1.1);
        if (ram) for (const off of [-0.5, 0.5]) { const from = ahead(at, way + off * 0.5, 1.5), to = ahead(at, way + off, reach); lightning().spark(() => ({ x: from.x, y: 0.9, z: from.z }), () => ({ x: to.x, y: 0.25, z: to.z }), 1, 200, 0.2); }
        break;
      }
      case 'squall': charged(); note('bleat'); note('storm'); shake(0.12); gust('bellwether', x, z, 4.5, 0.5, 'lightning'); break;
      // The thunder at the end of its storm: bolts all over the clearing, but none behind a boulder.
      case 'clap': {
        const rocks = [...boulders.values()].filter(b => b.broke < 0).map(b => ({ x: b.x, z: b.z, radius: RAM.boulders.radius }));
        shake(0.5); note('crash'); note('thud'); note('zap'); note('rumble'); lightning().strike(x, z, 2); gust('bellwether', x, z, SQUALL.reach, 0.4, 'lightning'); burst('dust', x, 0.15, z, 40, 7, 2.2);
        if (figure instanceof BellwetherFigure) figure.strike(1.8);
        for (let i = 0; i < 14; i++) { const a = (i + Math.random() * 0.6) / 14 * 6.283, e = ahead({ x, z }, a, reachOf({ x, z }, a, SQUALL.reach, rocks) - 0.2); lightning().run({ x, y: 0.12, z }, { x: e.x, y: 0.12, z: e.z }); }
        break;
      }
      case 'gather': note('huff'); burst('dust', x, 1.4, z, 24, 2.4, 1.8); break;
      case 'charge': note('gallop'); burst('dust', x, 0.15, z, 16, 3, 1.7); break;
      case 'crash': shake(0.2); note('crash'); burst('chunk', x, 0.9, z, 12, 3.4, 1); burst('dust', x, 0.4, z, 22, 3.6, 1.9); ring('bellwether', x, z, 2.6); break;
      case 'stop': shake(0.07); burst('dust', x + Math.sin(way) * 1.2, 0.15, z + Math.cos(way) * 1.2, 16, 2.6, 1.7); note('skid'); break;
      case 'broke': for (const b of boulders.values()) if (far(b, { x, z }) < 0.3) b.broke = 0; burst('chunk', x, 0.7, z, 16, 3, 1.25); burst('dust', x, 0.3, z, 18, 2.8, 1.8); note('rumble'); break;
      case 'ring': {
        if (figure instanceof BellwetherFigure) figure.strike(1);
        shake(0.09); note('bell'); burst('dust', x, 0.15, z, 18, 3, 1.5);
        const rocks = [...boulders.values()].filter(b => b.broke < 0).map(b => ({ x: b.x, z: b.z, radius: RAM.boulders.radius })), bolts = new RingLightning(x, z, a => reachOf({ x, z }, a, RAM.toll.reach, rocks), () => calm.matches); group.add(bolts.group);
        rings.push({ x, z, radius: RAM.toll.from, leaps: 0, age: 0, rocks, bolts, wake: bandMesh(0x1f55f0, 0.4, 0) });
        // The storm strikes the bell, and runs out of it along the ground.
        lightning().strike(x, z, 1.4); note('zap'); gust('bellwether', x, z, 3.2, 0.3, 'lightning');
        for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, e = ahead({ x, z }, a, 1.4 + Math.random() ** 1.6 * 4); lightning().run({ x, y: 0.12, z }, { x: e.x, y: 0.12, z: e.z }); }
        break;
      }
      case 'flick': lightning().strike(x, z, 0.6); burst('dust', x, 0.1, z, 4, 1.8, 0.9); note('crackle'); break;
      case 'bolt': {
        lightning().strike(x, z); burst('dust', x, 0.1, z, 8, 2.4, 1.3); note('zap'); break;
      }
      case 'fork': { const e = ahead({ x, z }, way, long); lightning().run({ x, y: 0.12, z }, { x: e.x, y: 0.12, z: e.z }); if (performance.now() - forked > 100) { forked = performance.now(); note('crackle'); shake(0.16); const h = horns(); burst('dust', h.x, 0.15, h.z, 14, 2.8, 1.5); } break; }
      // One of the strikes that run outward after it landed. Those of all lines come together, and make one sound.
      case 'zap': {
        const e = ahead({ x, z }, way, long); lightning().travel({ x, y: 0.14, z }, { x: e.x, y: 0.14, z: e.z }, RAM.leap.runs / RAM.leap.zaps * 1000, RAM.leap.wide); burst('dust', e.x, 0.12, e.z, 4, 2.6, 1.1);
        if (performance.now() - forked > 60) { forked = performance.now(); note('zap'); shake(0.09); }
        break;
      }
      case 'jump': note('leap'); burst('dust', x, 0.12, z, 26, 3.8, 1.8); burst('chunk', x, 0.1, z, 5, 2.4, 0.6); ring('bellwether', x, z, 2.2); break;
      case 'land':
        shake(0.42); note('crash'); note('thud'); burst('dust', x, 0.15, z, 44, 6, 2.3); burst('chunk', x, 0.2, z, 18, 5, 1); gust('bellwether', x, z, RAM.leap.radius + 0.9, 0.3, 'lightning');
        lightning().strike(x, z, 1.7); if (figure instanceof BellwetherFigure) figure.strike(1.4);
        for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, e = ahead({ x, z }, a, RAM.leap.radius * (0.45 + 0.6 * Math.random())); lightning().run({ x, y: 0.12, z }, { x: e.x, y: 0.12, z: e.z }); }
        break;
      case 'wheel': if (performance.now() - forked > 100) { forked = performance.now(); note('crackle'); shake(0.12); charged(); } break;
      case 'part': { charged(); note('bleat'); note('zap'); shake(0.12); gust('bellwether', x, z, 4.5, 0.5, 'lightning'); break; }
      case 'shed': note('baa'); burst('dust', x, 1.6, z, 26, 3.4, 1.9); break;
      case 'lambhit': { note('soft'); sparks.throw(x, 0.6, z, way + Math.PI, 14, 0.8, HOT); let best: LambSeen | null = null; for (const l of lambs.values()) if (!best || far(l, { x, z }) < far(best, { x, z })) best = l; if (best && moves(by)) best.hurt = 0; break; }
      case 'lambzap': lightning().strike(x, z, 0.8); note('zap'); break;
      case 'lambgone': burst('dust', x, 0.4, z, 14, 2.2, 1.5); burst('ember', x, 0.5, z, 5, 2.4, 0.9); note('baa'); break;
      case 'lambburst': shake(0.14); lightning().strike(x, z, 1.4); burst('dust', x, 0.8, z, 16, 3, 1.7); note('zap'); note('crash'); break;
      // Brightbeard
      // Its hammer, around him to the one side and the other, and then down onto the ground, which tears open far ahead.
      case 'pound0': case 'pound1': note('thud'); shake(0.22); { const e = ahead({ x, z }, way, 3); burst('dust', e.x, 0.15, e.z, 16, 4, 1.7); } break;
      case 'pound2': { const e = ahead({ x, z }, way, 2.5); pillar(e, 1.3); note('thud'); note('crash'); note('lit'); shake(0.4); ring('knightshift', e.x, e.z, 2.6, 0.3); burst('dust', e.x, 0.15, e.z, 30, 4.6, 1.9); burst('chunk', e.x, 0.15, e.z, 14, 4.4, 1); for (const d of [3.6, 4.8, 6, 7]) { const c = ahead({ x, z }, way, d); burst('chunk', c.x, 0.1, c.z, 4, 3, 0.8); burst('dust', c.x, 0.1, c.z, 6, 2.4, 1.4); } rays({ x, z }, [way], 2, WATCH.pounds.radius[2], 0.42); break; }
      case 'hop': note('leap'); burst('dust', x, 0.12, z, 12, 3, 1.4); break;
      case 'springs': note('soars'); shake(0.14); burst('dust', x, 0.12, z, 26, 4.4, 1.8); ring('knightshift', x, z, 1.8); break;
      case 'bump': pillar({ x, z }, 1.5, true); note('thud'); note('crash'); note('lit'); shake(0.48); ring('knightshift', x, z, WATCH.bounds.radius + 0.3, 0.3); gust('knightshift', x, z, WATCH.bounds.radius + 0.8, 0.4, 'radiance'); burst('dust', x, 0.15, z, 44, 6, 2.2); burst('chunk', x, 0.2, z, 18, 5, 1); break;
      case 'quake': pillar({ x, z }, 2.6, true); note('thud'); note('crash'); note('rumble'); note('blazes'); shake(0.75); ring('knightshift', x, z, WATCH.quakes.radius, 0.4); gust('knightshift', x, z, WATCH.quakes.radius, 0.5, 'radiance'); burst('dust', x, 0.15, z, 70, 10, 2.8); burst('chunk', x, 0.2, z, 34, 8, 1.3); break;
      // The ground breaks in lines all around him.
      case 'cracks': { const { lines, long } = WATCH.quakes, ways = Array.from({ length: lines }, (_, i) => way + i * Math.PI * 2 / lines); rays({ x, z }, ways, 1, long, 0.4); note('thud'); note('crash'); note('lit'); shake(0.4); for (const w of ways) for (const d of [3, 6, 9]) { const c = ahead({ x, z }, w, d); burst('chunk', c.x, 0.1, c.z, 2, 3.4, 0.8); burst('dust', c.x, 0.1, c.z, 3, 2.4, 1.3); } break; }
      // One arrow, straight through everybody.
      case 'arrow': looses({ x, z }, way); if (performance.now() - forked > 60) { forked = performance.now(); note('snap'); note('swoosh'); note('lit'); shake(0.12); } burst('dust', x, 0.12, z, 6, 2.4, 1.1); break;
      case 'skyward': note('soars'); note('lit'); shake(0.08); break;
      case 'drops': pillar({ x, z }, legible.big ? BIG_BOSS.rains : 0.9); if (performance.now() - forked > 60) { forked = performance.now(); note('clang'); note('lit'); shake(0.12); } ring('knightshift', x, z, WATCH.rains.radius); burst('dust', x, 0.15, z, 12, 3, 1.4); falling.push({ x, z, age: 0 }); break;
      // His sword: cuts, once around, dashes, and the hours of the clock.
      case 'slice0': case 'slice1': case 'slice2': note('lit'); shake(0.1); break;
      case 'slice3': gust('knightshift', x, z, WATCH.slices.spin + 0.4, 0.35, 'radiance'); note('crash'); note('lit'); shake(0.36); burst('dust', x, 0.15, z, 34, 6, 1.9); break;
      case 'dashed': rays({ x, z }, [way], 0.4, WATCH.dashes.long, 0.7); note('swoosh'); note('leap'); note('lit'); shake(0.26); burst('dust', x, 0.12, z, 20, 4, 1.7); break;
      case 'hour': { const { radius, blades: hours } = WATCH.clock; claw('knightshift', x, z, way, Math.PI / hours, radius, { y: 0.5, deep: 0.85, ms: 70 }); rays({ x, z }, [way], 1, radius, 0.5); if (performance.now() - forked > 60) { forked = performance.now(); note('swoosh'); note('lit'); shake(0.12); } for (const d of [4, 7.5, 11]) { const c = ahead({ x, z }, way, d); burst('dust', c.x, 0.1, c.z, 3, 2.4, 1.3); } break; }
      // His spear: stabs, a wide sweep, a jump behind its point, and rows of spears that fly over everything.
      case 'thrust': rays({ x, z }, [way], 1, WATCH.thrusts.long, 0.45); note('snap'); note('swoosh'); shake(0.1); break;
      case 'sweeps': note('leap'); note('lit'); shake(0.24); burst('dust', x, 0.15, z, 22, 5, 1.7); break;
      case 'pierces': pillar({ x, z }, 1.6, true); note('thud'); note('clang'); note('lit'); shake(0.45); ring('knightshift', x, z, WATCH.leaps.radius + 0.2, 0.3); burst('dust', x, 0.15, z, 36, 5, 2); burst('chunk', x, 0.2, z, 14, 4.6, 1); break;
      case 'splits': { const { lines, long } = WATCH.leaps, many = lines[Number(news?.more.stage ?? 1) - 1]!, ways = Array.from({ length: many }, (_, i) => way + i * Math.PI * 2 / many); rays({ x, z }, ways, 0.6, long, 0.42); note('crash'); note('lit'); shake(0.32); for (const w of ways) for (const d of [3, 6]) { const c = ahead({ x, z }, w, d); burst('chunk', c.x, 0.1, c.z, 2, 3.2, 0.8); } break; }
      case 'flies': flights.push({ x, z, way, age: 0 }); if (performance.now() - forked > 60) { forked = performance.now(); note('soars'); note('lit'); shake(0.26); } break;
      // His shield: blows, its edge, a charge, and the light that burns everything but the place below it.
      case 'bash0': case 'bash1': { const e = ahead({ x, z }, way, 1.6); ring('knightshift', e.x, e.z, 2, 0.22); burst('dust', e.x, 0.15, e.z, 18, 4.4, 1.6); note('clang'); note('thud'); shake(0.26); break; }
      case 'bash2': { const e = ahead({ x, z }, way, 2); pillar(e, 1.1); note('thud'); note('crash'); note('lit'); shake(0.4); burst('dust', e.x, 0.15, e.z, 28, 4.6, 1.9); burst('chunk', e.x, 0.15, e.z, 14, 4.4, 1); rays({ x, z }, [way - 0.35, way, way + 0.35], 1.6, WATCH.bashes.radius[2], 0.4); break; }
      case 'charged': rays({ x, z }, [way], 0.4, WATCH.charges.long, 1.05); note('leap'); note('rumble'); note('lit'); shake(0.4); burst('dust', x, 0.12, z, 34, 5, 2.1); break;
      case 'burns': { const { radius, near } = WATCH.closes; note('blazes'); note('crash'); note('lit'); shake(0.6); gust('knightshift', x, z, radius, 0.5, 'radiance'); for (let i = 0; i < 14; i++) pillar(ahead({ x, z }, i * 2.4, near + 1.4 + (radius - near - 2) * (i % 3) / 2), 1.1); break; }
      case 'bursts': pillar({ x, z }, 2, true); note('thud'); note('crash'); note('lit'); shake(0.5); ring('knightshift', x, z, WATCH.closes.bursts, 0.35); gust('knightshift', x, z, WATCH.closes.bursts + 0.4, 0.4, 'radiance'); burst('dust', x, 0.15, z, 44, 6, 2.2); break;
      case 'draws hammer': case 'draws sword': case 'draws spear': case 'draws shield': case 'draws bow': note('lit'); window.setTimeout(() => { if (news?.act === 'draws') { note(what.endsWith('bow') ? 'thread' : 'clang'); gust('knightshift', at.x, at.z, 2.4, 0.35, 'radiance'); } }, 380); break;
      // The Pandragon. Its paws, on four legs and on two, and its tail behind it.
      case 'bats0': case 'bats1': { const e = ahead({ x, z }, way, 3.2); note('thud'); shake(0.16); burst('dust', e.x, 0.15, e.z, 14, 3.4, 1.5); burst('petal', e.x, 0.3, e.z, 6, 2.6, 1); break; }
      case 'swipes0': { const e = ahead({ x, z }, way, 3.4); note('thud'); note('puffs'); shake(0.26); burst('petal', e.x, 2.2, e.z, 22, 5.4, 1.2); burst('dust', e.x, 0.15, e.z, 10, 3.6, 1.5); break; }
      case 'swipes1': { const e = ahead({ x, z }, way, 2.4); note('thud'); note('rumble'); shake(0.32); gust('snufferer', e.x, e.z, 3, 0.3); burst('dust', e.x, 0.15, e.z, 26, 5.2, 1.9); break; }
      case 'pounced': note('thud'); note('crash'); shake(0.34); ring('snufferer', x, z, PANDA.wiggles.radius, 0.28); burst('dust', x, 0.15, z, 30, 5, 1.9); burst('chunk', x, 0.15, z, 8, 4, 0.9); burst('petal', x, 0.4, z, 10, 3.6, 1); break;
      case 'swipes2': { note('thud'); note('crash'); note('grows'); shake(0.45); for (const [n, d] of [3, 5, 7].entries()) { const e = ahead({ x, z }, way, d); burst('dust', e.x, 0.15, e.z, 18, 4.6, 1.9); burst('chunk', e.x, 0.15, e.z, 6, 4, 1); for (const side of [-1, 1]) { const g = ahead({ x, z }, way + side * 0.2, d); grow(g.x, g.z, 0.8, n * 0.04); } } { const e = ahead({ x, z }, way, 4); ring('snufferer', e.x, e.z, 3.2, 0.28); } break; }
      case 'tail': note('thud'); note('rumble'); shake(0.26); for (const s of [-0.7, 0, 0.7]) { const e = ahead({ x, z }, way + s, 6); burst('dust', e.x, 0.15, e.z, 14, 4, 1.7); burst('petal', e.x, 0.3, e.z, 6, 3, 1); } break;
      case 'lunge': { const { long, wide } = PANDA.lunges; puff(way, 0, wide, long); note('puffs'); shake(0.14); const e = ahead({ x, z }, way, long - 1.5); burst('dust', e.x, 0.2, e.z, 12, 3, 1.4); break; }
      case 'slap': {
        // All the air under its tail has to go somewhere.
        const { radius, arc } = PANDA.slaps; puff(way, arc, 0.9, radius, new THREE.Vector3(...(({ x, z }) => [x, 0.7, z] as const)(ahead({ x, z }, way, 2.5)))); note('crash'); note('thud'); note('gusts'); shake(0.5);
        for (const d of [3, 4.8, 6.6]) for (const s of [-1, 1]) { const e = ahead(ahead({ x, z }, way, d), way + s * Math.PI / 2, 0.9); burst('dust', e.x, 0.15, e.z, 9, 3.8, 1.5); } for (const d of [4, 6]) { const e = ahead({ x, z }, way, d); burst('chunk', e.x, 0.2, e.z, 6, 4.2, 1); } break;
      }
      // It rolls, dives and jumps.
      case 'rolls': {
        // Earth and grass fly up where it goes, as it gets there, and it stops with a thud.
        const { long, runs, wide } = PANDA.rolls; note('rumble'); note('gallop'); shake(0.18); burst('dust', x, 0.15, z, 16, 3, 1.6);
        for (let d = 1.5, n = 0; d < long - 1; d += 1.5, n++) { const e = ahead(ahead({ x, z }, way, d), way + (n % 2 ? 1 : -1) * Math.PI / 2, wide * 0.55), t = 0.5 - Math.sin(Math.asin(1 - 2 * d / (long - 1)) / 3); window.setTimeout(() => { if (news) { burst('dust', e.x, 0.15, e.z, 8, 2.6, 1.6); if (n % 2) burst('chunk', e.x, 0.15, e.z, 3, 3.2, 0.8); } }, t * runs * 1000); }
        window.setTimeout(() => { if (news?.act === 'rolls') { const e = ahead({ x, z }, way, long - 0.2); note('thud'); shake(0.24); burst('dust', e.x, 0.15, e.z, 18, 3.6, 1.7); burst('chunk', e.x, 0.15, e.z, 7, 3.6, 1); } }, runs * 1000); break;
      }
      case 'dives': note('soars'); shake(0.16); air.stab(new THREE.Vector3(x, aboveYou(x, z) + 1.2, z), new THREE.Vector3(x + Math.sin(way) * PANDA.dives.long, aboveYou(x, z) + 0.8, z + Math.cos(way) * PANDA.dives.long), 0.7, tintOfBody('snufferer', 'life'), performance.now()); burst('dust', x, 0.15, z, 20, 4, 1.8); break;
      case 'landed': note('thud'); shake(0.3); burst('dust', x, 0.15, z, 34, 5, 2); burst('petal', x, 0.5, z, 14, 4, 1.2); break;
      case 'burst': note('grows'); shake(0.22); gust('snufferer', x, z, PANDA.dives.bursts.radius, 0.34); for (let i = 0; i < 11; i++) { const e = ahead({ x, z }, i * 2.4, 1.3 + (i % 3) * 0.95); grow(e.x, e.z, 0.85, i % 3 * 0.03); } break;
      case 'springs': note('leap'); shake(0.12); burst('dust', at.x, 0.15, at.z, 26, 4.4, 1.9); break;
      case 'flop': note('thud'); note('crash'); note('rumble'); shake(0.55); ring('snufferer', x, z, PANDA.flops.radius + 0.4, 0.3); burst('dust', x, 0.15, z, 54, 7, 2.4); burst('chunk', x, 0.2, z, 18, 5.4, 1.1); break;
      case 'grows': note('grows'); note('rumble'); shake(0.32); gust('snufferer', x, z, PANDA.flops.grows.radius, 0.45); for (let i = 0; i < 34; i++) { const n = i % 2, e = ahead({ x, z }, i / 34 * Math.PI * 2, 5.7 + n * 2); grow(e.x, e.z, 1, n * 0.07); } break;
      // It fills its cheeks, and the leaves that lie around fly to it.
      case 'inhales': note('inhales'); shake(0.06); for (let i = 0; i < 44; i++) { const to = i * 2.4, d = 4 + (i * 37) % 9, e = ahead({ x, z }, to, d); air.bits?.throw('leaf', 1, e.x, e.z, to + Math.PI, 0.12, 9 + d, BLOWN, 0.3 + (i % 4) * 0.3, 0.3); } break;
      case 'blows': { const { radius, arc } = PANDA.blows; puff(way, arc, 0.4, radius); note('blows'); shake(0.4); for (const a of [-0.7, 0, 0.7]) { const e = ahead({ x, z }, way + a * arc, 2.5); burst('dust', e.x, 0.15, e.z, 5, 3.4, 1.4); } break; }
      case 'thumps': note('thud'); note('rumble'); shake(0.3); ring('snufferer', x, z, 3.5, 0.3); burst('dust', x, 0.15, z, 26, 4.4, 1.9); break;
      case 'sprout': note('grows'); grow(x, z, 1.35); for (let i = 0; i < 3; i++) { const e = ahead({ x, z }, i * 2.09 + x, 1.15); grow(e.x, e.z, 0.6, 0.05); } burst('dust', x, 0.15, z, 8, 2.4, 1.3); break;
      case 'ring0': case 'ring1': case 'ring2': { const n = Number(what.slice(4)), { rings: outs } = PANDA.stomps, out = outs[n]!, inner = outs[n - 1] ?? 1.6, many = 10 + n * 9; note('thud'); note('grows'); shake(0.38); ring('snufferer', x, z, out, 0.26); for (let i = 0; i < many; i++) { const e = ahead({ x, z }, i / many * Math.PI * 2, inner + (out - inner) * (i % 2 ? 0.72 : 0.3)); grow(e.x, e.z, 1); if (i % 2) burst('dust', e.x, 0.15, e.z, 5, 3, 1.8); } break; }
      case 'opens': note('opens'); if (news?.act === 'blooms') shake(0.08); break;
      case 'thorns': note('grows'); note('crash'); shake(0.55); for (let i = 0; i < 95; i++) { const e = ahead({ x, z }, i * 2.4, 2 + Math.sqrt(i / 95) * 14.5); if (![...flowers.values()].some(f => f.off < 0.4 && f.age > 1 && far(f, e) < PANDA.blooms.safe + 0.5)) grow(e.x, e.z, 1.1, (i % 5) * 0.02); } break;
      // Its snacks.
      case 'calls': note('grumbles'); note('squeaks'); break;
      case 'snackhit': { sparks.throw(x, 0.7, z, way + Math.PI, 12, 0.8, PALE); let best: SnackerSeen | null = null; for (const g of snackers.values()) if (g.left < 0 && (!best || far(g, { x, z }) < far(best, { x, z }))) best = g; note('soft'); if (best && moves(by)) best.hurt = 0; break; }
      case 'drops': case 'leaves': case 'feeds': {
        let best: number | null = null; for (const [id, g] of snackers) if (g.left < 0 && far(g, { x, z }) < (best === null ? 2.5 : far(snackers.get(best)!, { x, z }))) best = id;
        if (what === 'feeds') { if (best !== null) snackers.delete(best); note('munch'); const e = ahead(at, at.facing, 1); burst('petal', e.x, 1.8, e.z, 22, 3.4, 1.2); gust('snufferer', at.x, at.z, 3.6, 0.4); break; }
        if (best !== null) snackers.get(best)!.left = 0;
        if (what === 'drops') { note('squeaks'); burst('dust', x, 0.4, z, 12, 2.4, 1.3); falls.push({ x, z, age: 0 }); }
        break;
      }
      case 'sulks': note('sulks'); note('thud'); shake(0.2); burst('dust', x, 0.15, z, 24, 3.4, 1.8); break;
      case 'rears': note('roar'); window.setTimeout(() => {
        if (news?.act !== 'rears') return;
        note('thud'); note('gusts'); shake(0.45); gust('snufferer', at.x, at.z, 7, 0.5); ring('snufferer', at.x, at.z, 5.5, 0.45); burst('dust', at.x, 0.2, at.z, 40, 6.5, 2.2); burst('petal', at.x, 2.2, at.z, Number(news.more.stage) > 2 ? 60 : 24, 5.5, 1.4);
      }, PANDA.rears.turns * 1000); break;
      case 'rises': window.setTimeout(() => { if (news?.act !== 'rises') return; note('draws'); note('crash'); shake(0.36); pillar(at, 2); gust('knightshift', at.x, at.z, 5, 0.45, 'radiance'); ring('knightshift', at.x, at.z, 4.2, 0.4); burst('dust', at.x, 0.15, at.z, 34, 5, 2); burst('silk', at.x, 1.6, at.z, 18, 3.4, 1.2); }, WATCH.back.turns * 1000); break;
      // The Seamantis
      case 'slice': case 'sweep': { const n = what === 'sweep' ? 2 : 0; slices++; note('swoosh'); if (n) { burst('petal', x, 0.9, z, 14, 3.4, 1.2); burst('dust', x, 0.15, z, 14, 3, 1.4); } break; }
      case 'pounce': if (LARGE.on) {
          shake(0.4); note('crash'); note('thud'); note('snip'); burst('dust', x, 0.15, z, 46, 6.2, 2.2); burst('chunk', x, 0.2, z, 16, 4.6, 0.9); burst('petal', x, 0.7, z, 24, 4.6, 1.4); ring('seamantis', x, z, 2.2); gust('seamantis', x, z, MANTIS.pounce.radius + 1.1, 0.28); break;
        }
        shake(0.18); note('thud'); note('snip'); burst('dust', x, 0.15, z, 26, 4, 1.8); burst('petal', x, 0.6, z, 14, 3, 1.3); gust('seamantis', x, z, MANTIS.pounce.radius + 0.4); break;
      case 'hop': note('swoosh'); burst('petal', x, 0.5, z, 7, 2, 1.1); burst('dust', x, 0.12, z, 8, 2, 1.2); break;
      case 'swat': note('swoosh'); break;
      case 'snip': {
        note('snip');
        const side = news?.more.side === -1 ? -1 : 1;
        for (const w of [at.facing, at.facing + side * MANTIS.snip.apart]) air.stab(new THREE.Vector3(x + Math.sin(w) * 0.9, aboveYou(x, z) + 0.5, z + Math.cos(w) * 0.9), new THREE.Vector3(x + Math.sin(w) * MANTIS.snip.long, aboveYou(x, z) + 0.5, z + Math.cos(w) * MANTIS.snip.long), 0.16, airBy('seamantis'), performance.now());
        break;
      }
      // One of her dashes, and the snip at the end of it: the two blades meet in front of her.
      case 'dash': note('swoosh'); burst('dust', x, 0.12, z, 14, 3.2, 1.4); burst('petal', x, 0.7, z, 8, 2.6, 1.1); break;
      case 'clip': {
        note('snip'); shake(0.16); const tip = ahead({ x, z }, way, 2.2);
        burst('petal', tip.x, 0.8, tip.z, 9, 3, 1.1); sparks.throw(tip.x, 0.7, tip.z, way, 16, 0.8, HOT); break;
      }
      case 'seam': seams.push({ from: { x, z }, way, at: MANTIS.sew.from, shown: MANTIS.sew.from }); note('stitch'); break;
      case 'volley': note('swoosh'); note('thread'); shake(0.08); burst('petal', x, 1, z, 14, 3.6, 1.2); burst('dust', x, 0.15, z, 12, 3, 1.3); break;
      case 'shot': shots.push({ from: { x, z }, way, at: nums().burst.from, shown: 0 }); break;
      case 'hem': note('thud'); note('stitch'); shake(0.2); webs.push({ x, z, age: 0 }); burst('petal', x, 0.8, z, 18, 4.5, 1.3); burst('dust', x, 0.15, z, 24, 6, 1.7); gust('seamantis', x, z, nums().hem.radius, 0.34); break;
      // A needle shoots through each band and pulls its silk behind it.
      case 'woven': bands.push({ x, z, way, long, age: 0 }); if (performance.now() - forked > 100) { forked = performance.now(); note('stitch'); note('swoosh'); shake(0.14); } break;
      case 'throw': needleOut = { from: { x, z }, way, at: 0.8 }; note('swoosh'); break;
      case 'missed': needleOut = null; burst('dust', x, 0.1, z, 6, 1.6, 1); note('untied'); break;
      case 'tie': tied = 0; needleOut = null; note('thread'); burst('silk', x, 0.7, z, 10, 2.4, 0.8); break;
      case 'jam': note('jam'); shake(0.08); burst('ember', at.x + Math.sin(at.facing) * 1.8, 1.4, at.z + Math.cos(at.facing) * 1.8, 16, 3, 1.4); break;
      case 'untied': note('untied'); break;
      case 'fray': frayed = 0; onButton = !!thread?.button && far(thread.button, { x, z }) < 0.3; note('fray'); sparks.throw(x, 0.7, z, Math.random() * 6, 12, 0.7, PALE); burst('silk', x, 0.7, z, 5, 2, 0.7); break;
      case 'snap': note('snap'); shake(0.06); burst('silk', x, 0.7, z, 16, 3.2, 1.1); burst('ember', x, 0.7, z, 8, 2.8, 1); sparks.throw(x, 0.7, z, Math.random() * 6, 24, 1.1, HOT); break;
      case 'shade': note('shade'); burst('dust', x, 0.3, z, 14, 1.8, 1.3); break;
      case 'slash': air.sweep({ x, z, y: 0.6, dir: way, arc: MANTIS.shade.arc, far: MANTIS.shade.reach, tint: MIDNIGHT_AIR }, performance.now()); note('swoosh'); break;
      case 'clonedash': note('swoosh'); burst('dust', x, 0.12, z, 8, 2.2, 1.1); break;
      case 'cloneblow': note('swoosh'); break;
      case 'cloneshot': note('swoosh'); shadowBolts.push({ x, z, way, at: 0.4 }); break;
      case 'clonelands': { let i = -1, least = 2.5; shadowBolts.forEach((b, n) => { const d = far(ahead(b, b.way, b.at), { x, z }); if (d < least) { least = d; i = n; } }); if (i >= 0) shadowBolts.splice(i, 1); sparks.throw(x, 0.7, z, way, 10, 0.8, DARKS); break; }
      case 'shadehit': { let best: (Shade & { hurt: number }) | null = null; for (const s of shadesAt.values()) if (!best || far(s, { x, z }) < far(best, { x, z })) best = s; if (best && moves(by)) best.hurt = 0; } note('soft'); sparks.throw(x, 0.8, z, Math.random() * 6, 12, 0.7, PALE); break;
      // The last fight. One cut across the whole glade: a long line of air, and dust and petals all along it.
      case 'great': {
        shake(0.3); note('snip'); note('swoosh'); const high = aboveYou(at.x, at.z) + 0.5, end = ahead({ x, z }, way, long);
        for (const off of [-0.35, 0, 0.35]) { const a = ahead({ x, z }, way + Math.PI / 2, off), b = ahead(end, way + Math.PI / 2, off * 0.3); air.stab(new THREE.Vector3(a.x, high, a.z), new THREE.Vector3(b.x, high, b.z), off ? 0.14 : 0.5, airBy('seamantis'), performance.now()); }
        for (let d = 1; d < long; d += 2) { const p = ahead({ x, z }, way, d); burst('dust', p.x, 0.12, p.z, 4, 2.6, 1.3); if (d % 4 === 1) burst('petal', p.x, 0.5, p.z, 3, 2.8, 1.1); }
        break;
      }
      // What her own shadow does after her.
      case 'twin': note('swoosh'); shake(0.1); if (!way) gust('seamantis', x, z, nums().pounce.radius + 0.6, 0.26, 'shadow'); burst('dust', x, 0.2, z, 16, 3.4, 1.6); break;
      // Her scissors flare up: what comes now comes twice.
      case 'flares': note('shade'); break;
      case 'dolls': note('snips'); note('shade'); dollHurt.length = 0; break;
      case 'dollhit': { if (chain) { let best = 0, gap = 99; for (let i = 0; i < DOLLS.many; i++) { const d = far(ahead(chain, i / DOLLS.many * Math.PI * 2, chain.r), { x, z }); if (d < gap) { gap = d; best = i; } } if (moves(by)) dollHurt[best] = performance.now(); } note('soft'); sparks.throw(x, 0.7, z, Math.random() * 6, 10, 0.7, PALE); break; }
      // The chain falls apart into scraps of paper.
      case 'torn': note('snap'); shake(0.12); if (chain) for (let i = 0; i < DOLLS.many; i++) { const p = ahead(chain, i / DOLLS.many * Math.PI * 2, chain.r); burst('silk', p.x, 0.7, p.z, 4, 2.4, 1.1); } break;
      case 'crush': note('crash'); note('snip'); shake(0.35); burst('silk', x, 0.7, z, 26, 4, 1.3); burst('dust', x, 0.15, z, 26, 4, 1.8); break;
      // A new stage: she draws it all in, and it breaks out of her.
      case 'gathers': note('huff'); note('shade'); shake(0.12); break;
      case 'bursts': note('crash'); note('snips'); shake(0.45); gust('seamantis', x, z, 7, 0.45, 'shadow'); burst('dust', x, 0.15, z, 44, 6.5, 2.2); burst('petal', x, 1.1, z, 40, 5.5, 1.5); break;
      // She calls shadows to drink, one of them gets to her, or none does.
      case 'calls': note('huff'); note('shade'); shake(0.15); burst('dust', x, 0.15, z, 24, 3.4, 1.8); break;
      case 'drinks': note('thread'); shake(0.1); gust('seamantis', x, z, 2.6, 0.3, 'shadow'); burst('silk', x, 1.1, z, 14, 2.8, 1.2); break;
      case 'starves': note('snap'); note('huff'); shake(0.25); burst('petal', x, 0.9, z, 26, 3, 1.4); break;
      // Her big attacks: which half of the tide comes first, both halves, and each step of the clock.
      case 'high': note('snips'); break;
      case 'low': note('huff'); break;
      case 'ebb': note('thud'); note('stitch'); shake(0.22); webs.push({ x, z, age: 0 }); burst('petal', x, 0.8, z, 18, 4.5, 1.3); burst('dust', x, 0.15, z, 24, 6, 1.7); gust('seamantis', x, z, TIDES.close, 0.34, 'shadow'); break;
      case 'flood': note('crash'); note('swoosh'); shake(0.28); gust('seamantis', x, z, TIDES.far, 0.5, 'shadow'); for (let i = 0; i < 16; i++) { const p = ahead({ x, z }, i / 16 * Math.PI * 2, TIDES.safe + 0.6 + (i % 3) * 1.6); burst('dust', p.x, 0.15, p.z, 5, 3.4, 1.6); if (i % 2) burst('petal', p.x, 0.6, p.z, 3, 3, 1.2); } break;
      case 'tick': {
        note('snip'); shake(0.1); const many = CLOCK.hands[Math.min(3, Math.max(1, Number(news?.more.stage ?? 1))) - 1]!, high = aboveYou(x, z) + 0.45;
        for (let i = 0; i < many; i++) { const to = way + i / many * Math.PI * 2, a = ahead({ x, z }, to, 1.2), b = ahead({ x, z }, to, CLOCK.radius); air.stab(new THREE.Vector3(a.x, high, a.z), new THREE.Vector3(b.x, high, b.z), 0.5, airBy('seamantis'), performance.now()); for (let d = 2.5; d < CLOCK.radius; d += 2.5) { const p = ahead({ x, z }, to, d); burst('dust', p.x, 0.12, p.z, 3, 2.4, 1.2); } }
        break;
      }
      case 'faded': burst('dust', x, 0.6, z, 20, 2.2, 1.4); note('untied'); break;
    }
  };

  return {
    group, nudge, 
    get walkers() {
      const all = (figure?.group.visible || silk?.group.visible) && news ? [{ x: at.x, z: at.z, r: SIZE[kind].wide }] : [];
      for (const l of lambs.values()) if (l.act !== 'fly') all.push({ x: l.x, z: l.z, r: 0.45 });
      return [...all, ...[...shadesAt.values()].map(s => ({ x: s.x, z: s.z, r: 0.35 }))];
    },
    welcome() { clear(); },
    news(message) {
      const m = message as BossNews;
      switch (m.t) {
        case 'boss': {
          if (!figure) { clear(); figure = bossFigure(kind, m.more.last === true); group.add(figure.group); fade = figure instanceof PandragonFigure ? fading(figure.group, BOSS_LINE, figure.flash) : null; behind = new Opening(); if (figure instanceof KnightshiftFigure) { cutter = new BladeTrail(figure, LIT_SWINGS); light = new LightTrail(); motes = new LightMotes(); group.add(light.mesh, motes.mesh); } if (figure instanceof SeamantisFigure) cutter = new BladeTrail(figure, SCISSORED); if (m.more.last === true) { twin = new SeamantisFigure('shadow').fuse(); veil(twin.group, BOSS_LINE, 0.7); twinCutter = new BladeTrail(twin, SCISSORED); glow = new BladeGlow(); group.add(glow.mesh); twin.group.visible = false; group.add(twin.group); } at = { x: m.x, z: m.z, facing: m.facing }; before = { ...at }; gap = 100; } else if (news) { before = between(performance.now()); gap = Math.min(150, Math.max(60, gap + (performance.now() - heard - gap) * 0.2)); }
          if (news && performance.now() - heard > 320) again = performance.now();
          // From his round in the world to his yard, or the other way: he is simply there.
          if (news && far(news, m) > 20) { at = { x: m.x, z: m.z, facing: m.facing }; before = { ...at }; dashed = { ...at }; }
          news = m; heard = performance.now();
          if (m.act === 'home') { open = false; if (kind === 'seamantis' && !silk) { silk = new SilkFigure(); group.add(silk.group); } } else if (m.act !== 'rise') open = true;
          const list = (m.more.boulders ?? []) as [number, number, number][];
          for (const [id, x, z] of list) { const b = boulders.get(id); if (!b || b.broke >= 0 && far(b, { x, z }) > 0.1 || b.broke < 0 && far(b, { x, z }) > 0.1) boulders.set(id, { x, z, age: 0, broke: -1, lean: id * 1.9 }); }
          const herd = (m.more.lambs ?? []) as (Spot & { id: number; facing: number; act: LambAct; age: number })[];
          for (const l of herd) { const old = lambs.get(l.id); if (old) Object.assign(old, { act: l.act, age: l.age, heard }); else lambs.set(l.id, { ...l, heard, hurt: 9, hops: l.id }); }
          for (const id of lambs.keys()) if (!herd.some(l => l.id === id)) lambs.delete(id);
          const herdOfSnacks = (m.more.snackers ?? []) as (Spot & { id: number; facing: number })[];
          for (const g of herdOfSnacks) if (!snackers.has(g.id)) { snackers.set(g.id, { ...g, age: 0, hurt: 9, hops: g.id, left: -1 }); burst('petal', g.x, 0.5, g.z, 10, 2.2, 1); }
          const open_ = ((m.more.flowers ?? []) as [number, number][]).map(([x, z]) => ({ x, z, key: `${x} ${z}` }));
          for (const f of open_) if (!flowers.has(f.key)) flowers.set(f.key, { x: f.x, z: f.z, age: 0, off: -1 });
          for (const [key, f] of flowers) if (f.off < 0 && !open_.some(o => o.key === key)) f.off = 0;
          const wheel = m.more.wheel as { way: number; side: number; on: boolean } | null | undefined;
          if (wheel?.on) { if (!armsOn) armsWay = wheel.way; armsOn = true; armsHeard = heard; } else armsOn = false;
          thread = (m.more.thread ?? null) as Thread | null; if (thread) { const spot = thread.button as unknown as [number, number] | null; thread = { ...thread, button: spot && { x: spot[0], z: spot[1] } }; }
          shades = (m.more.shades ?? []) as Shade[];
          { const now = (m.more.ring ?? null) as (Spot & { r: number }) | null; if (now && !chain) ringOut = now.r; chain = now; }
          break;
        }
        case 'gone': if (news && news.act !== 'beaten' && news.act !== 'home') burst('dust', news.x, 0.5, news.z, 26, 3, 2); clear(); break;
        case 'mark': marks.add(m.id, m.mark, m.lands, m.turns, m.look, slices % 2 ? -1 : 1, kind === 'knightshift' ? 'radiance' : kind === 'snufferer' ? 'life' : null); break;
        case 'off': marks.off(m.ids); break;
        // It shows when the fist or blade gets there, which is a moment after the server decided.
        case 'hit': blows.push({ m, at: performance.now() + fight.untilContact(m.by, performance.now()) }); break;
        case 'did': actor(m.by); did(m); actor(null); break;
        case 'gives': if (figure instanceof SeamantisFigure) { for (const { who, items } of m.to) items.forEach((item, i) => parcels.push({ who, item, age: 0, from: (figure as SeamantisFigure).tip(new THREE.Vector3()).sub(group.position), aside: i - (items.length - 1) / 2 })); fight.note({ t: 'boss', sound: 'thread', x: at.x, z: at.z }); } break;
        case 'beaten': fell = false; said = 0; sewnTo = null; for (const b of boulders.values()) if (b.broke < 0) b.broke = 0; break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, home = homeOf(game.land.map, kind), me = game.people.get(game.you)?.shown;
      if (home && me) { const under = heightAt(me.x, me.z), floor = heightAt(home.x, home.z); lift += (under - lift) * (Math.abs(under - lift) > 3 ? 1 : 1 - Math.exp(-elapsed / 70)); group.position.y = floor ? floor + OVER - lift : 0; }
      const roams = news?.act === 'home' ? news.more.roams as RoamNews | undefined : undefined, doing = roams ? roams.age + Math.min(0.3, (now - heard) / 1000) : 0; if (roams?.out && me) { const floor = heightAt(at.x, at.z); group.position.y = floor ? floor + OVER - lift : 0; }
      const seen = figure !== null && news !== null && Math.hypot(news.x - game.position.x, news.z - game.position.z) < SEEN;
      if (figure) figure.group.visible = seen && (open || !silk);
      if (silk) silk.group.visible = seen && !open;
      if (!seen && fight.boss?.name === kind) { fight.boss = null; if (kind === 'knightshift') brightbeardAt.at = null; }
      if (!seen && kind === 'knightshift') fight.roams = null;
      if (figure && news && seen) {
        // How long the picture has been going on since a hit held it. In the air it catches up bit by bit, or it would be somewhere else at once.
        thawed = fight.frozen ? 0 : thawed + seconds;
        const { act } = news, runs = news.more.runs === true, goal = between(now);
        const fast = runs ? 60 : news.more.air ? 14 + 46 * Math.min(1, thawed / 0.16) ** 2 : 18;
        // In a fast run or roll too little time passes between two pictures to fall this far behind, unless the news was late.
        if (fast > 30 && now - again > 500 && far(goal, at) > 2.5 && far(goal, at) < 16) again = now;
        const share = fight.frozen && !runs ? 0 : 1 - Math.exp(-seconds * (14 + (fast - 14) * Math.min(1, (now - again) / 300) ** 2)), was = { ...at };
        // Its own clock, so that news which comes a little early or late doesn't make a move jump.
        // Some live faster than everybody else at times, and their moves go by as much faster.
        const quick = Number(news.more.haste ?? 1), told = news.age + Math.min(0.3, (now - heard) / 1000) * quick, key = `${act} ${news.more.again === true}`, still = fight.frozen; if (!still) clock += seconds * quick;
        if (key !== clocked || Math.abs(told - clock) > 0.3) { clocked = key; clock = told; } else if (!still) clock += (told - clock) * Math.min(1, seconds * 7);
        const age = clock;
        at.x += (goal.x - at.x) * share; at.z += (goal.z - at.z) * share;
        // Beaten, it turns to the camera, so that its face shows as it goes down.
        const facing = act === 'beaten' ? 0.75 : goal.facing;
        at.facing += nearest(facing - at.facing) * (act === 'beaten' ? 1 - Math.exp(-seconds * 3) : share);
        const yields = act === 'beaten' && kind === 'seamantis';
        if (yields) {
          const note = (sound: string) => fight.note({ t: 'boss', sound, x: at.x, z: at.z });
          if (said === 0 && age >= MANTIS.farewell.kneels) { said = 1; shake(0.1); note('thud'); burst('dust', at.x, 0.15, at.z, 20, 3, 1.6); burst('petal', at.x, 0.8, at.z, 20, 2.6, 1.3); }
          if (said === 1 && age >= MANTIS.farewell.says) { said = 2; note('huff'); }
          if (said === 2 && age >= MANTIS.farewell.flies) { said = 3; note('wings'); note('leap'); burst('dust', at.x, 0.15, at.z, 18, 3, 1.5); burst('petal', at.x, 0.8, at.z, 24, 3, 1.3); }
        } else if (act === 'beaten' && !fell && age >= 1.05) { fell = true; shake(0.16); fight.dropped(at.x, at.z, 1); burst('dust', at.x, 0.2, at.z, 30, 3.6, 2); }
        // The ram comes apart: tufts of its cloud and its last sparks drift off.
        if (act === 'beaten' && kind === 'bellwether' && age > APART.tail[0] && age < APART.head[1] && (shreds += seconds) > 0.07) {
          shreds = 0; const a = Math.random() * 6.283, r = Math.random() * 1.3, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, y = 0.4 + Math.random() * 1.5;
          burst('wool', x, y, z, 5, 1.5, 1.3); burst('ember', x, y, z, 1, 1.6, 0.9);
          if (Math.random() < 0.3) { const b = a + 1 + Math.random(); lightning().spark(() => ({ x, y, z }), () => ({ x: at.x + Math.sin(b) * r, y: y + 0.5, z: at.z + Math.cos(b) * r }), 0.9, 200); }
        }
        // Before a fight, out in the world: nobody can fight him there.
        fight.roams = roams?.out && !roams.does.match(/^(dashes|flies)$/) ? { x: at.x, z: at.z } : null;
        const wasLight = errand.endsWith('light'), does = roams ? `${roams.does}${isLight({ ...roams, age: doing }) ? ' light' : ''}` : '';
        if (roams && does !== errand) {
          const note = (sound: string) => fight.note({ t: 'boss', sound, x: at.x, z: at.z });
          if (roams.does === 'spots') note('lit'); else if (roams.does === 'peers') note('grumbles'); else if (roams.does === 'points' || roams.does === 'dares') note('huff');
          if (does.endsWith('light')) { gust('knightshift', at.x, at.z, 2.6, 0.3, 'radiance'); burst('dust', at.x, 0.12, at.z, 18, 4, 1.6); note('swoosh'); note('leap'); dashed = { ...at }; }
          // He stands again, and the light flies off him.
          if (wasLight && roams.does === 'looms') { gust('knightshift', at.x, at.z, 3, 0.34, 'radiance'); burst('ember', at.x, 1, at.z, 22, 4, 1.3); burst('dust', at.x, 0.12, at.z, 20, 4, 1.7); note('thud'); shake(0.16); }
        }
        errand = does;
        // What he leaves behind him as he goes: one long streak out of pieces, and sparks.
        if (does.endsWith('light') && !fight.frozen) { const long = far(dashed, at); if (long > 1.1 && long < 9) { rays(dashed, [Math.atan2(at.x - dashed.x, at.z - dashed.z)], 0, long + 0.3, 0.62); burst('ember', at.x, 1, at.z, 5, 1.4, 1.1); } if (long > 1.1) dashed = { ...at }; }
        fight.boss = act === 'beaten' || roams?.out ? null : { name: kind, x: at.x, z: at.z, radius: { bellwether: RAM, seamantis: MANTIS, knightshift: WATCH, snufferer: PANDA }[kind].radius, resting: act === 'home', act };
        if (kind === 'knightshift') brightbeardAt.at = fight.boss;
        while (blows[0] && blows[0].at <= now) { const { m } = blows.shift()!; actor(m.by); blow(m); actor(null); }
        if (!fight.frozen) shove.size *= Math.exp(-seconds * 9);
        const trembles = fight.frozen ? 0.05 * Math.sin(now * 0.4) : 0;
        const air = news.more.air as [number, number] | null | undefined, t = air ? Math.min(1, Math.max(0, (age - air[0]) / (air[1] - air[0]))) : 0;
        // Up fast, a moment at the top, and down faster.
        const flies = act === 'leap' ? HIGH.leap! * soar(t) : act === 'pounce' && LARGE.on && air ? 4.6 * drops(t) : (act === 'pounce' && air && air[0] > 0.3 && air[1] - air[0] < 0.82 ? 2.9 : HIGH[act] ?? 0) * Math.sin(Math.PI * t ** 1.25) ** 0.8;
        // The news that it is in the air can come when it has long been rising. Then it gets there quickly instead of being there at once.
        if (!!air !== airborne) { airborne = !!air; rises = held - flies; }
        rises *= Math.exp(-seconds * 20); const high = held = Math.max(0, flies + rises);
        shadow.visible = high > 0.05; shadow.position.set(at.x, 0.06, at.z); shadow.scale.setScalar(SIZE[kind].wide * (1 - high * 0.07)); (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.min(1, high);
        figure.group.position.set(at.x + shove.x * shove.size + trembles, high, at.z + shove.z * shove.size); figure.group.rotation.y = at.facing;
        if (yields) {
          const s = age - MANTIS.farewell.flies, spot = flewAt(s), place = figure.group.position;
          if (s > 0) {
            place.set(at.x + spot.x, spot.y, at.z + spot.z); figure.group.rotation.y = spot.way;
            shadow.visible = spot.y < 6; shadow.position.set(place.x, 0.06, place.z); (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.min(1, spot.y) * Math.max(0, 1 - spot.y / 6);
            // Red stitches behind her, one every so often along her way.
            const tail = place.clone().add(new THREE.Vector3(0, 1.1, 0));
            sewnTo ??= tail.clone();
            for (let gap = sewnTo.distanceTo(tail); gap >= 0.62; gap = sewnTo.distanceTo(tail)) {
              const way = tail.clone().sub(sewnTo).normalize();
              sewn.push({ at: sewnTo.clone().addScaledVector(way, 0.2), turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way), age: 0 }); sewnTo.addScaledVector(way, 0.62);
            }
            if (Math.random() < seconds * 14) burst('petal', place.x, place.y + 1.2, place.z, 1, 0.8, 1.2);
          }
        }
        if (act !== shown) {
          if (act === 'rise' && age < 1) fight.note({ t: 'boss', sound: { bellwether: 'bleat', seamantis: 'snips', knightshift: 'draws', snufferer: 'grumbles' }[kind], x: at.x, z: at.z });
          if (act === 'fork' || act === 'wheel' || act === 'toll') { const h = horns(); charged(); fight.note({ t: 'boss', sound: 'zap', x: h.x, z: h.z }); }
          if (act === 'burst') fight.note({ t: 'boss', sound: 'storm', x: at.x, z: at.z });
          shown = act;
        }
        figure.shine(elapsed); figure.wears(act === 'beaten' ? undefined : elementsOf(game).wears.get(0), now);
        if (!fight.frozen) { const moved = Math.hypot(at.x - was.x, at.z - was.z); if (cutter) cutter.pose(light ?? airOf(game), airBy('seamantis'), act, age, moved, seconds, news.more, now); else figure.pose(act, age, moved, seconds, news.more); light?.frame(now); if (figure instanceof KnightshiftFigure) motes?.frame(figure.gathers, figure.stroke !== null, 0, seconds); if (figure instanceof KnightshiftFigure) swings(figure, act, age, seconds); else if (figure instanceof PandragonFigure) paws(act, age); }
        for (let i = breaths.length - 1; i >= 0; i--) if (now - breaths[i]!.at > BREATH_LASTS) breaths.splice(i, 1); else breath(airOf(game), breaths[i]!, now);
        blown.frame(breaths, now);
        {
          const lies = kind === 'seamantis' ? mantisLies() : kind === 'bellwether' ? ramLies() : act === 'sulks' ? PANDA.sulks : GUARD.stunned;
          dazed.frame(figure.crown, news.stunned && act !== 'beaten' ? age : null, lies, now);
        }
        if (fade && figure instanceof PandragonFigure) {
          figure.group.updateMatrixWorld(true);
          const low = me ? heightAt(me.x, me.z) : 0, hid = me && act !== 'rise' && act !== 'beaten' ? figure.hides(OF_YOU.map(([side, y]) => new THREE.Vector3(me.x + side * TO_CAMERA.z, low + y, me.z - side * TO_CAMERA.x)), TO_CAMERA) : 0;
          fade(behind.frame(openAt(-hid, 0, -4), elapsed), here.set(me?.x ?? here.x, low + 0.6, me?.z ?? here.z), TO_CAMERA);
        }
        if (silk && !open) {
          // It shakes while she wakes up in it, and then she cuts her way out.
          silk.group.position.set(at.x, 0, at.z); silk.group.rotation.y = at.facing; silk.shine(elapsed); silk.pose(act, age, 0, seconds, news.more);
          if (act === 'rise' && age >= BURSTS) {
            open = true; figure.group.visible = true; silk.group.visible = false;
            shake(0.1); fight.note({ t: 'boss', sound: 'snip', x: at.x, z: at.z });
            for (const high of [0.6, 1.3, 2]) burst('silk', at.x, high, at.z, 12, 3.4, 1.3);
            burst('petal', at.x, 1.3, at.z, 22, 3.2, 1.3); burst('dust', at.x, 0.15, at.z, 16, 3, 1.5);
          }
        }
        // Sparks jump over its fleece: now and then while it is calm, more often in the storm, and between its horns while lightning gathers in them.
        if (figure instanceof BellwetherFigure && act !== 'beaten' && !still) {
          const ram = figure, gathers = act === 'fork' && age < RAM.fork.lands + RAM.fork.second || act === 'wheel' || act === 'burst' || act === 'toll' || act === 'squall';
          if ((sparked -= seconds) < 0) {
            const [a, b] = ram.crackle(TOWARD); lightning().spark(a, b, 1.05, 220);
            if (gathers) lightning().spark(() => ram.horn(-1), () => ram.horn(1), 1, 210, 0.3);
            sparked = (act === 'home' ? 2.2 : gathers ? 0.24 : news.more.dark === true ? 0.42 : 0.8) * (0.6 + Math.random() * 0.8) * (calm.matches ? 3 : 1);
          }
        }
        // While it is empty, lightning comes down from the sky into it, a bolt now and then.
        if (act === 'gather' && age > 0.8 && !still && (refilled -= seconds) < 0) { refilled = 0.55; charged(); const { x, z } = at; if (Math.random() < 0.5) fight.note({ t: 'boss', sound: 'crackle', x, z }); }
        if (act === 'charge') {
          const front = ahead(at, at.facing, runs ? -0.6 : 0.9);
          if (Math.random() < seconds * (runs ? 60 : 14)) burst('dust', front.x + (Math.random() - 0.5) * 1.4, 0.12, front.z + (Math.random() - 0.5) * 1.4, 2, 1.7, runs ? 1.7 : 1.1);
          // Lightning is torn out of the ground behind it.
          if (runs && REMADE.on && (dragged -= seconds) < 0) { dragged = 0.035; const side = (Math.random() - 0.5) * 2.2, x = at.x + Math.cos(at.facing) * side, z = at.z - Math.sin(at.facing) * side, end = ahead({ x, z }, at.facing, -2.2 - Math.random() * 1.6); lightning().spark(() => ({ x, y: 0.5, z }), () => ({ x: end.x, y: 0.08, z: end.z }), 1.7, 260, 0.1); }
        }
      }
      // Her shadow: some of her strikes once more, a moment later. After her slashes it stands across from her.
      if (twin && news && figure) {
        // Its time stands still with the picture, or it would leave out what a hit held.
        if (!fight.frozen) lived += elapsed;
        const around = news.more.twin as [number, number] | null | undefined, now_ = lived;
        /** In the third stage it is in her again, and trails a little behind all that she does. */
        const inside = news.more.stage === 3 && !['home', 'rise', 'beaten', 'turns', 'feast'].includes(news.act), wait = inside ? 130 : TWIN.after / Number(news.more.haste ?? 1) * 1000;
        if ((news.more.repeats === true || inside) && seen && !fight.frozen) lately.push({ at: now_, x: at.x, z: at.z, facing: at.facing, act: news.act, age: clock, high: figure.group.position.y, more: news.more, inside, around: around ? { x: around[0], z: around[1] } : null });
        // A stun takes back what is still to come, and so does her end.
        if (['stunned', 'jammed', 'turns', 'feast', 'beaten', 'home'].includes(news.act)) lately = [];
        while (lately.length > 1 && lately[1]!.at <= now_ - wait) lately.shift();
        if (lately.length === 1 && lately[0]!.at < now_ - wait - 150) lately = [];
        const then = lately[0] && lately[0].at <= now_ - wait ? { ...lately[0] } : null, next = lately[1], was = twin.group.visible;
        // Between two of her pictures, or it would go on by one, none or two of them whenever pictures don't come evenly.
        if (then && next && next.act === then.act && next.age >= then.age && Math.hypot(next.x - then.x, next.z - then.z) < 3) {
          const k = Math.min(1, Math.max(0, (now_ - wait - then.at) / Math.max(1, next.at - then.at)));
          then.x += (next.x - then.x) * k; then.z += (next.z - then.z) * k; then.facing += nearest(next.facing - then.facing) * k; then.age += (next.age - then.age) * k; then.high += (next.high - then.high) * k;
        }
        twin.group.visible = then !== null && seen;
        if (then) {
          const { around: middle } = then, turned = middle ? Math.PI : 0, to = middle ? { x: 2 * middle.x - then.x, z: 2 * middle.z - then.z } : { x: then.x, z: then.z };
          const share = was && twinAt ? 1 - Math.exp(-seconds * 60) : 1, old = share < 1 && twinAt ? twinAt : { ...to, facing: then.facing + turned };
          twin.group.scale.setScalar(then.inside ? 0.97 : 1);
          twinAt = { x: old.x + (to.x - old.x) * share, z: old.z + (to.z - old.z) * share, facing: old.facing + nearest(then.facing + turned - old.facing) * share };
          if (!was && !then.inside) burst('dust', to.x, 0.6, to.z, 26, 2.8, 1.8);
          twin.group.position.set(twinAt.x, then.high, twinAt.z); twin.group.rotation.y = twinAt.facing; twin.shine(elapsed);
          if (!fight.frozen) twinCutter?.pose(airOf(game), MIDNIGHT_AIR, then.act, then.age, Math.hypot(twinAt.x - old.x, twinAt.z - old.z), seconds, then.more, now);
        } else { if (was && twinAt) burst('dust', twinAt.x, 0.8, twinAt.z, 26, 2.8, 1.8); twinAt = null; }
        if (glow && figure instanceof SeamantisFigure) {
          const { stage, repeats } = news.more, burns = !seen || ['beaten', 'home'].includes(news.act) ? 0 : news.act === 'turns' || news.act === 'feast' || repeats === true ? 1 : stage === 2 ? 0.42 : stage === 3 ? 0.6 : 0, [pivot, left, right] = figure.edges();
          glow.frame(pivot, [left, right], burns, now, seconds, repeats === true ? 1.5 : 1.15); if (!figure.group.visible) glow.mesh.visible = false;
        }
      }
      {
        const bodies: THREE.Matrix4[] = [], hands: THREE.Matrix4[] = [];
        if (chain) {
          ringOut += (chain.r - ringOut) * (1 - Math.exp(-seconds * 14));
          const grown = Math.min(1, (DOLLS.from - ringOut) * 2 + clock * 2), step = Math.PI * 2 / DOLLS.many, wide = 2 * ringOut * Math.tan(step / 2);
          for (let i = 0; i < DOLLS.many; i++) {
            const way = i * step, p = ahead(chain, way, ringOut), hurt = Math.max(0, 1 - (performance.now() - (dollHurt[i] ?? -1e9)) / 220), hop = Math.abs(Math.sin(now * 0.009 + i % 2 * 1.57)) * 0.12;
            bodies.push(matrix(p.x, hop, p.z, way + Math.PI, [1.15 * (1 + hurt * 0.25), 1.15 * Math.max(0.03, grown) * (1 - hurt * 0.25), 1.15], hurt * 0.35)); hands.push(matrix(p.x, hop, p.z, way + Math.PI, [wide, 1.15 * Math.max(0.03, grown), 1]));
          }
        }
        place('doll', doll, bodies); place('doll-arms', dollArms, hands);
      }
      marks.frame(seconds, figure ? at : null);
      thump += seconds;
      const push = calm.matches || thump > 0.5 || Math.hypot(game.position.x - at.x, game.position.z - at.z) > 14 ? 0 : hard * Math.exp(-thump * 9) * Math.cos(thump * 38);
      nudge.x = nudge.z = push * 0.7;

      // Boulders push up out of the ground, and sink back once they are broken.
      const stand: THREE.Matrix4[] = [];
      for (const [id, b] of boulders) {
        b.age += seconds;
        if (b.broke >= 0 && (b.broke += seconds) > 0.35) { if (b.broke > 0.4 && (!news || !(news.more.boulders as unknown[] | undefined)?.some(o => (o as number[])[0] === id))) boulders.delete(id); continue; }
        const t = Math.min(1, b.age / 0.45), up = b.broke >= 0 ? 1 - b.broke / 0.35 : 1 - (1 - t) ** 3 + Math.sin(t * Math.PI) * 0.12, hit = news?.act === 'stuck' && news.more.into === id ? Math.sin(now * 0.05) * 0.03 : 0;
        stand.push(matrix(b.x + hit, (up - 1) * 1.7, b.z, b.lean, b.broke >= 0 ? [1 + b.broke, up, 1 + b.broke] : 1));
      }
      place('boulder', boulderShape, stand);

      const haste = Number(news?.more.haste ?? 1);
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]!, gone = (r.radius += RAM.toll.speed * haste * seconds) - RAM.toll.reach;
        if (gone > 0.6) { dropRing(r); rings.splice(i, 1); continue; }
        r.wake.position.set(r.x, 0.07, r.z); r.age += seconds;
        bandOf(r.wake, r, r.radius - 0.42, r.radius + 0.1);
        const pale = Math.max(0, 1 - Math.max(0, gone) / 0.6); r.bolts.frame(r.radius - 0.12, pale, r.age); (r.wake.material as THREE.MeshBasicMaterial).opacity = 0.4 * pale;
        if (gone < 0) for (let n = Math.ceil(seconds * 30); n > 0; n--) { const a = Math.random() * 6.283; if (r.radius < reachOf(r, a, RAM.toll.reach, r.rocks)) air.bits?.scatter('dust', r.x + Math.sin(a) * r.radius, 0.1, r.z + Math.cos(a) * r.radius, 1, 1.6);}
        // Sparks leap up from it.
        if (gone < 0 && (r.leaps -= seconds) < 0) {
          r.leaps = 0.045; const a = Math.random() * 6.283, b = a + 0.9 / r.radius, own = r.radius;
          if (own < reachOf(r, a, RAM.toll.reach, r.rocks) && own < reachOf(r, b, RAM.toll.reach, r.rocks)) { const p = ahead(r, a, own), q = ahead(r, b, own); lightning().spark(() => ({ x: p.x, y: 0.12, z: p.z }), () => ({ x: q.x, y: 0.12, z: q.z }), 1.1, 200, 0.55); }
        }
      }
      // The arms that go around. Between two messages they keep turning by themselves.
      const wheel = news?.more.wheel as { way: number; side: number; on: boolean } | null | undefined;
      if (armsOn && wheel && news) {
        const { arms: count, long } = RAM.wheel, turns = RAM.wheel.turns * haste, goal = wheel.way + wheel.side * turns * Math.min(0.3, (now - armsHeard) / 1000), rocks = [...boulders.values()].filter(b => b.broke < 0).map(b => ({ x: b.x, z: b.z, radius: RAM.boulders.radius }));
        armsWay += wheel.side * turns * seconds; armsWay += Math.atan2(Math.sin(goal - armsWay), Math.cos(goal - armsWay)) * Math.min(1, seconds * 8);
        lightning().hold(Array.from({ length: count }, (_, i) => {
          const way = armsWay + i / count * Math.PI * 2, reach = reachOf(at, way, long, rocks), from = ahead(at, way, Math.min(1.1, reach)), tip = ahead(at, way, reach);
          return [{ x: from.x, y: 0.4, z: from.z }, { x: tip.x, y: 0.12, z: tip.z }] as const;
        }), now);
      } else storm?.hold([], now);

      const herd: THREE.Matrix4[] = [];
      for (const l of lambs.values()) {
        const sent = ((news?.more.lambs ?? []) as (Spot & { id: number; facing: number })[]).find(o => lambs.get(o.id) === l), age = l.age + Math.min(0.3, (now - l.heard) / 1000), was = { x: l.x, z: l.z };
        if (sent) { const k = 1 - Math.exp(-seconds * (l.act === 'hop' ? 12 : 24)); l.x += (sent.x - l.x) * k; l.z += (sent.z - l.z) * k; l.facing += Math.atan2(Math.sin(sent.facing - l.facing), Math.cos(sent.facing - l.facing)) * k; }
        l.hurt += seconds; l.hops += far(l, was) * 3.6;
        const { crouch, leaps } = RAM.lamb, squash = Math.max(0, 1 - l.hurt / 0.2) * 0.25, bounce = Math.abs(Math.sin(l.hops));
        let y = 0, lean = 0, tall = 1 + Math.sin(now * 0.005 + l.hops) * 0.03, turn = l.facing;
        if (l.act === 'pop') y = Math.sin(Math.min(1, age / 0.5) * Math.PI) * 1.9 + 0.9 * (1 - Math.min(1, age / 0.5));
        else if (l.act === 'hop') { y = bounce * 0.34; tall = 0.88 + bounce * 0.22; }
        else if (l.act === 'crouch') { const t = Math.min(1, age / (crouch - leaps)); tall = 1 - t * 0.32; turn += Math.sin(now * 0.045) * 0.09 * t; if (Math.random() < seconds * 9) { const w = Math.random() * 6.283, r = 0.46; lightning().spark(() => ({ x: l.x + Math.sin(w) * r, y: 0.55, z: l.z + Math.cos(w) * r }), () => ({ x: l.x + Math.sin(w + 1.6) * r, y: 1, z: l.z + Math.cos(w + 1.6) * r }), 0.6, 160); } }
        else if (l.act === 'leap') { const t = Math.min(1, age / leaps); y = Math.sin(t * Math.PI) * 1.1; tall = 1.15; lean = (t - 0.5) * 1; }
        else if (l.act === 'fly') { y = 0.3 + Math.abs(Math.sin(age * 6)) * 0.4; turn += age * 16; lean = age * 11; }
        herd.push(matrix(l.x, y, l.z, turn, [1.25 * (1 + squash) * (2 - tall), 1.25 * tall * (1 - squash), 1.25 * (1 + squash) * (2 - tall)], lean));
      }
      place(REMADE.on ? 'stormling' : 'lamb', REMADE.on ? stormlingShape : lambShape, herd);
      storm?.frame(Math.min(elapsed, 100));

      const blades: THREE.Matrix4[] = [];
      // An arrow comes down out of the sky, sticks, and fades.
      const coming = (kind === 'knightshift' && news?.act === 'rains' ? [...marks.powers.all.values()] : []).filter(l => l.off < 0 && l.lands - l.age < 0.2).map(l => ({ x: l.group.position.x, z: l.group.position.z, y: (l.lands - l.age) / 0.2 * 9, size: 1 }));
      for (let i = falling.length - 1; i >= 0; i--) if ((falling[i]!.age += seconds) > 0.6) falling.splice(i, 1);
      for (const b of [...coming, ...falling.map(f => ({ x: f.x, z: f.z, y: 0, size: 1 - over(f.age, 0.3, 0.6) }))]) blades.push(matrix(b.x, b.y, b.z, 0.8, [1.5 * b.size, 1.5, 1.5 * b.size]));
      place('fallen', fallenShape, blades, true);
      const shot: THREE.Matrix4[] = [];
      for (let i = arrows.length - 1; i >= 0; i--) { const a = arrows[i]!, t = (a.age += seconds) / FLIES; if (t > 1) { arrows.splice(i, 1); continue; } const way = a.to.clone().sub(a.from), p = a.from.clone().addScaledVector(way, t); shot.push(matrix(p.x, p.y, p.z, Math.atan2(way.x, way.z), a.size, -Math.atan2(way.y, Math.hypot(way.x, way.z)))); }
      place('flown', flownShape, shot, true);
      const spearsNow: THREE.Matrix4[] = [];
      for (let i = flights.length - 1; i >= 0; i--) { const f = flights[i]!, t = (f.age += seconds) / 0.32; if (t > 1) { flights.splice(i, 1); continue; } const e = ahead(f, f.way, t * WATCH.rows.long); spearsNow.push(matrix(e.x, 0.75, e.z, f.way, [2.3, 2.3, 2.3])); }
      place('thrown', thrownShape, spearsNow, true);

      // ---- What the Pandragon makes grow, and who brings it snacks ----
      if (kind === 'snufferer') {
        const vines: THREE.Matrix4[] = [], roses: THREE.Matrix4[] = [], beds: THREE.Matrix4[] = [], pandas: THREE.Matrix4[] = [], buns: THREE.Matrix4[] = [];
        for (let i = growths.length - 1; i >= 0; i--) {
          const g = growths[i]!, t = g.age += seconds; if (t > 1.15) { growths.splice(i, 1); continue; } if (t < 0) continue;
          // It winds out of the ground in a moment and a little too far, stands there, and winds back in.
          const up = t < 0.11 ? t / 0.11 * 1.16 : t < 0.26 ? 1.16 - 0.16 * over(t, 0.11, 0.26) : 1 - over(t, 0.7, 1.15), wide = g.size * (0.35 + 0.65 * Math.min(1, up)), turns = g.way + (1 - Math.min(1, up)) * (t < 0.3 ? -2.2 : 1.6);
          (g.way % 1 < 0.35 ? roses : vines).push(matrix(g.x, 0, g.z, turns, [wide, g.size * Math.max(0.02, up), wide]));
          if (t - seconds < 0.75 && t >= 0.75 && g.way % 1 < 0.35) burst('petal', g.x, 0.9 * g.size, g.z, 4, 1.6, 0.8);
        }
        for (const [key, f] of flowers) {
          f.age += seconds; if (f.off >= 0 && (f.off += seconds) > 0.5) { flowers.delete(key); continue; }
          const size = PANDA.blooms.safe * over(f.age, 0, 0.35) * (f.off < 0 ? 1 + 0.03 * Math.sin(now * 0.008) : 1 - over(f.off, 0.15, 0.5));
          beds.push(matrix(f.x, 0.05, f.z, f.x * 3 + (1 - over(f.age, 0, 0.5)) * 1.5, [size, 1, size]));
        }
        for (const [id, g] of snackers) {
          const sent = ((news?.more.snackers ?? []) as (Spot & { id: number; facing: number })[]).find(o => o.id === id), was = { x: g.x, z: g.z };
          g.age += seconds; g.hurt += seconds;
          if (g.left >= 0 || !sent && g.age > 0.4) {
            // Off into the bushes, without its snack.
            if (g.left < 0) g.left = 0; g.left += seconds; if (g.left > 1.1) { snackers.delete(id); continue; }
            if (g.left < seconds * 1.5) g.facing = Math.atan2(g.x - at.x, g.z - at.z);
            g.x += Math.sin(g.facing) * 5 * seconds; g.z += Math.cos(g.facing) * 5 * seconds;
          } else if (sent) { const k = 1 - Math.exp(-seconds * 14); g.x += (sent.x - g.x) * k; g.z += (sent.z - g.z) * k; g.facing += nearest(sent.facing - g.facing) * k; }
          g.hops += far(g, was) * 4.2;
          const squash = Math.max(0, 1 - g.hurt / 0.2) * 0.25, hop = Math.abs(Math.sin(g.hops)), size = 1.35 * over(g.age, 0, 0.3) * (g.left < 0 ? 1 : 1 - over(g.left, 0.8, 1.1)), tall = 0.94 + hop * 0.1;
          (g.left < 0 ? pandas : buns).push(matrix(g.x, hop * 0.16, g.z, g.facing + Math.sin(g.hops) * 0.12, [size * (1 + squash), size * tall * (1 - squash), size * (1 + squash)], 0.1));
        }
        const dropped: THREE.Matrix4[] = [];
        for (let i = falls.length - 1; i >= 0; i--) { const f = falls[i]!, t = f.age += seconds; if (t > 1.6) { falls.splice(i, 1); continue; } dropped.push(matrix(f.x, t < 0.3 ? 1.1 * (1 - (t / 0.3) ** 2) + 0.06 : 0.06, f.z, t < 0.3 ? t * 9 : 2.7, 1 - over(t, 1.3, 1.6))); }
        place('thorns', () => join(thorns()), vines); place('thorns-in-bloom', () => join(thorns(true)), roses); place('safe-flower', () => join(safeFlower()), beds); place('snack-panda', () => join(snackPanda()), pandas); place('snack-panda-empty', () => join(snackPanda(false)), buns); place('bun', () => join(bun()), dropped);
        // Both arms come down, and the ground bursts in rings, one after another.
        const stage = Number(news?.more.stage ?? 1) - 1, { stomps, blooms } = PANDA, order = stomps.order[stage]!;
        quakes.forEach((m, n) => {
          let much = 0;
          if (news?.act === 'stomps') order.forEach((which, i) => { const left = stomps.first + i * stomps.every - clock, shows = i ? stomps.every : stomps.first - 0.6; if (which === n && left < shows && left > -0.15) much = Math.max(much, left > 0 ? 0.32 + 0.3 * (1 - left / shows) ** 1.5 : 0.75 * (1 + left / 0.15)); });
          m.visible = much > 0; if (!much || !news) return;
          m.position.set(news.x, 0.045, news.z); m.material.opacity = much;
        });
        // Red everywhere but where a flower has opened.
        const next = blooms.flowers.findIndex((_, i) => clock < blooms.first + i * blooms.every + 0.12), spots = [...flowers.values()].filter(f => f.off < 0);
        const shows = news?.act === 'blooms' && next >= 0 && spots.length > 0 && clock > (next ? blooms.first + (next - 1) * blooms.every + 0.12 : blooms.rises);
        if (shows && news) {
          const key = spots.map(f => `${f.x} ${f.z}`).join();
          if (!field || key !== holes) {
            holes = key;
            const round = new THREE.Shape().absarc(0, 0, blooms.radius, 0, Math.PI * 2);
            for (const f of spots) round.holes.push(new THREE.Path().absarc(f.x - news.x, news.z - f.z, blooms.safe, 0, Math.PI * 2, true));
            const shape = new THREE.ShapeGeometry(round, 40).rotateX(-Math.PI / 2);
            if (field) { field.geometry.dispose(); field.geometry = shape; } else { field = new THREE.Mesh(shape, fieldLook); field.renderOrder = -5; field.frustumCulled = false; group.add(field); }
            field.position.set(news.x, 0.04, news.z);
          }
          const left = blooms.first + next * blooms.every - clock, long = next ? blooms.every : blooms.first - blooms.rises;
          field!.visible = true; fieldLook.opacity = left > 0 ? 0.24 + 0.32 * (1 - left / long) ** 1.5 : 0.7;
        } else if (field) field.visible = false;
      }

      // The seam: a needle every so often, up and back down, and a stitch of thread between them.
      const { sew } = MANTIS;
      for (let i = seams.length - 1; i >= 0; i--) {
        const s = seams[i]!; s.at += sew.speed * seconds;
        while (s.shown < s.at && s.shown < sew.long) { const p = ahead(s.from, s.way, s.shown), side = needles.length % 2 ? 0.22 : -0.22; needles.push({ x: p.x + Math.cos(s.way) * side, z: p.z - Math.sin(s.way) * side, age: 0, turn: s.way }); burst('dust', p.x, 0.1, p.z, 3, 1.4, 1); s.shown += sew.every; }
        if (s.shown >= sew.long) seams.splice(i, 1);
      }
      const up: THREE.Matrix4[] = [];
      for (let i = needles.length - 1; i >= 0; i--) { const n = needles[i]!, t = (n.age += seconds); if (t > 0.85) { needles.splice(i, 1); continue; } const high = t < 0.1 ? t / 0.1 : t > 0.6 ? 1 - (t - 0.6) / 0.25 : 1; up.push(matrix(n.x, (high - 1) * 1.45, n.z, n.turn, 1.15, 0.22)); }
      const paints = (golden: boolean) => { (line.material as THREE.MeshBasicMaterial).color.copy(golden ? GOLD : RED); (edge.material as THREE.MeshBasicMaterial).color.copy(golden ? GOLD_EDGE : RED_EDGE); };
      const lays = (curve: THREE.Curve<THREE.Vector3>, thick: number, around: number) => { for (const [mesh, size] of [[line, thick], [edge, around]] as const) { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, 22, size, 7); } };
      // Big and level, with its eye behind, where the thread is.
      let tip: THREE.Vector3 | null = null;
      if (needleOut) {
        needleOut.at = Math.min(THROW.long, needleOut.at + THROW.speed * seconds);
        const p = ahead(needleOut.from, needleOut.way, needleOut.at); tip = new THREE.Vector3(p.x, 0.75, p.z);
        up.push(matrix(p.x, 0.75, p.z, needleOut.way + Math.PI, 1.5, Math.PI / 2));
      }
      const bolts: THREE.Matrix4[] = [];
      for (let i = shadowBolts.length - 1; i >= 0; i--) {
        const b = shadowBolts[i]!, from = ahead(b, b.way, b.at); b.at += CLONE.shot.speed * seconds; const to = ahead(b, b.way, b.at);
        if (b.at > CLONE.shot.range) { shadowBolts.splice(i, 1); continue; }
        bolts.push(matrix(to.x, 0.62, to.z, b.way, 1)); air.stab(new THREE.Vector3(from.x, 0.62, from.z), new THREE.Vector3(to.x, 0.62, to.z), 0.1, MIDNIGHT_AIR, now);
      }
      place('shadow-bolt', shadowBolt, bolts);
      const tails: THREE.Matrix4[] = [], sewnOn: THREE.Matrix4[] = [], around: THREE.Matrix4[] = [];
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]!; s.at += nums().burst.speed * seconds;
        // They dive into the ground at the end of their way.
        const over = s.at - nums().burst.long; if (over > 1.2) { shots.splice(i, 1); continue; }
        const p = ahead(s.from, s.way, s.at), y = 0.6 - Math.max(0, over) * 1.1, long = Math.min(2.4, Math.max(0.05, s.at - 2)), eye = ahead(p, s.way, -1.55);
        up.push(matrix(p.x, y, p.z, s.way + Math.PI, 1.3, Math.PI / 2));
        if (s.at > 2) tails.push(matrix(eye.x, y, eye.z, s.way + Math.PI, [1, 1, long]));
      }
      for (let i = bands.length - 1; i >= 0; i--) {
        const b = bands[i]!, t = (b.age += seconds); if (t > 0.75) { bands.splice(i, 1); continue; }
        const at = Math.min(b.long, t / 0.16 * b.long), sinks = Math.max(0, (t - 0.35) / 0.4), n = ahead(b, b.way, at);
        if (at < b.long) up.push(matrix(n.x, 0.45, n.z, b.way + Math.PI, 1.5, Math.PI / 2));
        else if (!b.lies) { b.lies = true; for (let d = 0.6; d < b.long; d += 2.4) { const p = ahead(b, b.way, d); burst('dust', p.x, 0.1, p.z, 3, 1.8, 1); } }
        sewnOn.push(matrix(b.x, -sinks * 0.4, b.z, b.way, [1.15, 0.8 + 1.2 * Math.max(0, 1 - t / 0.3), Math.max(0.05, at)]));
      }
      for (let i = webs.length - 1; i >= 0; i--) { const w = webs[i]!, t = (w.age += seconds); if (t > 0.95) { webs.splice(i, 1); continue; } const size = 0.15 + 0.85 * (1 - (1 - Math.min(1, t / 0.16)) ** 2), sinks = Math.max(0, (t - 0.55) / 0.4), wide = size * nums().hem.radius / WEB; around.push(matrix(w.x, -sinks * 0.6, w.z, 0, [wide, 1 + 0.8 * Math.max(0, 1 - t / 0.35), wide])); }
      const hers = isLast(), which = hers ? ' last' : ''; place(`tail${which}`, () => tail(hers), tails); place(`ribbon${which}`, () => ribbon(hers), sewnOn); place(`web${which}`, () => web(hers), around);
      place('needle', needle, up);

      const spots = ends(), bows: THREE.Matrix4[] = [], loose: THREE.Matrix4[] = [], on: THREE.Matrix4[] = [], off: THREE.Matrix4[] = [];
      frayed += seconds; if (kind === 'seamantis') fight.knots.length = 0;
      line.visible = edge.visible = spots !== null || tip !== null;
      if (tip && !spots && figure instanceof SeamantisFigure) {
        const hand = figure.spool(new THREE.Vector3()), way = tip.clone().sub(hand), side = new THREE.Vector3(way.z, 0, -way.x).normalize();
        // It wriggles a little on its way.
        paints(false);
        lays(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return hand.clone().addScaledVector(way, t).addScaledVector(side, Math.sin(t * 9 - now * 0.03) * 0.16 * Math.sin(Math.PI * t)); })), 0.055, 0.085);
      }
      if (spots) {
        tied += seconds;
        // The needle goes on from whom it caught to the other end. Then the thread sags between the two, less the further they are apart.
        const [a, b] = spots, grown = Math.min(1, tied / 0.18), end = a.clone().lerp(b, Math.max(0.02, grown)), long = a.distanceTo(end), sag = Math.min(0.42, 2.2 / Math.max(2, long)), golden = caught(a, b);
        // Thinner with every hit.
        const { strands, of } = thread!, whole = 0.6 + 0.4 * strands / of;
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8, p = a.clone().lerp(end, t); p.y = Math.max(0.06, p.y - Math.sin(Math.PI * t) * sag); return p; }));
        lays(curve, (golden ? 0.06 : 0.045) * whole, (golden ? 0.09 : 0.07) * whole);
        // Gold: her scissors would cut it here. It blinks shortly before it lets go by itself.
        paints(golden);
        const blinks = thread!.left < 1.5 && Math.sin(now * 0.03) > 0.3;
        if (blinks) line.visible = edge.visible = false;
        if (grown === 1) {
          // The bow shakes when somebody hits it, pieces come loose, and the beads over it say how many hits are left.
          const at = curve.getPoint(0.5), jolt = Math.max(0, 1 - frayed / 0.28), lean = Math.sin(frayed * 55) * 0.5 * jolt, size = 1 + (onButton ? 0.15 : 0.45) * jolt, y = Math.max(0.42, at.y + 0.12), lost = of - strands;
          fight.knots.push({ x: at.x, z: at.z, radius: THREAD.knot }); if (thread!.button) fight.knots.push({ ...thread!.button, radius: THREAD.button });
          if (!blinks) bows.push(matrix(at.x, y, at.z, 0.2 + lean, size));
          for (let i = 0; i < lost * 2; i++) loose.push(new THREE.Matrix4().compose(new THREE.Vector3(at.x, y, at.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, (i % 2 ? 1 : -1) * (0.45 + (i >> 1) * 0.62) + lean * 0.4)), new THREE.Vector3(1, 1, 1)));
          for (let i = 0; i < of; i++) (i < strands ? on : off).push(matrix(at.x + (i - (of - 1) / 2) * 0.27, y + 0.72, at.z, 0, 1 + (i === strands ? 0.8 * jolt : 0)));
        }
      }
      place('knot', knot, bows); place('wisp', wisp, loose); place('bead', bead(true), on, true); place('spent', bead(false), off);
      const rocks = onButton ? Math.sin(frayed * 50) * 0.22 * Math.max(0, 1 - frayed / 0.3) : 0;
      place('button', button, thread?.button ? [matrix(thread.button.x, 0, thread.button.z, 0.4, Math.min(1, 0.3 + tied * 5), rocks)] : []);

      for (const id of shadesAt.keys()) if (!shades.some(s => s.id === id)) shadesAt.delete(id);
      const stood: THREE.Matrix4[] = [], feet: THREE.Matrix4[] = [], dots: THREE.Matrix4[] = [], { lands } = MANTIS.shade, last = isLast(), quicker = Number(news?.more.haste ?? 1);
      for (const shade of shades) {
        const s = shadesAt.get(shade.id) ?? { ...shade, hurt: 9, speed: 0 }; shadesAt.set(shade.id, s); const was = { x: s.x, z: s.z };
        const share = 1 - Math.exp(-seconds * (last ? 16 : 12)), more = Math.min(0.3, (now - heard) / 1000) * quicker; s.x += (shade.x - s.x) * share; s.z += (shade.z - s.z) * share; s.facing += nearest(shade.facing - s.facing) * share;
        s.age = shade.age + more; s.swing = shade.swing < 0 ? -1 : shade.swing + more; s.hurt += seconds;
        s.health = shade.health; s.full = shade.full; s.weapon = shade.weapon; s.move = shade.move; s.dash = shade.dash; s.speed += (far(s, was) / Math.max(0.001, seconds) - s.speed) * (1 - Math.exp(-seconds * 12));
        // In the last fight a clone has a red edge and no ring: at night the ring was brighter than the one at your own feet, so people took the clone for themselves.
        if (last) continue;
        const rise = Math.min(1, s.age / 0.5);
        feet.push(matrix(s.x, 0.07, s.z, 0, rise * (1 + 0.06 * Math.sin(now * 0.006))));
        // It gets up from the ground, and winds up before it strikes.
        const wind = s.swing < 0 ? 0 : s.swing < lands ? -Math.min(1, s.swing / (lands * 0.8)) * 0.75 : Math.max(0, 1 - (s.swing - lands) / 0.3) * 0.95, squash = Math.max(0, 1 - s.hurt / 0.2) * 0.18;
        stood.push(matrix(s.x, Math.sin(now * 0.004) * 0.03, s.z, s.facing + wind, [1.12 + squash, Math.max(0.03, rise) * 1.12 * (1 - squash), 1.12 + squash], s.swing >= 0 && s.swing < lands ? -0.12 * Math.min(1, s.swing / lands) : 0));
        // The dots run from its owner to it.
        const owner = personAt(shade.of), away = owner ? far(owner, s) : 0;
        if (owner) for (let d = 0.75 + (now * 0.0012) % 0.45; d < away - 0.4; d += 0.45) { const t = d / away; dots.push(matrix(owner.x + (s.x - owner.x) * t, 0.07, owner.z + (s.z - owner.z) * t, 0, 1)); }
      }
      if (kind === 'seamantis') dusks(now, seconds);
      { // What she drinks flows to her, along a line from each of them.
        const drinks = news?.act === 'feast' ? [...shadesAt.values()].map(s => { const long = Math.max(0.05, far(s, at)); return matrix(s.x, 0, s.z, wayTo(s, at), [1 + 0.25 * Math.sin(now * 0.008 + s.id), Math.min(1, s.age / 0.6), long * Math.min(1, s.age / 0.6)]); }) : [];
        place('drain', drain, drinks, true); }
      place('shade', shadeShape, stood); place('shade-ring', shadeRing, feet, true); place('shade-dot', shadeDot, dots, true);
      // In the last fight they look like the person that they belong to, with their weapon.
      if (kind === 'seamantis') fight.shades = last && seen ? [...shadesAt.values()].map(s => ({ id: s.id, of: s.of, x: s.x, z: s.z, facing: s.facing, age: s.age, swing: s.swing, hurt: s.hurt, health: s.health, full: s.full, weapon: s.weapon ?? null, move: s.move ?? 0, runs: s.speed > 1.2, dashes: !!s.dash })) : [];

      // What she throws, in a high curve to each person, spinning.
      const thrown = new Map<ItemId, THREE.Matrix4[]>();
      for (let i = parcels.length - 1; i >= 0; i--) {
        const p = parcels[i]!, t = (p.age += seconds) / BOSS.toss, to = personAt(p.who);
        if (t >= 1 || !to) { if (to) { burst('ember', to.x, 0.9, to.z, 12, 2.4, 1.1); sparks.throw(to.x, 0.9, to.z, 0, 12, 0.7, HOT); } parcels.splice(i, 1); continue; }
        const list = thrown.get(p.item) ?? []; thrown.set(p.item, list);
        list.push(matrix(p.from.x + (to.x - p.from.x) * t + p.aside * 0.6 * Math.sin(t * Math.PI), p.from.y + (0.7 - p.from.y) * t + Math.sin(t * Math.PI) * 1.7, p.from.z + (to.z - p.from.z) * t, p.age * 9, 0.75 + 0.35 * Math.sin(t * Math.PI)));
        if (!tossed.has(p.item)) tossed.set(p.item, shapeOfItem(p.item));
      }
      for (const [item, shape] of tossed) for (const part of ['solid', 'glow'] as const) { const made = shape[part]; if (made) place(`${item} ${part}`, () => made, thrown.get(item) ?? [], part === 'glow'); }
      const inAir: THREE.Matrix4[] = [];
      for (let i = sewn.length - 1; i >= 0; i--) { const s = sewn[i]!; if ((s.age += seconds) > 1.9) { sewn.splice(i, 1); continue; } const size = Math.min(1, s.age * 9) * Math.min(1, (1.9 - s.age) / 0.5); inAir.push(new THREE.Matrix4().compose(s.at, s.turn, new THREE.Vector3(size, size, size))); }
      place('stitch', () => bar([0, -0.2, 0], [0, 0.2, 0], 0.055, 0.055, 0xe23a42, 8), inAir);

      const flying: THREE.Matrix4[] = [];
      for (let i = chunks.length - 1; i >= 0; i--) {
        const b = chunks[i]!;
        b.age += seconds; b.dy -= 8 * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { chunks.splice(i, 1); continue; }
        flying.push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      place('chunk', chunk, flying);
      sparks.frame(seconds);
    },
  };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), nudge = { x: 0, z: 0 }, scenes = new Map(BOSS_KINDS.map(kind => [kind, sceneOf(game, kind)])), all = [...scenes.values()];
  for (const scene of all) group.add(scene.group);
  return {
    group, nudge,
    get walkers() { return all.flatMap(scene => [...scene.walkers ?? []]); },
    welcome() { for (const scene of all) scene.welcome?.(); },
    news(message) { scenes.get((message as BossNews).kind)?.news?.(message); },
    frame(now, elapsed) {
      nudge.x = nudge.z = 0;
      for (const scene of all) { scene.frame?.(now, elapsed); nudge.x += scene.nudge?.x ?? 0; nudge.z += scene.nudge?.z ?? 0; }
    },
  };
}

export const bosses = { live } satisfies FeatureView;
