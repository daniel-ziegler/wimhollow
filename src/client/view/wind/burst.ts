// Air that something blows out or breathes in without swinging a weapon: a horn, a landing, a shot that rushes by. Whoever does it only says where, how far and with which element.
// Its looks come from the element (`wears` of POWERS in client/makings/matter.ts), the same leaves, ice, smoke or light that are loose around a weapon with it. Whoever does it can add their own body, and the air takes its color. So a new element or enemy works in all bursts, and a new burst with all of them.
import * as THREE from 'three';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import { BODIES, POWERS, type Foe, type Light } from '../../makings/matter';
import type { Element } from '../../pack/look';
import { fewer, share as shareNow } from '../../others';
import { aboveYou } from '../mountain/ground';
import { tintOfBody, type Tint } from './looks';
import type { RibbonPoint, RingOf } from './wind';

/** A burst from here. element: what goes along in it, such as leaves or ice. body: who does it, whose color the air takes and some of whose wool or petals fly along. Either or both. It has gone `far` tiles at the moment `ends`, and what it carries sails on. dir and half: which way it goes and how far to each side of that, in radians, and all around if left out.
 * by: whoever does it, if the air stays around them while they move. inward: a breath instead, from `far` to `from`. air and things: how much air there is to see and how much it carries, 1 for most, and 0 for none. high: how high it begins. tint: the color of its air, if that isn't the element's. One that goes all around already has a ring at its front, so draw no others: two or three inside each other look like a target. */
export interface BurstOf { /** Carried in place of what the body and the element are made of. */ colors?: readonly number[]; element?: Element; body?: Foe; x: number; z: number; far: number; at: number; ends: number; from?: number; dir?: number; half?: number; by?: { x: number; z: number }; inward?: true; air?: number; things?: number; high?: number; tint?: Tint }

/** All numbers of a burst that aren't the element's. Lengths are in tiles. */
const BURST = {
  /** For each tile it reaches, all around: how many ribbons of air and how many things. */ ribbons: 3.6, things: 11,
  /** How much longer than the front of the burst the air behind it and the things are on their way, and how much of its way a ribbon is long. */ lags: [1.25, 2.1], tail: 0.5,
  /** How much larger the things are than around a weapon, because they are seen from further away. */ larger: 1.55,
  /** How far they turn on their way, in radians. */ swirls: 2.3,
  /** The most things of all bursts at once. */ most: 240,
};
/** The air of an element that leaves the color of the wind to the weapon. Here there is no weapon. */
const CLEAR = [0xffffff, 0xb4d9d6] as const;

/** A leaf from one tip to the other, bent along its middle, so that it catches the light as it turns. */
export const LEAF = (() => {
  const shape = new THREE.BufferGeometry(), P = [[0, 0, -1], [0.42, 0.16, -0.15], [0, 0, 1], [0, 0, -1], [0, 0, 1], [-0.42, 0.16, -0.15]];
  shape.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(P.flatMap((_, i) => Array<number>(3).fill(i < 3 ? 1 : 0.78)), 3));
  return shape;
})();
const tints = new Map<string, Tint>();
export const tinted = (air: readonly [light: number, shade: number]): Tint => { const key = air.join(); let own = tints.get(key); if (!own) tints.set(key, own = [new THREE.Color(air[0]), new THREE.Color(air[1])]); return own; };
/** The air of a burst, and what it carries. */
const airOf = ({ element, body }: BurstOf): Tint => { if (body) return tintOfBody(body, element); if (!element || element === 'wind') return tinted(CLEAR); const { wears, air } = POWERS[element]; return tinted(wears?.wisps?.air ?? air ?? CLEAR); };
interface Load { things: readonly Light[]; many: number; drift: readonly [x: number, y: number, z: number]; sinks: number }
const EARTH: Load = { things: [], many: 1, drift: [0.2, 0, 0.1], sinks: 1.2 };
function loadOf({ element, body, colors }: BurstOf): Load {
  const own = element ? POWERS[element].wears ?? EARTH : EARTH; if (colors) return { ...own, things: [{ part: 1, size: 0.1, shape: [0.8, 1], colors }] }; if (!body) return own;
  return { ...own, things: [...own.things, { part: 4, size: 0.1, shape: [0.8, 1], colors: BODIES[body].colors }] };
}

/** One thing or ribbon on its way: which way it goes, how far, how high, how late it sets off and how it differs from the others. */
interface One { a: number; far: number; high: number; late: number; own: number }
interface Thing extends One { sort: Light; color: THREE.Color; drift: THREE.Vector3; lasts: number }
interface Burst extends Omit<BurstOf, 'things'> { /** How strong its air is. */ strong: number; ribbons: One[]; things: Thing[]; tint: Tint; load: Load }

const spot = new THREE.Object3D(), before = new THREE.Vector3(), pull = new THREE.Vector3();

export class Bursts {
  readonly mesh = new THREE.InstancedMesh(LEAF, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), BURST.most);
  private all: Burst[] = [];
  constructor(private readonly wind: { ring(ring: RingOf): void; ribbon(points: readonly RibbonPoint[], strong: number, seed: number, tint: Tint): void }) { this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.count = 0; }
  get busy() { return this.all.length > 0; }
  clear() { this.all = []; this.mesh.count = 0; }
  add(b: BurstOf) {
    const load = loadOf(b), tint = b.tint ?? airOf(b), { half = Math.PI, dir = 0, high = 0.5 } = b, share = half / Math.PI, round = share === 1;
    const some = (each: number, amount = 1) => amount && Math.max(3, Math.round(each * b.far * share * amount)), all = load.things.reduce((sum, s) => sum + s.part, 0);
    // Spread out evenly, but not like the spokes of a wheel.
    const one = (i: number, n: number): One => ({ a: dir + ((i + 0.5 + 0.8 * (Math.random() - 0.5)) / n * 2 - 1) * half, far: b.far * (0.6 + 0.4 * Math.random()), high: high * (0.3 + 1.5 * Math.random()), late: 0.3 * Math.random(), own: Math.random() });
    const ribbons = some(BURST.ribbons, b.air), carried = fewer(all ? some(BURST.things * load.many, b.things) : 0);
    this.all.push({ ...b, strong: shareNow(), tint, load, ribbons: Array.from({ length: ribbons }, (_, i) => one(i, ribbons)), things: Array.from({ length: carried }, (_, i) => {
      let n = Math.random() * all; const sort = load.things.find(s => (n -= s.part) <= 0) ?? load.things[0]!;
      return { ...one(i, carried), sort, color: new THREE.Color(sort.colors[Math.floor(Math.random() * sort.colors.length)]), drift: new THREE.Vector3(), lasts: 650 + 750 * Math.random() };
    }) });
    if (round && !b.inward) this.wind.ring({ x: b.x, z: b.z, far: b.far, at: b.at, ends: b.ends, from: (b.from ?? 0) / b.far, early: 2.2, tint });
  }
  /** Where one is when it has done q of its way. */
  private place(b: Burst, o: One, q: number, to: THREE.Vector3) {
    const from = (b.from ?? 0.3) * (b.inward ? 1 : 1 + 2.2 * ((o.own * 7) % 1)), way = o.a + BURST.swirls * (0.55 + 0.45 * o.own) * (b.inward ? -0.8 * (1 - q) : q ** 1.3) * Math.min(1, (b.half ?? Math.PI) / 3), r = b.inward ? mix(o.far, from, q ** 1.7) : mix(from, o.far, out3(q)), { x: cx, z: cz } = b.by ?? b, x = cx + Math.sin(way) * r, z = cz + Math.cos(way) * r;
    const lift = b.inward ? mix(o.high, b.high ?? 0.5, q) : mix(b.high ?? 0.5, o.high, Math.min(1, q * 2)) + 0.22 * Math.sin(q * 7 + o.own * 9) * q;
    return to.set(x, aboveYou(x, z) + Math.max(0.06, lift), z);
  }
  frame(now: number, seconds: number) {
    let n = 0;
    this.all = this.all.filter(b => now < b.ends + (b.inward ? 80 : 1500));
    for (const b of this.all) {
      const long = b.ends - b.at, [airy, takes] = b.inward ? [long, long] : [long * BURST.lags[0]!, long * BURST.lags[1]!], { load } = b, wide = 0.17;
      for (const o of b.ribbons) {
        // Its head runs ahead and its tail comes after, until both are there.
        const t = (now - b.at) / airy - o.late, head = clamp(t), tail = clamp(t - BURST.tail);
        if (t <= 0 || tail >= 1) continue;
        const points: RibbonPoint[] = [], parts = 16, over = b.inward ? 0 : clamp((t - 0.5) / 1); let gone = 0;
        for (let i = 0; i <= parts; i++) { const s = i / parts, p = this.place(b, o, mix(tail, head, s), new THREE.Vector3()); if (i) gone += before.distanceTo(p); before.copy(p); points.push({ p, gone, age: 0.25 + 0.7 * over, wide: wide * Math.sin(Math.PI * clamp(0.04 + 0.92 * s)) ** 0.7 * (0.6 + 0.7 * o.own) * (1 - 0.5 * over) }); }
        this.wind.ribbon(points, (b.inward ? 0.55 : 0.8) * b.strong * smooth(clamp(t * 8)), o.own, b.tint);
      }
      for (const o of b.things) {
        const age = now - b.at - o.late * takes, q = clamp(age / takes), free = b.inward ? 0 : clamp((q - 0.35) / 0.5), left = b.inward ? Math.min(1, q * 5, (1 - q) * 6) : clamp((o.lasts + takes - age) / 300);
        if (age <= 0 || left <= 0 || n >= BURST.most) continue;
        // Once the burst has lost its strength it goes along with the air of the element, sways, and sinks or rises.
        if (free) { const [x, y, z] = load.drift, sways = age / 1000; pull.set(x + 0.9 * Math.sin(sways * 6 + o.own * 7), y - load.sinks, z + 0.7 * Math.cos(sways * 5 + o.own * 7)); o.drift.addScaledVector(pull, seconds * free); }
        this.place(b, o, q, spot.position).add(o.drift); spot.position.y = Math.max(spot.position.y, aboveYou(spot.position.x, spot.position.z) + 0.04);
        const turns = age / 1000 * (4 + 5 * o.own) * (1 - 0.5 * free);
        spot.rotation.set(turns * 0.8 + o.own * 6, o.a + 0.6 * Math.sin(turns), turns * 0.5);
        const size = o.sort.size * BURST.larger * (0.8 + 0.5 * o.own) * left; spot.scale.set(o.sort.shape[0] * size, size, o.sort.shape[1] * size); spot.updateMatrix();
        this.mesh.setMatrixAt(n, spot.matrix); this.mesh.setColorAt(n++, o.color);
      }
    }
    if (!n && !this.mesh.count) return;
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
