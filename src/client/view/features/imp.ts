// The thistle imp: a plum bud with a big pink thistle for hair, blue eyes and petals for eyebrows. It moves as in the combat prototype.
import * as THREE from 'three';
import { IMP } from '../../../rules/features/imps';
import type { SeenImp } from '../../fight';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';

const { plums, violets, pinks, woods } = COLORS;
const TUFT = [violets[2], pinks[0], pinks[2], 0xf58fbd, 0xffc4dc];
/** The models are made in small units, and the imp is about 1 tile tall. */
const UNIT = 0.0275;
const TAU = Math.PI * 2;
type Three = readonly [number, number, number];
const FLAT: Three = [0, 0, 0];
const ball = (wide = 14, high = 10) => new THREE.SphereGeometry(1, wide, high);
/** A flat, pointed leaf that is closed on all sides, so that it gets a line all round. It points along +y from 0. */
const spike = () => new THREE.SphereGeometry(1, 6, 6).translate(0, 1, 0).scale(1, 0.5, 1);
const piece = (shape: THREE.BufferGeometry, color: number, at: Three, turn: Three = FLAT, size: Three = [1, 1, 1]) => part(put(shape, at, turn, size), color);

/** The body is an egg, and the face lies on it. */
const EGG = { y: 12.5, wide: 10.4, tall: 10.2, deep: 9.4 };
const IRIS = 0x5b86dc, GLINT = 0xb4dcfa, WHITE = 0xffffff, LIP = 0x5a1f48, CHEEK = 0xd69ac0;
/** Puts parts made around 0, looking along +z, onto the egg at x and y, `out` from its skin. */
function onEgg(x: number, y: number, out: number, parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  const { wide, tall, deep } = EGG, h = y - EGG.y, z = Math.sqrt(Math.max(0, 1 - (x / wide) ** 2 - (h / tall) ** 2)) * deep;
  const n = new THREE.Vector3(x / wide ** 2, h / tall ** 2, z / deep ** 2).normalize();
  return parts.map(p => put(p, [x + n.x * out, y + n.y * out, z + n.z * out], [-Math.asin(n.y), Math.atan2(n.x, n.z), 0]));
}
const spot = (color: number, at: Three, size: Three) => bare(piece(ball(14, 10), color, at, FLAT, size));
const fang = (x: number, y: number) => onEgg(x, y, 0.15, [piece(new THREE.ConeGeometry(0.62, 1.2, 8), 0xfffaf0, [0, -0.6, 0], [Math.PI, 0, 0])]);
/** Petals for eyebrows and puffed cheeks. They stay when the eyes squeeze shut. */
const brows = (angry: boolean) => [-1, 1].flatMap(s => [
  ...onEgg(s * 4.4, angry ? 17 : 17.7, 0.3, [piece(new THREE.SphereGeometry(1, 10, 6).translate(0, 1, 0).scale(1, 0.5, 1), violets[2], [s * 2.6, 0.5, 0], [0, 0, s * (angry ? 2.15 : 1.85)], [1.05, 5, 1.1])]),
  ...onEgg(s * 5.6, 10.2, -0.7, [piece(ball(), CHEEK, FLAT, FLAT, [2.3, 1.8, 1.4])]),
]);
/** Wide-set blue eyes and a tiny mouth, which opens when it is about to pounce. */
function face(angry: boolean) {
  const w = 3, h = 3.6;
  const eyes = [-1, 1].flatMap(s => onEgg(s * 5, 13.7, -0.1, [
    piece(ball(24, 16), INK, FLAT, FLAT, [w, h, 1.25]), spot(IRIS, [0, -h * 0.1, 0.42], [w * 0.84, h * 0.8, 1.05]), spot(GLINT, [0, -h * 0.42, 0.66], [w * 0.52, h * 0.34, 0.86]),
    spot(INK, [0, h * 0.1, 0.78], [w * 0.62, h * 0.62, 0.86]), spot(WHITE, [-w * 0.3, h * 0.34, 1.42], [w * 0.29, h * 0.27, 0.36]), spot(WHITE, [w * 0.34, -h * 0.3, 1.4], [w * 0.12, h * 0.11, 0.25]),
  ]));
  const mouth = angry ? onEgg(0, 10, 0, [spot(LIP, FLAT, [1.5, 1.6, 0.5]), spot(pinks[2], [0, -0.72, 0.2], [0.9, 0.64, 0.42])])
    : [-1, 1].flatMap(s => onEgg(s * 0.5, 10.45, 0.05, [bare(piece(new THREE.CapsuleGeometry(0.28, 0.95, 4, 8), INK, FLAT, [0, 0, s * 0.95]))]));
  return [...eyes, ...brows(angry), ...mouth, ...fang(0, angry ? 11.3 : 10.6)];
}
/** Eyes squeezed shut, > <, and a small open mouth. */
const sore = () => [
  ...[-1, 1].flatMap(s => onEgg(s * 4.9, 13.8, 0.1, [-1, 1].map(q => bare(piece(new THREE.CapsuleGeometry(0.75, 3.6, 4, 8), INK, [0, q * 1.15, 0], [0, 0, Math.PI / 2 + s * q * 0.62]))))),
  ...brows(false), ...onEgg(0, 10, 0, [spot(LIP, FLAT, [1.2, 1.2, 0.5])]),
];

function shapes() {
  const torso = [
    piece(ball(32, 24), plums[2], [0, 12.5, 0], FLAT, [10.4, 10.2, 9.4]),
    piece(ball(), plums[0], [0, 20, -1.6], FLAT, [6.8, 3, 6]),
  ];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const a = (i + row * 0.5) / 9 * TAU;
    if (Math.cos(a) > 0.45) continue; // not over the face
    torso.push(piece(spike(), plums[row]!, [Math.sin(a) * (8.6 - row * 1.6), 17 + row * 2.4, Math.cos(a) * (7.8 - row * 1.4)], [2.35, a, 0], [2.9, 9, 0.9]));
  }

  const calm = face(false), angry = face(true), ouch = sore();
  const tuft = TUFT.flatMap((color, k) => {
    const count = [12, 11, 9, 7, 3][k]!, up = [0.2, 0.48, 0.78, 1.08, 1.4][k]!, long = [11, 13.5, 15, 16, 16][k]!;
    return Array.from({ length: count }, (_, i) => {
      const a = (i + k * 0.5) / count * TAU, short = Math.cos(a) > 0.4 && k < 2 ? 0.62 : 1;
      return piece(spike(), color, [Math.sin(a) * (4 - k * 0.8), k * 0.5, Math.cos(a) * (4 - k * 0.8)], [Math.PI / 2 - up, a, 0], [1.75, long * short * (0.92 + (i * 7 % 5) * 0.04), 1]);
    });
  });
  const arm = (s: number) => join([
    piece(new THREE.CapsuleGeometry(1.4, 6, 3, 7), plums[0], [s * 3.6, 0, 0], [0, 0, Math.PI / 2]),
    ...[-0.65, 0, 0.65].map(q => piece(spike(), plums[1], [s * 6.4, 0, 0], [Math.PI / 2, s * Math.PI / 2 + q, 0], [1.3, 5.6, 0.8])),
  ]);
  return { torso: join(torso), calm: join(calm), angry: join(angry), ouch: join(ouch), tuft: join(tuft), foot: piece(ball(10, 7), woods[0], [0, 1.7, 1.4], FLAT, [3.1, 2, 4.4]), left: arm(1), right: arm(-1) };
}
let made: ReturnType<typeof shapes> | null = null;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => t * t * (3 - 2 * t), out3 = (t: number) => 1 - (1 - t) ** 3;

// Marked like people, so that nobody's see-through version shows on top of an imp.
const FILL = inkFill(marks(PERSON | SOLID)), LINE = inkLine(marks(PERSON | SOLID));

export class ImpFigure {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hair = new THREE.Group();
  /** Drawn over the imp when it is hit, and while it is about to jump. */
  private readonly flash = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private readonly calm; private readonly angry; private readonly ouch; private readonly feet; private readonly arms;
  private stride = 0;

  constructor() {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => {
      const whole = new THREE.Group();
      for (const [paint, order] of [[shadow, 0], [FILL, 1], [LINE, 1], [this.flash, 2]] as const) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); }
      to.add(whole);
      return whole;
    };
    this.group.add(this.body);
    add(s.torso, this.body);
    this.calm = add(s.calm, this.body); this.angry = add(s.angry, this.body); this.ouch = add(s.ouch, this.body);
    this.hair.position.set(0, 21.8, -2.4); this.body.add(this.hair); add(s.tuft, this.hair);
    this.feet = [add(s.foot, this.group), add(s.foot, this.group)];
    this.arms = [add(s.left, this.body), add(s.right, this.body)];
    this.arms.forEach((a, i) => a.position.set(i ? -8.6 : 8.6, 12.5, 1));
    this.body.rotation.order = 'YXZ';
    this.group.scale.setScalar(UNIT);
  }
  dispose() { this.flash.dispose(); }

  /** The poses follow the prototype, state by state. Heights are in the model's units. */
  pose(imp: SeenImp, now: number, seconds: number) {
    const time = now / 1000 + imp.id * 1.7, t = imp.t / 1000, sinceHit = (now - imp.hitAt) / 1000, sp = Math.min(1, imp.speed / IMP.speed);
    // Your own punch shows at once, and the server's answer follows.
    const state = sinceHit < 0.25 && imp.state !== 'dead' && !(imp.mad && imp.state !== 'hurt') ? 'hurt' : imp.state;
    let tall = 1, y = 0, pitch = 0, roll = 0, turn = 0, flare = 0, arms = 0, armX = 0, hot = 0, spin = 0, walk = 0;
    this.stride += imp.speed * seconds * 3.6;
    switch (state) {
      case 'idle': case 'chase': {
        const run = state === 'chase' ? 1 : 0.6, up = Math.abs(Math.sin(this.stride));
        walk = sp;
        y = up * 4.5 * sp * run; tall = 1 + (up - 0.5) * 0.12 * sp + (1 - sp) * Math.sin(time * 2.4) * 0.025;
        pitch = 0.16 * sp * run; roll = Math.sin(this.stride) * 0.1 * sp; turn = (1 - sp) * Math.sin(time * 0.9) * 0.3; arms = 0.35 * run; armX = Math.sin(this.stride) * 0.5 * sp;
        break;
      }
      case 'wind': {
        const q = clamp(imp.t / IMP.wind), e = out3(Math.min(1, q * 1.6)), last = imp.t > IMP.wind - IMP.lock;
        tall = 1 - 0.3 * e; pitch = -0.3 * e; roll = Math.sin(time * 48) * 0.035 * q; flare = e * 1.1 + (last ? 0.4 : 0); arms = e;
        hot = last ? 0.5 : (imp.mad ? 0.36 : 0.2) * e * (0.5 + 0.5 * Math.sin(t * 24));
        break;
      }
      case 'pounce': { const q = clamp(imp.t / IMP.pounce); y = Math.sin(q * Math.PI) * 13; tall = 1.1; pitch = 0.75 - 0.4 * q; arms = 1.3; armX = -1.1; flare = -0.35; hot = 0.2; break; }
      case 'tired': { const q = clamp(imp.t / IMP.tired); tall = 1 - 0.26 * Math.exp(-t * 7) + Math.sin(time * 11) * 0.03; roll = Math.sin(t * 9) * 0.12 * (1 - q); turn = Math.sin(t * 7) * 0.25 * (1 - q); flare = -0.3 * (1 - q); arms = -0.3; break; }
      case 'hurt': { const q = clamp(Math.min(imp.state === 'hurt' ? imp.t / IMP.hurt : 0, sinceHit / 0.5) || sinceHit / 0.5), e = 1 - smooth(q); y = Math.sin(Math.min(1, q * 1.5) * Math.PI) * 5; pitch = -0.5 * e; arms = 1.2 * e; flare = 0.5 * e; break; }
      case 'dead': { const q = clamp(imp.t / 220); y = Math.sin(q * 1.6) * 14; pitch = -0.9 * q; spin = q * 5; tall = 1 + q * 0.15; arms = 1.4; flare = 0.8; break; }
      case 'sprout': { const q = clamp(imp.t / IMP.sprout), u = (q - 0.45) / 0.55 - 1, e = q < 0.45 ? 0.32 * out3(q / 0.45) : 0.32 + 0.68 * (1 + 2.4 * u ** 3 + 1.4 * u ** 2); y = -30 * (1 - e); roll = q < 0.55 ? Math.sin(time * 40) * 0.05 : 0; flare = q < 0.5 ? -0.35 : 0.3 * (1 - q); arms = 1 - q; break; }
    }
    // A hit squashes it for a moment, and nudges it before the server's push arrives.
    const squash = sinceHit < 0.4 ? -0.42 * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26) : 0, nudge = 0.24 * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    // It trembles while the hit holds the picture.
    const shiver = sinceHit < 0.1 ? Math.sin(now * 0.11) * 0.05 : 0;
    tall *= 1 + squash;
    const wide = 1 / Math.sqrt(Math.max(0.4, tall));
    this.group.visible = !(imp.state === 'dead' && imp.t > 220);
    this.group.position.set(imp.x + Math.sin(imp.hitDir) * nudge + Math.cos(imp.hitDir) * shiver, 0, imp.z + Math.cos(imp.hitDir) * nudge - Math.sin(imp.hitDir) * shiver);
    this.group.rotation.y = imp.facing + spin;
    this.body.position.y = y; this.body.scale.set(wide, tall, wide); this.body.rotation.set(pitch - 0.2, turn, roll);
    this.hair.scale.set(1 + flare * 0.34, 1 + Math.abs(flare) * 0.14, 1 + flare * 0.34); this.hair.rotation.x = -pitch * 0.6 - 0.1;
    this.arms[0]!.rotation.set(0, armX, arms * 0.9 - 0.35); this.arms[1]!.rotation.set(0, armX, -arms * 0.9 + 0.35);
    const w = Math.sin(this.stride) * walk, air = y > 1 ? y * 0.8 : 0, under = state === 'sprout' ? y : 0;
    this.feet[0]!.position.set(4.4, Math.max(0, w) * 3 + air + under, w * 5); this.feet[1]!.position.set(-4.4, Math.max(0, -w) * 3 + air + under, -w * 5);
    // Also when it is too mad to stop, or those hits would seem to do nothing.
    const sore = state === 'hurt' || state === 'dead' || sinceHit < 0.25;
    const angry = !sore && (state === 'wind' || state === 'pounce');
    this.ouch.visible = sore; this.angry.visible = angry; this.calm.visible = !sore && !angry;
    const blink = 1.6 - sinceHit * 11;
    this.flash.color.set(blink > hot ? COLORS.golds[3] : COLORS.corals[2]); this.flash.opacity = Math.min(1, Math.max(blink, hot));
    this.flash.visible = this.flash.opacity > 0.01;
  }
}
