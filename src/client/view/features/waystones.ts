// The waystones: two bent old stones on a round foot, and a gem that floats between them in the blue of spirit magic. They look like that to everyone and from everywhere. For whoever can travel to one, rings cut around both stones glow in the same blue.
// Also the light of whoever travels to one: they dissolve into Wim's blue and come together again.
import * as THREE from 'three';
import { DISSOLVES, RETURNS } from '../../../rules/features/waystones';
import { noise } from '../../../rules/forest';
import { between, clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { isRidden, takenIn } from '../../steed/ride';
import { sparklesIn, travelsIn } from '../../waystones';
import { bare, join, put } from '../shapes';
import { petal, rings, soft, times, toward, type Corner, type Tones } from '../soft';
import { WimBody } from '../wim-body';
import type { FeatureView, Scene } from './scene';
import { own, SIZES, WISPS } from './wim';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), C = (c: number) => new THREE.Color(c), TAU = Math.PI * 2, { sin, cos, PI, abs, min, max } = Math;
/** The tones of the world's rocks (scripts/rocks/rock.js), and of what is cut or broken into them. */
const STONE: Tones = [0x5b5466, 0x9f9490, 0xd8c6a8], CRACK = C(0x423c50), LIP = C(0xf0dfbf), WARM = C(0xb59a86), COOL = C(0x85829a), MOSS = [C(0x3f6d42), C(0x6f9d48), C(0xa3c25a)] as const;
const BLUE: Tones = [0x3f8fe0, 0x86c4fb, 0xe4f6ff], RING: Tones = [0x2f86e6, 0x4fa8ff, 0xa6dcff], LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62];
/** It faces the camera. */
const FACES = 0.733;
const rnd = (i: number, s: number) => noise(i * 7.31 + s * 3.7, s * 11.13 + i * 1.7, 961);

/** The paint of the world's rocks: patches of warmer and cooler stone, worn streaks, shade toward the ground, and moss on what faces up. The uneven steps of light come from ink.ts. */
function rocky(shape: THREE.BufferGeometry, seed: number, moss: number, more?: (c: Corner) => void) {
  const made = soft(shape, STONE, c => {
    const { p, n } = c, patch = noise(p.x * 3.1 + p.z * 1.3 + seed, p.y * 2.7 + p.z * 2 + seed, 962), fine = noise((p.x + p.z * 0.6) * 9 + seed, p.y * 17 + p.x * 5, 964);
    if (patch > 0.57) toward(c, WARM, 0.3); else if (patch < 0.4) toward(c, COOL, 0.34);
    if (fine > 0.66) times(c, 0.88); else if (fine < 0.3) times(c, 1.06);
    times(c, 0.74 + 0.26 * between(0, 0.42, p.y));
    more?.(c);
    const green = n.y * 0.55 + 0.5 * between(0.55, 0, p.y) + 1.5 * (noise(p.x * 4.4 + seed, p.z * 4.4 + p.y * 3 + seed, 963) - 0.5);
    if (green > 1.05 - moss) { c.deep.copy(MOSS[0]); c.main.copy(MOSS[1]); c.pale.copy(MOSS[2]); }
  }), pale = made.getAttribute('aPale');
  for (let i = 0; i < pale.count; i++) pale.setX(i, min(1.4, pale.getX(i)) + 6);
  return made;
}
/** A rock with flat sides and worn edges. */
function rock([x, y, z]: readonly [number, number, number], [w, h, d]: readonly [number, number, number], seed: number, moss = 0.3) {
  const planes = Array.from({ length: 14 }, (_, i) => { const up = 1 - 2 * (i + 0.5) / 14, a = i * 2.4 + rnd(i, seed + 2) * 1.2, f = Math.sqrt(1 - up * up); return { n: V(cos(a) * f, up, sin(a) * f), h: 0.76 + 0.26 * rnd(i, seed + 4) }; });
  return rocky(rings(18, 28, (t, a) => {
    const f = sin(t * PI), way = V(-cos(a) * f, -cos(t * PI), sin(a) * f), sum = planes.reduce((s, { n, h: far }) => s + max(0, way.dot(n) / far) ** 30, 0);
    return way.multiplyScalar(sum ** (-1 / 30)).multiply(V(w, h, d)).add(V(x, y, z));
  }), seed, moss);
}
/** The rings that glow: how far up a stone the middle of each is, how wide its light and the cut around it are to each side, all as parts of the stone's height, and how far the light stands out, in tiles. */
const RINGS = { at: [0.27, 0.45, 0.63], light: 0.02, cut: 0.04, out: 0.012 } as const;
/** One of the two stones, from its foot up and around the gem: hewn into flat sides, chipped, and split here and there. side: -1 or 1. The right one has lost its tip. powered: with the cuts for the rings, and their light as shapes of its own. */
function horn(side: number, powered: boolean) {
  const tall = side > 0 ? 1.46 : 1.8, seed = 40 + side * 9, SIDES = 6, PARTS = 5;
  // How far each flat side of each part stands out. The parts meet in uneven ledges.
  const flat = (row: number, k: number) => 0.84 + 0.3 * rnd(row * 7 + k, seed);
  const cracks = [[0.27, 0.9], [0.5, 3.9], [0.72, 2.2]].map(([t, a], i) => ({ t: t! + 0.05 * rnd(i, seed + 3), a: a! + rnd(i, seed + 5), long: 1.1 + rnd(i, seed + 6) }));
  /** How deep a crack is here, from 0 to 1. */
  const split = (t: number, a: number) => cracks.reduce((most, c) => { const along = Math.atan2(sin(a - c.a), cos(a - c.a)), wave = 0.05 * sin(along * 3 + c.a) + 0.05 * (noise(along * 5 + c.a * 3, seed, 966) - 0.5) + along * 0.035; return max(most, (1 - abs(t - c.t - wave) / 0.013) * between(c.long, c.long * 0.6, abs(along))); }, 0);
  const place = new Map<string, number>();
  /** Rings that a hand has cut are never quite level. */
  const sways = (a: number, i: number) => 0.012 * sin(a + i * 1.9 + seed);
  /** Where the stone's side is. more: that much further out, in tiles. */
  const point = (t: number, a: number, more = 0) => {
    const bend = sin(PI * min(1, t * 0.92 + 0.04)), out = side * (0.2 + 0.42 * bend), end = side > 0 ? (t > 0.985 ? 0 : 1) : Math.sqrt(max(0, 1 - max(0, (t - 0.84) / 0.16) ** 2.4));
    const at = t * PARTS + 0.35 * (noise(cos(a) * 1.6 + 9, sin(a) * 1.6 + seed, 967) - 0.5), row = Math.floor(at), on = between(0.86, 1, at - row), turn = (r: number) => 0.5 * rnd(r, seed + 8);
    // Straight sides with worn edges, as something hewn has them.
    const hewn = (r: number) => { let sum = 0; for (let k = 0; k < SIDES; k++) sum += max(0, cos(a - (k / SIDES * TAU + turn(r))) / flat(r, k)) ** 26; return sum ** (-1 / 26); };
    const chip = 0.05 * max(0, noise(cos(a) * 3 + t * 9, sin(a) * 3 + t * 7 + seed, 965) - 0.6) / 0.4, crack = max(0, split(t, a));
    const thick = (0.3 - 0.145 * t) * end * (hewn(row) * (1 - on) + hewn(row + 1) * on) * (1 - chip * 3) - 0.018 * crack * end + more;
    return { crack, p: V(out - cos(a) * thick, 0.08 + t * (tall - 0.08) + (side > 0 ? t ** 6 * 0.14 * cos(a * 1 + 0.6) + 0.03 * t ** 6 * sin(a * 5) : 0), sin(a) * thick * 1.12) };
  };
  const nameOf = (p: THREE.Vector3) => `${p.x.toFixed(5)} ${p.y.toFixed(5)} ${p.z.toFixed(5)}`, cuts = new Set<string>();
  const shape = rings(64, 42, (t, a) => {
    const { p, crack } = point(t, a);
    place.set(nameOf(p), crack);
    if (powered && RINGS.at.some((at, i) => abs(t - at - sways(a, i)) < RINGS.cut)) cuts.add(nameOf(p));
    return p;
  });
  const stone = rocky(shape, seed, 0.12, c => {
    const crack = place.get(nameOf(c.p)) ?? 0, worn = noise(c.p.x * 6 + seed, c.p.y * 6 + c.p.z * 4, 968);
    // Two rings that somebody once cut into each stone, mostly worn away.
    const ring = min(abs(c.p.y - 0.66 - 0.05 * c.p.x), abs(c.p.y - 0.92 + 0.04 * c.p.x));
    if (cuts.has(nameOf(c.p))) toward(c, CRACK, 0.75); else if (crack > 0.15) toward(c, CRACK, min(0.85, crack * 1.4)); else if (ring < 0.026 && worn > 0.42) toward(c, CRACK, 0.55); else if (worn > 0.68 && c.n.y > 0.1) toward(c, LIP, 0.3);
  });
  // Each light is a band around the stone. Its first and last row are inside the stone.
  const lights = powered ? RINGS.at.map((at, i) => bare(soft(rings(4, 42, (k, a) => { const row = Math.round(k * 4), ends = row === 0 || row === 4; return point(at + sways(a, i) + RINGS.light * (row < 2 ? -1 : row > 2 ? 1 : 0), a, ends ? -0.05 : RINGS.out).p; }), RING))) : [];
  return { stone, lights };
}
/** Flat rocks that lean on each other, sunk into the grass. */
const foot = () => [rock([0, 0.05, 0], [0.62, 0.2, 0.56], 11, 0.34), rock([-0.52, 0.06, 0.26], [0.27, 0.21, 0.24], 23, 0.2), rock([0.54, 0.05, 0.2], [0.29, 0.24, 0.26], 37, 0.42), rock([0.16, 0.03, 0.56], [0.23, 0.15, 0.18], 41, 0.1), rock([-0.36, 0.05, -0.42], [0.3, 0.26, 0.24], 53, 0.4), rock([0.4, 0.04, -0.4], [0.26, 0.2, 0.22], 67, 0.3)];
const tufts = () => [[-0.8, 0.36, -0.5], [0.82, 0.4, 0.5], [0.4, 0.68, 0.2], [-0.22, 0.68, -0.2]].map(([x, z, lean], i) => soft(petal({ long: 0.26 + 0.05 * (i % 2), wide: 0.08, thick: 0.012 }).rotateZ(-lean!).translate(x!, 0, z!), LEAF));
/** Eight flat sides. It floats. */
function gem() {
  const shape = new THREE.OctahedronGeometry(0.2).scale(1, 1.6, 1).rotateY(0.5);
  return put(soft(shape, BLUE, c => { if (c.n.y > 0) toward(c, C(0xe4f6ff), 0.3); }), [0, 1.12, 0.02]);
}
const standing = (parts: THREE.BufferGeometry[]) => join(parts.map(s => put(s, [0, 0, 0], [0, FACES, 0])));

/** The light of one traveler: wisps that come off them and rise, or run together where they stand. */
class Way extends WimBody {
  private readonly stuffs = [0, 1, 2].map(i => this.stuff(WISPS, i === 1 ? '-.35' : '.6', 11)); private readonly shine = { value: 0 };
  private readonly aura = this.glow(this.group, this.shine); private readonly under = this.onGround();
  /** k: how far it is, from 0 to 1. big: around a rider and their mount. */
  frame(x: number, z: number, k: number, arrives: boolean, now: number, big: boolean) {
    const time = now / 1000, heart = V(x, big ? 1.25 : 0.62, z), wide = big ? 2.1 : 1, tall = big ? 1.9 : 1, strong = sin(PI * clamp(k)) ** 0.7;
    this.show(heart, time, 0);
    this.aura.position.copy(heart); this.aura.scale.setScalar(1.25 * wide); this.shine.value = 0.6 * strong;
    this.under.position.set(x, 0.03, z); this.under.scale.setScalar(0.01 + 1.8 * wide * strong);
    this.stuffs.forEach((stuff, s) => {
      stuff.mesh.position.copy(heart);
      this.pieces(stuff, 14, i => { const starts = 0.05 + 0.5 * own(i + s * 14, 4), t = (k - starts) / 0.45; return arrives ? 1 - t : t; }, (i, f) => {
        const me = i + s * 14, from = (own(me, 1) - 0.5) * 0.5, high = own(me, 2) * 1.1 - 0.55, turn = me * 2.4 + f * 3.4;
        return { x: (from * (1 - f) + (0.18 + 0.75 * f) * cos(turn) * f) * wide, y: high * tall + 1.25 * f ** 1.3 + 0.16 * sin(turn) * f };
      }, (i, f) => ({ size: (big ? 1.5 : 1) * (0.6 + 0.55 * SIZES[(i + s * 4) % SIZES.length]!) * between(0, 0.15, f) * (1 - 0.6 * f), clear: between(0, 0.1, f) * (1 - between(0.65, 1, f)), long: 0.085, thick: 0.055 }), time);
    });
  }
}
/** The tiny sparkle once you have run past one: a few warm stars that pop up around its gem and are gone again. Warm, because blue is for travelling. ms: how long it takes. */
const SPARKLE = { ms: 850, stars: 9, colors: [0xfffdf2, 0xffe9a6, 0xffd36b] } as const;
class Sparkle {
  readonly mesh: THREE.InstancedMesh; private readonly faces = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, FACES, 0, 'YXZ')); private many = 0;
  constructor() {
    const star = new THREE.Shape(), most = SPARKLE.stars * 3;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 0.2 : 1; star[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r); }
    this.mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), most);
    for (let i = 0; i < most; i++) this.mesh.setColorAt(i, C(SPARKLE.colors[i % 3]!));
    this.mesh.renderOrder = 6; this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  begin() { this.many = 0; }
  /** k: how far it is, from 0 to 1. */
  add(x: number, z: number, k: number) {
    const across = V(1, 0, 0).applyQuaternion(this.faces), up = V(0, 1, 0).applyQuaternion(this.faces), toward = V(0, 0, 1).applyQuaternion(this.faces);
    for (let i = 0; i < SPARKLE.stars && this.many < SPARKLE.stars * 3; i++) {
      const t = clamp((k - 0.4 * rnd(i, 71)) / 0.6), a = i / SPARKLE.stars * TAU + rnd(i, 72), out = (0.3 + 0.45 * rnd(i, 73)) * (0.6 + 0.4 * t), size = (0.14 + 0.14 * rnd(i, 74)) * sin(PI * t);
      const at = V(x, 1.15, z).addScaledVector(across, cos(a) * out).addScaledVector(up, sin(a) * out + 0.25 * t).addScaledVector(toward, 0.6);
      this.mesh.setMatrixAt(this.many++, new THREE.Matrix4().compose(at, this.faces, V(1, 1, 1).multiplyScalar(max(0.0001, size))));
    }
  }
  end() { this.mesh.count = this.many; if (this.many) this.mesh.instanceMatrix.needsUpdate = true; }
}
function live(game: Game): Scene {
  const sparkles = sparklesIn(game), sparkle = new Sparkle(), group = new THREE.Group(), travels = travelsIn(game), taken = takenIn(game), spare = [new Way()], used = new Map<number, Way>();
  group.add(sparkle.mesh, spare[0]!.group); spare[0]!.group.visible = false;
  const done = (who: number) => { taken.delete(who); const way = used.get(who); if (way) { way.group.visible = false; spare.push(way); used.delete(who); } };
  return {
    group, early: true,
    frame(now) {
      sparkle.begin();
      for (const [id, at] of sparkles) {
        const k = (now - at) / SPARKLE.ms, stone = [...game.land.ofKind('waystone')].find(s => s.state.stone === id);
        if (k >= 1 || !stone) sparkles.delete(id); else sparkle.add(stone.x, stone.z, clamp(k));
      }
      sparkle.end();
      for (const who of [...used.keys()]) if (!travels.has(who)) done(who);
      for (const [who, { arrives, at }] of travels) {
        const person = game.people.get(who), k = (now - at) / (arrives ? RETURNS : DISSOLVES);
        // Someone who never arrives is just there again.
        if (!person || (arrives ? k >= 1 : k > 2.5)) { travels.delete(who); done(who); continue; }
        // Those who come back are drawn first where they were, until the news of their place is shown.
        const rides = isRidden(game, who), gone = max(0.001, arrives ? 1 - between(0.3, 1, k) : between(0.22, 0.95, k)), lift = 0.28 * (arrives ? 1 - between(0.4, 1, k) : between(0, 0.9, k));
        // The mount goes with its rider, and its drawing (steed.ts) moves both.
        if (rides) taken.set(who, { gone, lift, leaves: !arrives }); else { taken.delete(who); person.pose = { ...person.pose, gone, lift }; }
        // What is in their hand goes to their back before they come apart.
        person.drawn = arrives ? 0 : Math.min(person.drawn, 1 - between(0, 0.22, k));
        let way = used.get(who);
        if (!way) { used.set(who, way = spare.pop() ?? new Way()); way.begin(); group.add(way.group); }
        way.group.visible = k > 0 && k < 1;
        if (way.group.visible) way.frame(person.shown.x, person.shown.z, k, arrives, now, rides);
      }
    },
  };
}

export const waystones = {
  live,
  shapes: {
    waystone: {
      look: ({ powered }) => (powered ? 'powered' : ''),
      draw: look => {
        const horns = [-1, 1].map(side => horn(side, look === 'powered'));
        return { solid: standing([...foot(), ...horns.map(h => h.stone), ...tufts()]), glow: standing([bare(gem()), ...horns.flatMap(h => h.lights)]) };
      },
    },
  },
} satisfies FeatureView;
