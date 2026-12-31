// What stands in the areas of the wide land: the tents, palisades and fire of an imp camp, thistles, pots of honey, stacks of caps, whorls and bellflowers. See rules/features/regions.ts.
import * as THREE from 'three';
import type { LandmarkLook } from '../../../rules/things';
import type { Game } from '../../game';
import { LOCK_SHOWS, rattleAt, refusedOf } from '../../refused';
import { heightAt } from '../mountain/ground';
import { Batch } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, block, boulder, fine, join, leaf, part, put } from '../shapes';
import type { BorderLook } from '../../../rules/hard-places';
import type { Lamp } from '../sky';
import { NightSpirits } from './night-spirits';
import { BorderGlow, eyeShape } from './border-glow';
import { chestShape } from './chest';
import { fightOf } from '../../fight';
import { guardsIt } from '../../../rules/features/regions';
import { clamp } from '../../../rules/numbers';
import { petal, rings, soft, type Tones } from '../soft';
import { noise } from '../../../rules/forest';
import type { FeatureView, Scene } from './scene';
import { isIsle, type IsleId } from '../../../rules/isles-land';
import { deck } from './decks';
import { ISLE_SHAPES, hoard } from './isle-shapes';

const { woods, stones, corals, golds, plums, violets, pinks, leaves, teals } = COLORS;
type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tube = (points: readonly THREE.Vector3[], thick: number, rows = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...points]), rows, thick, 7);
/** A pole from one point to another. */
const pole = (a: THREE.Vector3, b: THREE.Vector3, thick: number, color: number) => part(tube([a, a.clone().lerp(b, 0.5), b], thick, 2), color);
const ball = (r: number, tall = 1) => new THREE.SphereGeometry(r, 16, 12).scale(1, tall, 1);

/** Hides sewn together over poles, with an open flap toward +z. */
function tent(): Shape[] {
  const sides = 8, tall = 1.75, wide = 0.98, at = (i: number, y: number, out = 0) => { const a = (i + 0.5) / sides * Math.PI * 2, r = wide * (1 - y / tall) * (1 + 0.05 * Math.sin(i * 2.7)) + 0.05 + out; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
  const hides = [corals[1], corals[2], woods[3], corals[1], woods[2], corals[2], corals[1], woods[3]], all: Shape[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap(p => p.toArray()), 3)); g.computeVertexNormals(); return g; };
  for (let i = 0; i < sides; i++) {
    const seam = 0.72 + 0.16 * Math.sin(i * 1.9), next = i + 1, lower = 0.72 + 0.16 * Math.sin((next % sides) * 1.9);
    // The front is open below, and dark inside.
    if (i !== sides - 1) all.push(part(quad(at(i, 0), at(next, 0), at(next, lower), at(i, seam)), hides[i]!));
    else all.push(bare(part(quad(at(i, 0, -0.12), at(next, 0, -0.12), at(next, lower, -0.06), at(i, seam, -0.06)), plums[0])));
    all.push(part(quad(at(i, seam), at(next, lower), at(next, tall - 0.12), at(i, tall - 0.12)), hides[(i + 3) % sides]!));
  }
  for (const i of [0, 2, 4, 6]) { const foot = at(i, 0, 0.02), top = foot.clone().multiplyScalar(-0.16).setY(tall + 0.24); all.push(pole(foot.clone().lerp(top, 0.86), top, 0.035, woods[1])); }
  all.push(part(new THREE.TorusGeometry(0.1, 0.035, 7, 14).rotateX(Math.PI / 2), golds[0], 0, tall - 0.1));
  return all;
}
/** Three pointed posts tied together. They look the same from every side, because a palisade runs every way. */
const stakes = (): Shape[] => {
  const posts = [[-0.24, 0.1, 1.05], [0.24, 0.12, 0.92], [0, -0.2, 1.2]] as const;
  return [
    ...posts.flatMap(([x, z, tall], i) => [part(new THREE.CylinderGeometry(0.13, 0.15, tall, 9), woods[(i + 1) % 3 + 1]!, x, tall / 2, z), part(new THREE.ConeGeometry(0.13, 0.28, 9), woods[3], x, tall + 0.14, z)]),
    part(new THREE.TorusGeometry(0.31, 0.03, 6, 20).rotateX(Math.PI / 2), golds[0], 0, 0.62, 0),
  ];
};
/** A ragged cloth with a face on it, which hangs from its upper corner to the right (1) or to the left (-1). */
function pennant(side: 1 | -1 = 1): Shape[] {
  const flag = new THREE.Shape([[0, 0], [0.78, -0.1], [0.56, -0.3], [0.84, -0.56], [0, -0.62]].map(([x, y]) => new THREE.Vector2(x! * side, y))), dot = (x: number, y: number, wide: number, tall: number) => bare(part(new THREE.CircleGeometry(1, 14).scale(wide, tall, 1), INK, x * side, y, 0.045));
  return [part(new THREE.ExtrudeGeometry(flag, { depth: 0.03, bevelEnabled: false }), corals[1], 0, 0, 0), dot(0.24, -0.26, 0.06, 0.08), dot(0.44, -0.27, 0.055, 0.075), dot(0.34, -0.43, 0.12, 0.028)];
}
/** One on a pole that leans a little. */
const banner = (): Shape[] => [pole(V(0, 0, 0), V(0.05, 2.1, 0), 0.05, woods[1]), part(ball(0.09), golds[1], 0.05, 2.14), ...pennant().map(c => put(c, [0.06, 2, 0.02], [0, 0.73, 0]))];
/** Three of those on one tall pole and sharp stakes around its foot: a stronghold, for several people. It stands above the bushes and the enemies around it. */
const bigSign = (): Shape[] => [
  pole(V(0, 0, 0), V(0, 3.3, 0), 0.075, woods[1]), part(ball(0.15), golds[1], 0, 3.36), part(new THREE.TorusGeometry(0.1, 0.035, 7, 14).rotateX(Math.PI / 2), golds[0], 0, 2.1),
  ...pennant().map(c => put(c, [0.06, 3.2, 0.04], [0, 0.73, 0], 1.45)), ...pennant(-1).map(c => put(c, [-0.06, 2.85, 0.04], [0, 0.73, 0], 1.45)), ...pennant().map(c => put(c, [0.06, 2.15, 0.04], [0, 0.73, 0], 1.1)),
  ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + 0.3, x = Math.sin(a), z = Math.cos(a), high = 0.85 + 0.12 * (i % 3), tip = V(x * 1.05, high, z * 1.05); return [pole(V(x * 0.6, 0, z * 0.6), tip, 0.07, woods[i % 2 ? 1 : 0]!), part(ball(0.05), golds[1], tip.x, tip.y, tip.z)]; }).flat(),
  ...[0, 2.1, 4.2].map((a, i) => part(boulder(0.17, i + 2), stones[1 + i]!, Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2)),
];
const fire = (): Shape[] => [
  ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return part(boulder(0.13 + 0.03 * (i % 3), i + 3), stones[1 + i % 3]!, Math.sin(a) * 0.46, 0.06, Math.cos(a) * 0.46); }),
  ...[0.3, 1.5, 2.6].map((a, i) => put(part(new THREE.CylinderGeometry(0.06, 0.075, 0.72, 8).rotateZ(Math.PI / 2), woods[i % 2]!), [0, 0.13 + i * 0.05, 0], [0, a, 0.16])),
  bare(part(new THREE.CircleGeometry(0.4, 18).rotateX(-Math.PI / 2), plums[0], 0, 0.015)),
];

function thistle(x: number, z: number, tall: number, size: number, lean: number): Shape[] {
  const top = V(x + lean, tall, z), head = size * 0.24;
  return [
    part(tube([V(x, 0, z), V(x + lean * 0.3, tall * 0.5, z), top], 0.04 * size), leaves[1]),
    ...[0.18, 0.4, 0.62].flatMap((share, i) => [0, 1].map(side => put(fine(part(leaf(0.46 * size * (1.15 - share), 0.16 * size, 0.35), leaves[1 + (i + side) % 2]!)), [x + lean * share * 0.7, tall * share, z], [0.5, i * 1.1 + side * Math.PI + 0.7, 0]))),
    part(ball(head, 0.92), leaves[0], top.x, top.y, top.z),
    // The tuft: rays that open upward, the inner ones paler.
    ...Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, out = Math.sqrt(i / 13), way = V(Math.sin(a) * out * 0.75, 1, Math.cos(a) * out * 0.75).normalize(); return fine(part(new THREE.ConeGeometry(0.055 * size, 0.36 * size, 6).rotateX(Math.PI).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way)), pinks[1 + i % 3]!, top.x + way.x * head * 1.35, top.y + way.y * head * 1.35, top.z + way.z * head * 1.35)); }),
  ];
}
const honeypot = (): Shape[] => {
  const drips = [0.2, 1, 1.7, 2.5, 3.4, 4.3, 5.3];
  return [
    part(new THREE.LatheGeometry([[0, 0], [0.26, 0], [0.4, 0.16], [0.42, 0.36], [0.32, 0.56], [0.3, 0.62], [0.35, 0.68], [0.27, 0.68]].map(([x, y]) => new THREE.Vector2(x, y)), 22), woods[2]),
    part(ball(0.3, 0.42), golds[1], 0, 0.67), part(new THREE.TorusGeometry(0.33, 0.055, 8, 24).rotateX(Math.PI / 2), golds[1], 0, 0.66),
    ...drips.map((a, i) => { const long = 0.12 + 0.1 * ((i * 5) % 3); return part(new THREE.CapsuleGeometry(0.05, long, 4, 8), golds[1], Math.sin(a) * 0.385, 0.6 - long / 2, Math.cos(a) * 0.385); }),
    bare(part(ball(0.08, 0.5), golds[3], 0.1, 0.77, 0.08)),
  ];
};
/** A hive of coiled straw on a stump. */
const skep = (): Shape[] => [
  part(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 14), woods[1], 0, 0.15), part(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 14), woods[3], 0, 0.31),
  ...[0.36, 0.37, 0.35, 0.3, 0.22, 0.11].map((r, i) => part(new THREE.TorusGeometry(r, 0.085, 8, 22).rotateX(Math.PI / 2), i % 2 ? golds[2] : golds[1], 0, 0.4 + i * 0.125)),
  part(ball(0.32, 1.7), golds[0], 0, 0.55), part(ball(0.09), golds[1], 0, 1.1),
  bare(part(new THREE.CircleGeometry(0.1, 16), plums[0], 0.3, 0.52, 0.34, 0.73)),
];
function caps(sizes: readonly number[]): Shape[] {
  const all: Shape[] = [];
  let y = 0, x = 0;
  sizes.forEach((r, i) => {
    const stem = r * 0.55 + 0.1, color = [plums[2], corals[2], violets[2], golds[1]][i % 4]!;
    all.push(part(new THREE.CylinderGeometry(r * 0.42, r * 0.5, stem, 12), stones[4], x, y + stem / 2));
    y += stem; x += (i % 2 ? -1 : 1) * r * 0.12;
    all.push(part(new THREE.SphereGeometry(r, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), color, x, y - 0.02), part(new THREE.CylinderGeometry(r, r * 0.6, 0.06, 20), stones[3], x, y - 0.04));
    for (const [a, up] of [[0.4, 0.5], [1.5, 0.34], [2.4, 0.6], [5.6, 0.4]] as const) { const out = Math.cos(Math.asin(up)) * r; all.push(bare(part(ball(r * 0.13, 0.7), golds[3], x + Math.sin(a) * out, y + up * r * 0.62, Math.cos(a) * out))); }
    y += r * 0.5;
  });
  return all;
}
/** A ring of pebbles that winds inward, which the whirls leave behind. Nobody bumps into it. */
const whorl = (): Shape[] => Array.from({ length: 24 }, (_, i) => { const t = i / 24, a = t * Math.PI * 4.4, r = 0.95 * (1 - t) + 0.1; return part(boulder(0.15 * (1 - t * 0.5), i % 5 + 1), i % 3 ? stones[4] : golds[2], Math.sin(a) * r, 0.03, Math.cos(a) * r); });
const pinwheel = (): Shape[] => [
  part(tube([V(0, 0, 0), V(0.05, 0.6, 0), V(0, 1.15, 0)], 0.045), teals[1]),
  // Petals that all lean the same way, tilted toward the camera.
  ...Array.from({ length: 7 }, (_, i) => put(put(part(new THREE.SphereGeometry(1, 12, 8).scale(0.15, 0.04, 0.27).rotateZ(0.5), i % 2 ? teals[3] : golds[3], 0.06, 0, 0.3), [0, 0, 0], [0, i / 7 * Math.PI * 2, 0]), [0, 1.2, 0], [0.45, 0.73, 0])),
  part(ball(0.12), golds[1], 0, 1.24, 0.03), ...[0.6, 3.4].map(a => put(part(leaf(0.4, 0.16, 0.3), teals[1]), [0, 0.15, 0], [0.5, a, 0])),
];
const BELLS = [[0.34, 1.32, 0.16], [0.56, 1.08, 0.12], [-0.02, 1.3, 0.12]] as const;
const bellflower = (): Shape[] => [
  part(tube([V(0, 0, 0), V(-0.12, 0.6, 0), V(-0.02, 1.35, 0), V(0.32, 1.58, 0), V(0.58, 1.3, 0)], 0.045, 16), teals[1]),
  ...BELLS.map(([x, y, r]) => part(new THREE.LatheGeometry([[0, r * 1.5], [r * 0.55, r * 1.35], [r * 0.75, r * 0.7], [r * 0.85, r * 0.2], [r * 1.25, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 16), teals[3], x, y - r * 0.6)),
  ...[0.2, 2.2, 4.1].map((a, i) => put(part(leaf(0.6, 0.2, 0.4), teals[i % 2 + 1]!), [0, 0.05, 0], [0.7, a, 0])),
];

const ROCK: Tones = [0x545c74, 0x8a93a6, 0xbcc4cc], MOSS = new THREE.Color(0x6f9a4e), PAINT = new THREE.Color(0xb0483e);
/** An old stone that somebody set up to warn others, with an eye on it in faded red. Uneven, sunk into the ground and mossy at its foot and on top. broken: its top has come off. */
const STONES: { readonly [L in BorderLook]: readonly [tall: number, wide: number, lean: number, salt: number, broken?: boolean] } = { watcher: [1.75, 0.46, 0.05, 931], leaner: [1.4, 0.44, 0.3, 941], stump: [0.85, 0.46, -0.06, 951, true] };
const STONE_TURN = 0.733;
/** Its shape without any color, and its eye: how high its middle is, how far it reaches to each side, and where on it a point of the stone lies. */
function warningForm(look: BorderLook) {
  const [tall, wide, lean, salt, broken = false] = STONES[look];
  const own = (a: number, b: number, k: number) => noise(a * 3 + 20, b * 3 + 20, salt + k) - 0.5, eye = tall * (broken ? 0.52 : 0.6), size = wide * 0.76;
  const form = rings(34, 56, (t, a) => {
    const end = broken ? 1 : Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2.4)), square = 1 / (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (1 / 3.2), r = (1.12 - 0.3 * t) * end * (1 + 0.2 * own(Math.cos(a), t * 2 + Math.sin(a), 1)) * square;
    const y = -0.12 + t * (tall + 0.12) + (broken ? t * t * (0.34 * Math.cos(a - 0.5) + 0.16 * own(Math.cos(a) * 2, Math.sin(a) * 2, 2)) : 0);
    return V(-Math.cos(a) * r * wide + lean * t * t, y, Math.sin(a) * r * wide * 0.58);
  });
  return { form, own, wide, eye, size, middle: V(lean * (eye / tall) ** 2, eye, wide * 0.75), eyeAt: (p: THREE.Vector3) => [(p.x - lean * (p.y / tall) ** 2) / size, (p.y - eye) / size] as const };
}
/** The part of it that glows, see border-glow.ts. */
const warningEye = (look: BorderLook) => { const { form, eyeAt, middle, size } = warningForm(look); return eyeShape(form, eyeAt, middle, size, STONE_TURN); };
function warning(look: BorderLook): Shape[] {
  const { form, own, wide, eyeAt } = warningForm(look);
  const stone = soft(form, ROCK, c => {
    const { p, n } = c, green = clamp(1.5 * (0.32 - p.y) + 1.3 * (n.y - 0.45) + 1.6 * own(p.x * 2, p.y * 2 + p.z, 3));
    if (green > 0.25) for (const tone of [c.deep, c.main, c.pale]) tone.lerp(MOSS.clone().multiplyScalar(tone === c.deep ? 0.5 : tone === c.pale ? 1.35 : 1), Math.min(0.85, green * 1.3));
    // An almond around a dot, with three short strokes above it, worn off here and there.
    if (n.z < 0.2) return;
    const [u, v] = eyeAt(p), rim = Math.abs(Math.abs(v) - 0.52 * (1 - u * u)), worn = own(p.x * 3 + 7, p.y * 3, 4) > 0.33, strokes = [-0.55, 0, 0.55].some(s => Math.abs(u - s * (1 + (v - 0.7) * 0.5)) < 0.13 && v > 0.74 - Math.abs(s) * 0.25 && v < 1.08 - Math.abs(s) * 0.25);
    if (!worn && ((Math.abs(u) < 1.04 && rim < 0.15) || Math.hypot(u, v) < 0.25 || strokes)) for (const tone of [c.deep, c.main, c.pale]) tone.lerp(PAINT.clone().multiplyScalar(tone === c.deep ? 0.6 : tone === c.pale ? 1.2 : 1), 0.92);
  });
  const tufts = [[-0.8, 0.3], [0.75, 0.42], [0.1, 0.62]].map(([x, z], i) => soft(petal({ long: 0.26 + i * 0.04, wide: 0.07, thick: 0.012 }).rotateZ((i - 1) * -0.5).translate(x! * wide, 0, z! * wide), [0x2f7446, 0x4a9a54, 0x72b562]));
  return [stone, ...tufts].map(s => put(s, [0, 0, 0], [0, STONE_TURN, 0]));
}

const DRAWN: { readonly [L in LandmarkLook]: (worn?: number) => { solid: Shape[]; glow?: Shape[] } } = {
  ...ISLE_SHAPES,
  tent: () => ({ solid: tent() }), stakes: () => ({ solid: stakes() }), banner: () => ({ solid: banner() }), fire: () => ({ solid: fire() }),
  thistle: () => ({ solid: thistle(0, 0, 1.25, 1.1, 0.08) }), thistles: () => ({ solid: [...thistle(-0.28, 0.05, 1.1, 0.95, -0.08), ...thistle(0.24, -0.16, 1.5, 1.15, 0.1), ...thistle(0.18, 0.3, 0.75, 0.75, 0.06)] }),
  honeypot: () => ({ solid: honeypot() }), skep: () => ({ solid: skep() }), caps: () => ({ solid: caps([0.55, 0.47, 0.38, 0.27]) }), smallcaps: () => ({ solid: caps([0.36, 0.26]) }),
  watcher: () => ({ solid: warning('watcher') }), leaner: () => ({ solid: warning('leaner') }), stump: () => ({ solid: warning('stump') }),
  whorl: () => ({ solid: whorl() }), pinwheel: () => ({ solid: pinwheel() }),
  bellflower: () => ({ solid: bellflower().map(s => put(s, [0, 0, 0], [0, 0.6, 0], 1.45)), glow: BELLS.map(([x, y, r]) => put(part(ball(r * 0.4), golds[2], x, y - r * 0.55), [0, 0, 0], [0, 0.6, 0], 1.45)) }),
};

/** One flame of the campfire, which the picture below stretches and sways. */
const flame = (r: number, tall: number, color: number) => part(new THREE.LatheGeometry([[0, 0], [r * 0.7, tall * 0.08], [r, tall * 0.28], [r * 0.7, tall * 0.55], [r * 0.25, tall * 0.85], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)), 12), color);
const TONGUES = [[0, 0, 1], [-0.17, 0.08, 0.72], [0.16, 0.05, 0.64], [0.02, -0.16, 0.8]] as const;
/** The padlock on a guarded chest: its body and the bow that goes into it. */
const padlock = () => join([part(block(0.3, 0.24, 0.1), golds[1]), part(new THREE.TorusGeometry(0.095, 0.032, 8, 18, Math.PI), stones[3], 0, 0.12)]);
const keyhole = () => join([bare(part(new THREE.CircleGeometry(0.036, 14), INK, 0, 0.02, 0.058)), bare(part(new THREE.PlaneGeometry(0.03, 0.08), INK, 0, -0.03, 0.058))]);
/** It hangs on the front, toward the camera, because the button (E) shows above the chest. `near`: from this close people see it, because from there they know of every imp around it. `opens` is how long it takes to spring off, in milliseconds. It rattles with its chest (client/refused.ts). */
const LOCK = { high: 0.44, out: 0.58, size: 1.5, near: 16, opens: 700, facing: 0.733 } as const;
function live(game: Game): Scene {
  const group = new THREE.Group(), burns = [new Batch(join([bare(flame(0.2, 0.85, corals[2]))]), true), new Batch(join([bare(flame(0.13, 0.56, golds[1]))]), true), new Batch(join([bare(flame(0.07, 0.32, golds[3]))]), true)];
  group.add(...burns.map(b => b.group));
  const eyes = new BorderGlow(game, warningEye), lamps: Lamp[] = [];
  const spirits = new NightSpirits(game);
  group.add(eyes.group, spirits.mesh);
  const signs = new Batch(join(bigSign()));
  group.add(signs.group);
  let drawn = false;
  const lock = [new Batch(padlock()), new Batch(keyhole(), true)], /** By chest: whether it was guarded, and when that last changed. */ kept = new Map<number, { guarded: boolean; freed: number }>(), refused = refusedOf(game);
  group.add(...lock.map(b => b.group));
  /** A lock hangs on every camp's chest while an imp guards it, and springs off with the last one. */
  function locks(now: number) {
    const places: THREE.Matrix4[] = [], you = game.position;
    for (const { id, x, z, state } of game.land.ofKind('camp_chest')) {
      if (state.open || state.wild || Math.hypot(x - you.x, z - you.z) > LOCK.near) { kept.delete(id); continue; }
      let one = kept.get(id);
      if (!one) kept.set(id, one = { guarded: false, freed: -1e9 });
      const guarded = [...fightOf(game).imps.values()].some(imp => imp.hp > 0 && guardsIt(imp, { x, z }, Number(state.near) || undefined));
      if (one.guarded && !guarded) one.freed = now;
      one.guarded = guarded;
      const off = guarded ? 0 : clamp((now - one.freed) / LOCK.opens), t = now - (refused.get(id) ?? -1e9), { shake } = rattleAt(t);
      // Something else than guards keeps it shut, such as what is still to be done in its camp: then the lock only shows for a moment.
      const only = off >= 1, there = only ? Math.min(clamp(t / 90), clamp((LOCK_SHOWS - t) / 200)) : 1 - off ** 3, sprung = only ? 0 : off;
      if (there <= 0) continue;
      places.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, LOCK.facing + sprung * 5, shake * 0.35 + sprung * 0.8, 'YXZ')).scale(V(1, 1, 1).multiplyScalar(LOCK.size * (1 + Math.abs(shake) * 0.25) * there))
        .setPosition(x + Math.sin(LOCK.facing) * LOCK.out + Math.cos(LOCK.facing) * shake * 0.08, heightAt(x, z) + LOCK.high + sprung * 0.9, z + Math.cos(LOCK.facing) * LOCK.out - Math.sin(LOCK.facing) * shake * 0.08));
    }
    for (const b of lock) b.place(places);
  }
  return {
    group, grounded: true, lamps,
    first: () => [eyes.sample(), spirits.sample()],
    welcome() { kept.clear(); eyes.forget(); signs.place([]); },
    news(news) {
      const { big } = news as { big?: readonly { x: number; z: number }[] };
      if (big) signs.place(big.map(({ x, z }) => new THREE.Matrix4().makeTranslation(x, heightAt(x, z), z)));
    },
    frame(now, _elapsed, near) {
      locks(now);
      lamps.length = 0; eyes.frame(now, lamps); spirits.frame(near, lamps);
      const fires = [...game.land.ofKind('landmark')].filter(t => t.state.look === 'fire' && (!near || near(t.x, t.z, 2)));
      if (!fires.length && !drawn) return;
      drawn = fires.length > 0;
      burns.forEach((batch, layer) => batch.place(fires.flatMap(({ x, z }) => TONGUES.map(([dx, dz, size], i) => {
        const beat = now / 1000 * (5 + i) + i * 2 + x, tall = size * (1 + 0.16 * Math.sin(beat) + 0.09 * Math.sin(beat * 2.3)), sway = 0.12 * Math.sin(beat * 0.6);
        // The paler ones stand a little nearer to the camera.
        return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0, sway)).scale(V(size, tall, size)).setPosition(x + dx + layer * 0.07, heightAt(x, z) + 0.12, z + dz + layer * 0.08);
      }))));
    },
  };
}

export const regions = {
  shapes: {
    landmark: { look: ({ look, deck: at, worn }) => (look === 'boards' && isIsle(at) ? `boards:${at}` : Object.hasOwn(DRAWN, String(look)) ? (worn ? `${String(look)}:${Number(worn)}` : String(look)) : null), draw: look => { if (look.startsWith('boards:')) return { solid: join(deck(look.slice(7) as IsleId)) }; const [name, worn] = look.split(':'), { solid, glow } = DRAWN[name as LandmarkLook](Number(worn ?? 0)); return { solid: join(solid), ...(glow && { glow: join(glow) }) }; } },
    // As other chests, with a band of the camp's red around it.
    camp_chest: { look: ({ open, wild }) => (wild ? (open ? 'bared' : 'hoard') : open ? 'open' : 'shut'), draw: look => { if (look === 'hoard' || look === 'bared') return { solid: join(hoard(look === 'bared')) }; return chestShape(look, true); } },
  },
  live,
} satisfies FeatureView;
