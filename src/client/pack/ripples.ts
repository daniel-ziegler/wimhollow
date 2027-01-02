// What the effects do to the land they pass: grass and flowers bend, bushes and trees shake and lose leaves, stone gives sparks or dust. Each element does it in its own way.
// It uses what a swing uses (view/features/stir.ts), and like there nothing is sent or saved. `Effects` in fx.ts calls it. How strong it all is: `LOOK.moves.world`.
import * as THREE from 'three';
import type { Scenery } from '../../rules/map';
import type { Land } from '../../rules/land';
import { Bits, type BitSort } from '../view/features/bits';
import { BlowSparks, HOT, PALE } from '../view/features/blow-sparks';
import { MADE_OF } from '../view/features/stir';
import type { ForestView } from '../view/forest/forest';
import { STYLE } from '../view/forest/style';
import { COLORS } from '../view/palette';
import { few, LOOK, type Stuff } from './look';

interface Spot { x: number; z: number }
/** One sort of small things that fly off: how many, how fast, and in which colors. */
type Loose = readonly [sort: BitSort, count: number, speed: number, colors: readonly number[]];
/** How an element moves plants: along with it, out from its middle (below 0: toward it), around it, and at random. `hard`: how hard it strikes what stands, where 1 is a cut with the sword.
 * Then what comes off trees and bushes besides their leaves, what comes off stone, and how many leaves fall. */
interface Manner { on: number; out: number; curl: number; wild: number; hard: number; leaves: number; green: readonly Loose[]; stone: readonly Loose[]; sparks?: readonly THREE.Color[] }

const { stones, plums, pinks, golds } = COLORS, { leaves: LEAVES, hollow } = STYLE;
const FRESH = [0xcfe07c, ...LEAVES.slice(0, 2)], DUST = [0xe6d9ba], GRIT = [stones[2], stones[3], stones[1]], SPORES = [pinks[3], plums[3], 0xfff3c0];
const BLUE = ['#ffffff', '#d1ffed', '#a8f9ff', '#86b5f4'].map(c => new THREE.Color(c));
const MANNERS: Record<Stuff | 'air', Manner> = {
  // Hot air shoves everything outward, and leaves catch fire.
  fire: { on: 0.8, out: 0.6, curl: 0, wild: 0.15, hard: 0.8, leaves: 0.7, green: [['leaf', 5, 1.6, [0xff9a3d, 0xffc861, 0xe8603c]]], stone: [['dust', 3, 1.3, [0x8d7a78, 0xb8a79c]]], sparks: HOT },
  // A jolt: every stem starts another way.
  lightning: { on: 0.2, out: 0.5, curl: 0, wild: 1, hard: 1.1, leaves: 0.8, green: [['spore', 3, 1.8, [0xffffff, 0xd1ffed, 0xa8f9ff]]], stone: [['chip', 3, 2.4, GRIT]], sparks: BLUE },
  // Plants lean over to it, and something blossoms.
  life: { on: 0.25, out: -0.6, curl: 0.25, wild: 0, hard: 0.35, leaves: 0.25, green: [['leaf', 4, 0.8, [pinks[2], pinks[3], 0xfffdf0]], ['spore', 5, 0.6, [0xcbff94, 0x99ff5a, 0xf9ffee]]], stone: [['spore', 5, 0.5, [0xcbff94, 0x99ff5a]]] },
  frost: { on: 0.5, out: 0.35, curl: 0, wild: 0.1, hard: 0.5, leaves: 0.3, green: [['wool', 6, 0.8, [0xffffff, 0xe4f2fb]]], stone: [['wool', 5, 0.9, [0xffffff, 0xe4f2fb]]] },
  wind: { on: 1.3, out: 0.3, curl: 0.8, wild: 0.1, hard: 1.3, leaves: 1.7, green: [], stone: [['dust', 4, 2, DUST]] },
  // It draws everything in.
  shadow: { on: 0.3, out: -0.8, curl: 0.4, wild: 0, hard: 0.6, leaves: 0.4, green: [['spore', 5, 0.7, [0x6a2a9c, 0x9b4fd0, 0x2f1450]]], stone: [['spore', 4, 0.7, [0x6a2a9c, 0x9b4fd0]]] },
  radiance: { on: 0.2, out: 0.7, curl: 0, wild: 0, hard: 0.4, leaves: 0.3, green: [['spore', 5, 0.8, [golds[3], 0xfff0a6, 0xffffff]]], stone: [['spore', 4, 0.7, [golds[3], 0xfff0a6]]] },
  shield: { on: 0.5, out: 1, curl: 0, wild: 0, hard: 0.6, leaves: 0.6, green: [], stone: [['dust', 3, 1.4, DUST]] },
  // A soft shove, and a little of it stays in the grass.
  pollen: { on: 0.6, out: 0.8, curl: 0, wild: 0.1, hard: 0.5, leaves: 0.6, green: [], stone: [['dust', 3, 1.2, DUST]] },
  air: { on: 0.8, out: 0.5, curl: 0, wild: 0, hard: 0.8, leaves: 1, green: [], stone: [['dust', 3, 1.4, DUST]], sparks: PALE },
};
/** How fast a full push bends stems, in the units of `Tread`, as for a swing. */
const GUST = 9.5;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export class Ripples {
  readonly group = new THREE.Group();
  view: ForestView | null = null;
  private readonly bits = new Bits(); private readonly sparks = new BlowSparks();
  /** What one effect after another struck shortly before, so that a beam that holds on doesn't shake the same tree in every picture. */
  private readonly struck = new Map<number, number>(); private now = 0;
  /** How far something flew over water since the last ring, in tiles. */
  private gone = 0;
  /** For how much longer something of it is in the air. */
  private air = 0;

  constructor(private readonly land: Pick<Land, 'standing'>) { this.group.add(this.bits.mesh, this.sparks.mesh); }

  private get power() { return LOOK.moves.world; }

  /** Something flies by, from one place to the next since the last picture. wide: how far it reaches to each side. */
  pass(e: Stuff | null, from: Spot, to: Spot, wide: number, power = 1) {
    const dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz); if (!this.power || long < 1e-4) return;
    const m = MANNERS[e ?? 'air'], x = dx / long, z = dz / long, mid = { x: from.x + dx / 2, z: from.z + dz / 2 }, k = GUST * power * this.power * Math.min(1, long / wide);
    this.view?.gust(mid.x, mid.z, long / 2 + wide, (px, pz) => {
      const along = px * x + pz * z, aside = px * z - pz * x, near = clamp(1 - Math.abs(aside) / wide) ** 0.6 * clamp((long / 2 + wide * 0.4 - Math.abs(along)) / (wide * 0.4)); if (near <= 0) return null;
      const on = m.on * k * near, out = m.out * k * near * Math.sign(aside) * Math.min(1, Math.abs(aside) / 0.2), curl = m.curl * k * near * Math.sin(along * 2 + aside * 3), w = m.wild * k * near;
      return [x * on + z * (out + curl) + (Math.random() - 0.5) * 2 * w, z * on - x * (out + curl) + (Math.random() - 0.5) * 2 * w];
    });
    // Over water it shines in it, and draws a ring here and there along its way.
    if (this.view?.groundAt(to.x, to.z) === 'water') {
      if (e && e !== 'shield' && e !== 'pollen') this.view.kindle([e], mid.x, mid.z, wide, (_dx, _dz, away) => 1 - away / wide);
      if ((this.gone += long) > 1.1) { this.gone = 0; this.view.splash(to.x, to.z); }
    }
    for (const s of this.around(mid, long / 2 + wide * 0.55)) this.strike(e, s, from, power);
  }
  /** A ring runs over the ground, and is `r` wide after it was `was`. far: where it ends. */
  ring(e: Stuff | null, x: number, z: number, was: number, r: number, far: number, power = 1) {
    if (!this.power || Math.abs(r - was) < 1e-4) return;
    const m = MANNERS[e ?? 'air'], [low, high] = was < r ? [was, r] : [r, was], way = was < r ? 1 : -1, k = GUST * power * this.power;
    // One that closes draws plants in, and an element that draws them in does so also as it opens.
    const out = Math.max(0.6, Math.abs(m.out) + m.on * 0.6) * way * (way > 0 && m.out < 0 ? -0.7 : 1);
    this.view?.gust(x, z, high, (dx, dz, away) => {
      if (away < low) return null;
      const f = k * (1 - 0.75 * away / Math.max(far, high)) / Math.max(away, 0.15), w = m.wild * k * 0.7;
      return [(dx * out + dz * m.curl) * f + (Math.random() - 0.5) * 2 * w, (dz * out - dx * m.curl) * f + (Math.random() - 0.5) * 2 * w];
    });
    for (const s of this.around({ x, z }, high)) { const away = Math.hypot(s.x - x, s.z - z) - s.radius; if (away >= low - 0.05 || low < 0.3) this.strike(e, s, { x, z }, power * (1 - 0.6 * away / Math.max(far, high))); }
  }
  /** A cone of breath, for as long as it blows. */
  cone(e: Stuff | null, at: Spot, dir: number, r: number, half: number, seconds: number) {
    if (!this.power) return;
    const m = MANNERS[e ?? 'air'], k = GUST * 7 * seconds * this.power * Math.max(0.5, m.on), inside = (dx: number, dz: number) => Math.cos(Math.atan2(dx, dz) - dir) > Math.cos(half);
    this.view?.gust(at.x, at.z, r, (dx, dz, away) => (away > 0.3 && inside(dx, dz) ? [(dx / away + (Math.random() - 0.5) * (0.5 + m.wild)) * k * (1 - 0.6 * away / r), (dz / away + (Math.random() - 0.5) * (0.5 + m.wild)) * k * (1 - 0.6 * away / r)] : null));
    for (const s of this.around(at, r * 0.9)) if (inside(s.x - at.x, s.z - at.z)) this.strike(e, s, at, 0.7);
  }
  /** What stays for a while and keeps plants moving: fire makes them flutter, life lets them lean over to it, seeds that circle take them along. */
  stay(e: Stuff | null, at: Spot, r: number, seconds: number, power = 1) {
    if (!this.power) return;
    const m = MANNERS[e ?? 'air'], k = GUST * 4 * seconds * this.power * power, beat = Math.sin(this.now * 9 + at.x * 3 + at.z * 2);
    this.view?.gust(at.x, at.z, r, (dx, dz, away) => { const f = k * (1 - away / r) / Math.max(away, 0.15), out = m.out * (0.6 + 0.5 * beat), w = (0.35 + m.wild) * k * 0.5 * beat; return [(dx * out + dz * m.curl) * f + w, (dz * out - dx * m.curl) * f - w * 0.6]; });
  }

  /** What stands within this far of a place, counted from its edge. */
  private around(at: Spot, far: number): Scenery[] {
    const found: Scenery[] = [], most = Math.ceil(far + 1), tx = Math.floor(at.x), tz = Math.floor(at.z);
    for (let z = tz - most; z <= tz + most; z++) for (let x = tx - most; x <= tx + most; x++) for (const s of this.land.standing(x, z)) if (MADE_OF[s.kind] && Math.hypot(s.x - at.x, s.z - at.z) - s.radius < far) found.push(s);
    return [...found, ...(this.view?.firsNear(at.x, at.z, far) ?? [])];
  }
  private strike(e: Stuff | null, s: Scenery, from: Spot, power: number) {
    const m = MANNERS[e ?? 'air'], hard = m.hard * power * this.power; if (hard < 0.08 || this.now < (this.struck.get(s.id) ?? -1)) return;
    this.struck.set(s.id, this.now + 0.45); this.air = 1.8;
    const what = MADE_OF[s.kind], { bits } = this, to = Math.atan2(s.x - from.x, s.z - from.z), way = m.out < 0 ? to + Math.PI : to, x = s.x - Math.sin(to) * s.radius, z = s.z - Math.cos(to) * s.radius, n = (count: number) => Math.round(count * Math.min(1.4, 0.4 + hard) + Math.random() * 0.5), loose = (count: number) => few(e === 'shield' || e === 'pollen' ? null : e, n(count));
    this.view?.strike(s, way + (Math.random() - 0.5) * m.wild * 2, hard);
    if (what === 'stone') { for (const [sort, count, speed, colors] of m.stone) bits.throw(sort, loose(count), x, z, to + Math.PI, 1.2, speed, colors, 0.35, 0.2); if (m.sparks) this.sparks.throw(x, 0.45, z, to + Math.PI, n(4), 0.85, m.sparks); return; }
    if (what === 'mushroom') { bits.throw('spore', n(9), s.x + 0.5 * s.size, s.z + 0.55 * s.size, way, 1.6, 1.2, SPORES, 0.95 * s.size, 0.55 * s.size); for (const [sort, count, speed, colors] of m.green) bits.throw(sort, loose(count), x, z, way, 1.6, speed, colors, 0.6, 0.3); return; }
    const tree = what === 'wood', wide = (tree ? 1.3 : 0.4) * s.size, high = (tree ? 2.2 : 0.75) * s.size, off = tree ? 1.2 * s.size : 0;
    const own = s.kind === 'hollowtree' ? [...hollow.pink.slice(0, 3), ...hollow.violet.slice(0, 2)] : s.kind === 'bush' && s.look !== undefined ? hollow.bushes[s.look % hollow.bushes.length]!.slice(0, 3) : FRESH;
    // Off the edge of a crown on the viewer's side, because the rest of it hides those further in.
    if (s.kind === 'pine') bits.throw('wool', n(8 * m.leaves), s.x + 0.45, s.z + 0.5, 0, Math.PI, 0.9, [0xffffff, 0xe4ecf8], 1.5, 0.7); else bits.throw('leaf', n(9 * m.leaves), s.x + off, s.z + off, way, tree ? Math.PI : 1.2, tree ? 0.8 : 2.4, own, high, wide);
    for (const [sort, count, speed, colors] of m.green) bits.throw(sort, loose(count), s.x + off, s.z + off, way, Math.PI, speed, colors, high, wide);
    if (tree && m.sparks) this.sparks.throw(x, 0.6, z, to + Math.PI, n(2), 0.75, m.sparks);
  }

  clear() { this.struck.clear(); this.bits.frame(99); this.sparks.frame(99); this.air = 0; this.bits.mesh.visible = this.sparks.mesh.visible = false; }
  frame(seconds: number) {
    this.now += seconds;
    if (this.struck.size > 40) for (const [id, until] of this.struck) if (until < this.now) this.struck.delete(id);
    this.bits.mesh.visible = this.sparks.mesh.visible = this.air > 0; if (this.air <= 0) return;
    this.air -= seconds; this.bits.frame(seconds); this.sparks.frame(seconds);
  }
}
