// The two waves of the Silver Wand (rules/features/cloud-staff.ts), each made of the real thing: strands of moonlight, living fire with long tongues, bolts that run over the ground,
// a meadow that springs up, a rolling gust, tongues of darkness, or sunbeams that fall through the clouds. None of it is a finished shape that is pushed along:
// what burns, grows or shines does so where it is, and the front runs through it. tiers.ts hears of the waves and keeps the wand itself.
import * as THREE from 'three';
import { clamp, mix } from '../../../rules/numbers';
import { wideAt } from '../../../rules/features/cloud-staff';
import { LIGHT_GOES } from '../../../rules/features/healing';
import type { TierNews } from '../../../rules/features/tier-news';
import { elementsOf } from '../../elements';
import type { Game } from '../../game';
import { Bolt } from '../../pack/bolt';
import type { Effects } from '../../pack/fx';
import { LOOK, type Element } from '../../pack/look';
import { tuned } from '../../tune';
import { custom, inkFill, inkLine, marks, SOLID } from '../ink';
import { aboveYou } from '../mountain/ground';
import { join, part, put } from '../shapes';
import { petal, soft, TONES, veined, type Tones } from '../soft';
import { tinted } from '../wind/burst';
import { airOf, type FlyingRow, type RibbonPoint } from '../wind/wind';
import { FACING } from './combat';
import { hush, isQuiet, share } from '../../others';

type News = Extract<TierNews, { t: 'wave' }>;
export const WAND = tuned('cloud_staff', 'Waves', { wide: 1, deep: 1, tall: 1, big: 1.45, strong: 1, fades: 260 }, { wide: ['Width', 0.3, 3], deep: ['Thickness', 0.2, 3], tall: ['Height', 0.2, 3], big: ['Second wave: how much taller and thicker', 0.5, 3], strong: ['Strength', 0, 1], fades: ['Time to fade, ms', 40, 1000] });
const MADE = tuned('cloud_staff', 'Waves of each element', { fire: 1, shadow: 1, bolts: 1, plants: 1, gusts: 1, beams: 1 }, { fire: ['Fire: length of its tongues', 0.2, 3], shadow: ['Shadow: thickness', 0.2, 3], bolts: ['Lightning: thickness', 0.3, 3], plants: ['Life: how many plants', 0.2, 3], gusts: ['Wind: thickness', 0.3, 3], beams: ['Radiance: how many sunbeams', 0.2, 3] });

/** One on its way. on: how far its front has come. sown: how far plants, beams or crystals have been set along its way. */
interface Wave { /** It isn't yours. */ quiet: boolean; news: News; e: Element | null; at: number; seed: number; on: number; sown: number; size: number; over: number; bolts?: { bolt: Bolt; u: number; runs: boolean; fat: number; /** Which way a small one springs. */ way: number }[]; rolled: number }

/** How far its sides hang back, in tiles for each tile of its half width. */
const HANGS = 0.34;
const eye = new THREE.Vector3(), v = new THREE.Vector3(), side = new THREE.Vector3();

const inks = (colors: readonly (number | string)[]) => colors.map(c => { const { r, g, b } = new THREE.Color(c); return new THREE.Vector3(r, g, b); });
const MOON = tinted([0xffffff, 0xb9cff0]), GLOAM = tinted([0x3a2070, 0x1f1138]), RIM = tinted([0xc07af0, 0x8a46d0]), DUSK = tinted([0xdbe8fa, 0x88a6da]);

// ---- Radiance: sunbeams that stand still while the gap in the clouds runs on.
const BEAMS = 70, BEAM_LASTS = 430;
/** aCard: from -1 to 1 across, and from 0 at its foot to 1. aHow: how much of its time is over, a number of its own, whether it is the light on the ground, and how strong. */
const BEAM_VERTEX = /* glsl */`in vec2 aCard; in vec4 aHow; out vec2 vCard; out vec4 vHow; void main() { vCard = aCard; vHow = aHow; gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); }`;
const BEAM = /* glsl */`in vec2 vCard; in vec4 vHow; uniform vec3 uColors[3];
void main() { float old = vHow.x, seed = vHow.y, open = min(1., old/.07)*(1. - smoothstep(.45, 1., old)), x = vCard.x, y = vCard.y;
  if (vHow.z > .5) { float r = length(vCard), d = open*(.72 + .2*mistNoise(vCard*2.2 + seed*30.)) - r, w = fwidth(r) + .002; if (d <= 0.) discard; o = vec4(screen(uColors[1]), smoothstep(0., w, d)*vHow.w*.6); return; }
  // It gets a little narrower toward the sky, and ends there in a few strands of different length.
  float wide = open*mix(.95, .62, y), side = wide - abs(x), w = fwidth(x) + .002, strand = mistNoise(vec2(x*3.2 + seed*40., seed*9.)), top = .5 + .5*strand - y; if (side <= 0. || top <= 0.) discard;
  float core = smoothstep(-w, w, wide*.5 - abs(x + .1)), air = smoothstep(0., .42, top); o = vec4(screen(mix(uColors[1], uColors[2], core)), smoothstep(0., w*1.5, side)*vHow.w*mix(.45, .86, core)*air*(.45 + .55*(1. - y))); }`;
interface Beam { x: number; z: number; at: number; wide: number; tall: number; seed: number; strong: number }

// ---- Life: a meadow that springs up where the wave is, and sinks again behind it.
const PLANTS = 150, PETALS: readonly Tones[] = [[0xcf6f9a, 0xf6b3cf, 0xffe6f0], [0xcfb258, 0xfbe9a0, 0xfffbe0]];
const blade = (long: number, wide: number, lean: number, turn: number) => soft(put(petal({ long, wide, thick: 0.03, bend: 0.9, cup: 0.18, rows: 5 }).rotateX(lean), [0, 0, 0], [0, turn, 0]), TONES.leaf, veined);
/** About one tile tall. The first is a clump of broad leaves, and the others are flowers between leaves. */
const plants = [
  join([0, 1, 2, 3, 4].map(i => blade(0.95 - 0.12 * (i % 2), 0.34, 0.42 + 0.13 * (i % 3), i * 1.257 + 0.3))),
  ...PETALS.map((tones, k) => join([
    part(new THREE.CylinderGeometry(0.03, 0.05, 0.8, 5), 0x4d9a4a, 0, 0.4), ...[0.5, 2.6, 4.7].map(turn => blade(0.62, 0.27, 0.7, turn)),
    ...Array.from({ length: 5 + k }, (_, i) => soft(put(petal({ long: 0.36, wide: 0.3, thick: 0.03, bend: -0.25, cup: 0.14, tip: 0.9, rows: 4 }).rotateX(0.95), [0, 0.82, 0], [0, i / (5 + k) * Math.PI * 2, 0]), tones)),
    part(new THREE.IcosahedronGeometry(0.1, 1), 0xf2b93a, 0, 0.88),
  ])),
];
interface Plant { kind: number; x: number; z: number; tall: number; turn: number; lean: number; at: number; lasts: number }
const place = new THREE.Matrix4(), spin = new THREE.Quaternion(), tip = new THREE.Quaternion(), axis = new THREE.Vector3(), size3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class WandWaves {
  readonly group = new THREE.Group();
  private all: Wave[] = []; private beams: Beam[] = []; private grown: Plant[] = [];
  private readonly light: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly meadow = plants.map(shape => [inkFill(marks(SOLID)), inkLine(marks(SOLID), true)].map(paint => { const m = new THREE.InstancedMesh(shape, paint, PLANTS); m.count = 0; m.visible = false; m.frustumCulled = false; this.group.add(m); return m; }));

  constructor(private readonly game: Game, private readonly calm: () => boolean) {
    const shape = new THREE.BufferGeometry(), index: number[] = [], list = (n: number) => new THREE.BufferAttribute(new Float32Array(BEAMS * 8 * n), n).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < BEAMS * 2; i++) index.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
    shape.setAttribute('position', list(3)); shape.setAttribute('aCard', list(2)); shape.setAttribute('aHow', list(4)); shape.setIndex(index);
    const l = LOOK.radiance; this.light = new THREE.Mesh(shape, custom(BEAM_VERTEX, BEAM, { uColors: { value: inks([l.middle, l.bright, l.core]) } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.light.frustumCulled = false; this.light.visible = false; this.light.renderOrder = 5; this.group.add(this.light);
  }
  first(): THREE.Object3D[] { return [new THREE.Mesh(this.light.geometry, this.light.material), ...this.meadow.flat().map(m => { const one = new THREE.InstancedMesh(m.geometry, m.material, 1); one.setMatrixAt(0, place.identity()); return one; })]; }
  clear() { for (const w of this.all) this.drop(w); this.all = []; this.beams = []; this.grown = []; }
  private drop(w: Wave) { for (const { bolt } of w.bolts ?? []) { this.group.remove(bolt.mesh); bolt.dispose(); } }

  /** Where a place on a wave is: u from -1 to 1 along its front, and so many tiles behind it. */
  private on({ news: { x, z, dir, nth, big }, on }: Wave, u: number, behind = 0, further = 0) {
    const wide = wideAt(nth, on) * big * WAND.wide * Math.min(1, 0.3 + on * 0.55), ahead = on + further - behind - HANGS * wide * u * u, across = u * wide, sin = Math.sin(dir), cos = Math.cos(dir);
    return { x: x + sin * ahead + cos * across, z: z + cos * ahead - sin * across, wide };
  }

  send(news: News, e: Element | null, now: number) {
    const w: Wave = { quiet: isQuiet(), news, e, at: now, seed: Math.random(), on: 0, sown: 0.5, size: news.nth ? WAND.big : 1, over: 0, rolled: 0 }, goes = this.goes(w), life = goes + 60; this.all.push(w);
    const front = () => (w.over > 0 ? null : { at: (u: number, behind?: number) => this.on(w, u, behind), dir: news.dir, speed: LIGHT_GOES.speed, wide: this.on(w, 0).wide });
    const kin: Element = e ?? 'radiance', draw = (fx: Effects) => fx.surge(e, front, life, { tall: w.size * WAND.tall, deep: w.size * WAND.deep, much: MADE.fire * WAND.strong });
    elementsOf(this.game).drawn.push({ element: kin, ms: life, draw });
    if (e === 'lightning') {
      const l = LOOK.lightning, many = news.nth ? 5 : 3;
      // One strong bolt in the middle and thinner ones beside it, and where each gets to the ground, a small one that springs off it.
      w.bolts = Array.from({ length: many * 2 }, (_, i) => { const run = i < many, u = ((i % many) / (many - 1) * 2 - 1) * 0.84, bolt = new Bolt([l.deep, l.bright, l.core], Array.from({ length: 146 }, Math.random), 0.062, run ? 0.3 : 0.16, run ? 1.9 : 3.4, false, 0.5, true); bolt.even = true; bolt.mesh.visible = false; this.group.add(bolt.mesh); return { bolt, u, runs: run, fat: run ? (Math.abs(u) < 0.1 ? 1.35 : 0.72) : 0.6, way: 0 }; });
    }
  }
  private goes({ news: { far } }: Wave) { return far / LIGHT_GOES.speed * 1000; }

  frame(now: number) {
    if (!this.all.length && !this.beams.length && !this.grown.length && !this.light.visible && !this.meadow.some(([m]) => m!.visible)) return;
    eye.set(0, 0, -1).applyQuaternion(FACING);
    this.all = this.all.filter(w => { const done = now > w.at + this.goes(w) + WAND.fades; if (done) this.drop(w); return !done; });
    for (const w of this.all) {
      hush(w.quiet);
      const goes = this.goes(w), ms = now - w.at, over = w.over = clamp((ms - goes) / WAND.fades); w.on = Math.max(0.05, w.news.far * clamp(ms / goes)) + 0.35 * over * (2 - over);
      if (w.bolts) this.cracks(w, w.bolts, now);
      if (w.e === 'wind') this.rolls(w); else if (w.e === 'fire') this.burns(w, now); else if (w.e === 'shadow') this.creeps(w); else if (!w.e) this.weaves(w);
      if (w.e === 'life') this.sow(w, now); else if (w.e === 'radiance') this.shine(w, now); else if (w.e === 'frost') this.freeze(w);
    }
    hush(false); this.show(now); this.grow(now);
  }

  /** Lightning runs over the ground, looks another way every few pictures, and lets go behind. */
  private cracks(w: Wave, bolts: NonNullable<Wave['bolts']>, now: number) {
    const fresh = now - w.rolled > (this.calm() ? 400 : 52); if (fresh) w.rolled = now;
    const { x, z, dir } = w.news, long = 2.5 * w.size;
    for (const b of bolts) {
      const { bolt, u, runs, fat } = b; if (fresh) { bolt.roll(); b.way = dir + (Math.random() - 0.5) * 2.4; }
      const p = this.on(w, u), thick = fat * MADE.bolts * WAND.deep * (0.7 + 0.35 * w.size) * (1 - w.over) * WAND.strong; bolt.mesh.visible = thick > 0.03; if (!bolt.mesh.visible) continue;
      if (!runs) { const far = 0.55 * w.size; bolt.show({ x: p.x, y: 0.1, z: p.z }, { x: p.x + Math.sin(b.way) * far, y: 0.1 + 0.5 * far * WAND.tall, z: p.z + Math.cos(b.way) * far }, 0.05, 0, 1, eye, thick, [false, true]); continue; }
      const from = { x: x + Math.sin(dir) * 0.45, y: 0.55, z: z + Math.cos(dir) * 0.45 }, far = Math.hypot(p.x - from.x, p.z - from.z), tail = clamp(1 - long * (1 - 0.35 * Math.abs(u)) / Math.max(0.01, far)) + w.over * 0.4;
      bolt.show(from, { x: p.x, y: 0.1, z: p.z }, 0.04, Math.min(0.9, tail), 1, eye, thick, [true, false]);
    }
  }

  /** The same living fire as on the slash of the Silver Sword (pack/flying-slash.ts): its foot runs over the ground, and its flames lie back and up in the wind of their own way. */
  private burns(w: Wave, now: number) {
    const rows: FlyingRow[] = [], n = 110, high = WAND.tall * w.size, begins = Math.min(1, w.on / 0.8); let gone = 0;
    for (let i = 0; i <= n; i++) {
      // Its back ends in long tongues, which waver as they stream away.
      const u = i / n * 2 - 1, full = Math.sqrt(Math.max(0, 1 - u * u)), tongue = Math.abs(Math.sin(u * (2.2 + 1.5 * w.size) + w.seed * 9 + 0.35 * Math.sin(w.on * 2.1 + u * 5))) ** 1.7, lick = 0.35 + 1.15 * tongue, a = this.on(w, u, 0.12 * Math.sin(u * 11 + w.on * 3) * full), b = this.on(w, u, (0.15 + 0.75 * full * lick) * w.size * WAND.deep * MADE.fire * (0.4 + 0.6 * begins)), edge = new THREE.Vector3(a.x, aboveYou(a.x, a.z) + 0.14 + 0.1 * full * high, a.z), inner = new THREE.Vector3(b.x, aboveYou(b.x, b.z) + 0.2 + 0.6 * full * high * lick * begins, b.z);
      if (rows.length) gone += edge.distanceTo(rows.at(-1)!.edge); rows.push({ edge, inner, gone });
    }
    airOf(this.game).slashes?.show(w, 'fire', rows, w.on, w.over, w.news.dir, now);
  }

  /** Shadow: it creeps over the ground in long arms, each feeling its own way ahead, dark all through and violet only where the light still catches its edge. */
  private creeps(w: Wave) {
    const air = airOf(this.game), many = w.news.nth ? 6 : 4;
    for (let k = 0; k < many; k++) {
      const own = (k * 0.618 + w.seed) % 1, side0 = ((k + 0.5) / many * 2 - 1) * 0.86, head = w.on - 0.55 * ((own * 3.7) % 1) * w.size * Math.min(1, w.on), long = Math.min(head, (1.7 + 0.9 * own) * w.size), n = 40, rim: RibbonPoint[] = [], dark: RibbonPoint[] = [];
      for (let i = 0; i <= n; i++) {
        const q = i / n, s = head - (1 - q) * long; if (s < 0.05) continue;
        const u = side0 * (0.6 + 0.4 * q) + 0.15 * Math.sin(s * 3.6 / w.size + k * 0.55 + w.seed * 6), { x, z } = this.on(w, u, w.on - s), wide = (0.13 + 0.08 * own) * w.size * WAND.deep * MADE.shadow * Math.sin(Math.PI * q ** 1.5) ** 0.75 * (1 - 0.8 * w.over), y = aboveYou(x, z) + 0.1 + 0.3 * WAND.tall * w.size * Math.sin(Math.PI * q) * (0.4 + 0.6 * own), age = 0.02 + 0.2 * (1 - q) + 0.5 * w.over;
        rim.push({ p: new THREE.Vector3(x, y, z), gone: s + k * 5, age, wide: wide + 0.035 * w.size * Math.min(1, 6 * Math.min(q, 1 - q)) * (1 - w.over), nearer: 0.3 }); dark.push({ p: new THREE.Vector3(x, y, z), gone: s + k * 5, age, wide: wide * 0.92, nearer: 0.36 });
      }
      if (rim.length > 3) { air.ribbon(rim, WAND.strong, w.seed + k * 0.31, RIM); air.ribbon(dark, WAND.strong, w.seed + k * 0.31, GLOAM); }
    }
  }

  /** Silver without an element: moonlight like a sheaf of silk. Its strands lie close, slide past each other and draw out long and thin behind. */
  private weaves(w: Wave) {
    const air = airOf(this.game), many = w.news.nth ? 11 : 7;
    for (let k = 0; k < many; k++) {
      const own = (k * 0.618 + w.seed) % 1, side0 = ((k + 0.5) / many * 2 - 1) * 0.93, long = Math.min(w.on, (1.25 + 0.9 * own) * w.size), head = w.on - 0.3 * own * w.size, n = 34, points: RibbonPoint[] = [];
      for (let i = 0; i <= n; i++) {
        const q = i / n, s = head - (1 - q) * long; if (s < 0.05) continue;
        const u = side0 * (0.72 + 0.28 * q) + 0.13 * Math.sin(s * 2.1 + k * 2.4), { x, z } = this.on(w, u, w.on - s), swell = Math.sin(Math.PI * Math.min(1, q * 0.62 + 0.3));
        points.push({ p: new THREE.Vector3(x, aboveYou(x, z) + 0.12 + (0.16 + 0.34 * swell * (0.5 + 0.5 * own)) * w.size * WAND.tall * (1 - side0 * side0 * 0.6) * (1 - 0.6 * w.over), z), gone: s * 1.2 + k * 5, age: 0.02 + 0.42 * (1 - q) + 0.5 * w.over, wide: (0.16 + 0.06 * ((own * 5.3) % 1)) * w.size * WAND.deep * (0.12 + 0.88 * q ** 0.8) * Math.min(1, 0.08 + (1 - q) * 4), nearer: 0.3 });
      }
      if (points.length > 3) air.ribbon(points, 0.95 * WAND.strong, w.seed + k * 0.31, k % 3 === 1 ? DUSK : MOON, true);
    }
  }

  /** A gust: streams of air side by side, each of which turns over itself once on its way. The way of each lies still, and the gust runs along it. */
  private rolls(w: Wave) {
    const air = airOf(this.game), l = LOOK.wind, tint = tinted([0xffffff, parseInt(l.deep.slice(1), 16)]), many = w.news.nth ? 6 : 4, { news: { far } } = w;
    for (let k = 0; k < many; k++) {
      const own = (k * 0.618 + w.seed) % 1, u = ((k + 0.5) / many * 2 - 1) * 0.92, lags = 0.7 * own * w.size, head = w.on - lags, long = (2.3 + 1.1 * own) * (0.75 + 0.3 * w.size), n = 60, points: RibbonPoint[] = [], r = (0.26 + 0.12 * own) * w.size * WAND.tall, turns = far * (0.3 + 0.38 * ((own * 7.3) % 1)), base = 0.22 + 0.34 * own * w.size; if (head < 0.15) continue;
      for (let i = 0; i <= n; i++) {
        const s = head - (1 - i / n) * long; if (s < 0.1) continue;
        // Around `turns` it goes over in a loop, which is 1.5 tiles of its way.
        const q = clamp((s - turns + 0.75) / 1.5), a = 6.283 * q * q * (3 - 2 * q), ahead = s - 0.5 * 1.5 * (q - 0.5) * Math.sin(Math.PI * q) + r * Math.sin(a), high = base + r * (1 - Math.cos(a)) + 0.07 * Math.sin(s * 2.4 + k * 2);
        const { x, z } = this.on(w, u + 0.05 * Math.sin(s * 1.6 + k), w.on - ahead);
        points.push({ p: new THREE.Vector3(x, aboveYou(x, z) + high, z), gone: s * 1.4 + k * 5, age: 0.05 + 0.4 * (1 - i / n) + 0.5 * w.over, wide: (0.1 + 0.07 * (k % 2)) * w.size * MADE.gusts * WAND.deep * (0.25 + 0.75 * (i / n) ** 0.7) * Math.min(1, 0.1 + (1 - i / n) * 6), nearer: 0.3 });
      }
      if (points.length > 3) air.ribbon(points, 0.95 * WAND.strong, w.seed + k * 0.37, tint);
    }
  }

  private sow(w: Wave, now: number) {
    if (w.over > 0) return;
    for (const step = 0.34; w.sown + step < w.on + 0.25; w.sown += step) {
      const { wide } = this.on(w, 0), many = Math.max(2, Math.round(wide * 2.1 * MADE.plants));
      for (let i = 0; i < many; i++) {
        const u = ((i + 0.15 + 0.7 * Math.random()) / many * 2 - 1) * 0.95, { x, z } = this.on(w, u, w.on - w.sown + (Math.random() - 0.5) * step), flower = Math.random() < 0.3;
        this.grown.push({ kind: flower ? 1 + Number(Math.random() < 0.45) : 0, x, z, tall: (0.46 + 0.2 * Math.random()) * w.size * WAND.tall * (1 - 0.35 * u * u), turn: Math.random() * 6.283, lean: w.news.dir, at: now + Math.random() * 25, lasts: 330 + 170 * Math.random() + (flower ? 140 : 0) });
      }
    }
    if (this.grown.length > PLANTS * 2) this.grown.splice(0, this.grown.length - PLANTS * 2);
  }
  private grow(now: number) {
    this.grown = this.grown.filter(p => now < p.at + p.lasts); const n = plants.map(() => 0);
    for (const p of this.grown) {
      const age = now - p.at, k = n[p.kind]!; if (age < 0 || k >= PLANTS) continue; n[p.kind]!++;
      // It shoots up over its height, bows the way the wave went, swings back and sinks.
      const up = clamp(age / 95), over = up < 1 ? 1.18 * (1 - (1 - up) ** 2) : 1 + 0.18 * Math.exp(-(age - 95) / 60), gone = clamp((age - p.lasts + 190) / 190), high = Math.max(0.01, over * (1 - gone * gone)) * p.tall, wide = Math.max(0.01, Math.min(1, 0.3 + up) * (1 - gone ** 3)) * p.tall, lean = 0.62 * Math.exp(-age / 130) * Math.cos(age / 75) + 0.1;
      axis.set(Math.cos(p.lean), 0, -Math.sin(p.lean)); tip.setFromAxisAngle(axis, lean).multiply(spin.setFromAxisAngle(UP, p.turn));
      place.compose(v.set(p.x, aboveYou(p.x, p.z), p.z), tip, size3.set(wide, high, wide)); for (const m of this.meadow[p.kind]!) m.setMatrixAt(k, place);
    }
    this.meadow.forEach((both, kind) => { for (const m of both) { m.count = n[kind]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } });
  }

  private shine(w: Wave, now: number) {
    if (w.over > 0) return;
    for (const step = 0.92; w.sown < w.on; w.sown += step) {
      const { wide } = this.on(w, 0), many = Math.max(1, Math.round((wide * 0.8 + 0.4) * MADE.beams));
      for (let i = 0; i < many; i++) { const u = ((i + 0.25 + 0.5 * Math.random()) / many * 2 - 1) * 0.86, { x, z } = this.on(w, u, w.on - w.sown - 0.35); this.beams.push({ x, z, at: now + Math.random() * 30, wide: (0.2 + 0.16 * Math.random()) * (0.6 + 0.4 * w.size) * WAND.deep, tall: (1.7 + 0.9 * Math.random()) * (0.55 + 0.45 * w.size) * WAND.tall, seed: Math.random(), strong: WAND.strong * share() }); }
    }
  }
  private show(now: number) {
    this.beams = this.beams.filter(b => now < b.at + BEAM_LASTS).slice(-BEAMS); this.light.visible = this.beams.length > 0; if (!this.beams.length) return;
    const [at, card, how] = ['position', 'aCard', 'aHow'].map(name => this.light.geometry.getAttribute(name) as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute]; let n = 0;
    // All of them fall from the same side, as light does.
    const falls = new THREE.Vector3(-0.42, 1, -0.05); side.crossVectors(falls, eye).normalize();
    for (const flat of [true, false]) for (const b of this.beams) {
      const old = clamp((now - b.at) / BEAM_LASTS), y = aboveYou(b.x, b.z) + 0.05;
      for (const up of [0, 1]) for (const s of [-1, 1]) {
        if (flat) at.setXYZ(n, b.x + s * b.wide * 1.45, y, b.z + (up * 2 - 1) * b.wide * 1.45); else at.setXYZ(n, b.x + falls.x * b.tall * up + side.x * b.wide * s, y + b.tall * up + side.y * b.wide * s, b.z + falls.z * b.tall * up + side.z * b.wide * s);
        card.setXY(n, s, flat ? up * 2 - 1 : up); how.setXYZW(n++, old, b.seed, Number(flat), b.strong);
      }
    }
    for (const list of [at, card, how]) list.needsUpdate = true; this.light.geometry.setDrawRange(0, n / 4 * 6);
  }
  /** Only for trying, since no wand has ice yet: crystals that grow where the front is. */
  private freeze(w: Wave) {
    for (const step = 0.6; w.over === 0 && w.sown < w.on; w.sown += step) { const { wide } = this.on(w, 0), many = Math.max(1, Math.round(wide * 1.3)); for (let i = 0; i < many; i++) { const { x, z } = this.on(w, ((i + 0.5) / many * 2 - 1) * mix(0.8, 0.95, Math.random()), w.on - w.sown); elementsOf(this.game).drawn.push({ element: 'frost', ms: 700, draw: fx => fx.mark('frost', x, 0, z, 0.7 * w.size, 420, 0, undefined, undefined, w.news.dir) }); } }
  }
}
