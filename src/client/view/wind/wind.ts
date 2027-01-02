// The wind of blades and heavy blows (looks.ts), all of it, for everybody at once: the trail that a weapon leaves and the ring that a slam sends over the ground.
// A trail isn't laid over the swing as a finished shape. It remembers where the blade really was and when, and leaves the air there: it stays in its place when whoever swung walks on, drifts a little further and breaks up by itself.
import * as THREE from 'three';
import type { Game } from '../../game';
import { braked, clamp, mix } from '../../../rules/numbers';
import type { Bits } from '../features/bits';
import { aboveYou } from '../mountain/ground';
import { hush, isQuiet, share } from '../../others';
import { Bursts, type BurstOf } from './burst';
import type { FlyingSlashes } from '../../pack/flying-slash';
import type { Element } from '../../pack/look';
import { lookBehind, PAINTS, type PaintName } from './paint';
import { DARK, TINTS, wind, WIND_LOOKS, type Tint, type WindLook } from './looks';

const smooth = (t: number) => t * t * (3 - 2 * t);
const V = () => new THREE.Vector3();
/** Which way the camera looks, and what is right and up on the screen. */
const eye = V(), right = V(), up = V(), near = V();
const LEAVES = [0xa3c763, 0xcfe07c, 0x82bc5c, 0xf2b5c4], DUST = [0xe6d9ba];

/** A list of strips that all have one paint, filled anew for every picture. */
class Strips {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly lists: THREE.BufferAttribute[]; private readonly index: THREE.BufferAttribute;
  private n = 0; private many = 0;
  constructor(name: PaintName, private readonly room: number, order: number) {
    const shape = new THREE.BufferGeometry(), add = (called: string, size: number) => { const list = new THREE.BufferAttribute(new Float32Array(room * size), size); list.setUsage(THREE.DynamicDrawUsage); shape.setAttribute(called, list); return list; };
    this.lists = [add('position', 3), add('aUv', 2), add('aHow', 4), add('aLight', 3), add('aShade', 3)];
    // A row of three points in `weave` takes twelve, the most for each point of all of them. With less room the picture stops when many swing at once.
    this.index = new THREE.BufferAttribute(new Uint16Array(room * 4), 1); this.index.setUsage(THREE.DynamicDrawUsage); shape.setIndex(this.index);
    this.mesh = new THREE.Mesh(shape, PAINTS[name]()); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = order;
  }
  /** Whether so many more points still fit. */
  fits(more: number) { return this.n + more <= this.room; }
  point(x: number, y: number, z: number, u: number, v: number, age: number, strong: number, b: number, seed: number, [light, shade]: Tint) {
    const [at, uv, how, l, s] = this.lists as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute], { n } = this;
    at.setXYZ(n, x, y, z); uv.setXY(n, u, v); how.setXYZW(n, age, strong, b, seed); l.setXYZ(n, light.r, light.g, light.b); s.setXYZ(n, shade.r, shade.g, shade.b);
    return this.n++;
  }
  /** The last four points, two and two, make a piece of a strip. */
  join() { const { n } = this, list = this.index.array as Uint16Array; list.set([n - 4, n - 3, n - 1, n - 4, n - 1, n - 2], this.many); this.many += 6; }
  /** The last two rows of so many points each make a piece that is as wide as a row, side by side. */
  weave(row: number) { const { n } = this, list = this.index.array as Uint16Array; for (let k = 0; k < row - 1; k++) { const a = n - 2 * row + k, b = n - row + k; list.set([a, a + 1, b + 1, a, b + 1, b], this.many); this.many += 6; } }
  begin() { this.n = this.many = 0; }
  end() {
    this.mesh.visible = this.many > 0; this.mesh.geometry.setDrawRange(0, this.many);
    if (!this.many) return;
    for (const list of this.lists) { list.clearUpdateRanges(); list.addUpdateRange(0, this.n * list.itemSize); list.needsUpdate = true; }
    this.index.clearUpdateRanges(); this.index.addUpdateRange(0, this.many); this.index.needsUpdate = true;
  }
}

/** Where the blade was: its tip, and how far in its wind reaches. at: since when the air there is by itself. gone: how far the tip had come along its way, in tiles. */
interface Spot { tip: THREE.Vector3; inner: THREE.Vector3; at: number; gone: number; /** From 0 for a blade that hardly moves to 1 for a fast one. */ fast?: number; /** Which way it is from whoever swings, going on past a half turn. */ yaw?: number }
/** One line of a strand, with the moment the wind got to each point of it. */
interface Strand { from: number; long: number; deep: number; wide: number; seed: number; /** Whether it rolls up at its end. With all of them it looks like handwriting. */ curls: boolean; points: { at: number; p: THREE.Vector3 }[]; done: boolean }
interface Puff { p: THREE.Vector3; v: THREE.Vector3; at: number; last: number; size: number; seed: number; tint: Tint }
interface Trail { look: WindLook; key: object; spots: Spot[]; ms: number; /** How long until the next spot, in milliseconds. */ step: number; share: number; over: boolean; tint: Tint; strong: number; hard: number; seed: number; strands: Strand[]; next: number; shed: number; hand: { x: number; z: number; turn: number }; flies?: Flight | null; /** Of somebody else (client/others.ts). */ quiet: boolean }
/** A trail that whoever draws it holds on to. */
export interface Traced { over: boolean }
/** What a swing tells about itself in one picture. */
export interface Blade {
  /** The swing it belongs to: a new one begins a new trail. */ key: object;
  /** Between which of its moments the blade leaves a trail, and where it is now, in milliseconds. */ from: number; to: number; ms: number;
  /** Where whoever swings stands, and which way they look, in radians. */ x: number; z: number; turn: number;
  /** Puts the tip and the inner end of its wind at a moment into these two, seen from where they stand now. */ at(ms: number, tip: THREE.Vector3, inner: THREE.Vector3): void;
  tint: Tint; /** 1 for most, more for a heavy one. */ hard: number; strong: number;
  /** The blade lets go of all of its wind, which flies on by itself from then on. */ flies?: Flight | null;
}
/** The slash that leaves the blade and flies on (the right click of the Silver Sword). at: when it lets go, on the clock of `now`. dir: which way it flies, far: how many tiles, and speed: in tiles a second. thick: how much wider than another trail. */
export interface Flight { at: number; dir: number; far: number; speed: number; /** The air slows it down on its way, as hard as this (`braked`). `speed` is then its average. */ brakes?: number; thick: number; /** Its air is made of light, and as bright at night as by day. */ shines?: boolean; /** How much its element leaves on its way, 1 for as much as the slash of the Silver Sword. */ loses?: number; /** Its foremost line as it was drawn last, and how far it had flown by then. */ drawn?: { edge: { x: number; z: number }[]; came: number }; /** What it is made of, if not only of air, and what else it carries. */ element?: Element | null; also?: readonly Element[];
  /** It opens into a front on its way, instead of keeping the form of the swing. */ opens?: Opens }
/** How a swing goes over into a front that widens. Whatever the blade drew from one side to the other lies on the front in the same order, so its streaks run the way of the swing. x, z: from where. wide: how far it reaches to each side after so many tiles. hangs: how far its sides hang back, for each tile of that. deep: how thick its middle is, and high: how high its back stands. flows: how fast its streaks go on along the swing. All in tiles. */
export interface Opens { x: number; z: number; wide(on: number): number; hangs: number; deep: number; high: number; flows: number }
/** A part of that slash: its front edge, how far in its body reaches, and how far along it is, in tiles. */
export interface FlyingRow { edge: THREE.Vector3; inner: THREE.Vector3; gone: number }
/** From which part of its way on a slash that flies fades, and how long it still moves after its way is over, slower and slower, in milliseconds. */
const FADES = 0.5, DRIFTS = 170, OPEN_FADES = 0.8, BRAKED_FADES = 0.4;
/** How soon the parts that leave last are up with the others, in milliseconds. */
const CATCHES = 70;
/** Which part of a swing goes into a front that opens, to each side of its way, in radians, and after how many tiles it is one. */
const TAKES = 1.45, OPENS = 1.1;
/** How much of its height it loses where it would be seen from its edge, and how high its lowest part is, in tiles. */
const LIES = 0.8, LOW = 0.1;
/** From anywhere to the camera, along the ground. */
const TO_CAMERA = { x: Math.sin(0.733), z: Math.cos(0.733) };
/** How far it has come so long after it left, in tiles. */
export function flown({ far, speed, brakes = 0 }: Flight, ms: number) {
  const goes = far / speed * 1000, late = clamp((ms - goes) / DRIFTS), ends = brakes ? speed * brakes / (Math.exp(brakes) - 1) : speed;
  return far * braked(clamp(ms / goes), brakes) + DRIFTS / 1000 * ends * 0.4 * late * (2 - late);
}
/** How far a part of it has come that left the blade so many milliseconds after the first. A slash that is braked is so fast at first that its last parts would stay far behind, so they catch up. */
function come(flight: Flight, ms: number, after: number) { const behind = flown(flight, after); return flown(flight, ms) - (flight.brakes ? behind * Math.exp(-Math.max(0, ms - after) / CATCHES) : behind); }
/** How fast a slash still is that the air brakes, from 1 as it leaves to nearly 0. */
export const rush = ({ far, speed, brakes = 0 }: Flight, ms: number) => Math.exp(-brakes * clamp(ms / (far / speed * 1000)));
export interface SweepOf { x: number; z: number; /** Above the ground. */ y: number; dir: number; arc: number; far: number; deep?: number; ms?: number; back?: boolean; tint: Tint; hard?: number }
/** A ring from here, which is `far` tiles wide at the moment `ends`. early: how much faster it is at first. */
export interface RingOf { x: number; z: number; far: number; at: number; ends: number; early?: number; from?: number; tint: Tint; strong?: number }
interface Ring extends RingOf { look: WindLook; seed: number; shed: number; spin: 1 | -1 }

const a = V(), b = V(), c = V(), side = V(), along = V();
const EACH = 5; // a spot at least this often, in milliseconds
/** The brightest part of a front that opens. */
const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xeafaf6)];
/** Its heart and the streaks behind it: between which parts of its breadth each lies, from its front (0) to its back (1), and how strong it is. */
const STREAKS = [[0.02, 0.27, 1], [0.36, 0.5, 0.85], [0.56, 0.68, 0.7]] as const;
const FAST = 0.022; // a tip as fast as this leaves all of its wind, in tiles for each millisecond
/** Where across a trail it is thickest, from its edge inward. It is a body of air with two sides like a blade, or it would be a line when seen from the side and flat from everywhere else. */
const RIDGE = 0.3;
const APART = 0.09; // and about this close to the one before, in tiles, or a fast blade leaves a trail with corners

const bulge = V(), ridge = V();
const lit = new THREE.Color(), dim = new THREE.Color(), lost = new THREE.Color(), glint = new THREE.Color();
/** The tint of a side of a trail that looks up so much, from 1 to -1. Its lower side is in its own shade. */
function sideOf([light, shade]: Tint, up: number): Tint { const much = 0.75 * smooth(clamp(0.5 - up * 0.9)); return [lit.copy(light).lerp(shade, much), dim.copy(shade).multiplyScalar(1 - 0.22 * much)]; }

/** gone: how far along the ribbon it is, in tiles, so that its streaks stay where they are in the air. nearer: how much closer to the camera it is drawn, in tiles, which doesn't move it on the screen but keeps a wide one out of the ground. */
export interface RibbonPoint { p: THREE.Vector3; gone: number; age: number; wide: number; nearer?: number }

export class Wind {
  readonly group = new THREE.Group();
  bits: Bits | null = null;
  /** Draws what an element makes of a slash that flies (pack/flying-slash.ts). */
  slashes: FlyingSlashes | null = null;
  /** Ribbons of torn air for this one picture, from whoever has some. */
  private ribbons: { points: readonly RibbonPoint[]; strong: number; seed: number; tint: Tint }[] = [];
  private trails: Trail[] = []; private rings: Ring[] = []; private puffs: Puff[] = [];
  private readonly bursts = new Bursts(this);
  private readonly latest = new Map<number, Trail>(); private readonly traced = new Set<Trail>();
  private readonly strips = { ground: new Strips('ground', 3000, 1), shimmer: new Strips('shimmer', 3000, 2), brush: new Strips('brush', 9000, 2), strand: new Strips('strand', 12000, 3), puff: new Strips('puff', 3000, 3) };
  constructor() {
    for (const { mesh } of Object.values(this.strips)) this.group.add(mesh); this.group.add(this.bursts.mesh);
    this.strips.shimmer.mesh.onBeforeRender = renderer => lookBehind(renderer);
  }
  /** One of each paint, to be made ready behind the loading screen. */
  first() { return (Object.keys(PAINTS) as PaintName[]).map(name => new THREE.Mesh(this.strips[name].mesh.geometry, PAINTS[name]())); }
  clear() { this.trails = []; this.rings = []; this.puffs = []; this.ribbons = []; this.latest.clear(); this.traced.clear(); this.bursts.clear(); }

  /** Call for each picture of a swing that leaves a trail. */
  blade(who: number, { key, from, to, ms, x, z, turn, at, tint, hard, strong: most, flies }: Blade, now: number) {
    const strong = most * share();
    if (wind.trail === 'today') return;
    let t = this.latest.get(who);
    // A swing whose trail begins before itself goes on with that of the last one, if the blade never stopped.
    if (t && t.key !== key && from < 0 && ms > 0 && ms <= to && t.spots.length && now - t.spots.at(-1)!.at < 60) Object.assign(t, { key, ms: ms - (now - t.spots.at(-1)!.at), over: false, tint, strong, hard });
    if (t?.key !== key) { if (ms <= from || ms > to + 60) return; t = { look: wind.trail, key, spots: [], ms: from, step: 2, share: 0, over: false, tint, strong, hard, quiet: isQuiet(), seed: Math.random(), strands: [], next: 0, shed: 0, hand: { x, z, turn } }; this.latest.set(who, t); this.trails.push(t); }
    if (flies) t.flies ??= flies;
    const last = Math.min(ms, to), first = t.ms, back = t.hand, turned = Math.atan2(Math.sin(back.turn - turn), Math.cos(back.turn - turn));
    // As long as the blade draws it, all of it goes along with whoever swings, as one piece. Otherwise steps and dashes would bend the arc.
    if (!t.over && !(t.flies && now >= t.flies.at)) {
      const dx = x - back.x, dz = z - back.z; for (const s of t.spots) { s.tip.x += dx; s.tip.z += dz; s.inner.x += dx; s.inner.z += dz; }
      for (const s of t.strands) for (const { p } of s.points) { p.x += dx; p.z += dz; }
    }
    if (!t.over && last > first) {
      const least = (last - first) / 40; let when = first, step = Math.max(least, t.step);
      while (when < last) {
        when = last - when < step * 1.3 ? last : when + step;
        const tip = V(), inner = V(), had = t.spots.at(-1), q = (last - when) / (last - first), sin = Math.sin(turned * q), cos = Math.cos(turned * q);
        at(when, tip, inner);
        // They look somewhere else in each picture, and turned there little by little.
        for (const p of [tip, inner]) { const px = p.x - x, pz = p.z - z; p.x = x + px * cos + pz * sin; p.z = z + pz * cos - px * sin; }
        const gone = had ? had.tip.distanceTo(tip) : 0, then = now - (ms - when), took = had ? then - had.at : 0, fast = took > 0 ? clamp(gone / took / FAST) : 1;
        const yaw = Math.atan2(tip.x - x, tip.z - z), before = had?.yaw ?? yaw;
        t.spots.push({ yaw: before + Math.atan2(Math.sin(yaw - before), Math.cos(yaw - before)), tip, inner, at: then, gone: had ? had.gone + gone : 0, fast: mix(had?.fast ?? fast, fast, clamp(took / 32)) });
        if (gone) step = Math.max(least, Math.min(EACH, step * Math.max(0.4, Math.min(2, APART / gone))));
      }
      t.step = step;
      t.ms = last; t.share = (last - from) / Math.max(1, to - from);
    }
    t.hand = { x, z, turn };
    if (ms >= to) t.over = true;
  }
  /** Begins a trail for a blade that tells where it is by itself, moment by moment (`along`). Set `over` when it stops. */
  trace(tint: Tint, hard: number): Traced {
    const t: Trail = { look: wind.trail === 'today' ? 'gust' : wind.trail, key: {}, spots: [], ms: 0, step: EACH, share: 0, over: false, tint, strong: share(), hard, quiet: isQuiet(), seed: Math.random(), strands: [], next: 0, shed: 0, hand: { x: 0, z: 0, turn: 0 } };
    this.traced.add(t); if (wind.trail !== 'today') this.trails.push(t);
    return t;
  }
  /** Where such a blade is now. The air stays where its tip was. */
  along(trail: Traced, tip: THREE.Vector3, inner: THREE.Vector3, at: number) {
    const { spots } = trail as Trail, had = spots.at(-1), gone = had ? had.tip.distanceTo(tip) : 0, took = had ? at - had.at : 0;
    spots.push({ tip: tip.clone(), inner: inner.clone(), at, gone: had ? had.gone + gone : 0, fast: took > 0 ? clamp(gone / took / FAST) : 1 });
  }
  /** A stab or a punch, which goes straight: from the hand to its point, and half as wide as `wide`. */
  stab(from: THREE.Vector3, to: THREE.Vector3, wide: number, tint: Tint, now: number) {
    if (wind.trail === 'today') return;
    const long = from.distanceTo(to), n = 14, spots: Spot[] = [];
    if (long < 0.05) return;
    side.set(to.z - from.z, 0, from.x - to.x).normalize().multiplyScalar(wide);
    for (let i = 0; i <= n; i++) { const p = V().lerpVectors(from, to, i / n), w = Math.sin(Math.PI * (0.15 + 0.8 * i / n)); spots.push({ tip: p.clone().addScaledVector(side, w), inner: p.addScaledVector(side, -w), at: now + 45 * i / n, gone: long * i / n }); }
    this.trails.push({ look: wind.trail, key: {}, spots, ms: 0, step: EACH, share: 0, over: true, tint, strong: share(), hard: 1, quiet: isQuiet(), seed: Math.random(), strands: [], next: 0, shed: 0, hand: { x: from.x, z: from.z, turn: 0 } });
    if (wind.trail === 'gust') this.bits?.throw('leaf', Math.round(4 * WIND_LOOKS.gust.amount), to.x, to.z, Math.atan2(to.x - from.x, to.z - from.z), 0.3, 5 * WIND_LOOKS.gust.drift, LEAVES, to.y, 0.12);
  }
  /** A claw, a horn or anything else without a blade sweeps past, `arc` to each side of `dir`, as far as `far` and as deep as `deep` of that. It takes `ms`, and goes the other way with `back`. */
  sweep({ x, z, y, dir, arc, far, deep = 0.45, ms = 90, back = false, tint, hard = 1.4 }: SweepOf, now: number) {
    if (wind.trail === 'today') return;
    const n = Math.max(10, Math.ceil(arc * far * 5)), spots: Spot[] = [];
    // Outermost in the middle of its way, as a claw is.
    for (let i = 0; i <= n; i++) { const q = i / n, w = dir + arc * (2 * q - 1) * (back ? -1 : 1), r = far * (0.86 + 0.14 * Math.sin(Math.PI * q)), near = r * (1 - deep), high = aboveYou(x, z) + y + 0.25 * (0.5 - q); spots.push({ tip: V().set(x + Math.sin(w) * r, high, z + Math.cos(w) * r), inner: V().set(x + Math.sin(w) * near, high, z + Math.cos(w) * near), at: now + ms * q, gone: 2 * arc * far * q }); }
    this.trails.push({ look: wind.trail, key: {}, spots, ms: 0, step: EACH, share: 0, over: true, tint, strong: share(), hard, quiet: isQuiet(), seed: Math.random(), strands: [], next: 0, shed: 0, hand: { x, z, turn: 0 } });
  }
  /** A heavy blow came down. */
  ring(ring: RingOf) { if (wind.ring !== 'today') this.rings.push({ ...ring, strong: (ring.strong ?? 1) * share(), look: wind.ring, seed: Math.random(), shed: 0, spin: Math.random() < 0.5 ? 1 : -1 }); }

  /** Air that is blown out or breathed in without a weapon, with whatever its element carries (burst.ts). */
  burst(of: BurstOf) { this.bursts.add(of); }

  /** Shows a ribbon in the next picture, in the paint of Torn gust and with its width to the camera. shines: it is made of light, and as bright at night as by day. */
  ribbon(points: readonly RibbonPoint[], strong: number, seed: number, tint: Tint, shines = false) { this.ribbons.push({ points, strong: strong * share(), seed: shines ? -1 - seed : seed, tint }); }

  /** Draws this picture's air once more, for whoever moved a blade after `frame`. Without it a trail would end a picture behind its blade. */
  catchUp(now: number) { this.ribbons = this.streamed; this.frame(now, 0, this.facing); }
  private streamed: Wind['ribbons'] = []; private readonly facing = new THREE.Quaternion();
  frame(now: number, seconds: number, facing: THREE.Quaternion) {
    this.facing.copy(facing); this.streamed = this.ribbons;
    if (this.bursts.busy) this.bursts.frame(now, seconds);
    const all = Object.values(this.strips);
    if (!this.trails.length && !this.rings.length && !this.puffs.length && !this.ribbons.length) { for (const s of all) if (s.mesh.visible) { s.begin(); s.end(); } return; }
    eye.set(0, 0, -1).applyQuaternion(facing); right.set(1, 0, 0).applyQuaternion(facing); up.set(0, 1, 0).applyQuaternion(facing);
    for (const s of all) s.begin();
    // Air that nobody adds to any more, because the swing was broken off.
    const going = new Set(this.latest.values()); for (const t of this.traced) if (t.over) this.traced.delete(t); else going.add(t);
    for (const t of this.trails) { if (!going.has(t)) t.over = true; if (t.spots.length && now - t.spots.at(-1)!.at > 120) t.over = true; }
    this.trails = this.trails.filter(t => !t.over || !t.spots.length || now - t.spots.at(-1)!.at < 1400);
    for (const t of this.trails) if (t.spots.length > 1) { if (t.look === 'strands') this.strands(t, now); else if (t.look === 'puffs') this.shed(t); else this.sheet(t, now); }
    this.rings = this.rings.filter(r => now < r.ends + 900);
    for (const r of this.rings) this.runs(r, now, seconds);
    this.puffs = this.puffs.filter(p => now - p.at < p.last);
    for (const p of this.puffs) this.puff(p, now, seconds);
    for (const r of this.ribbons) this.streams(r); this.ribbons = [];
    for (const s of all) s.end();
  }
  private streams({ points, strong, seed, tint }: Wind['ribbons'][number]) {
    const strip = this.strips.brush; if (!strip.fits(points.length * 2)) return;
    // Both of its ends run out, or a short and broad one would look like a cut-off piece.
    const from = points[0]!.gone, to = points.at(-1)!.gone, over = Math.max(1e-3, Math.min(0.3, Math.abs(to - from) * 0.3)), runs = (gone: number) => smooth(clamp(Math.abs(gone - from) / over)) * smooth(clamp(Math.abs(to - gone) / over));
    points.forEach(({ p: at, gone, age, wide, nearer = 0 }, i) => {
      const p = nearer ? near.copy(at).addScaledVector(eye, -nearer) : at;
      along.subVectors(points[Math.min(points.length - 1, i + 1)]!.p, points[Math.max(0, i - 1)]!.p); side.crossVectors(along, eye); if (side.lengthSq() < 1e-9) side.copy(up); side.normalize().multiplyScalar(wide);
      strip.point(p.x - side.x, p.y - side.y, p.z - side.z, gone, 0, age, strong * runs(gone), 1, seed, tint); strip.point(p.x + side.x, p.y + side.y, p.z + side.z, gone, 1, age, strong * runs(gone), 1, seed, tint);
      if (i) strip.join();
    });
  }

  /** The way between the blade's tip and its inner end, for `brush`, `shimmer` and on the ground for `gust`. */
  private sheet(t: Trail, now: number) {
    const look = t.look as 'brush' | 'shimmer' | 'gust', l = WIND_LOOKS[look], { spots, tint } = t, name = look === 'gust' ? 'ground' : look, strip = this.strips[name], stays = l.stays;
    const rows: { edge: THREE.Vector3; ridge: THREE.Vector3; inner: THREE.Vector3; out: THREE.Vector3; looks: number; gone: number; age: number; strong: number; body: number; joins: boolean }[] = [];
    // Each part of a slash that flies leaves the blade as soon as it is there, so it stays one with the blade until the swing is over. It goes all at once, and not from its first end on.
    const { flies } = t, fades = flies?.brakes ? BRAKED_FADES : flies?.opens ? OPEN_FADES : FADES, since = flies ? now - flies.at : 0, goes = flies ? flies.far / flies.speed * 1000 : 0, over = flies ? clamp((since - goes * fades) / (goes * (1 - fades) + DRIFTS)) : 0;
    if (flies && over >= 1) return;
    // Flying to the left or down in the picture, it would be seen from its edge, as a thin line. So it lies down there as it leaves.
    const lies = flies ? LIES * clamp(1.4 * (Math.cos(flies.dir) * TO_CAMERA.x - Math.sin(flies.dir) * TO_CAMERA.z)) : 0;
    let open = false; bulge.set(0, 1, 0);
    // Straight ahead is where the blade is as it lets go, or closest to it.
    const { opens } = flies ?? {}, middle = opens ? flies!.dir + Math.round(((spots.findLast(s => s.at <= flies!.at) ?? spots[0]!).yaw! - flies!.dir) / 6.2832) * 6.2832 : 0, turned = opens ? spots.map(s => s.yaw! - middle).filter(y => Math.abs(y) <= TAKES) : [], from = Math.min(0, ...turned), to = Math.max(0, ...turned), flows = opens ? Math.max(0, since) / 1000 * opens.flows : 0;
    const begin = spots[0]!, end = spots.at(-1)!; let drawn = -1;
    // How far it has come by now. A stab or a claw knows its whole way ahead.
    let front = 0; for (const s of spots) if (s.at <= now) front = Math.max(front, s.gone);
    for (const spot of spots) {
      const { tip, inner, at, gone } = spot, age = flies ? (now < at ? -1 : 0.12 + 0.88 * over) : (now - at) / stays;
      // A slow blade leaves more spots than the eye needs.
      if (open && spot !== end && gone - drawn < APART * 0.6) continue;
      if (age >= 1 || age < 0) { open = false; continue; }
      if (!strip.fits(rows.length * 6 + 12)) break;
      // Pointed where it begins, and thin right behind the blade once that has stopped.
      const starts = smooth(clamp((gone - begin.gone) / 0.7)), wide = l.wide * (flies?.thick ?? 1) * (0.25 + 0.75 * starts) * (look === 'gust' ? 1 : 0.4 + 0.6 * smooth(clamp(age * 5))) * (0.2 + 0.8 * smooth(spot.fast ?? 1)), drift = l.drift * age * 0.3, body = clamp(starts * 1.4) * (t.over ? 0.55 + 0.45 * clamp((end.gone - gone) / 0.5) : 1);
      a.copy(tip); b.copy(inner);
      if (flies) { const on = come(flies, since, at - flies.at), x = Math.sin(flies.dir) * on, z = Math.cos(flies.dir) * on, up = aboveYou(a.x + x, a.z + z) - aboveYou(a.x, a.z), flat = 1 - lies * smooth(clamp((now - at) / 50)); for (const p of [a, b]) p.y = LOW + (p.y - LOW) * flat; a.x += x; a.z += z; a.y += up; b.x += x; b.z += z; b.y += up; }
      let part = 1;
      if (opens) {
        // What the blade drew behind whoever swings stays there and goes.
        const on = come(flies!, since, at - flies!.at), angle = spot.yaw! - middle, t1 = smooth(clamp(on / OPENS)), u = Math.max(-1, Math.min(1, mix(angle / TAKES, mix(-1, 1, (angle - from) / Math.max(0.5, to - from)), t1)));
        part = 1 - smooth(clamp(on / 0.5)) * smooth(clamp((Math.abs(angle) - TAKES) / 0.25)); if (part < 0.02) { open = false; continue; }
        const half = opens.wide(on), full = Math.max(0, 1 - u * u) ** 0.6, far = Math.hypot(spot.tip.x - opens.x, spot.tip.z - opens.z), ahead = Math.min(far, 1.3) + on - opens.hangs * half * u * u, across = u * half, sin = Math.sin(flies!.dir), cos = Math.cos(flies!.dir), x = opens.x + sin * ahead + cos * across, z = opens.z + cos * ahead - sin * across, bends = 2 * opens.hangs * u, deep = opens.deep * (flies!.brakes ? 0.75 + 0.75 * rush(flies!, since) : 1) * (0.12 + 0.88 * full) / Math.hypot(1, bends), x2 = x - (sin + cos * bends) * deep, z2 = z - (cos - sin * bends) * deep, low = (1 - 0.5 * lies);
        a.lerp(c.set(x, aboveYou(x, z) + 0.12 + 0.3 * opens.high * full * low, z), t1); b.lerp(c.set(x2, aboveYou(x2, z2) + 0.12 + opens.high * full * low, z2), t1);
      }
      c.subVectors(a, b); c.y = 0; if (c.lengthSq() > 1e-6) c.normalize();
      b.lerpVectors(a, b, Math.min(1.25, wide * (1 - 0.35 * age))).addScaledVector(c, drift * 0.6); a.addScaledVector(c, drift);
      if (look === 'gust') {
        a.addScaledVector(c, 0.12); b.addScaledVector(c, -0.15); a.y = aboveYou(a.x, a.z) + 0.04; b.y = aboveYou(b.x, b.z) + 0.04;
        strip.point(a.x, a.y, a.z, gone, 0, age, l.strong * t.strong, body, t.seed, tint); strip.point(b.x, b.y, b.z, gone, 1, age, l.strong * t.strong, body, t.seed, tint);
      } else if (look === 'brush') {
        a.y = Math.max(0.05, a.y + age * 0.08); b.y = Math.max(0.05, b.y + age * 0.08);
        // Across its way and across its width. It never turns over, also when a blade comes over the head.
        const k = spots.indexOf(spot); along.subVectors(spots[Math.min(spots.length - 1, k + 1)]!.tip, spots[Math.max(0, k - 1)]!.tip); side.subVectors(b, a); const broad = side.length(), off = c.crossVectors(along, eye).normalize(), seen = Math.abs(side.dot(off)); along.cross(side);
        if (along.lengthSq() > 1e-10) { along.normalize(); if (along.dot(bulge) < 0) along.negate(); bulge.copy(along); }
        // Seen from its narrow side it is flat, and its middle never stands out past its edge on the screen, or it would fold over and end in a hard line there.
        const thick = Math.min(l.thick * Math.min(1, broad / 0.5) * (1 - 0.5 * age) * smooth(clamp((Math.abs(bulge.dot(eye)) - 0.1) / 0.5)), 0.8 * RIDGE * seen / Math.max(0.01, Math.abs(bulge.dot(off)))), strong = part * l.strong * t.strong * smooth(clamp((gone - begin.gone) / 0.3)) * smooth(clamp((front - gone) / 0.2));
        ridge.lerpVectors(a, b, RIDGE);
        rows.push({ edge: a.clone(), ridge: ridge.clone(), inner: b.clone(), out: bulge.clone().multiplyScalar(thick), looks: bulge.y, gone, age, strong, body, joins: open });
        open = true; drawn = gone; continue;
      } else {
        a.y = Math.max(0.04, a.y); b.y = Math.max(0.04, b.y);
        strip.point(a.x, a.y, a.z, gone, 1, age, l.strong * t.strong * body, 0, t.seed, tint); strip.point(b.x, b.y, b.z, gone, -1, age, l.strong * t.strong * body, 0, t.seed, tint);
      }
      if (open) strip.join(); open = true; drawn = gone;
    }
    if (opens) { const shows = Math.max(...rows.map(r => r.strong)) * 0.3; flies!.drawn = { edge: rows.filter(r => r.strong > shows).map(({ edge: { x, z } }) => ({ x, z })), came: flown(flies!, since) }; }
    if (flies?.element && this.slashes) for (const row of rows) row.strong *= this.slashes.airOf(flies.element);
    hush(t.quiet); const shown = !!flies?.element && !!this.slashes?.show(t.key, flies.element, rows, Math.max(0, flown(flies, since)), over, flies.dir, now, flies.also, flies.loses); hush(false); if (shown) return;
    // The side that looks away first and the one toward the camera over it, or they would shine through each other in stripes.
    for (const up of rows.length ? rows[rows.length >> 1]!.out.dot(eye) > 0 ? [1, -1] : [-1, 1] : []) for (const { edge, ridge, inner, out, looks, gone, age, strong, body, joins } of rows) {
      const own = sideOf(tint, looks * up), deep = (much: number): Tint => (flies?.opens ? [lost.copy(own[0]).lerp(tint[1], much), own[1]] : own), thin = flies?.opens ? 0.45 * smooth(clamp(since / 160)) : 0; c.copy(ridge).addScaledVector(out, up); c.y = Math.max(0.05, c.y);
      // A front that opens stays whole, and only its back is a little torn, where the air falls behind.
      const g = gone - flows, seed = flies?.shines ? -1 - t.seed : !flies && DARK.has(tint) ? 2 + t.seed : t.seed, old = opens ? smooth(clamp(since / 160)) * (1 - age) : 0; strip.point(edge.x, edge.y, edge.z, g, 0, age, strong, body, seed, own); strip.point(c.x, c.y, c.z, g, RIDGE, age, strong * (1 - 0.3 * thin), body, seed, deep(0.55 * thin / 0.45)); strip.point(inner.x, inner.y, inner.z, g, 1, age + 0.42 * old, strong * (1 - thin), body, seed, deep(thin / 0.45));
      if (joins) strip.weave(3);
    }
    // Its heart: the brightest air, close behind the front, and a few thin streaks behind that, all along the way of the swing and inside its body. They lie on the side that looks at the camera.
    const heart: Tint = flies?.element === 'shadow' ? [glint.copy(tint[0]).lerp(HEART[0], 0.22), tint[0]] : HEART;
    if (flies?.opens) for (const [k, [first, last, much]] of STREAKS.entries()) {
      let begun = false;
      for (const { edge, inner, out, gone, age, strong, body, joins } of rows) {
        const up = out.dot(eye) > 0 ? -1 : 1, at = (gone - begin.gone) / Math.max(0.1, end.gone - begin.gone), full = smooth(clamp(edge.distanceTo(inner) / 0.6)), ends = k ? smooth(clamp((at - 0.08 * k) / 0.3)) * smooth(clamp((1 - 0.05 * k - at) / 0.35)) : 1, middle = (first + last) / 2, half = (last - first) / 2 * (0.15 + 0.85 * ends);
        if (!strip.fits(2)) break;
        a.lerpVectors(edge, inner, middle - half).addScaledVector(out, 0.8 * up); b.lerpVectors(edge, inner, middle + half).addScaledVector(out, 0.8 * up); a.y = Math.max(0.07, a.y); b.y = Math.max(0.07, b.y);
        const old = age + (k ? 0.1 : -0.1), seed = -1 - ((t.seed + 0.31 * k) % 1); strip.point(a.x, a.y, a.z, gone - flows * (1 + 0.4 * k), 0, old, strong * much * ends, body * full, seed, heart); strip.point(b.x, b.y, b.z, gone - flows * (1 + 0.4 * k), 1, old, strong * much * ends, body * full, seed, heart);
        if (joins && begun) strip.join(); begun = true;
      }
    }
    if (look === 'gust' && !t.over && this.bits) {
      // What lies in the way flies along with the blade.
      const { tip, inner, gone } = end, before = spots[Math.max(0, spots.length - 4)]!;
      while (t.shed < gone) {
        t.shed += 0.3 / Math.max(0.05, l.amount * Math.min(1.6, t.hard)); along.subVectors(tip, before.tip);
        const way = Math.atan2(along.x, along.z), q = Math.random() * 0.6, x = mix(tip.x, inner.x, q), z = mix(tip.z, inner.z, q);
        this.bits.throw('leaf', 1, x, z, way, 0.45, 5 * l.drift, LEAVES, Math.max(0.15, mix(tip.y, inner.y, q)), 0.15); if (Math.random() < 0.4) this.bits.throw('dust', 1, x, z, way, 0.5, 3, DUST);
      }
    }
  }

  /** Thin lines of air that follow the blade and curl up where they leave its way. */
  private strands(t: Trail, now: number) {
    const l = WIND_LOOKS.strands, { spots } = t, end = spots.at(-1)!, gap = 0.5 / Math.max(0.1, l.amount);
    // The first one goes all the way along the edge. More set off further in, but none so late that it would only be a stub.
    while (t.next * gap <= end.gone && t.share < 0.7 && t.strands.length < 40) {
      const n = t.next++, main = n % 6 === 0;
      t.strands.push({ from: n * gap, long: main ? 3.6 : 1.1 + 1.3 * Math.random(), deep: main ? 0.02 : [0.3, 0.12, 0.55, 0.2, 0.42][n % 6 - 1]! + 0.06 * Math.random(), wide: (main ? 0.062 : 0.03 + 0.02 * Math.random()) * Math.min(1.4, t.hard) * l.wide, seed: Math.random(), curls: n % 3 === 0, points: [], done: false });
    }
    for (const s of t.strands) {
      if (!s.done) {
        const till = s.from + s.long, had = s.points.length;
        // What the blade has gone since the last picture.
        for (const spot of spots) { if (spot.gone < s.from || spot.gone > till || had && spot.at <= s.points[had - 1]!.at) continue; s.points.push({ at: spot.at, p: V().lerpVectors(spot.tip, spot.inner, s.deep) }); }
        if (end.gone >= till || t.over) { s.done = true; if (s.curls && s.points.length > 3) this.curl(s, spots, l.drift); }
      }
      this.line(s.points.map(({ at, p }) => { const age = (now - at) / l.stays; return { p, age, wide: age <= 0 || age >= 1 ? 0 : s.wide * smooth(clamp(age / 0.12)) * (1 - age) ** 0.7 }; }), l.strong * t.strong, s.seed, t.tint);
    }
  }
  /** Where a strand leaves the blade's way, it goes on by itself, slower and slower, and rolls up. */
  private curl(s: Strand, spots: Spot[], drift: number) {
    const last = s.points.at(-1)!, before = s.points[Math.max(0, s.points.length - 5)]!, long = (1 + 0.6 * s.seed) * drift, takes = 240;
    along.subVectors(last.p, before.p); if (along.lengthSq() < 1e-6 || long < 0.05) return; along.normalize();
    // It rolls outward and up, as seen on the screen.
    const near = spots.at(-1)!; side.subVectors(near.tip, near.inner); side.y = 0; if (side.lengthSq() > 1e-6) side.normalize(); side.multiplyScalar(0.7).addScaledVector(up, 0.8); side.addScaledVector(along, -side.dot(along)); if (side.lengthSq() < 1e-4) side.copy(up); side.normalize();
    const p = last.p.clone(), n = 26, turns = 5.4 + 1.6 * s.seed;
    for (let j = 1; j <= n; j++) { const q = j / n, way = turns * q ** 1.6; p.addScaledVector(along, Math.cos(way) * long / n).addScaledVector(side, Math.sin(way) * long / n); s.points.push({ at: last.at + takes * (1 - Math.sqrt(1 - q * 0.99)), p: p.clone() }); }
  }
  /** Draws a line that always shows its width to the camera. */
  private line(points: readonly { p: THREE.Vector3; age: number; wide: number }[], strong: number, seed: number, tint: Tint) {
    const strip = this.strips.strand; let open = false;
    for (let i = 0; i < points.length; i++) {
      const { p, age, wide } = points[i]!;
      if (wide <= 0 && !(points[i + 1]?.wide || points[i - 1]?.wide)) { open = false; continue; }
      if (!strip.fits(4)) return;
      along.subVectors(points[Math.min(points.length - 1, i + 1)]!.p, points[Math.max(0, i - 1)]!.p); side.crossVectors(along, eye); if (side.lengthSq() < 1e-9) side.copy(up); side.normalize().multiplyScalar(side.dot(up) < 0 ? -wide : wide);
      strip.point(p.x - side.x, p.y - side.y, p.z - side.z, i, -1, age, strong, 0, seed, tint); strip.point(p.x + side.x, p.y + side.y, p.z + side.z, i, 1, age, strong, 0, seed, tint);
      if (open) strip.join(); open = true;
    }
  }

  /** Puffs of mist that the blade leaves behind. */
  private shed(t: Trail) {
    const l = WIND_LOOKS.puffs, { spots } = t, end = spots.at(-1)!;
    let i = 1;
    while (t.shed < end.gone) {
      while (i < spots.length - 1 && spots[i]!.gone < t.shed) i++;
      const { tip, inner, at } = spots[i]!, before = spots[i - 1]!, deep = 0.05 + 0.4 * Math.random() ** 2, grown = clamp(t.shed / 0.8);
      along.subVectors(tip, before.tip); if (along.lengthSq() > 1e-9) along.normalize();
      const p = V().lerpVectors(tip, inner, deep); p.y = Math.max(0.12, p.y * 0.85);
      this.add({ p, v: along.clone().multiplyScalar((1.6 + Math.random()) * l.drift).addScaledVector(up, 0.25), at, last: l.stays * (0.75 + 0.5 * Math.random()), size: (0.1 + 0.11 * Math.random()) * (0.4 + 0.6 * grown) * Math.min(1.5, t.hard) * l.wide, seed: Math.random(), tint: t.tint });
      t.shed += 0.17 / Math.max(0.05, l.amount);
    }
  }
  private add(p: Puff) { this.puffs.push(p); if (this.puffs.length > 400) this.puffs.shift(); }
  private puff({ p, v, at, last, size, seed, tint }: Puff, now: number, seconds: number) {
    const strip = this.strips.puff, age = clamp((now - at) / last), l = WIND_LOOKS.puffs;
    if (!strip.fits(4)) return;
    v.multiplyScalar(Math.exp(-seconds * 5)); p.addScaledVector(v, seconds);
    const r = size * (0.45 + 0.75 * (1 - (1 - age) ** 3)), way = Math.atan2(v.dot(up), v.dot(right));
    for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) { a.copy(p).addScaledVector(right, x * r).addScaledVector(up, y * r); strip.point(a.x, a.y, a.z, x, y, age, Math.min(1, l.strong), way, seed, tint); }
    strip.join();
  }

  private runs(r: Ring, now: number, seconds: number) {
    if (r.look === 'today' || now < r.at) return;
    const l = WIND_LOOKS[r.look], { x, z, far, seed, tint, spin } = r, q = clamp((now - r.at) / Math.max(1, r.ends - r.at)), begins = r.from ?? 0, on = far * (begins + (1 - begins) * (1 - (1 - q) ** (r.early ?? 1.6))), out = Math.max(0, now - r.ends) / l.fades, strong = (r.strong ?? 1) * l.strong;
    // It fades from shortly before it is out, so that the eye sees where it ended.
    const age = clamp(out * 0.85 + 0.15 * q ** 3), go = on + 0.12 * l.drift * out * Math.min(1, far / 3), small = Math.min(1, far / 2.6);
    if (r.look !== 'puffs' && out >= 1) return;
    const place = (way: number, radius: number, high: number, to: THREE.Vector3) => { const px = x + Math.sin(way) * radius, pz = z + Math.cos(way) * radius; return to.set(px, aboveYou(px, pz) + high, pz); }, FULL = Math.PI * 2;
    if (r.look === 'strands') {
      const many = Math.max(4, Math.round((4 + far * 1.7) * l.amount)), rolls = smooth(clamp((q - 0.25) / 0.6)), bold = 0.05 * l.tall * (0.6 + 0.4 * small);
      for (let k = 0; k < many; k++) {
        const own = (k * 0.618 + seed) % 1, main = k % 2 === 0, start = (k + 0.35 * own) / many * FULL + seed * 6, span = FULL / many * (main ? 1.75 : 1.2), radius = go * (main ? 1 : 0.93 - 0.05 * own), high = 0.1 + (main ? 0.03 : 0.1 + 0.14 * own) * l.tall, points: { p: THREE.Vector3; age: number; wide: number }[] = [], n = 20, wide = bold * (main ? 1 : 0.55) * (1 - age) ** 0.8;
        for (let j = 0; j <= n; j++) { const s = j / n, way = start + spin * (s * span + 0.5 * q); points.push({ p: place(way, radius * (1 - 0.05 * (1 - s) ** 2), high, V()), age, wide: wide * smooth(clamp(s * 2.4)) * (rolls > 0.05 ? 1 : clamp((1 - s) * 3)) }); }
        if (rolls > 0.05) {
          const end = points.at(-1)!.p, p = end.clone(), way = start + spin * (span + 0.5 * q), long = (0.8 + 0.6 * own) * rolls * small * l.tall * l.drift, turns = 5.6 * rolls, m = 22;
          b.set(Math.cos(way) * spin, 0, -Math.sin(way) * spin); c.set(Math.sin(way) * 0.65, 0, Math.cos(way) * 0.65).addScaledVector(up, 0.8).normalize();
          for (let j = 1; j <= m; j++) { const s = j / m, h = turns * s ** 1.5; p.addScaledVector(b, Math.cos(h) * long / m).addScaledVector(c, Math.sin(h) * long / m); points.push({ p: p.clone(), age, wide: wide * (1 - s) ** 0.6 }); }
        }
        this.line(points, strong, own, tint);
      }
    } else if (r.look === 'puffs') {
      const many = Math.round(far * 11 * l.amount);
      // All of them set off together and roll out side by side.
      if (!r.shed) {
        r.shed = 1; const lasts = r.ends - r.at + l.fades;
        for (let k = 0; k < many; k++) { const way = (k + 0.5 * Math.random()) / many * FULL; this.rolling.push({ r, way, off: (Math.random() - 0.6) * 0.22, size: (0.2 + 0.16 * Math.random()) * l.tall * (0.55 + 0.45 * small), last: lasts * (0.85 + 0.3 * Math.random()), seed: Math.random() }); }
      }
      this.rolling = this.rolling.filter(p => p.r !== r || now - r.at < p.last);
      for (const p of this.rolling) if (p.r === r) {
        const old = clamp((now - r.at) / p.last), lift = p.size * (0.5 + 0.9 * old), size = p.size * (0.45 + 0.75 * smooth(clamp(q * 1.6))), strip = this.strips.puff;
        if (!strip.fits(4)) break;
        place(p.way, go + p.off, lift, c); side.set(Math.sin(p.way), 0, Math.cos(p.way)); const way = Math.atan2(side.dot(up), side.dot(right));
        for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) { a.copy(c).addScaledVector(right, u * size).addScaledVector(up, v * size); strip.point(a.x, a.y, a.z, u, v, clamp((old - 0.45) / 0.55), Math.min(1, strong), way, p.seed, tint); }
        strip.join();
      }
    } else {
      const band = r.look === 'gust' ? (0.5 + 0.35 * small) * l.tall : r.look === 'shimmer' ? 0.62 * l.tall * (0.4 + 0.6 * small) : 0, parts = Math.max(28, Math.min(96, Math.round(go * 24))), waves = Math.max(2, Math.round(far * 1.1)), tall = 0.6 * l.tall * (0.35 + 0.65 * small) * smooth(clamp(q * 3)) * (1 - 0.35 * age);
      if (r.look === 'gust') this.lay('ground', parts, way => { place(way, go + 0.08, 0.04, a); place(way, Math.max(0.02, go - band), 0.04, b); }, way => way * Math.max(1.5, far * 0.8), 0, 1, age, strong * 1.25, 1, seed, tint);
      else if (r.look === 'shimmer') this.lay('shimmer', parts, way => { place(way, go + 0.04, 0.05, a); place(way, Math.max(0.02, go - band), 0.05, b); }, way => way * 3, 1, -1, age, strong, 0, seed, tint);
      else {
        // A low wall of air that rolls outward in waves, and torn streaks on the ground that it leaves behind.
        this.lay('brush', parts, way => { const high = tall * (0.62 + 0.24 * Math.sin(way * waves + seed * 9 + spin * q * 2.5) + 0.14 * Math.sin(way * (waves * 2 + 1) - seed * 5)); place(way, go + high * 0.45, high, a); place(way, go - 0.06, 0.02, b); }, way => way * far * 0.9, 0, 1, 0.12 + 0.88 * age, strong, 1, seed, tint);
        this.lay('brush', parts, way => { place(way, go, 0.05, a); place(way, Math.max(0.02, go - (0.35 + 0.3 * small) * l.tall), 0.05, b); }, way => way * far * 0.7, 0, 1, 0.25 + 0.75 * age, strong * 0.8, 1, seed, tint);
      }
      if (r.look === 'gust' && q < 0.85 && this.bits) {
        r.shed += seconds * 1000 / Math.max(1, r.ends - r.at) * (4 + far * 7) * l.amount;
        for (; r.shed >= 1; r.shed--) { const way = Math.random() * FULL; place(way, on, 0, a); this.bits.throw(Math.random() < 0.7 ? 'leaf' : 'dust', 1, a.x, a.z, way, 0.35, 4.5 * l.drift, Math.random() < 0.7 ? LEAVES : DUST, 0.12, 0.1); }
      }
    }
  }
  private rolling: { r: Ring; way: number; off: number; size: number; last: number; seed: number }[] = [];
  /** A strip all around. u: where it is in the noise, mirrored on the far side so that its two ends meet. */
  private lay(name: PaintName, parts: number, place: (way: number) => void, u: (way: number) => number, va: number, vb: number, age: number, strong: number, body: number, seed: number, tint: Tint) {
    const strip = this.strips[name]; if (!strip.fits(parts * 2 + 2)) return;
    for (let i = 0; i <= parts; i++) { const way = i / parts * Math.PI * 2; place(way); const on = u(Math.abs(way - Math.PI)); strip.point(a.x, a.y, a.z, on, va, age, strong, body, seed, tint); strip.point(b.x, b.y, b.z, on, vb, age, strong, body, seed, tint); if (i) strip.join(); }
  }
}

const all = new WeakMap<Game, Wind>();
export const airOf = (game: Game): Wind => { let own = all.get(game); if (!own) all.set(game, own = new Wind()); return own; };
export { TINTS };
