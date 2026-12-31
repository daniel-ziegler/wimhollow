// Attacks made of an element. Each shape is drawn by a skin, and the game's living fire burns, crackles or drifts along with it.
import * as THREE from 'three';
import { Field } from './field';
import { some } from '../view/flames';
import { ARC, ZAP } from './arc';
import { Bolt, type End } from './bolt';
import { Shell, Sign } from './guard';
import { Block, Crystal } from './ice';
import { Grass } from './grass';
import { MoonBeam, type Shine } from './moon';
import { ALL, few, hex, LIFE, LOOK, LOOSE, type Element, type Stuff } from './look';
import type { Ripples } from './ripples';
import { Skin } from './skins';
import { Ribbon, TAIL } from './vine';
import { clamp } from '../../rules/numbers';
import { carry, fewer, small } from '../others';

/** An element's colors from the edge in, and the color of its words. */
export const PAINT = Object.fromEntries(ALL.map(e => [e, { get bands(): [number, number, number] { const l = LOOK[e]; return e === 'shadow' ? [hex(l.core), hex(l.middle), hex(l.deep)] : [hex(l.deep), hex(l.middle), hex(l.core)]; }, get css() { return LOOK[e].numbers; } }])) as Record<Element, { readonly bands: [number, number, number]; readonly css: string }>;
interface Spot { x: number; z: number }
interface Live { age: number; life: number; step(q: number, age: number, seconds: number): void; end(): void; ends?: (() => boolean) | undefined }
const UP = new THREE.Vector3(0, 1, 0);
/** Which drawing an element uses now. */
export const kindOf = (e: Element) => LOOK[e].kind;
/** A moonbeam does everything that a firefly beam does, with a beam of its own. */
const is = (e: Element, ...kinds: number[]) => kinds.includes(kindOf(e)) || (kindOf(e) === 47 && kinds.includes(46));
/** What a flower on the ground is drawn with. */
const flower = (e: Element) => (kindOf(e) === 47 ? 53 : growth(e) ? kindOf(e) + 10 : 25);
/** Those that burn in the living fire itself, wherever something stands or lies. */
const burns = (e: Element) => is(e, 0, 4), icy = (e: Element) => is(e, 2, 11, 23);
/** How a beam that stays is drawn, read again in every picture but for `wisps`. thick: 1 is as thick as other beams of life. wisps: how many fly along each tile. big: their size. spread: how far they stray from the beam. high: how far the beam lies over the middle of them, in tiles. steady: 1 if only the pulses of `wave` run along it. */
export interface Streams { thick: number; wisps: number; big: number; spread: number; high: number; steady?: number }
/** What each kind of life is made of. `beam`: how thick its beam is, if it has one, and its colors from the edge in. `flow`: how many small things stream along each tile, and how big they are. `held`: they are leaves that stay where they grew. `level`: they don't turn over. `tail`: each draws a line behind it. `far`: how far they stray. */
interface Growth { beam: number; colors?: readonly [string, string, string]; flow: number; big: number; far: number; held?: boolean; level?: boolean; tail?: boolean }
const GROWTH: Partial<Record<number, Growth>> = {
  40: { beam: 0, flow: 5.5, big: 0.17, far: 0.22 },
  41: { beam: 1.35, colors: ['#3c4a26', '#6f7f34', '#a3b04c'], flow: 2.6, big: 0.15, far: 0, held: true },
  42: { beam: 1.3, flow: 4, big: 0.1, far: 0.26, level: true },
  43: { beam: 0, flow: 2.6, big: 0.105, far: 0.36, level: true, tail: true },
  // A swarm. A thin beam goes along only where it connects two.
  46: { beam: 0, flow: 2.8, big: 0.1, far: 0.32, level: true },
  // Fireflies around a beam that is drawn by itself (moon.ts). It hides those behind it, so that they don't look like bubbles in it.
  47: { beam: 0, flow: 2.6, big: 0.105, far: 0.5, level: true, tail: true },
  44: { beam: 0.5, colors: ['#2c8a3c', '#6fd05a', '#d8ffa0'], flow: 5, big: 0.15, far: 0.19 },
  45: { beam: 0.42, flow: 3, big: 0.15, far: 0.16, level: true },
};
const growth = (e: Element) => GROWTH[kindOf(e)];
const chance = Math.random;
/** Three.js draws a random number for each mesh it makes. This keeps those out of the stage's own dice, or a clip would look different each time. */
export function aside<T>(run: () => T): T { const dice = Math.random; Math.random = chance; try { return run(); } finally { Math.random = dice; } }

interface Sliver { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; kind: number }
/** What something breaks into: slivers that fly to all sides, fall, bounce once and burn out. As in the game, in the colors of the element. */
class Slivers {
  readonly mesh: THREE.InstancedMesh; private all: Sliver[] = [];
  constructor() { this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1).scale(0.3, 0.3, 1), new THREE.MeshBasicMaterial(), 400); this.mesh.setColorAt(0, new THREE.Color()); this.mesh.count = 0; this.mesh.frustumCulled = false; }
  clear() { this.all = []; this.mesh.count = 0; }
  burst(x: number, y: number, z: number, way: number, size: number, count: number) {
    count = fewer(count); size *= small();
    for (let i = 0; i < count && this.all.length < 190; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3, v = (2.2 + Math.random() * 3.6) * Math.sqrt(size), big = i % 3 === 0;
      this.all.push({ x, y, z, vx: Math.sin(a) * v + Math.sin(way) * 1.2, vy: (1.4 + Math.random() * 3.6) * Math.sqrt(size), vz: Math.cos(a) * v + Math.cos(way) * 1.2, age: 0, life: 0.16 + Math.random() * 0.16, size: (big ? 0.23 : 0.1 + Math.random() * 0.06) * Math.sqrt(size), kind: i % 2 });
    }
  }
  step(seconds: number) {
    this.all = this.all.filter(s => (s.age += seconds) < s.life);
    for (const s of this.all) { const slow = Math.exp(-seconds * 2.6); s.vx *= slow; s.vz *= slow; s.vy -= 13 * seconds; s.x += s.vx * seconds; s.y += s.vy * seconds; s.z += s.vz * seconds; if (s.y < 0.06) { s.y = 0.06; s.vy = Math.abs(s.vy) * 0.4; } }
  }
  settle(e: Stuff) {
    const ahead = new THREE.Vector3(0, 0, 1), to = new THREE.Vector3(), turn = new THREE.Quaternion(), m = new THREE.Matrix4(), l = LOOK[e], c = new THREE.Color(); let n = 0;
    for (const s of this.all) for (const inner of [false, true]) {
      const size = s.size * (1 - (s.age / s.life) ** 2), wide = inner ? 0.67 : 1; turn.setFromUnitVectors(ahead, to.set(s.vx, s.vy, s.vz).normalize());
      this.mesh.setMatrixAt(n, m.compose(new THREE.Vector3(s.x, s.y + (inner ? size * 0.12 : 0), s.z), turn, new THREE.Vector3(size * wide, size * wide * 1.15, size * 1.25 * (inner ? 0.62 : 1)))); this.mesh.setColorAt(n++, c.set(s.kind ? (inner ? l.core : l.bright) : inner ? l.bright : l.middle));
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Effects {
  readonly group = new THREE.Group();
  private readonly field = new Field(); private readonly slivers = new Slivers(); private readonly grass = new Grass();
  /** Whether grass grows here. */
  grows: (x: number, z: number) => boolean = () => true;
  /** The land around, which answers to all of this. */
  land: Ripples | null = null;
  /** What begins now goes on until this says so. */
  private ends: (() => boolean) | undefined;
  private live: Live[] = []; private quick = false;
  /** Toward the camera. */
  readonly facing = new THREE.Quaternion();
  /** Other colors for all of its bolts, from the edge in. */
  tints: readonly [string, string, string] | null = null;
  constructor() { this.group.add(this.field.mesh, this.slivers.mesh, this.grass.group); }
  /** What the living fire is made of now. */
  get element() { return this.field.element; } set element(e: Stuff) { this.field.element = e; }
  /** Everything that `e` is drawn with, to make it ready before it is first seen. */
  static all(e: Stuff) {
    const kind = LOOK[e].kind, group = new THREE.Group(), skins = aside(() => [...(['band', 'ball', 'mark', 'pool', 'beam', 'bit'] as const).map(s => new Skin(s, e, 0, 0)), ...(is(e as Element, ...LIFE) ? [new Skin('mark', e, 0, 0, { kind: flower(e as Element) })] : []), new Skin('pool', null, 0, 0), new Skin('band', null, 0, 0)]);
    const moon = kind === 47 ? aside(() => new MoonBeam()) : null;
    group.add(...skins.map(s => s.mesh)); if (moon) group.add(moon.group); return { group, end: () => { for (const s of skins) s.dispose(); moon?.dispose(); } };
  }
  get busy() { return this.live.length; }

  private add(life: number, step: Live['step'], end: () => void = () => {}) { this.live.push({ age: 0, life, step: carry(step), end, ends: this.ends }); step(0, 0, 0); }
  private skin(shape: ConstructorParameters<typeof Skin>[0], e: Element | null, order: number, more: ConstructorParameters<typeof Skin>[4] = {}, own = Math.random()) { const s = aside(() => new Skin(shape, e, own, order, more)); this.group.add(s.mesh); return s; }
  /** The land answers to something that flies by. `at` says where it is, from 0 to 1. */
  private passes(e: Stuff | null, at: (q: number) => Spot, life: number, wide: number, power = 1) { if (!this.land) return; let was = at(0); this.add(life, q => { const now = at(q); this.land?.pass(e, was, now, wide, power); was = now; }); }
  /** The same for something that opens around a place, fast at first. */
  private rolls(e: Stuff | null, x: number, z: number, from: number, to: number, life: number, power = 1) { if (!this.land) return; let was = from; this.add(life, q => { const r = from + (to - from) * (1 - (1 - q) ** 2); this.land?.ring(e, x, z, was, r, Math.max(from, to), power); was = r; }); }
  /** Plants lean over to a beam for as long as it is there. `shown`: how much of the way it covers, or null once it is over. */
  private leans(e: Stuff, a: () => End, b: () => End, life: number, shown: (age: number) => number | null) {
    if (!this.land) return; let was = 0;
    this.add(life, (_, age, seconds) => {
      const p = a(), q = b(), on = shown(age), at = (t: number) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); if (on === null || q.y < 0 || p.y > 3) return;
      if (on > was) this.land?.pass(e, at(was), at(on), 0.6, 0.45); was = on;
      const n = Math.min(8, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.8)); for (let i = 1; i <= n; i++) if (i / n <= on) this.land?.stay(e, at(i / n), 0.75, seconds, 0.6);
    });
  }
  private drop = (s: Skin) => () => { this.group.remove(s.mesh); s.dispose(); };
  private get right() { return new THREE.Vector3(1, 0, 0).applyQuaternion(this.facing); }
  private get up() { return new THREE.Vector3(0, 1, 0).applyQuaternion(this.facing); }
  private time = (e: Element | null, age: number) => (age / 1000) * (e ? LOOK[e].speed * (0.55 + 0.45 * LOOK[e].flicker) : 1);
  /** Lies flat, with its x toward `dir`. */
  private flat(s: Skin, x: number, y: number, z: number, dir: number, size = 1) { s.lay({ x, y, z }, { x: Math.sin(dir) * size, y: 0, z: Math.cos(dir) * size }, { x: Math.cos(dir) * size, y: 0, z: -Math.sin(dir) * size }); }
  /** Here and there a small spark comes off something that flies. */
  private shed(e: Element, x: number, y: number, z: number, dir: number, speed: number, seconds: number, size = 1) {
    if (!few(e, Math.min(1, 9 * LOOK[e].embers * seconds))) return;
    const v = speed * (0.25 + Math.random() * 0.25), side = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.2) * Math.sqrt(size);
    this.field.ember({ x, y, z }, Math.sin(dir) * v + Math.cos(dir) * side, 1 + Math.random() * 1.8, Math.cos(dir) * v - Math.sin(dir) * side, Math.sqrt(size));
  }

  /** A hit: slivers, a few small flames, and the enemy stays warm for a moment. */
  hit(e: Element, at: () => Spot, dir: number, size = 1, soft = false) {
    const { x, z } = at(), l = LOOK[e];
    if (!soft) this.slivers.burst(x, 0.6, z, dir, size, few(e, Math.round(l.slivers))); if (burns(e) && !soft) this.field.wink({ x, y: 0.5, z }, size * 0.8);
    this.add(700, q => { const left = 1 - q, p = at(); this.field.glow({ x: p.x, y: 0.5, z: p.z }, 0.8 * left * (2 - left)); });
  }
  /** A green moonbeam, for as long as `now` gives what shows of it. */
  private shine(e: Element, from: () => End, to: () => End, life: number, size: number, now: (age: number) => Shine, thick = () => 1) {
    const moon = aside(() => new MoonBeam()), at = (o: End) => new THREE.Vector3(o.x, o.y, o.z); this.group.add(moon.group);
    this.add(life, (_, age) => {
      const l = LOOK[e], a = at(from()), b = at(to()), s = now(age), beat = 1 + l.flicker * 0.14 * (Math.sin(age / 41) * 0.6 + Math.sin(age / 23 + 1) * 0.4);
      moon.show(e, a, b, s, 0.17 * Math.min(1.2, size) * l.size * l.thick * beat * thick(), 0.62 * (0.6 + 0.4 * Math.min(1.2, size)) * (0.4 + l.size), age / 1000 * l.speed, this.facing);
      for (let i = 0; i < 4; i++) this.field.glow(a.clone().lerp(b, s.tail + (s.head - s.tail) * (i + 0.5) / 4), 0.2 * size * Math.max(0, s.head - s.tail));
      this.field.glow(b, 0.5 * s.open * s.left);
    }, () => { this.group.remove(moon.group); moon.dispose(); });
  }
  /** One that runs over, holds on, and lets go: its end leaves the hand and flows into the light around whoever it reached, which goes out last. `open`: it goes on past everybody. */
  moon(e: Element, from: () => End, to: () => End, { run, stay, go = 200, size = 1, open = false }: { run: number; stay: number; go?: number; size?: number; open?: boolean }) {
    const rest = 260; this.leans(e, from, to, run + stay, age => clamp(age / run));
    this.shine(e, from, to, run + stay + go + rest, size, age => ({ head: 1 - (1 - clamp(age / run)) ** 2, tail: clamp((age - run - stay) / go) ** 1.4, open: open ? 0 : 1 - (1 - clamp((age - run * 0.8) / 200)) ** 2, left: 1 - clamp((age - run - stay - go * 0.6) / (go * 0.4 + rest)) ** 1.5 }));
  }
  /** One spark that floats up. */
  spark(e: Element, { x, z }: Spot) { if (!few(e, 1)) return; const a = Math.random() * 6.283, v = 0.6 + Math.random() * 1.6; this.field.ember({ x, y: 0.4, z }, Math.sin(a) * v, 1.5 + Math.random() * 2.5, Math.cos(a) * v, 1.3 * LOOK[e].embers ** 0.3); }
  /** One small spark that drifts up from here. */
  glint({ x, y, z }: End) { const a = Math.random() * 6.283; this.field.ember({ x, y, z }, Math.sin(a) * 0.25, 0.5 + Math.random() * 0.5, Math.cos(a) * 0.25, 0.55); }
  /** Only the flying pieces. */
  shatter(x: number, z: number, dir: number, size = 1.6) { this.slivers.burst(x, 0.6, z, dir, size, few(this.element === 'shield' ? null : this.element, 16)); }
  /** Light for this one frame. */
  gleam(at: { x: number; y: number; z: number }, power: number) { this.field.glow(at, power); }
  flash(x: number, y: number, z: number, power: number, life = 0.3) { this.field.flash({ x, y, z }, power, life); }

  /** Round puffs that roll out between two angles. */
  private puffs(e: Element, x: number, z: number, dir: number, half: number, from: number, to: number, count: number, size: number, life: number) {
    for (let i = 0; i < count; i++) {
      const a = dir + (half > 3 ? i / count * 6.283 : (i / Math.max(1, count - 1) * 2 - 1) * half), s = this.skin('mark', e, 6, { kind: 15 }), own = size * LOOK[e].size * (0.75 + 0.5 * Math.random()), late = Math.random() * life * 0.12, far = to * (0.88 + 0.2 * Math.random());
      s.box(-0.75, 0.75, -0.3, 1); s.set({ uNear: 0.3 });
      this.add(late + life, (_, age) => { const t = (age - late) / life; s.mesh.visible = t >= 0; if (t < 0) return; const r = from + (far - from) * (1 - (1 - t) ** 2), big = Math.max(0.01, own * Math.min(1, 0.35 + t * 4) * (t > 0.45 ? 1 - ((t - 0.45) / 0.55) ** 1.4 : 1)); s.lay({ x: x + Math.sin(a) * r, y: 0.02 + t * 0.12, z: z + Math.cos(a) * r }, this.right.multiplyScalar(big), this.up.multiplyScalar(big * LOOK[e].tall)); s.set({ uTime: this.time(e, age), uQ: t }); }, this.drop(s));
    }
  }
  /** A slash that flies `far` tiles. */
  /** `own`: how big it is drawn, if not as big as the element is everywhere. */
  slash(e: Element, x: number, z: number, dir: number, size: number, far: number, life: number, own = LOOK[e].size) {
    this.passes(e, q => ({ x: x + Math.sin(dir) * far * Effects.gone(q), z: z + Math.cos(dir) * far * Effects.gone(q) }), life, 1.35 * size * Math.max(0.6, own), 1.1);
    if (is(e, 10, 15)) { for (let k = 0; k < 3; k++) this.puffs(e, x, z, dir, 0.55 + 0.1 * k, 0.6 * size, far * (1 - 0.22 * k), 4 - k, 0.95 * size, life * 1.15); return; }
    if (is(e, 23)) { // A fan of ice that flies side by side.
      const n = Math.round(5 * Math.min(1.4, Math.sqrt(size))), arc = 1.1 * LOOK.moves.slashArc, R = 1.3 * size;
      for (let i = 0; i < n; i++) { const v = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = dir + v * arc, { s, show } = this.chunk(e, (1.3 - 0.6 * Math.abs(v)) * Math.sqrt(size), own), way = { x: Math.sin(dir + v * 0.45), y: 0, z: Math.cos(dir + v * 0.45) };
        this.add(life, (q, age) => { const go = far * Effects.gone(q) - R, r = R * Math.min(1, 0.45 + q * 5); show({ x: x + Math.sin(dir) * go + Math.sin(a) * r, y: 0.5, z: z + Math.cos(dir) * go + Math.cos(a) * r }, way, age, q > 0.85 ? (1 - q) / 0.15 : Math.min(1, 0.4 + age / 60)); }, this.drop(s)); }
      return;
    }
    const s = this.skin('band', e, 20), l = LOOK[e], R = 1.3 * size, half = 1.12 * LOOK.moves.slashArc, wide = 0.46 * size * l.thick;
    if (is(e, 13, 22, 40, 43, 46, 44)) { const n = Math.round((is(e, 13) ? 9 : 6) * Math.sqrt(size) * Math.max(0.3, l.left)), lag = Array.from({ length: n }, () => 0.05 + Math.random() * 0.55); this.carried(e, n, life, is(e, 43, 46) ? 0.13 : 0.21, (i, age) => { const a = ((i * 5 % n + 0.5) / n * 2 - 1) * half * 0.85, go = far * Effects.gone(age / life) - lag[i]! * size * Math.min(1, age / 200), r = R * own * Math.min(1, 0.45 + age / life * 5); return { x: x + Math.sin(dir) * (go - r) + Math.sin(dir + a) * r, z: z + Math.cos(dir) * (go - r) + Math.cos(dir + a) * r, dir }; }); }
    s.box(-R - 0.3 - wide * 3, wide, -R * 1.5, R * 1.5); s.set({ uR: R, uHalf: Math.min(3, half), uCount: Math.max(4, Math.round(22 * l.grain * Math.sqrt(size))) });
    this.add(life, (q, age, seconds) => {
      const go = far * Effects.gone(q), grow = Math.min(1, 0.45 + q * 5), gone = q > 0.8 ? (1 - q) / 0.2 : 1, cx = x + Math.sin(dir) * go, cz = z + Math.cos(dir) * go;
      this.flat(s, cx, 0.55, cz, dir, own * grow); s.set({ uTime: this.time(e, age), uWide: Math.max(0.01, wide * gone * Math.min(1, 0.5 + q * 6)) });
      for (const a of [-0.6, 0, 0.6]) this.field.glow({ x: cx + Math.sin(dir + Math.PI / 2) * a * R, y: 0.5, z: cz + Math.cos(dir + Math.PI / 2) * a * R }, 0.5 * gone);
      const side = (Math.random() * 2 - 1) * half * 0.8, ex = cx + Math.sin(dir + side) * R - Math.sin(dir) * R, ez = cz + Math.cos(dir + side) * R - Math.cos(dir) * R;
      this.shed(e, ex, 0.55, ez, dir, far / life * 1000, seconds * 2.4);
      if (burns(e) && gone === 1) this.field.hold({ x: ex, y: 0.5, z: ez }, seconds, 0.75 * size, 1.1, false);
    }, this.drop(s));
  }
  /** How far along the front of a slash is, and when it gets somewhere. */
  static gone = (q: number) => 1 - (1 - clamp(q)) ** 1.35;
  static slashAt = (part: number) => 1 - (1 - clamp(part)) ** (1 / 1.35);
  /** When the front of a ring gets `far` tiles out, in milliseconds. */
  ringAt(e: Element | null, from: number, to: number, life: number, far: number) { return life * (e && is(e, 10, 15) ? 1.4 : 1) * (1 - Math.sqrt(1 - clamp((far - from) / Math.max(0.01, to - from)))); }
  /** Leaves that are carried along: `at` says where each one is while the wind blows, and after `life` they sail on a little and sink. */
  private carried(e: Element, count: number, life: number, size: number, at: (i: number, age: number) => { x: number; z: number; dir: number }) {
    count = few(e, count);
    const kinds = [undefined, undefined, ['#c94f86', '#f58fbd', '#ffc4dc', '#fff0f6'], ['#d9812e', '#f5b942', '#ffe08a', '#fff7d0']], green = ['#4d9a52', '#8fc95a', '#cfe88a', '#f6fbd0'], rest = 520;
    for (let i = 0; i < count; i++) {
      const s = this.skin('bit', e, 21, { colors: growth(e) ? undefined : kinds[i % kinds.length] ?? (is(e, 22) ? green : undefined) }), beat = Math.random() * 6.283, high = 0.3 + Math.random() * 0.6, own = size * (0.8 + 0.45 * Math.random()) * LOOK[e].size, last = life + rest * (0.6 + 0.4 * Math.random()), spin = growth(e)?.level ? 0 : (i % 2 ? 1 : -1) * (6 + Math.random() * 3);
      s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.6 });
      this.add(last, (_, age) => {
        const p = at(i, Math.min(age, life)), on = clamp((age - life) / (last - life)), sail = 0.45 * (1 - (1 - on) ** 2), turn = spin ? beat + age / 1000 * spin * (1 - 0.5 * on) : 0, flip = spin ? 0.55 + 0.45 * Math.abs(Math.cos(age / 160 + beat)) : 1, big = own * Math.min(1, age / 70) * (on > 0.6 ? (1 - on) / 0.4 : 1), c = Math.cos(turn) * big, n = Math.sin(turn) * big, { right, up } = this;
        s.lay({ x: p.x + Math.sin(p.dir) * sail, y: Math.max(0.1, high * (1 - 0.8 * on * on) + Math.sin(age / 130 + beat) * 0.07), z: p.z + Math.cos(p.dir) * sail }, right.clone().multiplyScalar(c).addScaledVector(up, n), right.clone().multiplyScalar(-n * flip).addScaledVector(up, c * flip)); s.set({ uTime: this.time(e, age) });
      }, this.drop(s));
    }
  }
  /** Cold white powder that puffs up and is gone. */
  private powder(e: Element, x: number, y: number, z: number, vx: number, vz: number, size: number, life: number, wait = 0) {
    const l = LOOK[e], s = this.skin('mark', e, 8, { kind: 15, colors: [l.bright, l.core, l.core, l.core] }), up = 0.2 + Math.random() * 0.45, squat = 0.7 + 0.35 * Math.random(); s.box(-0.75, 0.75, -0.3, 1); s.set({ uNear: 0.3 }); size *= 1.7;
    this.add(wait + life, (_, age) => { const t = (age - wait) / life; s.mesh.visible = t >= 0; if (t < 0) return; const go = (1 - (1 - t) ** 2) * life / 2000, big = Math.max(0.01, size * l.size * Math.min(1, 0.45 + t * 3) * (1 - t ** 1.8)); s.lay({ x: x + vx * go, y: Math.max(0.02, y + up * t * life / 1000 - big * 0.35), z: z + vz * go }, this.right.multiplyScalar(big), this.up.multiplyScalar(big * squat)); s.set({ uQ: t }); }, this.drop(s));
  }
  /** Ice that grows out of the ground, stands, and melts into the puddle under it. `lean`: where it points to. */
  private grow(e: Element, x: number, z: number, size: number, life: number, wait: number, lean?: number) {
    const l = LOOK[e], c = aside(() => new Crystal(Math.floor(Math.random() * 3))), way = lean ?? Math.random() * 6.283, tip = (lean === undefined ? 0.1 : 0.3) * (0.7 + 0.6 * Math.random()) * l.rough, up = new THREE.Vector3(Math.sin(way) * tip, 1, Math.cos(way) * tip).normalize(), turn = Math.random() * 6.283; let puffed = false; this.group.add(c.mesh);
    if (size > 0.5) this.puddle(e, x, z, 0.3 * size, life * 0.6, wait + life * 0.5);
    this.add(wait + life, (_, age) => {
      const t = age - wait, on = t / life; c.mesh.visible = t >= 0; if (t < 0) return;
      if (!puffed) { puffed = true; for (let i = size > 0.7 ? 2 : 1; i > 0; i--) { const a = Math.random() * 6.283; this.powder(e, x, 0.08, z, Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0.17 * size, 420); } }
      // It shoots up a little too far, and settles.
      const q = Math.min(1, t / 95), big = q < 1 ? 1.16 * (1 - (1 - q) ** 2) : 1 + 0.16 * Math.exp(-(t - 95) / 45); c.set({ x, y: 0, z }, up, turn, size * l.size * l.thick * (0.55 + 0.45 * q), size * l.size * l.tall * big, clamp((on - 0.5) / 0.5));
    }, () => { this.group.remove(c.mesh); c.dispose(); });
  }
  /** Something of ice that flies, with powder behind it. */
  private chunk(e: Element, size: number, own = LOOK[e].size) {
    const c = aside(() => new Crystal(3)), l = LOOK[e], turn = Math.random() * 6.283; let next = 0; this.group.add(c.mesh);
    const show = (at: THREE.Vector3Like, way: THREE.Vector3Like, age: number, by = 1, _wide = 1, tail = 1, thick = 1) => {
      const w = new THREE.Vector3().copy(way).normalize(), long = 0.7 * size * by * own * thick; c.set({ x: at.x - w.x * long * 0.62, y: at.y - w.y * long * 0.62, z: at.z - w.z * long * 0.62 }, w, turn + age / 130 * l.speed, 0.85 * size * by * own * l.thick, long);
      if (tail > 0.3 && age >= next) { next = age + 26; const a = Math.random() * 6.283; this.powder(e, at.x - w.x * 0.3 * size, at.y - w.y * 0.3 * size - 0.05, at.z - w.z * 0.3 * size, w.x * 2 + Math.sin(a) * 0.8, w.z * 2 + Math.cos(a) * 0.8, 0.19 * size * by * (0.7 + 0.6 * Math.random()), 300 * LOOK.moves.ballTail + 40); }
    };
    return { s: c as unknown as Skin, show };
  }
  private comet(e: Element, size: number, long = 1, own = LOOK[e].size) { if (is(e, 23)) return this.chunk(e, size, own); const s = this.skin('ball', e, 21); s.box(-7.6, 2.3, -2.6, 2.6); s.set({ uNear: 0.5 * Math.max(1, size) }); return { s, show: (at: THREE.Vector3Like, way: THREE.Vector3Like, age: number, by = 1, wide = 1, tail = 1, thick = 1) => {
    const r = 0.25 * size * by * own;
    const { right, up } = this, w = new THREE.Vector3().copy(way), a = w.dot(right), b = w.dot(up), n = Math.hypot(a, b) || 1, A = right.clone().multiplyScalar(a / n * r * thick).addScaledVector(up, b / n * r * thick), B = right.clone().multiplyScalar(-b / n * r * wide).addScaledVector(up, a / n * r * wide);
    s.lay(at, A, B); s.set({ uTime: this.time(e, age), uLong: Math.max(0.05, Math.min(1, 0.25 + (age / 200) / size) * LOOK.moves.ballTail * long * tail) });
  } }; }
  ball(e: Element, x: number, z: number, dir: number, size: number, far: number, life: number) {
    const { s, show } = this.comet(e, 1.25 * size), way = { x: Math.sin(dir), y: 0, z: Math.cos(dir) };
    this.passes(e, q => ({ x: x + way.x * far * q, z: z + way.z * far * q }), life, 0.3 + 0.35 * size, 0.6);
    this.add(life, (q, age, seconds) => { const at = { x: x + way.x * far * q, y: 0.72, z: z + way.z * far * q }; show(at, way, age); this.field.glow(at, 0.7 * size); if (age > 80) this.shed(e, at.x - way.x * 0.7, at.y, at.z - way.z * 0.7, dir, far / life * 1000, seconds); }, this.drop(s));
  }
  /** A ball that somebody else flies. `now`: where it is, which way it goes and how big it is, or null once it is over. */
  flies(e: Element, now: () => { at: End; dir: number; by: number } | null, size: number, speed: number, life: number) {
    const { s, show } = this.comet(e, size); let was: Spot | null = null;
    this.add(life, (_, age, seconds) => {
      const o = now(); s.mesh.visible = !!o; if (!o) return;
      const { at, dir, by } = o, way = { x: Math.sin(dir), y: 0, z: Math.cos(dir) };
      show(at, way, age, by); this.field.glow(at, 0.6 * size * by); if (was) this.land?.pass(e, was, at, 0.3 + 0.3 * size, 0.7); was = { x: at.x, z: at.z };
      if (age > 60) this.shed(e, at.x - way.x * 0.6, at.y, at.z - way.z * 0.6, dir, speed, seconds);
    }, this.drop(s));
  }
  /** A ball that grows in somebody's hand, leaves it after `charge` and flies to `to`. If it hits someone there, the same ball is pressed flat against them, and opens. */
  thrown(e: Element, hand: () => End, charge: number, to: () => End, life: number, size: number, hits: boolean) {
    const press = hits ? (is(e, 13, 14, 22) ? 190 : 130) : 0, { s, show } = this.comet(e, 1), from = { x: 0, y: 0, z: 0 }, end = { x: 0, y: 0, z: 0 }, way = new THREE.Vector3(1, 0, 0), wind = is(e, 13, 14, 22); let left = false, was: Spot | null = null;
    this.add(charge + life + press, (_, age, seconds) => {
      const big = 1.25 * size;
      if (age < charge) { const k = age / charge, p = hand(); Object.assign(from, p); show(p, way.copy(to() as THREE.Vector3).sub(p as THREE.Vector3).normalize(), 0, big * (0.12 + 0.88 * k * k) * (1 + 0.08 * Math.sin(age / 14)), 1, 0.12); this.field.glow(p, 0.7 * k * size); if (burns(e)) this.field.hold(p, seconds, 0.45 * k, 0.8, false); return; }
      if (!left) { left = true; Object.assign(from, hand()); }
      const fly = age - charge, q = Math.min(1, fly / life); Object.assign(end, to());
      way.set(end.x - from.x, end.y - from.y, end.z - from.z).normalize();
      const at = { x: from.x + (end.x - from.x) * q, y: from.y + (end.y - from.y) * q, z: from.z + (end.z - from.z) * q };
      if (was) this.land?.pass(e, was, at, 0.4 + 0.3 * size, 0.8); was = at;
      if (q < 1) { show(at, way, age, big, 1, Math.min(1, 0.12 + Math.hypot(at.x - from.x, at.z - from.z) / (1.5 * size))); this.field.glow(at, 0.7 * size); if (fly > 60) this.shed(e, at.x - way.x * 0.7, at.y, at.z - way.z * 0.7, Math.atan2(way.x, way.z), 11, seconds); return; }
      // It gives way in front, and what was behind runs into it.
      const t = (fly - life) / press, on = wind ? 1.5 * t : 0.2 * Math.min(1, t * 2), gone = t > 0.45 ? 1 - ((t - 0.45) / 0.55) ** 2 : 1;
      show({ x: at.x + way.x * on, y: at.y, z: at.z + way.z * on }, way, age, big * Math.max(0.01, gone), wind ? 1 : 1 + 0.75 * Math.min(1, t * 2.4), Math.max(0.03, 1 - t * 1.7) * Math.min(1, Math.hypot(end.x - from.x, end.z - from.z) / (1.5 * size)), wind ? 1 : 1 - 0.35 * Math.min(1, t * 3)); this.field.glow(at, 1.3 * size * gone);
    }, this.drop(s));
  }
  /** What a ball turns into where it hits: its own fire, thrown on in the way it flew and to all sides. `others`: whoever it reaches as well. */
  open(e: Element, where: () => End, dir: number | null, size: number, r: number, others: readonly Spot[], own = LOOK[e].size) {
    const at = where(), { x, y, z } = at, l = LOOK[e], on = dir === null ? { x: 0, z: 0 } : { x: Math.sin(dir), z: Math.cos(dir) }, to = dir ?? 0;
    this.field.flash(at, 1.7 * size, 0.42); if (!is(e, 10, 13, 14, 15, 22)) this.rolls(e, x, z, 0.1, r * 1.4, 200);
    if (is(e, 1, 8, 9)) { this.slivers.burst(x, y, z, to, 1.4 * size, few(e, 8 + l.slivers)); for (const o of others) this.leap(e, where, () => ({ x: o.x, y: 0.6, z: o.z }));
      // It earths itself around whoever it hit.
      for (const side of dir === null ? [-1, 1.4] : [-1, 0.15, 1.2]) { const a = to + side * (1.1 + 0.4 * Math.random()), far = r * (0.6 + 0.15 * Math.random()); this.arcTo(e, where, () => ({ x: x + on.x * 0.3 + Math.sin(a) * far, y: 0.05, z: z + on.z * 0.3 + Math.cos(a) * far }), 230, 0.9, 0.06, { own }); } return; }
    if (is(e, 2, 11)) { this.slivers.burst(x, y, z, to, 1.9 * size, few(e, 10 + l.slivers)); return; }
    if (is(e, 23)) { // It breaks on them, and the ice goes on growing where it broke.
      this.slivers.burst(x, y, z, to, 1.9 * size, few(e, 10 + l.slivers)); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, v = 3.4 * r; this.powder(e, x, y - 0.2, z, Math.sin(a) * v + on.x * 3, Math.cos(a) * v + on.z * 3, 0.3 * size * (0.7 + 0.6 * Math.random()), 480); }
      for (let i = 0; i < 5; i++) { const a = to + (i / 4 - 0.5) * (dir === null ? 5 : 3.4), f = r * (0.42 + 0.14 * (i % 2)); this.grow(e, x + on.x * 0.2 + Math.sin(a) * f, z + on.z * 0.2 + Math.cos(a) * f, (0.72 + 0.25 * (i % 2)) * size, 1500 * l.last, 25 + i * 14, a); } return; }
    // The blade flies on through them, and splits off to both sides.
    if (is(e, 13, 14, 22)) { if (dir === null) this.ring(e, x, z, 0.2, r, 340); else for (const side of [-1, 1]) this.slash(e, x, z, dir + side * 0.95, 0.5 * size, r * 0.95, 330); return; }
    if (is(e, 10, 15)) { this.ring(e, x, z, 0.25, r, 380); return; }
    if (is(e, 5, 19, 20, 21)) { this.halo(e, where, r * 0.95, 460); return; }
    if (is(e, ...LIFE)) { this.bloom(e, where, r * 0.42, 620); for (const o of others) this.strand(e, where, () => ({ x: o.x, y: 0.6, z: o.z }), { run: 90, stay: 180, go: 160, size: 0.7 }); return; }
    // The living fire goes on where the ball stops: at first as fast as the ball, then slower, and up.
    const puff = 56, last = 110; this.slivers.burst(x, y, z, to, 1.2 * size, few(e, l.slivers));
    this.add(last, (_, _age, seconds) => {
      // On whoever was hit, also while they are pushed back.
      const { x, y, z } = where(), n = puff * 1000 / last * size * l.amount * seconds;
      for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = Math.random() * 6.283, h = Math.random(), v = r * (1.1 + 2.6 * Math.random()); this.field.jet({ x: x + on.x * 0.2 + Math.sin(a) * 0.2, y: y + (h - 0.5) * 0.4, z: z + on.z * 0.2 + Math.cos(a) * 0.2 }, Math.sin(a) * v + on.x * 3, -0.4 + h * 2.6, Math.cos(a) * v + on.z * 3, 1.05 + 0.5 * Math.random(), 0.95); }
      for (const o of others) { const dx = o.x - x, dz = o.z - z; for (let k = Math.random() < 160 * seconds ? 1 : 0; k > 0; k--) { const v = 2.4 + Math.random(); this.field.jet({ x, y, z }, dx * v + Math.random() - 0.5, 0.8, dz * v + Math.random() - 0.5, 1.15, 0.9); } }
      this.field.glow(at, 1.2 * size);
    });
    for (let i = Math.round(5 * l.embers); i > 0; i--) this.spark(e, at);
    if (is(e, 0)) this.soot(e, x + on.x * 0.3, z + on.z * 0.3, 0.62 * size, 1700, 90);
  }
  /** Burnt ground, without flames of its own. */
  private soot(e: Element, x: number, z: number, r: number, life: number, wait: number) {
    const l = LOOK[e]; r *= l.pool; life *= l.last; const s = this.skin('pool', e, 1, { opacity: 0.4, colors: [l.ground, l.ground, l.ground, l.ground] }); s.box(-r, r, -r, r);
    this.add(wait + life, (_, age) => { const t = (age - wait) / life; s.mesh.visible = t > 0; if (t <= 0) return; this.flat(s, x, 0.045, z, 0, 0.6 + 0.4 * Math.min(1, t * 9)); s.set({ uR: r, uSolid: 0.4 * l.opacity * Math.min(1, t * 9) * (t > 0.6 ? (1 - t) / 0.4 : 1) }); }, this.drop(s));
  }
  /** A ring of light that faces you and opens around something, with rays that shoot out of it. */
  halo(e: Element, at: End | (() => End), r: number, life: number, rays = !is(e, 19)) {
    const l = LOOK[e], ring = this.skin('band', e, 22), sun = rays ? this.skin('band', e, 21, { kind: 5, opacity: 0.9 }) : null;
    ring.set({ uHalf: 4, uCount: Math.max(12, Math.round(r * 14 * l.grain)), uNear: 0.7 }); sun?.set({ uHalf: 4, uCount: Math.max(5, Math.round(7 * l.grain)), uNear: 0.65 });
    this.add(life, (q, age) => {
      const p = typeof at === 'function' ? at() : at, out = 1 - (1 - q) ** 3, R = Math.max(0.05, r * (0.12 + 0.88 * out)), left = 1 - q ** 2.5, w = Math.max(0.01, 0.42 * l.thick * Math.min(1, 0.5 + r * 0.4) * left);
      ring.box(-R * 1.2, R * 1.2, -R * 1.2, R * 1.2); ring.set({ uR: R, uWide: Math.min(w, R * 0.8), uTime: this.time(e, age) }); ring.lay(p, this.right.multiplyScalar(l.size), this.up.multiplyScalar(l.size));
      if (sun) { const S = R * 0.72, long = 0.55 * r * l.thick * (1 - q) ** 1.5 * Math.min(1, q * 9); sun.mesh.visible = long > 0.01; sun.box(-S - 0.2, S + 0.2, -S - 0.2, S + 0.2); sun.set({ uR: S, uWide: Math.max(0.01, Math.min(long, S * 0.42)), uTime: this.time(e, age) }); sun.lay(p, this.right.multiplyScalar(l.size), this.up.multiplyScalar(l.size)); }
      this.field.glow(p, 0.9 * (1 - q));
    }, () => { this.drop(ring)(); if (sun) this.drop(sun)(); });
  }
  ring(e: Element | null, x: number, z: number, from: number, to: number, life: number, colors?: readonly string[]) {
    this.rolls(e, x, z, from, to, life);
    if (e && is(e, 10, 15)) { this.puffs(e, x, z, Math.random() * 6, 4, from * 0.8, to, Math.round(4 + Math.max(from, to) * 2.2), 0.75 + 0.14 * Math.max(from, to), life * 1.4); return; }
    if (e && is(e, 13, 22, 40, 43, 46, 44, 45)) { const n = Math.round(Math.max(from, to) * (is(e, 13) ? 6 : 4) * Math.max(0.3, LOOK[e].left)), turn = Math.random() * 6; this.carried(e, n, life, is(e, 43, 46) ? 0.13 : 0.21, (i, age) => { const r = from + (to - from) * (1 - (1 - age / life) ** 2), a = turn + i / n * 6.283 + (i % 3) * 0.12 + 1.7 * (to > from ? 1 : -1) * (1 - (1 - age / life) ** 2), in1 = Math.max(0.15, r - 0.08 - (i % 4) * 0.09); return { x: x + Math.sin(a) * in1, z: z + Math.cos(a) * in1, dir: to > from ? a + 0.5 : a + 2 }; }); if (is(e, 13) && to < from) return; }
    if (e && is(e, 23)) { // Cold rolls out over the ground, and ice shoots up right behind its edge.
      const big = Math.max(from, to), n = Math.round(7 + big * 7), turn = Math.random() * 6; for (let i = 0; i < n; i++) { const a = turn + (i + 0.5 * Math.random()) / n * 6.283, edge = i % 3 > 0, v = edge ? 1 + 0.05 * Math.random() : 0.62 + 0.2 * Math.random(), last = life * (edge ? 1 : 1.3), go = (big - from) * v * 2000 / last; this.powder(e, x + Math.sin(a) * from, 0.1, z + Math.cos(a) * from, Math.sin(a) * go, Math.cos(a) * go, (0.15 + 0.06 * big) * (0.7 + 0.6 * Math.random()), last); }
      this.patch(e, x, z, big * 0.97, 1500, 0, life);
      for (const [part, size] of [[0.52, 0.62], [0.93, 0.8]] as const) { const R = big * part, m = Math.round(2 + R * 4 * LOOK[e].left), t0 = Math.random() * 6; if (R < 0.35) continue; for (let i = 0; i < m; i++) { const a = t0 + (i + 0.3 * Math.random()) / m * 6.283; this.grow(e, x + Math.sin(a) * R, z + Math.cos(a) * R, size * (0.75 + 0.1 * Math.min(3, big)) * (0.8 + 0.4 * Math.random()), 950 * LOOK[e].last, this.ringAt(e, from, to, life, R) + 20, a); } }
      return;
    }
    const l = e && LOOK[e], s = this.skin('band', e, 4, colors && { colors }), wide = (e ? (is(e, 14, 22) ? 0.4 : 0.5) : 0.3) * (l?.thick ?? 1) * Math.min(1.25, 0.6 + Math.max(from, to) * 0.22), out = to >= from;
    s.set({ uHalf: 4, uCount: Math.max(8, Math.round(Math.max(from, to) * 11 * (l?.grain ?? 1) / 4) * 4) });
    this.add(life, (q, age, seconds) => {
      const r = Math.max(0.05, from + (to - from) * (1 - (1 - q) ** 2)), w = Math.max(0.012, wide * (1 - q ** 3) * Math.min(1, 0.4 + q * 6)), room = r + w * 1.2;
      s.box(-room, room, -room, room); s.set({ uR: r, uWide: Math.min(w, r * 0.8), uTime: this.time(e, age) }); this.flat(s, x, 0.16, z, 0);
      if (!e || !out) return;
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.6; this.field.glow({ x: x + Math.sin(a) * r, y: 0.2, z: z + Math.cos(a) * r }, 0.4 * (1 - q)); }
      // Flames follow its edge all the way around.
      if (burns(e) && to > 0.9) this.field.strip(part => { const a = part * 6.283, on = Math.max(0.05, r - w * 0.6); return { x: x + Math.sin(a) * on, z: z + Math.cos(a) * on }; }, 6.283 * r, 0, 1, () => 0.9 * (1 - q), 0.1, q < 0.6 ? seconds : 0);
      if (q < 0.75 && to > 0.9) for (let k = 1; k > 0; k--) { const a = Math.random() * 6.283, ex = x + Math.sin(a) * (r - w * 0.4), ez = z + Math.cos(a) * (r - w * 0.4); this.shed(e, ex, 0.3, ez, a, 6, seconds); }
    }, this.drop(s));
  }
  /** A front of the element that rolls over the ground, wherever `now` says it is, until that says null. at: a place on it, from -1 to 1 along it and so many tiles behind. Shadow is drawn here, and so are the leaves that wind takes along. For all others this is only their light and what the land does. */
  surge(e: Element | null, now: () => { at: (u: number, behind?: number) => Spot; dir: number; speed: number; wide: number } | null, life: number, { tall = 1, deep = 1, much = 1 }: { tall?: number; deep?: number; much?: number } = {}) {
    let was: Spot | null = null, even = Math.random();
    if (e === 'wind') { // Leaves go along with it, each a little behind the front.
      const last: { x: number; z: number }[] = [], n = Math.round(14 * tall), first = now(), dir = first?.dir ?? 0;
      this.carried(e, n / LOOSE.wind * 0.45, life - 60, 0.17, (i, age) => { const f = now(); if (f) last[i] = f.at(Math.sin(i * 2.4) * 0.85, (0.1 + 0.8 * ((i * 0.618) % 1)) * Math.min(1, age / 150)); return { ...(last[i] ?? { x: 0, z: 0 }), dir }; });
    }
    this.add(life, (_, _age, seconds) => {
      const front = now(); if (!front) return; const { at, dir, speed, wide } = front, middle = at(0);
      if (was) this.land?.pass(e, was, middle, wide * 0.95, 0.9); was = middle;
      if (e) for (const u of [-0.6, 0, 0.6]) this.field.glow({ ...at(u, 0.3), y: 0.3 }, 0.5 * Math.min(1.3, tall));
      // Its foot runs along with the front. The tongues above are left behind and curl up, as smoke does behind something fast.
      if (e === 'shadow') for (let n = some(14 * wide * much * seconds); n > 0; n--) {
        even = (even + 0.618034) % 1; const u = even * 1.9 - 0.95, full = Math.sqrt(1 - u * u), back = Math.random() ** 1.6, p = at(u, 0.1 + back * 0.5 * deep * full), go = speed * (0.8 - 0.62 * back);
        this.field.jet({ x: p.x, y: 0.1 + 0.2 * tall * back * full, z: p.z }, Math.sin(dir) * go, 0.4 + 2.2 * back * tall, Math.cos(dir) * go, (0.92 - 0.3 * back) * Math.sqrt(tall), 0.55);
      }
    });
  }
  /** Something that stands on the ground, or on whoever `who` follows. It can move `go` tiles while it lasts. */
  mark(e: Element, x: number, y: number, z: number, size: number, life: number, wait = 0, who?: () => Spot, go?: Spot, lean?: number) {
    if (is(e, 23)) { this.grow(e, x, z, size, life * LOOK[e].last, wait, lean); return; }
    const l = LOOK[e]; if (!go) life *= l.last;
    const place = (on: number) => { const at = who?.() ?? { x: 0, z: 0 }; return { x: at.x + x + (go?.x ?? 0) * on, y, z: at.z + z + (go?.z ?? 0) * on }; };
    if (burns(e)) { // Real flames, a big one or a small one.
      this.add(wait + life, (_, age, seconds) => { const t = (age - wait) / life; if (t < 0) return; const up = Math.min(1, t * life / 70) * (t > 0.55 ? 1 - ((t - 0.55) / 0.45) ** 1.6 : 1), at = place(t), big = size * l.tall * up; this.field.hold({ ...at, y: y + 0.12 + 0.12 * big }, seconds, big * 1.05, 0.62, big > 0.3); if (size > 0.8) this.field.glow({ ...at, y: y + 0.3 }, 0.22 * big); if (y === 0) this.shed(e, at.x, 0.4, at.z, Math.random() * 6.283, 1.5, seconds * 0.12, 0.7); });
      return;
    }
    const s = this.skin('mark', e, 6), whole = is(e, 5, 9, 10, 12, 13, 18, 19, 20, 21, 22), ice = icy(e), strong = l.opacity; s.box(-0.95, 0.95, -0.3, 1.55); s.set({ uNear: 0.35 });
    if (ice && y === 0 && size > 0.6) this.puddle(e, x, z, 0.36 * size, life * 0.62, wait + life * 0.5);
    this.add(wait + life, (_, age, seconds) => {
      const t = (age - wait) / life, on = Math.max(0, t), thaw = ice ? clamp((on - 0.5) / 0.5) : 0, up = Math.min(1, on * life / 90) * (!ice && t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.5 : 1), pop = ice || is(e, 17) ? 1 + 0.25 * Math.max(0, 1 - Math.abs(on * life - 110) / 90) : 1, at = place(on), w = size * l.size * (whole ? Math.max(0.01, up) : 0.6 + 0.4 * up) * (1 + 0.55 * thaw);
      s.mesh.visible = t >= 0 && up > 0.01; if (t < 0) return;
      s.lay(at, this.right.multiplyScalar(w), this.up.multiplyScalar(size * l.size * l.tall * Math.max(0.01, up) * pop * (1 - 0.86 * thaw * thaw))); s.set({ uTime: this.time(e, age), uQ: on, uMelt: thaw, uSolid: strong * (thaw > 0.8 ? (1 - thaw) / 0.2 : 1) });
      if (size > 0.5 && l.light > 0.2) this.field.glow({ ...at, y: at.y + 0.3 }, 0.16 * size * up * (1 - thaw));
      if (y === 0 && is(e, 7)) this.shed(e, at.x, 0.2, at.z, Math.random() * 6.283, 0.8, seconds * 0.16, 0.8);
    }, this.drop(s));
  }
  /** What ice leaves behind: water that spreads, and dries up. */
  puddle(e: Element, x: number, z: number, r: number, life: number, wait = 0) {
    const l = LOOK[e], s = this.skin('pool', null, 1, { colors: [l.middle, l.middle, l.middle, l.middle] }); s.box(-r * 1.6, r * 1.6, -r * 1.6, r * 1.6);
    this.add(wait + life, (_, age) => { const t = (age - wait) / life; s.mesh.visible = t >= 0; if (t < 0) return; this.flat(s, x, 0.04, z, 0); s.set({ uR: r * (0.5 + 0.9 * (1 - (1 - t) ** 2)), uTime: 0, uSolid: 0.42 * Math.min(1, t * 5) * (t > 0.6 ? (1 - t) / 0.4 : 1) }); }, this.drop(s));
  }
  /** Leaves, feathers or flakes that sail along, turning as they go. */
  drift(e: Element, x: number, z: number, dir: number, far: number, count: number, life: number, spread = 0.5, size = 0.2, wait = 0) {
    count = few(e, count);
    const kinds = is(e, 13, 22) ? [is(e, 22) ? ['#4d9a52', '#8fc95a', '#cfe88a', '#f6fbd0'] : undefined, ['#c94f86', '#f58fbd', '#ffc4dc', '#fff0f6'], ['#d9812e', '#f5b942', '#ffe08a', '#fff7d0']] : [undefined];
    for (let i = 0; i < count; i++) {
      const colors = kinds[i % kinds.length], s = this.skin('bit', e, 21, colors ? { colors } : {}), off = (Math.random() * 2 - 1) * spread, fan = (Math.random() * 2 - 1) * spread * 0.5, go = far * (0.65 + 0.45 * Math.random()), beat = Math.random() * 6.283, own = size * (0.75 + 0.5 * Math.random()) * LOOK[e].size, late = wait + i / count * life * 0.35, high = 0.35 + Math.random() * 0.7, turn = is(e, 20) ? 1.6 : 7;
      s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.6 });
      this.add(late + life, (_, age) => {
        const t = (age - late) / life; s.mesh.visible = t >= 0; if (t < 0) return;
        const a = go * (1 - (1 - t) ** 1.7), side = off + fan * a + Math.sin(t * 7 + beat) * 0.18, big = own * Math.min(1, t * 9) * (t > 0.75 ? (1 - t) / 0.25 : 1), spin = beat + Math.sin(t * 5 + beat) * 0.7 + t * turn * (i % 2 ? 1 : -1), flip = 0.62 + 0.38 * Math.abs(Math.cos(t * turn + beat)), { right, up } = this, c = Math.cos(spin), n = Math.sin(spin);
        s.lay({ x: x + Math.sin(dir) * a + Math.cos(dir) * side, y: Math.max(0.12, high + Math.sin(t * 6 + beat) * 0.15 - (is(e, 20) ? t * high * 0.9 : 0)), z: z + Math.cos(dir) * a - Math.sin(dir) * side }, right.clone().multiplyScalar(c * big).addScaledVector(up, n * big), right.clone().multiplyScalar(-n * big * flip).addScaledVector(up, c * big * flip)); s.set({ uTime: this.time(e, age) });
      }, this.drop(s));
    }
  }
  /** What lies on the ground and shrinks away at the end. */
  patch(e: Element, x: number, z: number, r: number, life: number, wait = 0, spread = 160) {
    if (is(e, 1, 8, 12, 13, 14, 15, 22, ...LIFE)) return;
    const l = LOOK[e]; r *= l.pool; life *= l.last;
    const s = this.skin('pool', e, 1, { opacity: { fire: 0.55, lightning: 0.8, frost: 0.62, wind: 0, shadow: 0.9, radiance: 0.85, life: 0 }[e], colors: [l.ground, l.ground, l.rim, l.rim] }); s.box(-r, r, -r, r);
    this.add(wait + life, (_, age, seconds) => {
      const t = age - wait, thaw = icy(e) ? clamp((t / life - 0.5) / 0.5) : 0, left = thaw ? 1 : Math.min(1, (wait + life - age) / 420), on = (spread > 160 ? 1 - (1 - Math.min(1, Math.max(0, t) / spread)) ** 2 : Math.min(1, Math.max(0, t) / 160) ** 0.6) * left; s.mesh.visible = t >= 0; if (t < 0) return;
      this.flat(s, x, 0.045, z, 0, Math.max(0.01, e === 'fire' ? Math.min(1, t / 160) ** 0.6 * Math.min(1, left * 2) : on)); s.set({ uR: r, uTime: this.time(e, age), uMelt: thaw }); if (thaw) s.set({ uSolid: 0.85 * l.opacity * (1 - thaw) });
      if (burns(e)) this.field.onGround(() => this.field.ground(x, z, r * 0.85, seconds * (e === 'fire' ? 0.8 : 0.5), on * (e === 'fire' ? 0.75 : 0.5))); else this.field.glow({ x, y: 0.2, z }, 0.3 * on * (1 - thaw)); if (is(e, 7)) this.shed(e, x + (Math.random() - 0.5) * r, 0.2, z + (Math.random() - 0.5) * r, Math.random() * 6.283, 0.7, seconds * 0.35 * on);
    }, this.drop(s));
  }
  /** One strip of living fire that runs along the ground and goes on burning where it came through. The part that was lit first dies first.
   * `run`: how long it takes to get to the end, `burn`: how long each part burns. `who`: everyone who stands in it now. `straight`: also burns the ground black. */
  trail(e: Element, at: (part: number) => Spot, long: number, { run, burn, wide, wait = 0, straight = true, who }: { run: number; burn: number; wide: number; wait?: number; straight?: boolean; who?: (lit: (part: number) => number) => readonly Spot[] }) {
    const l = LOOK[e], from = at(0), to = at(1), dir = Math.atan2(to.x - from.x, to.z - from.z); burn *= l.last;
    const lit = (t: number, part: number) => { const a = t - part * run; return a < 0 ? 0 : Math.min(1, 0.35 + a / 160) * (a > burn * 0.55 ? Math.max(0, 1 - (a - burn * 0.55) / (burn * 0.45)) : 1); };
    if (straight) { // The ground itself glows under the fire. Nothing dark lies there: it would look like a shadow, and the fire as if it hung in the air.
      const lie = (s: Skin, r: number, t: number) => { const on = clamp(t / run), half = Math.max(0.001, long * on / 2), mid = at(on / 2); s.box(-half - r, half + r, -r, r); s.set({ uR: r, uQ: half }); this.flat(s, mid.x, 0.04, mid.z, dir); };
      const wideBed = (wide + 0.04) * Math.min(1.3, l.pool), bed = this.skin('pool', e, 2, { colors: [l.middle, l.middle, l.deep, l.deep] });
      this.add(wait + run + burn, (_, age) => {
        const t = age - wait, glows = t < run + 40 ? 1 : lit(t, 0);
        bed.mesh.visible = t > 0 && glows > 0.01; if (t <= 0) return;
        lie(bed, wideBed * (0.45 + 0.55 * glows), t); bed.set({ uSolid: l.opacity * Math.min(1, glows * 3) });
      }, this.drop(bed));
    }
    { // The grass in it. Most of it stands on the side that you look from.
      const { up } = this, near = new THREE.Vector3(-up.x, 0, -up.z).normalize(), n = Math.round(long * 24), blades: { x: number; z: number; part: number; tall: number; lean: number; edge: number; beat: number }[] = [];
      for (let i = 0; i < n; i++) {
        const part = (i + Math.random()) / n, p = at(part), q = at(Math.min(1, part + 0.01)), o = at(Math.max(0, part - 0.01)), a = Math.atan2(q.x - o.x, q.z - o.z), side = { x: Math.cos(a), z: -Math.sin(a) }, front = side.x * near.x + side.z * near.z >= 0 ? 1 : -1;
        const clump = 0.5 + 0.5 * Math.sin(part * long * 4.1 + Math.sin(part * long * 1.7) * 2), edge = i % 6 === 0 ? -1 + Math.random() * 0.3 : i % 4 === 0 ? Math.random() * 0.8 - 0.4 : 0.45 + Math.random() * 0.6;
        if (Math.random() > (edge > 0.4 ? 0.35 + 0.65 * clump : 0.45)) continue;
        const off = edge * front * (wide + 0.08), x = p.x + side.x * off, z = p.z + side.z * off;
        const b = { x, z, part, tall: (edge > 0.4 ? 0.18 + 0.2 * clump * Math.random() : 0.12) + 0.08 * Math.random(), lean: (Math.random() - 0.5) * 0.5, edge: Math.abs(edge), beat: Math.random() * 6 }; if (this.grows(x, z)) blades.push(b);
      }
      const last = run + burn + 700;
      this.add(wait + last, (_, age) => {
        const t = age - wait; if (t < 0) return;
        for (const b of blades) { const a = t - b.part * run; if (a < 0) continue; const black = a > (b.edge > 0.8 ? burn * 0.9 : b.edge > 0.45 ? burn * (0.25 + 0.1 * b.beat) : 160 + 60 * b.beat) ? 1 : 0, sink = clamp((last - t) / 600);
          this.grass.add({ x: b.x, z: b.z, tall: b.tall * Math.min(1, a / 90) * (black ? 0.72 : 1) * sink, lean: b.lean + 0.14 * Math.sin(age / 170 + b.beat) * lit(t, b.part), burnt: black }); }
      });
    }
    let was = 0;
    this.add(wait + run + burn, (_, age, seconds) => {
      const t = age - wait; if (t < 0) return;
      const front = clamp(t / run), now = (part: number) => lit(t, part);
      if (this.land) { // It blows everything aside as it runs, and the hot air over it keeps the plants beside it moving.
        if (front > was) this.land.pass(e, at(was), at(front), wide + 0.55, 0.9); was = front;
        const n = Math.ceil(long / 0.8); for (let i = 0; i < n; i++) { const part = (i + 0.5) / n, hot = now(part); if (hot > 0.1) this.land.stay(e, at(part), wide + 0.5, seconds, 0.5 * hot); }
      }
      this.field.strip(at, long, clamp((t - burn) / run), front, now, wide, seconds);
      if (front < 1) { const p = at(front); this.field.onGround(() => this.field.hold({ ...p, y: 0.12 }, seconds, 1.5 * wide + 0.3, 0.9)); this.shed(e, p.x, 0.3, p.z, dir, 4, seconds); }
      this.field.onGround(() => { for (const p of who?.(now) ?? []) for (const s of [-1, 1]) this.field.hold({ x: p.x + this.right.x * 0.26 * s, y: 0.06, z: p.z + this.right.z * 0.26 * s }, seconds, 0.5 * l.tall, 0.5, false); });
    });
  }
  /** A burst of the living fire itself, all around one place. */
  cloud(e: Element, x: number, z: number, r: number, life: number) {
    this.rolls(e, x, z, 0.1, r * 1.3, life * 0.6);
    this.field.flash({ x, y: 0.5, z }, 1.4 * r, life / 1000);
    this.add(life, (q, _, seconds) => { const n = 260 * r * LOOK[e].amount * (1 - q) ** 1.5 * seconds; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = Math.random() * 6.283, f = Math.sqrt(Math.random()) * r * (0.35 + 0.65 * q), v = 1.4 * (1 - q); this.field.jet({ x: x + Math.sin(a) * f, y: 0.2 + Math.random() * 0.7, z: z + Math.cos(a) * f }, Math.sin(a) * v, 0.6, Math.cos(a) * v, 1.15, 1); } });
  }
  /** Flames that close around somebody. */
  wrap(who: () => Spot, life: number) { this.field.wrap(who, life / 1000); }
  /** Ice all around someone. */
  block(e: Element, who: () => Spot, life: number): () => void {
    const b = aside(() => new Block(0.6)), thaw = 1000; let over = false; this.group.add(b.group); { const { x, z } = who(); this.puddle(e, x, z, 0.62, 1500, life + 250); }
    this.field.flash({ ...who(), y: 0.6 }, 1.2, 0.3);
    this.add(life + thaw, (_, age) => { const { x, z } = who(), up = Math.min(1, age / 150); b.group.visible = !over; b.set(x, z, (0.25 + 0.75 * up) * (1 + 0.1 * Math.sin(Math.min(1, age / 260) * 3.14)) * LOOK[e].size, clamp((age - life) / thaw)); }, () => { this.group.remove(b.group); b.dispose(); });
    return () => { over = true; };
  }
  /** From high up: a bolt, or a pillar of light. */
  strike(e: Element, x: number, z: number, life: number, size = 1, who: () => Spot = () => ({ x, z })) {
    this.rolls(e, x, z, 0.05, 0.6 + 0.6 * size, 180, 0.8);
    if (e === 'lightning') { this.field.flash({ x, y: 0.4, z }, 2.4, life / 1000 * 1.4); this.arcTo(e, () => ({ x: x - this.right.x * 0.8, y: 8, z: z - this.right.z * 0.8 }), () => ({ x, y: 0.05, z }), life, 1.7 * size, 0, { punch: 2.4, wild: 2.6 }); return; }
    const light = e === 'radiance', s = this.skin(light ? 'pillar' : 'bolt', e, 23), l = LOOK[e], tall = 8; s.set({ uR: tall, uWide: (light ? 0.6 : is(e, 8) ? 0.24 : 0.15) * l.thick * size, uNear: 0.6 });
    if (light) s.box(-1.6 * size * l.thick, 1.6 * size * l.thick, -0.5, tall); else s.box(0, tall, -1.4, 1.4);
    this.field.flash({ x, y: 0.4, z }, 2.4, life / 1000 * 1.4);
    this.add(life, (q, age) => { s.set({ uTime: this.time(e, age), uQ: q }); if (light) s.lay({ ...who(), y: 0.02 }, this.right, UP); else s.lay({ x, y: 0.02, z }, UP, this.right); }, this.drop(s));
  }
  /** Something round that falls from the sky with a tail, and is there after `life`. */
  fall(e: Element | null, x: number, z: number, size: number, life: number, wait = 0) {
    const shade = this.skin('pool', null, 2, { opacity: 0.3, colors: ['#1d1830', '#1d1830', '#1d1830', '#1d1830'] }); shade.box(-size, size, -size, size); shade.set({ uR: size });
    this.add(wait + life, (_, age) => { const t = (age - wait) / life; shade.mesh.visible = t >= 0; this.flat(shade, x, 0.04, z, 0, 0.25 + 0.75 * clamp(t)); }, this.drop(shade));
    const high = LOOK.moves.rainHigh, { right } = this, at = (t: number) => ({ x: x - right.x * (1 - t) * 1.6 * high, y: 0.25 + 6 * high * (1 - t ** 1.4), z: z - right.z * (1 - t) * 1.6 * high });
    if (!e) { const nut = aside(() => new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), new THREE.MeshBasicMaterial({ color: 0xb0714a }))); this.group.add(nut); this.add(wait + life, (_, age) => { nut.visible = age >= wait; nut.position.copy(at(clamp((age - wait) / life))); }, () => { this.group.remove(nut); nut.geometry.dispose(); nut.material.dispose(); }); return; }
    const { s, show } = this.comet(e, 1.35 * size, 0.85, LOOK[e].rain), way = { x: right.x * 1.6, y: -6, z: right.z * 1.6 };
    this.add(wait + life, (_, age, seconds) => { const t = clamp((age - wait) / life); s.mesh.visible = age >= wait; if (age < wait) return; const p = at(t); show(p, way, age - wait + 60); this.field.glow(p, 0.6); this.shed(e, p.x, p.y + 0.5, p.z, Math.random() * 6, 1, seconds); }, this.drop(s));
  }
  /** A breath out of a flower. */
  breath(e: Element | null, at: () => Spot & { y?: number }, way: number | (() => number), r: number, half: number, life: number) {
    const toward = () => (typeof way === 'number' ? way : way());
    let dir = toward();
    if (this.land) this.add(life * 0.8, (_, _age, seconds) => this.land?.cone(e, at(), toward(), r * 1.05, half * 1.1, seconds));
    if (e && is(e, 5, 19, 20, 21)) {
      const s = this.skin('beam', e, 19), l = LOOK[e]; s.box(0, r * 1.05, -r * Math.sin(Math.min(1.5, half)) - 0.2, r * Math.sin(Math.min(1.5, half)) + 0.2);
      this.add(life, (q, age, seconds) => { const { x, z, y = 0.6 } = at(), out = Math.min(1, q * 5) ** 0.7, gone = q > 0.8 ? (1 - q) / 0.2 : 1; s.set({ uR: Math.max(0.1, r * out), uHalf: Math.max(0.02, half * gone * Math.min(1.3, l.thick)), uTime: this.time(e, age) }); this.flat(s, x + Math.sin(dir) * 0.35, y, z + Math.cos(dir) * 0.35, dir); for (const f of [0.3, 0.6, 0.9]) this.field.glow({ x: x + Math.sin(dir) * r * f, y: 0.5, z: z + Math.cos(dir) * r * f }, 0.55 * gone); const f = Math.random() * r; this.shed(e, x + Math.sin(dir) * f, 0.5, z + Math.cos(dir) * f, dir, 5, seconds * 2); }, this.drop(s));
      return;
    }
    if (e && !burns(e)) { // One after another, in the element's own shape.
      let next = 0; const every = icy(e) ? 45 : 70, big = is(e, 6) ? 0.85 : icy(e) ? 0.45 : 0.6;
      this.add(life * 0.75, (_, age) => { for (; next <= age; next += every) { const { x, z } = at(), a = dir + (Math.random() * 2 - 1) * half * 0.9; this.ball(e, x + Math.sin(dir) * 0.35, z + Math.cos(dir) * 0.35, a, big * (0.75 + 0.5 * Math.random()), r * (0.75 + 0.35 * Math.random()), 380); } });
      return;
    }
    // A larger cone needs more and bigger flames, or it falls apart into single ones.
    const wide = clamp((r * half - 1.4) / 2.6), puff = 430 * (1 + 1.5 * wide);
    this.add(life, (q, _, seconds) => {
      if (q > 0.8) return;
      dir = toward();
      const { x, z, y = 0.6 } = at(), n = (e ? puff * LOOK[e].amount : 90) * seconds, speed = r * 3.7;
      for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = dir + (Math.random() + Math.random() - 1) * half * 1.15, v = speed * (0.55 + 0.5 * Math.random()); if (e) this.field.jet({ x: x + Math.sin(dir) * 0.4, y, z: z + Math.cos(dir) * 0.4 }, Math.sin(a) * v, -0.9, Math.cos(a) * v, 1.25 * (1 + 0.45 * wide) * (0.75 + 0.5 * Math.random()), 1.15); }
      if (e) { for (const f of [0.2, 0.5, 0.8]) this.field.glow({ x: x + Math.sin(dir) * r * f, y: 0.5, z: z + Math.cos(dir) * r * f }, 0.8); this.shed(e, x + Math.sin(dir), 0.6, z + Math.cos(dir), dir, speed * 1.6, seconds * 3); }
    });
    if (!e) this.slash('wind', at().x, at().z, dir, 0.6, r * 0.8, life * 0.5);
  }
  /** Seeds that circle someone. `turn` gives the angle of the first. */
  orbit(e: Element | null, at: () => Spot, r: number, count: number, size: number, life: number, turn: (age: number) => number) {
    if (this.land) for (let n = 0; n < count; n++) { let was: Spot | null = null; this.add(life, (_, age) => { const a = turn(age) + n / count * Math.PI * 2, { x, z } = at(), now = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r }; if (was) this.land?.pass(e, was, now, 0.5 * size, 0.5); was = now; }); }
    for (let n = 0; n < count; n++) {
      const { s, show } = this.comet(e ?? 'wind', (e ? 1.05 : 0.7) * size, 0.7, LOOK[e ?? 'wind'].seeds);
      this.add(life, (q, age, seconds) => { const a = turn(age) + n / count * Math.PI * 2, { x, z } = at(), out = Math.max(0.01, Math.min(1, age / 260) * (q > 0.93 ? (1 - q) / 0.07 : 1)), p = { x: x + Math.sin(a) * r * out, y: 0.6, z: z + Math.cos(a) * r * out }; show(p, { x: Math.cos(a), y: 0, z: -Math.sin(a) }, age); if (e) { this.field.glow(p, 0.5); this.shed(e, p.x, p.y, p.z, a + Math.PI / 2, 5, seconds * 0.6); } }, this.drop(s));
    }
  }
  /** Lightning that leaps through the air from one to the other, over the ground between them. */
  arcTo(e: Element, a: () => End, b: () => End, life: number, size = 1, bow = 0.2, { punch = 1.9, still = false, wild = 1, front = 0, own = LOOK[e].size, run = still ? 60 : 22 }: { punch?: number; /** How long it takes to get there. */ run?: number; still?: boolean; wild?: number; /** So far toward the camera, which changes nothing but what covers it. */ front?: number; own?: number } = {}) {
    if (this.land && !still && size >= 0.7) { const p = a(), q = b(); if (p.y < 1.6 && q.y > -1) this.land.pass(e, p, q, 0.45, 0.5); } // Plants under it jump.
    const l = LOOK[e], bold = is(e, 8), soft = is(e, 9), colors = this.tints ?? [l.deep, bold ? l.middle : l.bright, l.core];
    const bolts = (still ? [0] : [0, 1, 2]).map(() => { const dice = Array.from({ length: 146 }, () => Math.random()), o = aside(() => new Bolt(colors, dice, (bold ? 0.1 : 0.068) * l.thick * own * size, (bold ? 0.26 : soft ? 0.14 : 0.24) * l.rough * (0.7 + 0.3 * size) * wild, (bold ? 1.7 : soft ? 1.6 : 2.6) * l.grain / wild ** 0.7, soft)); this.toFront(o.mesh, front); this.group.add(o.mesh); return o; });
    const eye = new THREE.Vector3(0, 0, -1).applyQuaternion(this.facing);
    this.add(life, (q, age) => {
      const p = a(), t = b(), far = Math.hypot(t.x - p.x, t.z - p.z), head = Math.min(1, age / run + 0.1), beat = 42 / Math.max(0.3, l.speed), now = still ? 0 : Math.min(2, Math.floor(age / beat)),
        // It is there at once, thick and bright, and then only thins out.
        fat = (1 + (punch - 1) * (1 - clamp(age / 65))) * (1 - clamp((q - 0.3) / 0.7) ** 1.6), tail = still ? clamp((q - 0.4) / 0.6) : clamp((q - 0.6) / 0.4) ** 1.5;
      bolts.forEach((o, i) => { o.mesh.visible = false; if (i === now) o.show(p, t, bow * (0.6 + far * 0.55), tail, head, eye, Math.max(0.02, fat)); });
      // It lights up the ground it crosses.
      for (const f of [0.2, 0.5, 0.8]) if (f < head) this.field.glow({ x: p.x + (t.x - p.x) * f, y: 0.05, z: p.z + (t.z - p.z) * f }, 0.42 * (1 - q));
    }, () => { for (const o of bolts) { this.group.remove(o.mesh); o.dispose(); } });
  }
  private toFront(mesh: THREE.Mesh, front: number) { mesh.position.set(0, 0, front).applyQuaternion(this.facing); }
  /** Lightning from the middle of one body to the middle of the next, where it can be seen in front of both. ARC has its numbers. lands: once it is there. */
  leap(e: Element, a: () => End, b: () => End, { size = 1, wait = 0, front = 0, lands = () => {} }: { size?: number; wait?: number; front?: number; lands?: () => void } = {}) {
    const l = LOOK[e], { run, lasts } = ARC, eye = this.eye;
    const bolts = [0, 1, 2, 3].map(() => { const dice = Array.from({ length: 146 }, () => Math.random()), o = aside(() => new Bolt([l.deep, l.bright, l.core], dice, 0.068 * l.thick * l.jump * ARC.thick * size, ARC.jagged, ARC.corners, false, ARC.bright, true)); this.toFront(o.mesh, front); o.mesh.visible = false; this.group.add(o.mesh); return o; });
    let gone = false, there = false;
    this.add(wait + lasts, (_, all) => {
      const age = all - wait; if (age < 0) return;
      const p = a(), t = b(), far = Math.hypot(t.x - p.x, t.z - p.z), head = Math.min(1, age / run + 0.1), q = clamp(age / lasts), now = Math.floor(age / ARC.beat) % bolts.length;
      if (!gone) { gone = true; this.land?.pass(e, p, t, 0.45, 0.5); }
      // All of it stays until it has been seen, and then it goes the way it came.
      const fat = (1 + (ARC.punch - 1) * (1 - clamp(age / 70))) * (1 - 0.65 * clamp((q - 0.55) / 0.45)), tail = clamp((q - 0.65) / 0.35) ** 1.4;
      bolts.forEach((o, i) => { o.mesh.visible = false; if (i === now) o.show(p, t, ARC.bow * far, tail, head, eye, fat); });
      for (const f of [0.2, 0.5, 0.8]) if (f < head) this.field.glow({ x: p.x + (t.x - p.x) * f, y: 0.05, z: p.z + (t.z - p.z) * f }, 0.42 * (1 - q));
      if (!there && head === 1) { there = true; lands(); }
    }, () => { for (const o of bolts) { this.group.remove(o.mesh); o.dispose(); } });
  }
  /** One bolt through several bodies, as thick at the last as at the first. It runs from one to the next, all of it stays until it has reached the last, and it goes at once.
   * body: false for a spot in the air, where it runs out to a point. thick: 1 is as thick as LOOK.lightning says. gap: how long it takes to each next one. forks: how many small ones branch off between two. */
  chain(e: Element | null, from: () => End, to: readonly { at: () => End; front: number; body: boolean; lands: () => void }[], { thick, jagged, corners, gap, lasts, forks, colors }: { thick: number; jagged: number; corners: number; gap: number; lasts: number; forks: number; colors: readonly [string, string, string] }) {
    const { eye } = this, wide = 0.068 * LOOK.lightning.thick * thick, made: Bolt[] = [];
    const bolt = (size: number, front: number) => { const o = aside(() => new Bolt(colors, Array.from({ length: 146 }, Math.random), wide * size, jagged * (0.5 + 0.5 * size), corners * (size < 1 ? 1.6 : 1), false, ARC.bright, true)); o.even = true; this.toFront(o.mesh, front); o.mesh.visible = false; this.group.add(o.mesh); made.push(o); return o; };
    const parts = to.map((end, i) => ({ end, from: i ? to[i - 1]!.at : from, there: false, bolt: bolt(1, Math.max(end.front, i ? to[i - 1]!.front : 0)), forks: Array.from({ length: Math.round(forks) }, () => ({ bolt: bolt(0.5, end.front), on: 0, side: 0, far: 0 })) }));
    const life = gap * to.length + lasts; let beat = -1;
    this.add(life, (_, age) => {
      const now = Math.floor(age / ARC.beat), fat = clamp((life - age) / 90) ** 0.7, fresh = now !== beat; beat = now;
      parts.forEach((part, i) => {
        const head = clamp((age - i * gap) / gap + 0.15); if (age < i * gap) return;
        const a = part.from(), b = part.end.at(), far = Math.hypot(b.x - a.x, b.z - a.z), way = Math.atan2(b.x - a.x, b.z - a.z);
        if (fresh) part.bolt.roll();
        part.bolt.show(a, b, 0, 0, head, eye, Math.max(0.02, fat), [false, !part.end.body || head < 1]);
        for (const f of part.forks) {
          if (fresh) { f.bolt.roll(); f.on = 0.15 + 0.7 * Math.random(); f.side = (Math.random() < 0.5 ? -1 : 1) * (0.45 + 0.5 * Math.random()); f.far = Math.min(1.1, 0.35 + far * 0.3) * (0.6 + 0.6 * Math.random()); }
          const p = part.bolt.on(f.on);
          if (p) f.bolt.show(p, { x: p.x + Math.sin(way + f.side) * f.far, y: Math.max(0.08, p.y - 0.25 * f.far), z: p.z + Math.cos(way + f.side) * f.far }, 0, 0, 1, eye, Math.max(0.02, fat), [false, true]);
        }
        // The light on the ground is always that of the living fire.
        if (e === this.element) for (const f of [0.2, 0.5, 0.8]) if (f < head) this.field.glow({ x: a.x + (b.x - a.x) * f, y: 0.05, z: a.z + (b.z - a.z) * f }, 0.5 * fat);
        if (!part.there && head === 1) { part.there = true; this.land?.pass(e, a, b, 0.45, 0.5); part.end.lands(); }
      });
    }, () => { for (const o of made) { this.group.remove(o.mesh); o.dispose(); } });
  }
  /** What a body does with lightning that hits it: spikes of light shoot out of its middle to all sides, as you see it. */
  zap(e: Element, at: () => End, size = 1, front = 0) {
    const turn = Math.random() * 6.283, { right, up } = this, n = Math.max(0, Math.round(ZAP.spikes));
    this.field.flash(at(), 0.9 * size, 0.14);
    for (let i = 0; i < n; i++) {
      const a = turn + (i + 0.5 * Math.random()) / n * 6.283, far = ZAP.reach * size * (0.75 + 0.5 * Math.random()), way = right.clone().multiplyScalar(Math.cos(a) * far).addScaledVector(up, Math.sin(a) * far);
      this.arcTo(e, at, () => { const p = at(); return { x: p.x + way.x, y: p.y + way.y, z: p.z + way.z }; }, ZAP.lasts * (0.8 + 0.4 * Math.random()), 0.6, 0, { still: true, front });
    }
  }
  /** Where a bolt goes into the ground: cracks of light that run out from it, a hard fast ring, and burnt earth. */
  earth(e: Element, x: number, z: number, size: number) {
    this.rolls(e, x, z, 0.05, 2 * size, 110, 1.3); if (this.land) { let done = false; this.add(160, (_, age) => { if (done || age < 80) return; done = true; this.land?.ring(e, x, z, 0, 1.7 * size, 1.7 * size, 0.7); }); } // It twitches once more.
    const n = 6, turn = Math.random() * 6; this.field.flash({ x, y: 0.3, z }, 3.4 * size, 0.34); this.slivers.burst(x, 0.15, z, turn, 2.2 * size, few(e, 12 + LOOK[e].slivers));
    for (let i = 0; i < n; i++) { const a = turn + (i + 0.5 * Math.random()) / n * 6.283, far = size * (0.75 + 0.6 * Math.random()); this.arcTo(e, () => ({ x, y: 0.06, z }), () => ({ x: x + Math.sin(a) * far, y: 0.06, z: z + Math.cos(a) * far }), 330 + 130 * Math.random(), 0.75 * size, 0, { still: true }); }
    this.ring(null, x, z, 0.15, 1.25 * size, 190); this.soot(e, x, z, 0.72 * size, 1500, 30);
  }
  /** A small spark now and then on somebody who is shocked, and into the ground. */
  crackle(e: Element, who: () => Spot, life: number, size = 1) {
    for (let t = 0; t < life - 60; t += 520) {
      const a = Math.random() * 6.283, b = a + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random()), low = Math.random() < 0.4, r = 0.42 * size, h = 0.35 + Math.random() * 0.75;
      let done = false;
      // Long enough that a picture comes in between, or it would never begin.
      this.add(t + 60, (_, age) => { if (done || age < t + 1) return; done = true; this.arcTo(e, () => { const { x, z } = who(); return { x: x + Math.sin(a) * r, y: h, z: z + Math.cos(a) * r }; }, () => { const { x, z } = who(), far = low ? r * 1.9 : r * 1.15; return { x: x + Math.sin(b) * far, y: low ? 0.05 : 1.25 - h * 0.6, z: z + Math.cos(b) * far }; }, life > 100 ? 170 : 85, 0.5 * size, 0.12); });
    }
  }
  /** From one place to another: a bolt, or a gust that pulls. */
  arc(e: Element, ax: number, az: number, bx: number, bz: number, life: number) {
    if (is(e, ...LIFE)) { this.strand(e, () => ({ x: ax, y: 0.45, z: az }), () => ({ x: bx, y: 0.25, z: bz }), { run: life * 0.3, stay: life * 0.35, go: life * 0.35, size: 0.8, bow: 0.05 }); return; }
    if (e === 'lightning') { this.arcTo(e, () => ({ x: ax, y: 0.4, z: az }), () => ({ x: bx, y: 0.4, z: bz }), life, 1, 0.1); return; }
    const s = this.skin('bolt', e, 22), l = LOOK[e], far = Math.max(0.05, Math.hypot(bx - ax, bz - az)), dir = Math.atan2(bx - ax, bz - az); s.box(0, far, -1.1, 1.1); s.set({ uR: far, uWide: (e === 'wind' ? 0.14 : 0.11) * l.thick, uNear: 0.3 });
    this.add(life, (q, age) => { this.flat(s, ax, 0.6, az, dir); s.set({ uTime: this.time(e, age), uQ: q }); if (e !== 'wind') this.field.glow({ x: (ax + bx) / 2, y: 0.5, z: (az + bz) / 2 }, 0.5 * (1 - q)); }, this.drop(s));
  }
  private ribbon(e: Element) { const l = LOOK[e], o = aside(() => new Ribbon([l.deep, l.middle, l.core])); this.group.add(o.mesh); return { o, end: () => { this.group.remove(o.mesh); o.dispose(); } }; }
  private get eye() { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.facing); }
  /** Life that runs along a way, made of whatever its kind is made of. `at` says for each moment which part of the way shows. */
  private grown(e: Element, life: number, size: number, long: number, at: (age: number) => { path: (t: number) => THREE.Vector3; head: number; tail: number; /** How much bigger a piece is there. */ big?: (t: number) => number }, many = 1, strays = () => 1) {
    const g = growth(e)!, l = LOOK[e], wide = 0.085 * l.thick * l.size * size * g.beam;
    if (g.beam) {
      const o = aside(() => new Ribbon(g.colors ?? (g.held ? [l.deep, l.middle, l.bright] : [l.deep, l.middle, l.core]))); this.group.add(o.mesh);
      this.add(life, (_, age) => {
        const { path, head, tail } = at(age), time = age / 1000 * l.speed; o.show(path, tail, head, t => wide * (is(e, 42) ? 1 + 0.28 * Math.sin(t * 21 * l.grain - time * 24) : g.held ? 1.15 - 0.5 * t : 1), this.eye);
        for (const f of [0.2, 0.5, 0.8]) if (f < head && f > tail) { const p = path(f); this.field.glow({ x: p.x, y: 0.2, z: p.z }, 0.4 * size); }
      }, () => { this.group.remove(o.mesh); o.dispose(); });
    }
    const n = Math.max(3, Math.round(g.flow * long * l.grain * (0.6 + 0.4 * size) * many));
    for (let i = 0; i < n; i++) {
      const s = this.skin('bit', e, kindOf(e) === 47 ? 11.5 : 21), first = (i + 0.7 * Math.random()) / n, beat = Math.random() * 6.283, own = g.big * l.size * Math.sqrt(size) * (0.75 + 0.5 * Math.random()), fast = (0.75 + 0.5 * Math.random()) * l.speed * 1.5 / Math.max(1, long), stray = g.far * (0.4 + 0.6 * Math.random()) * l.rough, line = g.tail ? aside(() => new Ribbon([l.deep, l.middle, l.bright], 9, TAIL)) : null;
      s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.35 }); if (line) this.group.add(line.mesh);
      this.add(life, (_, age) => {
        const { path, head, tail, big: swell } = at(age), time = age / 1000, off = stray * strays(), t = g.held ? 0.06 + first * 0.9 : (first + time * fast) % 1, since = g.held ? clamp((head - t) * 5) : 1, { right, up } = this;
        const place = (v: number, when: number) => path(v).addScaledVector(right, Math.sin(when * 5 + beat) * off).addScaledVector(up, Math.cos(when * 4.1 + beat * 2) * off - (is(e, 42) ? 0.12 * Math.sin(v * 9 + beat) ** 2 : 0));
        s.mesh.visible = t < head && t > tail; if (line) line.mesh.visible = s.mesh.visible; if (!s.mesh.visible) return;
        const big = own * since * (g.held ? 1 + 0.25 * Math.sin(since * Math.PI) : Math.min(1, (head - t) * 9, (1 - t) * 9 + 0.3)) * (swell?.(t) ?? 1), p = place(t, time), spin = g.level ? 0.18 * Math.sin(time * 6 + beat) : g.held ? (i % 2 ? 0.75 : -0.75) + 0.14 * Math.sin(time * 5 + beat) : beat + time * 7 * (i % 2 ? 1 : -1), flip = g.level || g.held ? 1 : 0.5 + 0.5 * Math.abs(Math.cos(time * 6 + beat));
        if (g.held) { const q = path(Math.min(1, t + 0.02)).sub(path(Math.max(0, t - 0.02))), a = Math.atan2(q.dot(up), q.dot(right)) + spin; p.addScaledVector(right, Math.cos(a) * big).addScaledVector(up, Math.sin(a) * big); const c = Math.cos(a) * big, m = Math.sin(a) * big; s.lay(p, right.clone().multiplyScalar(c).addScaledVector(up, m), right.clone().multiplyScalar(-m).addScaledVector(up, c)); return; }
        const c = Math.cos(spin) * big, m = Math.sin(spin) * big; s.lay(p, right.clone().multiplyScalar(c).addScaledVector(up, m), right.clone().multiplyScalar(-m * flip).addScaledVector(up, c * flip));
        if (line) { line.show(v => place(t - fast * 0.16 * (1 - v), time - 0.16 * (1 - v)), 0, 1, v => own * 0.42 * v, this.eye); this.field.glow(p, 0.22); }
      }, () => { this.drop(s)(); if (line) { this.group.remove(line.mesh); line.dispose(); } });
    }
  }
  /** Small pieces that fly out to all sides, slow down in the air and sink. */
  private strew(e: Element, at: End, r: number, count: number, life: number) {
    count = few(e, count);
    const g = growth(e)!, l = LOOK[e];
    for (let i = 0; i < count; i++) {
      const s = this.skin('bit', e, 23), a = (i + 0.8 * Math.random()) / count * 6.283, far = r * (0.55 + 0.6 * Math.random()), high = 0.25 + 0.6 * Math.random(), own = g.big * l.size * (0.8 + 0.5 * Math.random()), beat = Math.random() * 6.283, last = life * (0.75 + 0.25 * Math.random()); s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.6 });
      this.add(last, (t, age) => { const go = 1 - (1 - t) ** 3, big = own * Math.min(1, age / 60) * (t > 0.7 ? (1 - t) / 0.3 : 1), spin = g.level ? 0 : beat + 9 * go * (i % 2 ? 1 : -1), c = Math.cos(spin) * big, m = Math.sin(spin) * big, { right, up } = this; s.lay({ x: at.x + Math.sin(a) * far * go, y: Math.max(0.1, at.y + high * go - (high + at.y - 0.1) * t * t * (is(e, 43, 46) ? 0 : 1)), z: at.z + Math.cos(a) * far * go }, right.clone().multiplyScalar(c).addScaledVector(up, m), right.clone().multiplyScalar(-m).addScaledVector(up, c)); }, this.drop(s));
    }
  }
  /** A smooth beam that grows from one to the other, stays while light flows along it, and lets go where it began. A thinner one twines around it. */
  strand(e: Element, a: () => End, b: () => End, { run = 130, stay = 400, go = 200, size = 1, bow = 0.12, many = 1 }: { run?: number; stay?: number; go?: number; size?: number; bow?: number; /** More of what flies along. */ many?: number } = {}) {
    if (kindOf(e) !== 47) this.leans(e, a, b, run + stay, age => clamp(age / run));
    const l = LOOK[e], turn = Math.random() * 6.283, wide = 0.085 * l.thick * l.size * size;
    if (growth(e)) {
      const stray = is(e, 41) ? 0.17 : is(e, 42) ? 0.05 : 0.1;
      this.grown(e, run + stay + go, size, Math.hypot(b().x - a().x, b().z - a().z), age => {
        const p = a(), q = b(), far = Math.hypot(q.x - p.x, q.z - p.z) || 0.01, side = { x: (q.z - p.z) / far, z: -(q.x - p.x) / far }, time = is(e, 41) ? 0 : age / 1000 * l.speed, waves = Math.max(1, Math.round(far * 0.62 * l.grain)), lob = bow + (is(e, 42) ? 0.1 : is(e, 41) ? -0.03 : 0.04);
        return { head: 1 - (1 - clamp(age / run)) ** 2, tail: clamp((age - run - stay) / go) ** 1.4, path: t => { const pin = Math.sin(Math.PI * clamp(t)) ** 0.6 * l.rough * stray * Math.min(1, far / 1.5), w = t * waves * 6.283 - time * 7 + turn; return new THREE.Vector3(p.x + (q.x - p.x) * t + side.x * Math.sin(w) * pin, Math.max(0.06, p.y + (q.y - p.y) * t + lob * far * 4 * t * (1 - t) + Math.cos(w) * pin * 0.8), p.z + (q.z - p.z) * t + side.z * Math.sin(w) * pin); } };
      }, many);
      if (kindOf(e) === 47) { this.moon(e, a, b, { run, stay, go, size }); return; }
      if (!is(e, 46)) return;
    }
    const thin = is(e, 46) ? 0.42 : 1;
    for (const twin of is(e, 46) ? [false] : [true, false]) {
      const { o, end } = this.ribbon(e);
      this.add(run + stay + go, (_, age) => {
        const p = a(), q = b(), far = Math.hypot(q.x - p.x, q.z - p.z) || 0.01, side = { x: (q.z - p.z) / far, z: -(q.x - p.x) / far }, time = age / 1000 * l.speed, head = 1 - (1 - clamp(age / run)) ** 2, tail = clamp((age - run - stay) / go) ** 1.4, amp = (twin ? -0.2 : 0.09 * thin) * l.rough * Math.min(1, far / 1.5) * Math.sqrt(size), waves = Math.max(1, Math.round(far * 0.62 * l.grain));
        o.show(t => { const pin = Math.sin(Math.PI * t) ** 0.6, w = t * waves * 6.283 - time * 9 + turn; return new THREE.Vector3(p.x + (q.x - p.x) * t + side.x * Math.sin(w) * amp * pin, Math.max(0.06, p.y + (q.y - p.y) * t + (bow * far * 4 * t * (1 - t)) + Math.cos(w) * amp * pin * 0.8), p.z + (q.z - p.z) * t + side.z * Math.sin(w) * amp * pin); },
          tail, head, t => { const beat = ((t - time * 1.9 + turn) % 1 + 1) % 1; return wide * thin * (twin ? 0.5 : 1 + 0.75 * Math.exp(-(((beat - 0.5) / 0.09) ** 2))); }, this.eye);
        if (!twin) for (const f of [0.2, 0.5, 0.8]) if (f < head && f > tail) this.field.glow({ x: p.x + (q.x - p.x) * f, y: 0.2, z: p.z + (q.z - p.z) * f }, 0.4 * size);
      }, end);
    }
  }
  /** Goes from one to the other for as long as `now` gives something. shown: how much of the way it covers. wave: where health runs along it, from 0 to 1. swell and lands: as in Shine. */
  stream(e: Element, a: () => End, b: () => End, now: () => { shown: number; wave: number | null; swell?: number; lands?: number } | null, own: Streams) {
    const l = LOOK[e], turn = Math.random() * 6.283; this.ends = () => !now(); this.leans(e, a, b, 1e9, () => now()?.shown ?? null);
    this.grown(e, 1e9, 1, Math.max(2, Math.hypot(b().x - a().x, b().z - a().z)), age => {
      const { shown, wave } = now() ?? { shown: 0, wave: null }, p = a(), q = b(), far = Math.hypot(q.x - p.x, q.z - p.z) || 0.01, side = { x: (q.z - p.z) / far, z: -(q.x - p.x) / far }, time = age / 1000 * l.speed;
      return { head: shown, tail: 0, big: t => 1 + (wave === null ? 0 : 0.9 * Math.exp(-(((t - wave) * 5) ** 2))) * own.big, path: t => { const pin = Math.sin(Math.PI * clamp(t)) ** 0.6 * 0.1 * l.rough * own.spread, w = t * far * 3 - time * 5 + turn; return new THREE.Vector3(p.x + (q.x - p.x) * t + side.x * Math.sin(w) * pin, p.y + (q.y - p.y) * t - own.high * Math.sin(Math.PI * clamp(t)) + Math.cos(w) * pin * 0.8, p.z + (q.z - p.z) * t + side.z * Math.sin(w) * pin); } };
    }, own.wisps / ((growth(e)?.flow ?? 1) * l.grain), () => own.spread);
    if (kindOf(e) === 47) this.shine(e, a, b, 1e9, 0.8, () => { const { shown, ...pulse } = now() ?? { shown: 0, wave: null }, there = clamp((shown - 0.8) / 0.2); return { tail: 0, head: shown, ...pulse, steady: own.steady ?? 0, open: there, left: there }; }, () => own.thick);
    this.ends = undefined;
  }
  /** Circles around somebody and rises, for as long as `now` gives how much of it shows. */
  circle(e: Element, who: () => Spot, now: () => number | null) {
    const l = LOOK[e], from = Math.random() * 6.283; this.ends = () => now() === null;
    this.grown(e, 1e9, 1, 3, age => {
      const { x, z } = who(), shown = now() ?? 0, spin = from + age / 1000 * l.speed;
      return { head: 1, tail: 0, big: () => shown, path: t => { const a = spin + t * 7; return new THREE.Vector3(x + Math.sin(a) * 0.4, 0.15 + 1.15 * t, z + Math.cos(a) * 0.4); } };
    }, 1.4);
    this.ends = undefined;
  }
  /** Wisps that rise from the ground around somebody and curl in to them, or with `out` fly from them to all sides and sink. Each finds its own way. big: 1 is the size of other wisps. */
  wisps(e: Element, who: () => Spot, r: number, count: number, life: number, { big = 1, curl = 1, out = false }: { big?: number; curl?: number; out?: boolean } = {}) {
    const g = growth(e), l = LOOK[e], from = Math.random() * 6.283;
    for (let i = 0; i < count; i++) {
      const s = this.skin('bit', e, 11.5), line = aside(() => new Ribbon([l.deep, l.middle, l.bright], 9, TAIL)), a0 = from + (i + 0.7 * Math.random()) / count * 6.283, far = r * (0.45 + 0.55 * Math.sqrt(Math.random())), late = Math.random() * life * 0.35, lasts = life * (0.65 + 0.3 * Math.random()), beat = Math.random() * 6.283, way = (Math.random() < 0.8 ? 1 : -1) * (1 + 0.8 * Math.random()) * curl, high = 0.5 + 0.7 * Math.random(), own = (g?.big ?? 0.12) * l.size * big * (0.8 + 0.6 * Math.random()), start = who();
      s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.35 }); this.group.add(line.mesh);
      const place = (t: number) => {
        const k = clamp(t), near = out ? 1 - (1 - k) ** 2.2 : 1 - k * k * (3 - 2 * k), here = who(), held = out ? 0 : k * k, R = 0.22 + (far - 0.22) * near + 0.1 * Math.sin(k * 9 + beat) * Math.sin(k * Math.PI), a = a0 + way * (out ? 0.6 * k : 1.7 * k * k);
        // It comes up where the ground was, and the nearer it gets the more it goes along with whoever it is for.
        return new THREE.Vector3(start.x + (here.x - start.x) * held + Math.sin(a) * R, out ? 0.7 + high * Math.sin(k * 2.6) - 0.6 * k * k : 0.1 + 0.65 * k + high * 0.6 * Math.sin(k * Math.PI) + 0.06 * Math.sin(k * 13 + beat), start.z + (here.z - start.z) * held + Math.cos(a) * R);
      };
      this.add(late + lasts, (_, age) => {
        const t = (age - late) / lasts, { right, up } = this; s.mesh.visible = line.mesh.visible = t >= 0; if (t < 0) return;
        const size = own * Math.min(1, t * 6, (1 - t) * 5) * (1 + 0.15 * Math.sin(age / 90 + beat)), p = place(t), w = 0.18 * Math.sin(age / 160 + beat), c = Math.cos(w) * size, n = Math.sin(w) * size;
        s.lay(p, right.clone().multiplyScalar(c).addScaledVector(up, n), right.clone().multiplyScalar(-n).addScaledVector(up, c));
        line.show(v => place(t - 0.17 * (1 - v)), 0, 1, v => size * 0.42 * v, this.eye); this.field.glow(p, 0.3 * big);
      }, () => { this.drop(s)(); this.group.remove(line.mesh); line.dispose(); });
    }
  }
  /** A beam that winds around somebody from the ground up. A loose one opens out at the top. */
  coil(e: Element, who: () => Spot, life: number, { r = 0.45, high = 1.05, loose = 0, turns = 2.4 }: { r?: number; high?: number; loose?: number; turns?: number } = {}) {
    const l = LOOK[e];
    if (growth(e)) {
      const from = Math.random() * 6.283, still = is(e, 41), wind = is(e, 42) ? 1.4 : turns;
      this.grown(e, life, 0.8, (still ? 5.7 : 3.6) * r * wind, age => {
        const { x, z } = who(), q = age / life, let1 = clamp((q - 0.72) / 0.28), spin = from + (still ? 0 : age / 1000 * l.speed * 2.2);
        return { head: 1 - (1 - clamp(age / 230)) ** 2, tail: loose ? clamp((q - 0.35) / 0.65) : let1, path: t => { const a = spin + t * wind * 6.283, R = r * (is(e, 46) ? 1 + let1 * 0.25 : 1 + loose * t + let1 * 0.6); return new THREE.Vector3(x + Math.sin(a) * R, 0.08 + high * t * l.tall, z + Math.cos(a) * R); } };
      });
      return;
    }
    const from = Math.random() * 6.283, { o, end } = this.ribbon(e);
    this.add(life, (q, age) => {
      const { x, z } = who(), head = 1 - (1 - clamp(age / 210)) ** 2, tail = loose ? clamp((q - 0.25) / 0.75) : clamp((q - 0.72) / 0.28), spin = from + age / 1000 * l.speed * (loose ? 3 : 1.2), burst = loose ? 0 : clamp((q - 0.72) / 0.28);
      o.show(t => { const a = spin + t * turns * 6.283, R = r * l.size * (1 + loose * t + burst * 0.7); return new THREE.Vector3(x + Math.sin(a) * R, 0.07 + high * t * l.tall, z + Math.cos(a) * R); }, tail, head, t => (loose ? 0.05 : 0.066) * l.thick * l.size * (1 - 0.35 * t) * (1 - burst * 0.5), this.eye);
      this.field.glow({ x, y: 0.4, z }, 0.55 * (1 - q));
    }, end);
  }
  /** A beam that snakes along the ground, `run` milliseconds from end to end. */
  snake(e: Element, x: number, z: number, dir: number, far: number, run: number, size: number) {
    this.passes(e, q => ({ x: x + Math.sin(dir) * far * q, z: z + Math.cos(dir) * far * q }), run, 0.8 * size, 0.9);
    const l = LOOK[e], turn = Math.random() < 0.5 ? -1 : 1, rest = 420;
    if (growth(e)) {
      const waves = Math.max(1, Math.round(far * 0.42 * l.grain)), amp = 0.25 * turn * size * l.rough;
      this.grown(e, run + rest + 200, 1.35 * size, far, age => ({ head: clamp(age / run), tail: clamp((age - run * 0.7) / (run * 0.3 + rest + 200)), path: t => { const s = Math.sin(t * waves * 6.283) * amp * Math.min(1, t * 6), d = t * far; return new THREE.Vector3(x + Math.sin(dir) * d + Math.cos(dir) * s, 0.2 + 0.08 * Math.cos(t * waves * 6.283), z + Math.cos(dir) * d - Math.sin(dir) * s); } }));
      return;
    }
    for (const twin of [true, false]) {
      const { o, end } = this.ribbon(e), amp = (twin ? -0.16 : 0.27) * turn * size * l.rough, waves = Math.max(1, Math.round(far * 0.42 * l.grain));
      this.add(run + rest, (_, age) => {
        const head = clamp(age / run), tail = clamp((age - run * 0.55) / (run * 0.45 + rest));
        o.show(t => { const s = Math.sin(t * waves * 6.283) * amp * Math.min(1, t * 6), d = t * far; return new THREE.Vector3(x + Math.sin(dir) * d + Math.cos(dir) * s, 0.12 + (twin ? 0.1 : 0.05) * (1 + Math.cos(t * waves * 6.283)), z + Math.cos(dir) * d - Math.sin(dir) * s); }, tail, head, () => (twin ? 0.055 : 0.11) * l.thick * l.size * size, this.eye);
        if (!twin) this.field.glow({ x: x + Math.sin(dir) * far * head, y: 0.3, z: z + Math.cos(dir) * far * head }, 0.7 * (1 - tail));
      }, end);
    }
  }
  /** A flower of light that opens: toward you, or `flat` on the ground. */
  bloom(e: Element, at: () => End, r: number, life: number, flat = false) {
    if (flat) { const { x, y, z } = at(); if (y > -1) this.rolls(e, x, z, 0.1, r * 1.5, 420, 0.8); }
    const l = LOOK[e], s = this.skin('mark', e, flat ? 3 : 22, { kind: flower(e) }), turn = Math.random() * 6.283; s.box(-1, 1, -1, 1);
    if (growth(e) && (!flat || r > 0.9)) this.strew(e, flat ? { ...at(), y: 0.4 } : at(), Math.max(0.7, r * 1.5), Math.round((flat ? 12 : 7) * Math.max(0.4, l.left)), 760);
    if (growth(e)) r *= 1.15; s.set({ uNear: flat ? 0 : 0.7 });
    this.add(life, (q, age) => {
      const p = at(), open = 1 - (1 - Math.min(1, age / 200)) ** 3, big = r * l.size * (0.15 + 0.85 * open) * (1 + 0.12 * q), a = (growth(e) ? 0.3 : turn) + 0.9 * open + q * 0.25; s.set({ uQ: q });
      if (flat) this.flat(s, p.x, 0.05, p.z, a, big); else { const c = Math.cos(a) * big, n = Math.sin(a) * big; s.lay(p, this.right.multiplyScalar(c).addScaledVector(this.up, n), this.right.multiplyScalar(-n).addScaledVector(this.up, c)); }
      this.field.glow(p, 0.9 * r * (1 - q));
    }, this.drop(s));
  }
  /** A few leaves of light that float up around somebody. */
  lift(e: Element, who: () => Spot, count: number, life: number) {
    count = few(e, count);
    for (let i = 0; i < count; i++) {
      const s = this.skin('bit', e, 21), a0 = i / count * 6.283 + Math.random(), late = i * 70, own = 0.15 * LOOK[e].size * (0.85 + 0.4 * Math.random()); s.box(-1.4, 1.4, -1.2, 1.2); s.set({ uNear: 0.6 });
      this.add(late + life, (_, age) => { const t = (age - late) / life; s.mesh.visible = t >= 0; if (t < 0) return; const { x, z } = who(), a = a0 + t * 2.4, R = 0.5 + 0.12 * Math.sin(t * 6), big = own * Math.min(1, t * 7) * (t > 0.7 ? (1 - t) / 0.3 : 1), w = growth(e)?.level ? 0.2 * Math.sin(t * 7) : a0 + Math.sin(t * 7 + a0) * 0.7, c = Math.cos(w) * big, n = Math.sin(w) * big; s.lay({ x: x + Math.sin(a) * R, y: 0.25 + 1.35 * t, z: z + Math.cos(a) * R }, this.right.multiplyScalar(c).addScaledVector(this.up, n), this.right.multiplyScalar(-n * 0.8).addScaledVector(this.up, c * 0.8)); }, this.drop(s));
    }
  }
  /** The shield is raised, takes a blow after `blow` milliseconds, and bursts outward from where it was struck. */
  shell(e: Element | null, who: () => Spot & { dir: number }, blow: number, size: number) {
    const own = LOOK.shield, l = LOOK[e ?? 'shield'], colors = e === 'shadow' ? [l.core, l.middle, l.deep, '#f0c8ff'] : [l.deep, l.middle, l.bright, l.core], hold = 85, last = 300;
    const s = aside(() => new Shell(own.kind, colors, { grain: own.grain, thick: own.thick, core: own.coreSize, solid: own.opacity })); this.group.add(s.mesh); let struck = false;
    this.add(blow + hold + last, (_, age) => {
      const p = who(), t = Math.min(1, age / 190), open = age < 190 ? 1 - (1 - t) ** 3 + 0.12 * Math.sin(t * Math.PI) : 1, front = { x: p.x + Math.sin(p.dir) * 0.9 * size, y: 0.6, z: p.z + Math.cos(p.dir) * 0.9 * size };
      s.show({ ...p, open, wave: age < blow ? -1 : (age - blow) / 1000 + 0.001, gone: clamp((age - blow - hold) / last), time: age / 1000 * own.speed }, size * own.size);
      this.field.glow(front, 0.4 * open * (age > blow ? 1 - (age - blow) / (hold + last) : 1));
      if (age >= blow && !struck) { struck = true; this.field.flash(front, 1.5 * size, 0.3); this.slivers.burst(front.x, 0.65, front.z, p.dir, 1.2, few(e, own.slivers)); this.rolls(e ?? 'shield', front.x, front.z, 0.2, 1.9 * size, 260, 0.9); }
    }, () => { this.group.remove(s.mesh); s.dispose(); });
  }
  private get anger() { const { ground, rim } = LOOK.shield; return [ground, rim, '#ff9a68', '#ffe28a']; }
  /** A spark that flies from the shield into whoever struck it. */
  fling(a: () => End, b: () => End, life: number) {
    const s = aside(() => new Sign('spark', this.anger)), c = this.anger, t0 = aside(() => new Ribbon([c[1]!, c[2]!, c[3]!], 23)); this.group.add(s.mesh, t0.mesh);
    const path = (t: number) => { const p = a(), q = b(); return new THREE.Vector3(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t + 1.7 * t * (1 - t), p.z + (q.z - p.z) * t); };
    this.add(life, (q, age) => { const on = q * q * (3 - 2 * q), big = 0.16 * (0.5 + 0.5 * Math.min(1, q * 4)); s.show(path(on), this.right.multiplyScalar(big), this.up.multiplyScalar(big), { turn: age / 60 }); t0.show(path, Math.max(0, on - 0.4), on, t => 0.07 * clamp((t - on + 0.4) / 0.4), this.eye); }, () => { this.group.remove(s.mesh, t0.mesh); s.dispose(); t0.dispose(); });
  }
  /** The mark of a grudge: a spark over the head of who holds it, and a ring that runs down at the feet of whoever it is for. */
  feud(head: () => End, feet: () => Spot, life: number) {
    const spark = aside(() => new Sign('spark', this.anger)), ring = aside(() => new Sign('ring', this.anger)), c = this.anger, line = aside(() => new Ribbon([c[0]!, c[1]!, c[2]!], 4)), out = 260; this.group.add(spark.mesh, ring.mesh, line.mesh);
    this.add(life + 220, (_, age) => {
      const over = clamp((age - life) / 220), p = head(), f = feet(), pop = age < 260 ? 1 + 0.55 * Math.sin(Math.min(1, age / 260) * Math.PI) : 1, beat = 1 + 0.07 * Math.sin(age / 130), big = 0.27 * Math.min(1, age / 90) * pop * beat * (1 + 0.5 * over) * (1 - over);
      spark.show({ x: p.x, y: p.y + 0.05 * Math.sin(age / 300), z: p.z }, this.right.multiplyScalar(Math.max(0.001, big)), this.up.multiplyScalar(Math.max(0.001, big)), { turn: 0.18 * Math.sin(age / 260) });
      // It runs over the ground to you, and closes around your feet.
      const go = clamp((age - 60) / out), gone = clamp((age - 60 - out * 0.8) / out), far = Math.hypot(f.x - p.x, f.z - p.z) || 1, reach = Math.max(0, 1 - 0.55 / far);
      line.show(t => new THREE.Vector3(p.x + (f.x - p.x) * t * reach, 0.06, p.z + (f.z - p.z) * t * reach), gone, go, () => 0.075, this.eye);
      const shut = clamp((age - 60 - out * 0.75) / 240), part = age < 60 + out + 240 ? shut : clamp(1 - (age - 300 - out) / (life - 300 - out)), size = 0.62 * (1 + 0.14 * Math.sin(Math.PI * clamp((age - out - 240) / 200)));
      ring.mesh.visible = part > 0.004; const { right } = this, down = new THREE.Vector3(-right.z, 0, right.x); ring.show({ x: f.x, y: 0.055, z: f.z }, right.multiplyScalar(size), down.multiplyScalar(size), { part });
    }, () => { this.group.remove(spark.mesh, ring.mesh, line.mesh); spark.dispose(); ring.dispose(); line.dispose(); });
  }
  /** Takes everything away and starts all over. */
  clear() { for (const l of this.live) l.end(); this.live = []; this.field.clear(); this.slivers.clear(); this.grass.clear(); }
  /** Without handing anything to the graphics card until `settle`, to get to a moment quickly. */
  hurry() { this.quick = true; }
  settle() { this.quick = false; }
  /** Hands the graphics card what is there now. */
  redraw() { this.field.settle(); this.slivers.settle(this.element); this.grass.settle(this.right); }
  frame(ms: number) {
    const seconds = ms / 1000;
    this.grass.clear();
    for (const l of [...this.live]) {
      l.age += ms;
      if (l.age >= l.life || l.ends?.()) { l.end(); this.live.splice(this.live.indexOf(l), 1); continue; }
      l.step(clamp(l.age / l.life), l.age, seconds);
    }
    if (ms > 0) { this.slivers.step(seconds); this.field.update(seconds); }
    if (!this.quick) this.redraw();
  }
}
