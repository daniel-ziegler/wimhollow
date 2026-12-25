// The thistle cub: a lion cub on four paws, with a golden thistle for a mane. Modeled in tiles, looking along +z.
import * as THREE from 'three';
import { AMBUSH, CUB } from '../../../rules/features/kinds/cub';
import type { SeenImp } from '../../fight';
import { ball, eye, onEgg, petal, spot, type Egg } from '../face';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';

/** Yellow all over, with deep orange around the mane, so that it stands out from grass and sand. Its violet eyes are the opposite of yellow. */
const FUR = 0xf7c040, LEGS = 0xe39c30, PAWS = 0xfff0bd, MANE = [0xd4682a, 0xf0962f, 0xffc93f, 0xffeb94] as const, BROW = 0xb9552a, BLUSH = 0xf28a5e, IRIS = 0x6a4bb0, GLINT = 0xb79cf0;
const TAU = Math.PI * 2;
type Three = readonly [number, number, number];
const NONE: Three = [0, 0, 0];
/** A bent, tapering tube. */
function tube(points: readonly Three[], thick: (t: number) => number, rows = 14, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), shape = new THREE.TubeGeometry(curve, rows, 1, sides), at = shape.getAttribute('position');
  for (let row = 0; row <= rows; row++) {
    const mid = curve.getPointAt(row / rows), r = thick(row / rows);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) at.setXYZ(i, mid.x + (at.getX(i) - mid.x) * r, mid.y + (at.getY(i) - mid.y) * r, mid.z + (at.getZ(i) - mid.z) * r);
  }
  return shape;
}

/** Collects parts, some of them inside others that are moved and turned. */
class Sculpture {
  private readonly parts: THREE.BufferGeometry[] = [];
  private frame = new THREE.Matrix4();
  add(shape: THREE.BufferGeometry, color: number, at: Three = NONE, turn: Three = NONE, size: Three = [1, 1, 1]) { this.parts.push(part(put(shape, at, turn, size).applyMatrix4(this.frame), color)); }
  /** Finished parts. */
  take(parts: THREE.BufferGeometry[]) { this.parts.push(...parts.map(p => put(p).applyMatrix4(this.frame))); }
  /** Without an ink line of its own. */
  mark(shape: THREE.BufferGeometry, color: number, at: Three = NONE, turn: Three = NONE, size: Three = [1, 1, 1]) { this.add(shape, color, at, turn, size); bare(this.parts.at(-1)!); }
  in(at: Three, turn: Three, build: () => void) {
    const { frame } = this;
    this.frame = frame.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    build();
    this.frame = frame;
  }
  done() { return join(this.parts); }
}
const sculpt = (build: (s: Sculpture) => void) => { const s = new Sculpture(); build(s); return s.done(); };
const both = (build: (side: number) => void) => { build(-1); build(1); };

/** The head is an egg of this size around its middle. */
const HEAD: Three = [0.29, 0.25, 0.24], EGG: Egg = { at: NONE, size: HEAD };
const EYE = { x: 0.133, y: 0.005, wide: 0.083, high: 0.095 }, MOUTH = 0.075, DARK = 0x5a1f48;
const tooth = (y = -0.02) => part(put(new THREE.ConeGeometry(0.018, 0.042, 6), [0, y, 0], [Math.PI, 0, 0]), 0xfffaf0);
/** A cat's mouth, with two small teeth. */
function smile(s: Sculpture, my: number) {
  const k = MOUTH;
  both(side => {
    const line = [[0.9, 0.2], [0.65, -0.2], [0.25, -0.2], [0, 0.18]].map(([a, b]): Three => { const x = side * a! * k, y = my + b! * k; return [x, y, Math.sqrt(1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2) * HEAD[2] + 0.002]; });
    s.mark(tube(line, t => 0.011 * (0.6 + 0.4 * Math.sin(Math.PI * t)), 12, 5), INK);
    s.take(onEgg(EGG, side * 0.45 * k, my - 0.22 * k, 0.004, [tooth()]));
  });
}
/** Eyes squeezed shut, with rosy cheeks: very pleased with itself. */
function shut(s: Sculpture) {
  both(side => {
    const lid = Array.from({ length: 5 }, (_, i): Three => { const u = i / 2 - 1; return [u * 0.066, 0.03 * (1 - u * u) - 0.012, 0.012]; });
    s.take(onEgg(EGG, side * EYE.x, EYE.y, 0.004, [bare(part(tube(lid, t => 0.015 * (0.65 + 0.35 * Math.sin(Math.PI * t)), 12, 6), INK)), spot(BLUSH, [side * 0.045, -0.07, 0], [0.05, 0.03, 0.012])]));
  });
  smile(s, -0.115);
}
/** Big violet eyes under petal brows. Raised brows make it curious. When it is fierce, they come down and the mouth opens. */
function face(s: Sculpture, fierce: boolean) {
  const { wide: w, high: h } = EYE, k = MOUTH, my = fierce ? -0.125 : -0.13;
  both(side => {
    const brow = part(put(petal(), [side * w * 0.86, h * (fierce ? 0.98 : 1.38), w * 0.42], [-0.12, 0, side * (fierce ? 2.12 : 1.45)], [w * 0.36, w * 1.75, w * 0.34]), BROW);
    s.take(onEgg(EGG, side * EYE.x, EYE.y, -w * 0.05, [...eye(w, h, IRIS, GLINT), brow]));
  });
  if (fierce) {
    s.take(onEgg(EGG, 0, my, 0, [spot(DARK, NONE, [k * 0.85, k * 0.62, 0.014]), spot(COLORS.pinks[2], [0, -k * 0.28, 0.006], [k * 0.5, k * 0.27, 0.012])]));
    both(side => s.take(onEgg(EGG, side * 0.45 * k, my + 0.5 * k, 0.004, [tooth()])));
  } else smile(s, my);
}

/** Where the legs and the tail begin, and the middle of the head, from the middle of the belly. */
const BELLY = 0.27, FRONT: Three = [0.12, 0, 0.15], BACK: Three = [0.13, -0.01, -0.36], TAIL: Three = [0, 0.05, -0.49], NECK: Three = [0, 0.24, 0.31];
/** How far down a paw is from where its leg begins. */
const LEG = 0.225;

function shapes() {
  const leg = (side: number, back: boolean) => sculpt(s => {
    s.add(tube([NONE, [side * 0.03, -0.12, back ? -0.02 : 0.04], [side * 0.02, -LEG, back ? 0.0 : 0.05]], t => 0.074 - 0.014 * t), LEGS);
    s.add(ball(14, 10), PAWS, [side * 0.02, -LEG + 0.005, back ? 0.03 : 0.09], NONE, [0.072, 0.05, 0.088]);
  });
  // Many thin petals of uneven length, like fluff. Only the longest have an ink line, or it would look like wire.
  const rings = [[30, 0.27, -0.6, 0, MANE[0]], [30, 0.265, -0.4, 0.5, MANE[1]], [28, 0.235, -0.18, 0, MANE[1]], [27, 0.2, 0.02, 0.5, MANE[2]], [24, 0.15, 0.25, 0, MANE[3]]] as const;
  const uneven = (i: number, k: number) => (Math.sin(i * 12.99 + k * 78.2) * 43758.5) % 1;
  return {
    body: sculpt(s => s.add(ball(22, 16), FUR, [0, 0, -0.1], NONE, [0.19, 0.175, 0.42])),
    front: [leg(-1, false), leg(1, false)], back: [leg(-1, true), leg(1, true)],
    tail: sculpt(s => {
      s.add(tube([NONE, [0.08, 0.04, -0.2], [0.2, 0.23, -0.26]], t => 0.035 - 0.008 * t), FUR);
      s.in([0.2, 0.22, -0.26], [0, 0, -0.35], () => ([[8, 0.35, 0.18, MANE[0]], [7, 0.75, 0.21, MANE[1]], [5, 1.1, 0.23, MANE[2]], [2, 1.4, 0.24, MANE[3]]] as const).forEach(([count, up, long, color], k) => {
        for (let i = 0; i < count; i++) { const a = (i + k * 0.5) / count * TAU; s.add(petal(6), color, [Math.sin(a) * 0.04, 0, Math.cos(a) * 0.04], [Math.PI / 2 - up, a, 0], [0.034, long, 0.02]); }
      }));
    }),
    mane: sculpt(s => rings.forEach(([count, long, tilt, off, color], k) => {
      for (let i = 0; i < count; i++) s.in(NONE, [0, 0, (i + off + uneven(i, k) * 0.3) / count * TAU], () => s[k < 2 ? 'add' : 'mark'](petal(5, 4), color, [0, 0.17, -0.15 + k * 0.03], [tilt + uneven(i, k + 7) * 0.16, 0, 0], [0.034, long * (1 + uneven(i, k + 3) * 0.16), 0.024]));
    })),
    head: sculpt(s => {
      s.add(ball(24, 18), FUR, NONE, NONE, HEAD);
      both(side => {
        s.in([side * 0.19, 0.2, 0.04], [0, 0, -side * 0.5], () => { s.add(ball(12, 10), FUR, NONE, NONE, [0.085, 0.09, 0.05]); s.mark(ball(12, 8), BLUSH, [0, 0.005, 0.035], NONE, [0.05, 0.055, 0.03]); });
        s.take(onEgg(EGG, side * 0.203, -0.09, 0, [spot(BLUSH, NONE, [EYE.wide * 0.55, EYE.wide * 0.32, 0.008])]));
      });
      s.mark(ball(12, 8), 0x5a2a4d, [0, -0.08, 0.232], NONE, [0.03, 0.02, 0.02]);
    }),
    shut: sculpt(shut), calm: sculpt(s => face(s, false)), fierce: sculpt(s => face(s, true)),
    ouch: sculpt(s => {
      both(side => s.take(onEgg(EGG, side * EYE.x, EYE.y, 0.012, [-1, 1].map(q => bare(part(put(new THREE.CapsuleGeometry(0.017, 0.085, 3, 6), [0, q * 0.026, 0], [0, 0, Math.PI / 2 + side * q * 0.55]), INK))))));
      s.take(onEgg(EGG, 0, -0.125, 0, [spot(DARK, NONE, [0.035, 0.04, 0.014])]));
    }),
  };
}
let made: ReturnType<typeof shapes> | null = null;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => t * t * (3 - 2 * t), out3 = (t: number) => 1 - (1 - t) ** 3;
/** Runs a little past its end and back. */
const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Marked like people, so that nobody's see-through version shows on top of a cub.
const FILL = inkFill(marks(PERSON | SOLID)), LINE = inkLine(marks(PERSON | SOLID));

/** Three thin crescents, one above the other, in front of it. */
const claws = () => {
  const s = new THREE.Shape(), wide = 1.3;
  s.absarc(0, 0, 0.95, Math.PI / 2 - wide, Math.PI / 2 + wide, false); s.absarc(0, -0.13, 0.99, Math.PI / 2 + wide * 0.94, Math.PI / 2 - wide * 0.94, true);
  return join([0, 1, 2].map(i => new THREE.ShapeGeometry(s, 14).rotateX(Math.PI / 2).scale(1 - i * 0.09, 1, 1 - i * 0.09).translate(0, 0.62 - i * 0.17, 0).toNonIndexed()));
};

export class CubFigure {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  /** Drawn over the cub when it is hit, and while it is about to jump. */
  private readonly flash = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private readonly mane; private readonly tail; private readonly front; private readonly back;
  private readonly faces;
  private readonly claws = new THREE.Mesh(claws(), new THREE.MeshBasicMaterial({ color: 0xfffdf0, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  private stride = 0;

  constructor() {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D, at: Three = NONE) => {
      const whole = new THREE.Group();
      for (const [paint, order] of [[shadow, 0], [FILL, 1], [LINE, 1], [this.flash, 2]] as const) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); }
      whole.position.set(...at); to.add(whole);
      return whole;
    };
    this.claws.visible = false; this.claws.renderOrder = 3;
    this.group.add(this.body, this.claws); this.body.add(this.head); this.head.position.set(...NECK);
    this.body.rotation.order = this.head.rotation.order = 'YXZ';
    add(s.body, this.body); add(s.head, this.head);
    this.mane = add(s.mane, this.head); this.tail = add(s.tail, this.body, TAIL);
    this.faces = { shut: add(s.shut, this.head), calm: add(s.calm, this.head), fierce: add(s.fierce, this.head), ouch: add(s.ouch, this.head) };
    this.front = s.front.map((shape, i) => add(shape, this.body, [i ? FRONT[0] : -FRONT[0], FRONT[1], FRONT[2]]));
    this.back = s.back.map((shape, i) => add(shape, this.body, [i ? BACK[0] : -BACK[0], BACK[1], BACK[2]]));
  }
  dispose() { this.flash.dispose(); this.claws.geometry.dispose(); this.claws.material.dispose(); }

  /** Three curved lines in the air where it slashed. They run from one side to the other and fade. */
  private slashed(ms: number) {
    const q = clamp((ms - AMBUSH.swipe + 40) / 240);
    this.claws.visible = q > 0 && q < 1;
    this.claws.material.opacity = 0.95 * (1 - q ** 3); this.claws.rotation.set(0, mix(-0.8, 0.4, out3(q)), 0.22); this.claws.scale.setScalar(1.25 + 0.4 * out3(q));
  }

  pose(imp: SeenImp, now: number, seconds: number) {
    const time = now / 1000 + imp.id * 1.7, t = imp.t / 1000, sinceHit = (now - imp.hitAt) / 1000;
    // Your own punch shows at once, and the server's answer follows.
    const state = sinceHit < 0.25 && imp.state !== 'dead' && !(imp.mad && imp.state !== 'hurt') ? 'hurt' : imp.state;
    /** y: how far the belly is above its place. air: 1 when the legs hang free. reach: front paws forward and back paws behind. swing: how far the legs go in a step. */
    let y = 0, pitch = 0, roll = 0, turn = 0, air = 0, reach = 0, swing = 0, nod = 0, look = 0, flare = 0, lash = 0.35, hot = 0, spin = 0, size = 1, paw = 0, mood: 'calm' | 'fierce' | 'shut' = 'calm';
    this.stride += imp.speed * seconds * 3.4;
    const run = state === 'chase' || state === 'rush' ? clamp((imp.speed - 1.4) / 1.4) : 0;
    switch (state) {
      case 'idle': case 'chase': case 'rush': {
        const go = clamp(imp.speed / CUB.stroll);
        swing = go * mix(0.5, 0.85, run);
        // Running, it bounds: up from the back paws, down on the front ones.
        y = Math.max(0, Math.sin(this.stride)) * 0.1 * run + (1 - go) * Math.sin(time * 2.6) * 0.006; pitch = Math.cos(this.stride) * 0.16 * run;
        nod = -pitch * 0.7 + 0.12 * run + Math.sin(this.stride * 2) * 0.04 * go * (1 - run); look = (1 - go) * Math.sin(time * 0.8) * 0.45; flare = 0.06 * run; lash = mix(0.35, 0.6, run); if (state === 'rush' || (imp.mad && state === 'chase')) { lash = 1.1; flare = 0.14; mood = 'fierce'; }
        break;
      }
      case 'wind': {
        // Down in front with its back up, wiggling, as cats do.
        const q = clamp(imp.t / CUB.wind), e = out3(Math.min(1, q * 1.8)), last = imp.t > CUB.wind - CUB.lock;
        y = -0.075 * e; pitch = 0.26 * e; nod = -0.3 * e; turn = last ? 0 : Math.sin(t * 38) * 0.11 * e; flare = e * 0.16 + (last ? 0.1 : 0); lash = 1.1; mood = 'fierce';
        hot = last ? 0.5 : 0.2 * e * (0.5 + 0.5 * Math.sin(t * 28));
        break;
      }
      case 'pounce': { const q = clamp(imp.t / CUB.pounce); y = Math.sin(q * Math.PI) * 0.36; pitch = mix(-0.5, 0.35, smooth(q)); nod = -pitch * 0.9; air = Math.sin(Math.min(1, q * 1.2 + 0.1) * Math.PI) ** 0.5; reach = 1; flare = 0.15; hot = 0.2; mood = 'fierce'; break; }
      // Very pleased with itself: it hops from paw to paw and wags.
      case 'tired': { const e = 1 - smooth(clamp((imp.t / CUB.tired - 0.75) / 0.25)); y = Math.abs(Math.sin(t * 10)) * 0.13 * e; roll = Math.sin(t * 10) * 0.16 * e; nod = -0.12 * e; look = Math.sin(t * 10) * 0.2 * e; air = Math.abs(Math.sin(t * 10)) * 0.5 * e; lash = 1.2; mood = t < 0.62 ? 'shut' : 'calm'; break; }
      // Ready to jump: chest on the ground, back end up, eyes on you. It sways slowly from paw to paw.
      case 'lurk': { const e = back(clamp(imp.t / 260)); y = -0.07 * e; pitch = 0.3 * e; nod = -0.34 * e; turn = Math.sin(time * 2.4) * 0.07 * e; roll = Math.sin(time * 2.4) * 0.05 * e; flare = 0.1 * e + Math.sin(time * 5) * 0.02; lash = 0.75; mood = 'fierce'; break; }
      // Your back is turned! Lower still, and a fast wiggle.
      case 'peek': { const e = clamp(imp.t / 120); y = -0.07 - 0.02 * e; pitch = 0.3 + 0.06 * e; nod = -0.34 - 0.06 * e; turn = Math.sin(t * 42) * 0.15 * e; flare = 0.1 + 0.12 * e; lash = 1.1; mood = 'fierce'; if (imp.mad) hot = 0.35 * e * (0.5 + 0.5 * Math.sin(t * 30)); break; }
      // Up on its back paws, and one front paw comes round.
      case 'slash': { const e = clamp(imp.t / (AMBUSH.swipe * 0.7)), hit = smooth(clamp((imp.t - AMBUSH.swipe * 0.7) / 110)), rest = clamp((imp.t - 320) / 100); y = 0.16 * Math.sin(Math.PI * clamp(imp.t / 330)); pitch = -0.55 * e * (1 - hit) + 0.12 * hit * (1 - rest); turn = mix(0.5 * e, -0.55, hit) * (1 - rest); nod = -pitch * 0.7; air = 0.75 * (1 - rest) * e; reach = 0.35; paw = mix(e, -0.4, hit) * (1 - rest); flare = 0.2; mood = 'fierce'; break; }
      case 'hurt': { const q = clamp(sinceHit < 0.5 ? sinceHit / 0.42 : imp.t / CUB.hurt), e = 1 - smooth(q); y = Math.sin(Math.min(1, q * 1.5) * Math.PI) * 0.14; pitch = -0.4 * e; nod = -0.25 * e; air = e; reach = 0.4 * e; flare = 0.2 * e; break; }
      case 'dead': { const q = clamp(imp.t / 220); y = Math.sin(q * 1.6) * 0.4; pitch = -0.8 * q; spin = q * 6; air = 1; reach = 0.6; flare = 0.3; size = 1 - 0.25 * q; break; }
      case 'sprout': { const q = clamp(imp.t / CUB.sprout), u = q - 1, e = 1 + 2.2 * u ** 3 + 1.2 * u ** 2; size = Math.max(0.01, e); y = Math.sin(q * Math.PI) * 0.18; air = Math.sin(q * Math.PI); flare = 0.2 * (1 - q); break; }
    }
    // A hit squashes it for a moment, and nudges it before the server's push arrives. It trembles while the hit holds the picture.
    const squash = sinceHit < 0.4 ? -0.36 * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26) : 0, nudge = 0.24 * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    const shiver = sinceHit < 0.1 ? Math.sin(now * 0.11) * 0.05 : 0, wide = 1 / Math.sqrt(1 + squash);
    this.group.visible = !(imp.state === 'dead' && imp.t > 220);
    this.group.position.set(imp.x + Math.sin(imp.hitDir) * nudge + Math.cos(imp.hitDir) * shiver, 0, imp.z + Math.cos(imp.hitDir) * nudge - Math.sin(imp.hitDir) * shiver);
    this.group.rotation.y = imp.facing + spin; this.group.scale.set(wide * size, (1 + squash) * size, wide * size);
    this.body.position.y = BELLY + y; this.body.rotation.set(pitch, turn, roll);
    this.head.rotation.set(nod - 0.45, look + 0.06, 0.05); this.mane.scale.setScalar(1 + flare);
    this.tail.rotation.set(-0.3 * air, Math.sin(time * (lash > 1 ? 17 : 3.5 + run * 6)) * lash, 0);
    const legs = (pair: readonly THREE.Group[], at: Three, hind: boolean) => pair.forEach((leg, i) => {
      // Strolling, opposite legs go together. Running, both front paws do, and then both back ones.
      const beat = mix((i === 0) === hind ? 0 : Math.PI, hind ? Math.PI + i * 0.5 : i * 0.5, run), step = Math.sin(this.stride + beat) * swing, lift = Math.max(0, Math.cos(this.stride + beat)) * swing;
      const free = hind ? 1.15 * reach : -1.35 * reach, high = BELLY + y + at[1] * Math.cos(pitch) - at[2] * Math.sin(pitch);
      leg.rotation.x = mix(-step - pitch, free, air);
      // On the ground a leg is as long as it has to be.
      leg.scale.y = mix(Math.max(0.35, (high - 0.035 - lift * 0.09) / LEG), 1, air);
    });
    legs(this.front, FRONT, false); legs(this.back, BACK, true);
    this.front[1]!.rotation.x -= paw * 1.5; this.front[1]!.rotation.z = paw * 0.7; this.slashed(imp.state === 'slash' ? imp.t : 0);
    const sore = state === 'hurt' || state === 'dead';
    this.faces.ouch.visible = sore; for (const m of ['calm', 'fierce', 'shut'] as const) this.faces[m].visible = !sore && mood === m;
    const blink = 1.6 - sinceHit * 11;
    this.flash.color.set(blink > hot ? 0xffffff : COLORS.corals[2]); this.flash.opacity = Math.min(1, Math.max(blink, hot));
    this.flash.visible = this.flash.opacity > 0.01;
  }
}
