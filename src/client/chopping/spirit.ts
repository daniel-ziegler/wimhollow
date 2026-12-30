// The spirits that live in the rare trees: a small round one with a tuft of leaves, in the colors of its tree. rules/features/chopping.ts says when it gets away.
// From the first blow on, the tree fades: its leaves turn into light one after the other, and the spirit leans out beside the trunk and looks on. Whoever is quick enough gets the wood from it as a gift. Otherwise it giggles, and off it goes with its tree to somewhere else. It never hurts.
import * as THREE from 'three';
import { RARE_WOODS, type RareWood } from '../../rules/chopping';
import { clamp, out3, smooth } from '../../rules/numbers';
import { TO_CAMERA } from '../mining/rock';
import { ball, even, eye, MARK, onEgg, petal, piece, spot } from '../view/face';
import { STYLE } from '../view/forest/style';
import { Batch } from '../view/ink';
import { bare, join, leaf, part, put } from '../view/shapes';

/** Milliseconds. comes: until it is out. goes: until it is back in. */
export const SPIRIT = { comes: 380, goes: 420 } as const;
/** From when a tree gets away, in milliseconds. laughs: so long its spirit giggles beside it, while the tree turns into light. ends: it is out of sight. */
export const FLIGHT = { laughs: 750, ends: 2000 } as const;
/** From the last blow until the tree gives, in milliseconds. leaps: the spirit is in front. gives: the first thing comes out of its hands. sleeps: the tree begins to grow small. ends: it is asleep. */
export const GIFT = { leaps: 420, gives: 620, sleeps: 1500, ends: 2500 } as const;

const FLAT = Math.hypot(TO_CAMERA.x, TO_CAMERA.z), FRONT = Math.atan2(TO_CAMERA.x, TO_CAMERA.z), DOWN = { x: TO_CAMERA.x / FLAT, z: TO_CAMERA.z / FLAT };
const UP = new THREE.Vector3(0, 1, 0);
/** A leaf of light on the way to where a tree went. */
export interface Mote { wood: RareWood; at: THREE.Vector3; dir: THREE.Vector3; size: number }
/** Its skin, its cheeks and the light in its hands. */
const COLORS: Readonly<Record<RareWood, { skin: number; cheek: number; light: number }>> = {
  golden: { skin: 0xffeab0, cheek: 0xf5a86a, light: 0xfff3c0 }, moon: { skin: 0xe9f0ff, cheek: 0xe3a6d0, light: 0xdff4ff }, ember: { skin: 0xffd2a6, cheek: 0xf0705c, light: 0xffe0a0 },
};
const HEAD = { at: [0, 0, 0], size: [0.27, 0.25, 0.23] } as const;
const arc = (wide: number, thick: number, turn: number) => bare(piece(new THREE.TorusGeometry(wide, thick, 6, 16, Math.PI * 0.8), MARK, [0, 0, 0], [0, 0, turn + Math.PI * 0.1]));
/** glad: its eyes are closed with joy. */
function body(wood: RareWood, glad: boolean) {
  const { skin, cheek } = COLORS[wood], leaves = STYLE.rare[wood], tuft = [[0, 0.1, 1], [0.62, 0.03, 0.85], [-0.62, 0.03, 0.85], [1.15, -0.03, 0.6], [-1.15, -0.03, 0.6]] as const;
  return join([
    even(piece(ball(26, 18), skin, HEAD.at, [0, 0, 0], HEAD.size), 0.45),
    // A small tail, as of a drop, so that it has no feet to stand on.
    even(piece(petal(12, 8), skin, [0, -0.12, 0], [Math.PI, 0, 0], [0.13, 0.3, 0.12]), 0.45),
    ...tuft.map(([turn, back, size], i) => piece(petal(8, 6), leaves[i ? (i < 3 ? 1 : 2) : 0]!, [Math.sin(turn) * 0.1, 0.19, -0.02 - back * 0.4], [-0.25, 0, -turn], [0.075 * size, 0.34 * size, 0.045])),
    ...[-1, 1].flatMap(s => [...onEgg(HEAD, s * 0.1, 0.02, glad ? 0.008 : 0.001, glad ? [arc(0.04, 0.011, 0)] : eye(0.074, 0.088)), ...onEgg(HEAD, s * 0.175, -0.055, 0, [spot(cheek, [0, 0, 0], [0.036, 0.022, 0.005])])]),
    ...onEgg(HEAD, 0, -0.06, 0.006, glad ? [spot(MARK, [0, 0, 0], [0.036, 0.03, 0.006])] : [arc(0.03, 0.008, Math.PI)]),
  ]);
}
const handOf = (wood: RareWood) => even(piece(ball(12, 9), COLORS[wood].skin, [0, 0, 0], [0, 0, 0], [0.068, 0.075, 0.062]), 0.45);
/** A leaf of light, which flies along +y. */
const lightOf = (wood: RareWood) => bare(part(put(leaf(1, 0.42, 0), [0, -0.5, 0]), COLORS[wood].light));

/** One of them. side: on which side of the trunk it leans out, 1 is right on the screen. leaves: since when it goes back in, if nothing came of it. */
export interface Spirit { readonly side: 1 | -1; readonly from: number; leaves: number | null }
export const spiritAt = (now: number, side: 1 | -1): Spirit => ({ side, from: now, leaves: null });
export const isIn = (s: Spirit, now: number) => s.leaves !== null && now > s.leaves + SPIRIT.goes;

/** A tree as far as its spirit cares. high: of the cut over the ground. r: how thick the trunk is there. faded: how far it has faded, from 0 to 1. gives: since when it hands over its wood. flees: since when it gets away, and the way there, one tile long. */
export interface Home { x: number; y: number; z: number; r: number; high: number; wood: RareWood; spirit: Spirit | null; faded: number; gives: number | null; flees: { since: number; dir: { x: number; z: number } } | null }
/** Where its middle is. */
export function placeOf(home: Home & { spirit: Spirit }, now: number): { at: THREE.Vector3; size: number; turn: number; hands: number } {
  const { x, y, z, r, high, spirit: s, gives, flees, faded } = home, across = (u: number, v: number, up: number) => new THREE.Vector3(x + DOWN.z * u + DOWN.x * v, y + up, z - DOWN.x * u + DOWN.z * v);
  const inside = across(0, 0, high + 1.35), out = across(s.side * (r + 0.5), r + 0.3, high + 1.3 + 0.05 * Math.sin(now / 480)), here = out3(clamp((now - s.from) / SPIRIT.comes));
  if (gives !== null) {
    const t = now - gives, leap = clamp(t / GIFT.leaps), front = across(0, r + 1, high + 0.75 + 0.06 * Math.sin(now / 200)), back = smooth(clamp((t - GIFT.sleeps) / (GIFT.ends - GIFT.sleeps - 250)));
    const at = out.lerp(front, smooth(leap)); at.y += Math.sin(leap * Math.PI) * 0.7; at.lerp(across(0, 0, high + 0.5), back);
    return { at, size: (1 + 0.25 * leap) * (1 - back), turn: leap < 1 ? smooth(leap) * Math.PI * 2 : 0.16 * Math.sin(t / 130) * (1 - back), hands: 1 };
  }
  if (flees) {
    // It giggles, and then it is off with a leap, in the direction where its tree is next.
    const t = now - flees.since, off = clamp((t - FLIGHT.laughs) / (FLIGHT.ends - FLIGHT.laughs)), far = 16 * off * off;
    const at = out; at.y += t < FLIGHT.laughs ? 0.08 * Math.abs(Math.sin(t / 95)) : 5 * Math.sin(Math.min(1, off * 1.2) * Math.PI / 2); at.x += flees.dir.x * far; at.z += flees.dir.z * far;
    return { at, size: 1.1 * (1 - smooth(clamp((off - 0.75) / 0.25))), turn: t < FLIGHT.laughs ? 0.15 * Math.sin(t / 75) : 0, hands: 1 };
  }
  // The further the tree has faded, the more it bounces with joy.
  const goes = s.leaves === null ? 0 : smooth(clamp((now - s.leaves) / SPIRIT.goes)), at = inside.lerp(out, here * (1 - goes));
  at.y += 0.09 * faded * Math.abs(Math.sin((now - s.from) / 210));
  return { at, size: (0.2 + 0.8 * here) * (1 - goes), turn: -s.side * 0.12 + 0.1 * faded * Math.sin((now - s.from) / 210), hands: faded };
}

export class Spirits {
  readonly group = new THREE.Group();
  private readonly made = new Map<RareWood, Record<'calm' | 'glad' | 'hand' | 'light', Batch>>();
  private of(wood: RareWood) {
    let own = this.made.get(wood);
    if (!own) { this.made.set(wood, own = { calm: new Batch(body(wood, false), true), glad: new Batch(body(wood, true), true), hand: new Batch(handOf(wood), true), light: new Batch(lightOf(wood), true) }); this.group.add(...Object.values(own).map(b => b.group)); }
    return own;
  }
  /** The leaves of a tree that fades turn into light and float up, and the last ones fly along with its spirit. */
  private rises({ x, y, z, faded, flees }: Home, light: THREE.Matrix4[], now: number) {
    if (faded <= 0 || flees && now > flees.since + FLIGHT.ends) return;
    const many = flees ? 14 : Math.ceil(3 + 9 * faded), off = flees ? clamp((now - flees.since - FLIGHT.laughs) / (FLIGHT.ends - FLIGHT.laughs)) : 0;
    for (let i = 0; i < many; i++) {
      const k = (now / 2100 + i * 0.618) % 1, a = i * 2.4 + 0.3 * Math.sin(now / 700 + i), out = 1.2 + 1.3 * ((i * 0.37) % 1), late = clamp(off * 1.35 - (i % 5) * 0.08), far = 16 * late * late;
      const at = new THREE.Vector3(x + Math.sin(a) * out * (1 - 0.6 * late) + (flees?.dir.x ?? 0) * far, y + 3.2 + (i % 4) * 0.9 + 1.8 * k - 1.5 * late, z + Math.cos(a) * out * (1 - 0.6 * late) + (flees?.dir.z ?? 0) * far).addScaledVector(TO_CAMERA, 1.5);
      const dir = late > 0.05 && flees ? new THREE.Vector3(flees.dir.x, 0.15, flees.dir.z).normalize() : new THREE.Vector3(0.5 * Math.sin(now / 500 + i * 2), 1, 0.5 * Math.cos(now / 430 + i)).normalize();
      light.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, dir), new THREE.Vector3().setScalar((flees ? 0.7 : 0.5) * Math.sin(Math.PI * k) ** 0.6 * (1 - smooth(clamp((late - 0.8) / 0.2))) + 0.001)));
    }
  }
  draw(homes: readonly Home[], trail: readonly Mote[], now: number) {
    if (!homes.length && !trail.length && !this.made.size) return;
    const places = Object.fromEntries(RARE_WOODS.map(w => [w, { calm: [], glad: [], hand: [], light: [] }])) as unknown as Record<RareWood, Record<'calm' | 'glad' | 'hand' | 'light', THREE.Matrix4[]>>;
    for (const home of homes) {
      const { spirit, wood, gives, flees } = home, own = places[wood];
      this.rises(home, own.light, now);
      if (!spirit) continue;
      const { at, size, turn, hands } = placeOf({ ...home, spirit }, now); if (size < 0.03) continue;
      // It looks up at whoever looks down on it.
      const spins = gives !== null && now - gives < GIFT.leaps, way = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, FRONT + (spins ? turn : 0), spins ? 0 : turn, 'YXZ')), whole = new THREE.Matrix4().compose(at, way, new THREE.Vector3().setScalar(size));
      own[gives !== null || flees ? 'glad' : 'calm'].push(whole);
      const lifts = gives !== null || flees ? 0.2 : 0.14 * hands, near = gives !== null || flees ? 0.31 : 0.29;
      for (const k of [-1, 1]) own.hand.push(whole.clone().multiply(new THREE.Matrix4().makeTranslation(k * near, -0.1 + lifts, 0.14)));
    }
    for (const { wood, at, dir, size } of trail) places[wood].light.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, dir), new THREE.Vector3().setScalar(size)));
    for (const [wood, own] of [...RARE_WOODS.filter(w => homes.some(h => h.wood === w) || trail.some(t => t.wood === w) || this.made.has(w))].map(w => [w, this.of(w)] as const)) for (const key of ['calm', 'glad', 'hand', 'light'] as const) own[key].place(places[wood][key]);
  }
}
