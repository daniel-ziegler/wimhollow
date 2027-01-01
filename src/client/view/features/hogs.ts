// Draws the thistlehogs: a cream face, four feet and thistle petals for spines. Frightened, they put the petals up and tuck their face in.
// It also draws whoever pets one.
import * as THREE from 'three';
import { known } from '../settle';
import { HOG, HOG_STATES, type HogNews, type HogState } from '../../../rules/features/hogs';
import { wrap } from '../../../rules/features/imps';
import { fightOf } from '../../fight';
import type { Game, Person } from '../../game';
import { pettingIn, stroke } from '../../petting';
import { ball, even, eye, MARK, onEgg, petal, piece, spot } from '../face';
import { fuse } from '../fused';
import { Batch, inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { footingAt } from '../forest/soil';
import { COLORS } from '../palette';
import { bare, join } from '../shapes';
import type { FeatureView, Scene } from './scene';
import { clamp, smooth } from '../../../rules/numbers';

/** Blue like a globe thistle, so that nobody takes one for an imp or a cub, which are pink. The petals go from tail to head. */
const BLUES = { under: 0x4d7fb8, petals: [COLORS.violets[0], 0x7f83dc, 0xa3aef0, 0xd6defc], coat: 0x4b4a80, soft: 0x8b8fe0, rim: 0x2a2850 } as const;
const { woods } = COLORS, FUR = 0xfbeed2, NOSE = 0x5a2a4d;
const FLAT = [0, 0, 0] as const;
/** The parts are in tiles. The head and the feet stand around their own joints. */
const HEAD = { at: [0, 0, 0.1], size: [0.225, 0.195, 0.2] } as const;
/** Behind the news, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;

/** Petals all over an egg, but not where the face is. Down they lie back toward the tail. Up they stand out from the body, longer, and those in front lean over the face.
 * Both have the same corners in the same order, so that one can turn into the other. */
function spines(count: number, size: readonly [number, number, number], raised: boolean) {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), z = Math.cos(a) * r, x = Math.sin(a) * r;
    if (y < -0.35 || z > 0.42 + Math.max(0, y) * 0.35) continue;
    const t = (z + 1) / 1.7, way = (raised ? new THREE.Vector3(x, y * 0.9 + 0.25, z * 0.8 + 0.45 * t * t) : new THREE.Vector3(x * 0.95, y * 0.9 + 0.12, z * 0.7 - 0.55)).normalize();
    const color = y < -0.05 ? BLUES.under : BLUES.petals[t > 0.75 ? 3 : t > 0.5 ? 2 : t > 0.28 ? 1 : 0];
    out.push(piece(petal(6, 5), color, [x * size[0] * 0.85, y * size[1] * 0.85, z * size[2] * 0.85], [Math.acos(way.y), Math.atan2(way.x, way.z), 0], [raised ? 0.056 : 0.062, (raised ? 0.33 : 0.25) + (i % 4) * 0.016, 0.034]));
  }
  return out;
}
const coat = (raised: boolean) => join([piece(ball(24, 16), BLUES.coat, FLAT, FLAT, [0.27, 0.235, 0.31]), ...spines(150, [0.25, 0.22, 0.3], raised)], false); // both coats need the same corners
function shapes() {
  const sides = [-1, 1], egg = HEAD;
  const head = [
    ...sides.flatMap(ear),
    even(piece(ball(24, 16), FUR, egg.at, FLAT, egg.size)),
    even(piece(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.08, 0.05], [0.045, 0.095], [0, 0.11]].map(([x, y]) => new THREE.Vector2(x, y)), 16).rotateX(Math.PI / 2), FUR, [0, -0.055, 0.255], [0.05, 0, 0]), 0.6),
    piece(ball(), NOSE, [0, -0.045, 0.37], FLAT, [0.034, 0.028, 0.026]), spot(0xffffff, [-0.01, -0.032, 0.392], [0.009, 0.007, 0.004]),
    ...sides.flatMap(s => onEgg(egg, s * 0.17, -0.035, 0, [spot(0xec86aa, FLAT, [0.036, 0.021, 0.008])])),
  ];
  const open = sides.flatMap(s => onEgg(egg, s * 0.104, 0.03, 0, eye(0.066, 0.073)));
  const shut = sides.flatMap(s => onEgg(egg, s * 0.112, 0.035, 0.004, [bare(piece(new THREE.TorusGeometry(0.034, 0.008, 6, 14, Math.PI), MARK))]));
  return {
    down: coat(false), up: coat(true),
    head: join(head), open: join(open), shut: join(shut),
    foot: piece(ball(12, 8), woods[0], FLAT, FLAT, [0.07, 0.048, 0.1]), paw: piece(ball(12, 8), FUR, FLAT, FLAT, [0.056, 0.056, 0.07]),
  };
}
/** One ear. Its dark border is the ear itself: the lighter front is a smaller, smooth egg that comes out of it, so that no gap can show between the two. */
function ear(side: number): THREE.BufferGeometry[] {
  const egg = (color: number, y: number, z: number, size: readonly [number, number, number]) => bare(piece(ball(40, 28), color, [side * 0.18, y, z], FLAT, size));
  return [egg(BLUES.rim, 0.13, 0.08, [0.074, 0.079, 0.042]), egg(BLUES.coat, 0.142, 0.092, [0.0666, 0.0711, 0.0378]), egg(BLUES.soft, 0.13, 0.119, [0.042, 0.047, 0.025])];
}
let made: ReturnType<typeof shapes> | null = null;
// Marked like people, so that nobody's see-through version shows on top of one.
const PAINTS = [[shadow, 0], [inkFill(marks(PERSON | SOLID)), 1], [inkLine(marks(PERSON | SOLID), true), 1]] as const;

/** From 0 to 1 while `v` goes from `a` to `b`. */
const part = (v: number, a: number, b: number) => smooth(clamp((v - a) / (b - a)));

/** One hog's petals, which it can put up. The ones at the tail go first, and the wave runs to the head. */
class Coat {
  readonly shape = new THREE.BufferGeometry();
  private raised = 0;
  constructor(private readonly down: THREE.BufferGeometry, private readonly up: THREE.BufferGeometry) {
    for (const name of ['position', 'normal', 'color', 'aOut']) this.shape.setAttribute(name, down.getAttribute(name).clone());
    // Big enough for both.
    this.shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.8);
  }
  raise(to: number) {
    if (Math.abs(to - this.raised) < 1e-3 && (to !== 0 || this.raised === 0)) return;
    this.raised = to;
    const long = this.down.getAttribute('position'), count = long.count, shares = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const q = clamp(to * 1.7 - 0.7 * clamp(long.getZ(i) / 0.8 + 0.6));
      // They go a little too far, and settle.
      shares[i] = smooth(q) + Math.sin(q * Math.PI) * 0.16;
    }
    for (const name of ['position', 'normal', 'aOut']) {
      const from = this.down.getAttribute(name).array, goal = this.up.getAttribute(name).array, now = this.shape.getAttribute(name) as THREE.BufferAttribute;
      for (let i = 0; i < count * 3; i++) now.array[i] = from[i]! + (goal[i]! - from[i]!) * shares[(i / 3) | 0]!;
      now.needsUpdate = true;
    }
  }
}

/** How long it takes to curl up and to open again, in seconds. */
const CURLS = 1, OPENS = 1.25;

interface Sample { at: number; x: number; z: number; facing: number; state: HogState; since: number; by: readonly number[]; full?: boolean }
export class HogFigure {
  readonly group = known(new THREE.Group(), 'Thistlehog');
  readonly samples: Sample[] = [];
  x = 0; z = 0; /** How high the ground is under it. */ ground = 0; by: readonly number[] = []; full = false;
  /** It has a treat: `munch` while it eats, `dig` while it digs. */
  busy: 'munch' | 'dig' | null = null;
  /** Where the top of its head is. */
  readonly crown = new THREE.Vector3();
  private readonly trunk = new THREE.Group(); private readonly head = new THREE.Group(); private readonly coat: Coat;
  private readonly open; private readonly shut; private readonly feet;
  private stride = 0; private speed = 0; private up = 0; private happy = 0; private rock = 0; private eats = 0; private digs = 0;
  /** From 0, open, to 1, a ball of petals. */
  private curl = 0;
  /** Seconds since someone stopped petting it. */
  private over = 9;
  private last: { x: number; z: number } | null = null;

  constructor(private readonly id: number) {
    const s = made ??= shapes();
    this.coat = new Coat(s.down, s.up);
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const whole = new THREE.Group(); for (const [paint, order] of PAINTS) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); } to.add(whole); return whole; };
    this.group.add(this.trunk); this.trunk.add(this.head);
    add(this.coat.shape, this.trunk); add(s.head, this.head);
    this.open = add(s.open, this.head); this.shut = add(s.shut, this.head);
    this.feet = [add(s.paw, this.trunk), add(s.paw, this.trunk), add(s.foot, this.group), add(s.foot, this.group)];
    this.group.rotation.order = this.trunk.rotation.order = 'YXZ';
    fuse(this.group, [this.coat.shape]);
  }
  dispose() { this.coat.shape.dispose(); }

  /** petted: whether a hand is on it. hand: how far the hand has gone over its head, see stroke. */
  frame(at: number, seconds: number, petted: boolean, hand: number) {
    const s = this.samples;
    while (s.length > 1 && s[1]!.at <= at) s.shift();
    const from = s[0]!, to = s[1] ?? from, share = to.at > from.at ? clamp((at - from.at) / (to.at - from.at)) : 0, now = to.since <= at ? to : from;
    const x = this.x = from.x + (to.x - from.x) * share, z = this.z = from.z + (to.z - from.z) * share, facing = from.facing + wrap(to.facing - from.facing) * share;
    const moved = this.last ? Math.hypot(x - this.last.x, z - this.last.z) : 0, ease = (rate: number) => 1 - Math.exp(-rate * seconds);
    this.last = { x, z }; this.by = now.by; this.full = now.full === true;
    this.busy = now.state !== 'treat' ? null : at - now.since < HOG.munch ? 'munch' : 'dig';
    this.eats += (Number(this.busy === 'munch') - this.eats) * ease(9); this.digs += (Number(this.busy === 'dig') - this.digs) * ease(9);
    this.speed += (moved / Math.max(0.001, seconds) - this.speed) * ease(10);
    this.stride += moved * 13; this.rock += moved * 9;
    const frightened = now.state === 'curl';
    this.up += (Number(now.state === 'greet') - this.up) * ease(9);
    this.over = petted ? 0 : this.over + seconds;
    this.happy += (Number(petted) - this.happy) * ease(petted ? 7 : 4);
    this.curl = clamp(this.curl + (frightened ? seconds / CURLS : -seconds / OPENS));
    const t = at / 1000 + this.id * 2.3, walk = clamp(this.speed / HOG.speed), sniff = now.state === 'sniff' ? smooth(clamp((at - now.since) / 400)) : 0, { up, happy, curl, eats, digs } = this, scrabble = Math.sin(t * 24);
    // The petals go up first, and then the head goes in under them. It comes out in the other order, so the face peeks out before the petals lie down.
    const thistles = clamp(curl / 0.62), tuck = part(curl, 0.35, 1);
    this.coat.raise(thistles);
    const start = frightened ? Math.sin(Math.PI * clamp((at - now.since) / 260)) : 0;
    // Once the hand is gone it hops for joy, twice.
    const joy = this.over < 0.64 && happy > 0.02 ? Math.abs(Math.sin((this.over / 0.32) * Math.PI)) : 0;
    this.group.position.set(x, this.ground + start * 0.07 + joy * 0.1, z); this.group.rotation.y = facing;

    const bob = Math.abs(Math.sin(this.stride)) * 0.03 * walk * (1 - tuck), breath = Math.sin(t * 2.6) * 0.012, shiver = tuck * Math.sin(t * 46) * 0.006, press = happy * hand * 0.05;
    this.trunk.position.set(shiver, 0.29 + bob + up * 0.05 - press * 0.5 - tuck * 0.02, -0.1 + up * 0.02 + tuck * 0.07);
    this.trunk.scale.set(1 - breath + press + tuck * 0.06, (1 + breath) * (1 - press) * (1 + tuck * 0.04), 1 - tuck * 0.1);
    // Up on its hind feet to say hello, with a little sway. In a ball it rocks as it is pushed along. Petted, its whole back wags.
    this.trunk.rotation.set(-0.1 - up * 0.62 + tuck * 0.22 - happy * 0.1 + digs * 0.34, happy * Math.sin(t * 11) * 0.05 + digs * scrabble * 0.07, Math.sin(this.stride) * 0.09 * walk * (1 - tuck) + up * Math.sin(t * 5) * 0.05 + tuck * Math.sin(this.rock) * 0.16 * walk + happy * Math.sin(t * 11) * 0.05);
    // It leans into the hand.
    this.head.position.set(0, 0.03 - sniff * 0.05 - tuck * 0.05 + happy * (0.03 - hand * 0.025), 0.17 - tuck * 0.05);
    this.head.rotation.set(-0.14 + digs * 0.3 + eats * (0.16 + 0.1 * Math.sin(t * 17)) + up * 0.42 + sniff * (0.2 + 0.07 * Math.sin(t * 13)) + tuck * 0.55 - happy * (0.05 + 0.2 * hand), sniff * Math.sin(t * 1.3) * 0.32 * (1 - tuck), up * Math.sin(t * 3) * 0.12 + happy * Math.sin(t * 2.1) * 0.2);
    this.head.scale.setScalar(1 - tuck * 0.1);
    this.group.updateMatrixWorld(true);
    this.crown.set(0, 0.22, 0.06).applyMatrix4(this.head.matrixWorld);
    // The front paws hang from the trunk, so they lift with it. The hind feet stay on the ground. In a ball all four are pulled in.
    const step = (phase: number) => { const w = Math.sin(this.stride + phase); return { y: Math.max(0, w) * 0.05 * walk, z: Math.cos(this.stride + phase) * 0.055 * walk }; };
    [-1, 1].forEach((side, i) => {
      const front = step(i * Math.PI), hind = step(i * Math.PI + Math.PI * 0.8), wave = up * Math.sin(t * 9 + i * 1.5) * 0.02;
      // Petted, the front paws knead and one hind foot thumps.
      const knead = happy * Math.max(0, Math.sin(t * 7 + i * Math.PI)) * 0.035, thump = i ? happy * Math.abs(Math.sin(t * 13)) * 0.05 : 0;
      this.feet[i]!.position.set(side * (0.13 + up * 0.1 - tuck * 0.05), -0.225 + front.y + up * 0.17 + wave * 2 + knead + tuck * 0.05 + digs * (0.05 + 0.05 * Math.sin(t * 24 + i * Math.PI)), 0.24 + front.z + up * 0.09 - tuck * 0.02 + digs * 0.08 * Math.cos(t * 24 + i * Math.PI));
      this.feet[i + 2]!.position.set(side * (0.14 - tuck * 0.02), 0.045 + hind.y + thump, -0.2 + hind.z + up * 0.1 + tuck * 0.12);
    });
    const blink = happy > 0.35 || eats > 0.5 || tuck > 0.45 || (t * 0.31) % 1 > 0.965 || (up > 0.6 && Math.sin(t * 1.9) > 0.55);
    this.shut.visible = blink; this.open.visible = !blink;
  }
}

/** A small plump heart that stands up, in the pink of foxgloves. */
function heart() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.bezierCurveTo(-0.28, -0.26, -0.56, -0.02, -0.52, 0.22); s.bezierCurveTo(-0.48, 0.52, -0.1, 0.54, 0, 0.26); s.bezierCurveTo(0.1, 0.54, 0.48, 0.52, 0.52, 0.22); s.bezierCurveTo(0.56, -0.02, 0.28, -0.26, 0, -0.5);
  return piece(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.08), HEART);
}
/** Someone who pets turns this far past the hog, so that their left hand is over the middle of its head. */
const ASIDE = 0.22;
const HEART = 0xe27fa6, HEART_LIFE = 1300, HEART_EVERY = 480;
interface Love { x: number; y: number; z: number; at: number; side: number; size: number }
/** The hearts that float up from a petted hog. */
export class Hearts {
  private readonly batch = new Batch(heart());
  readonly group = this.batch.group;
  private list: Love[] = [];
  private readonly spot = new THREE.Object3D(); private readonly facing = new THREE.Quaternion();
  constructor() {
    // This makes room for 16, so the meshes stay the same.
    this.batch.place([]);
    for (const mesh of this.group.children) mesh.onBeforeRender = (_renderer, _scene, camera) => { this.facing.copy(camera.quaternion); };
  }
  add(at: THREE.Vector3, now: number) {
    if (this.list.length < 14) this.list.push({ x: at.x, y: at.y + 0.12, z: at.z, at: now, side: Math.random() * 2 - 1, size: 0.17 + Math.random() * 0.08 });
  }
  clear() { this.list = []; }
  frame(now: number) {
    this.list = this.list.filter(h => now - h.at < HEART_LIFE * 0.96);
    this.batch.place(this.list.map(h => {
      const q = (now - h.at) / HEART_LIFE, grow = Math.min(1, 0.2 + q / 0.16), size = h.size * (grow + Math.sin(grow * Math.PI) * 0.35) * (1 - part(q, 0.72, 1));
      this.spot.position.set(h.x, h.y + q * 0.75, h.z).addScaledVector(RIGHT.set(1, 0, 0).applyQuaternion(this.facing), h.side * (0.12 + q * 0.2) + Math.sin(q * 7 + h.side * 3) * 0.05);
      this.spot.quaternion.copy(this.facing); this.spot.rotateZ(Math.sin(q * 6 + h.side * 4) * 0.2); this.spot.scale.setScalar(Math.max(0.001, size));
      this.spot.updateMatrix();
      return this.spot.matrix.clone();
    }));
  }
}
const RIGHT = new THREE.Vector3();

const DIRT_LIFE = 620, DIRT_EVERY = 70;
/** The earth that flies out from under the paws of one that digs. */
class Dirt {
  private readonly batch = new Batch(piece(ball(8, 6), woods[0], FLAT, FLAT, [1, 0.8, 1]));
  readonly group = this.batch.group;
  private list: { x: number; y: number; z: number; way: number; far: number; high: number; size: number; at: number }[] = [];
  private readonly spot = new THREE.Object3D();
  constructor() { this.batch.place([]); }
  add({ x, z, ground, group }: HogFigure, now: number) {
    const { y: facing } = group.rotation;
    // It starts at the paws and flies back past either side.
    if (this.list.length < 40) this.list.push({ x: x + Math.sin(facing) * 0.3, y: ground + 0.04, z: z + Math.cos(facing) * 0.3, way: facing + Math.PI + (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.8), far: 0.45 + Math.random() * 0.45, high: 0.3 + Math.random() * 0.35, size: 0.04 + Math.random() * 0.035, at: now });
  }
  clear() { this.list = []; }
  frame(now: number) {
    if (!this.list.length) return;
    this.list = this.list.filter(d => now - d.at < DIRT_LIFE);
    this.batch.place(this.list.map(d => {
      const q = (now - d.at) / DIRT_LIFE;
      this.spot.position.set(d.x + Math.sin(d.way) * d.far * q, d.y + d.high * 4 * q * (1 - q), d.z + Math.cos(d.way) * d.far * q);
      this.spot.scale.setScalar(d.size * (1 - part(q, 0.8, 1)) + 0.001); this.spot.updateMatrix();
      return this.spot.matrix.clone();
    }));
  }
}

/** How far its body reaches from its middle. */
const WIDE = 0.4;

class HogScene implements Scene {
  readonly group = new THREE.Group();
  /** footingAt has the height of the mountain in it. */
  readonly grounded = true;
  private readonly figures = new Map<number, HogFigure>();
  private readonly hearts = new Hearts();
  private readonly dirt = new Dirt();
  /** When it last threw up earth. */
  private readonly threw = new Map<number, number>();
  /** How far each person has bent down, from 0 to 1, and which way. */
  private readonly bent = new Map<number, { k: number; turn: number }>();
  /** When the last heart rose from each hog. */
  private readonly rose = new Map<number, number>();
  private readonly petting;
  /** The server's clock minus this one's. */
  private offset: number | null = null;

  constructor(private readonly game: Game) { this.petting = pettingIn(game); this.group.add(this.hearts.group, this.dirt.group); }

  welcome() {
    for (const id of [...this.figures.keys()]) this.drop(id);
    this.hearts.clear(); this.dirt.clear(); this.bent.clear(); this.petting.welcome(); this.offset = null;
  }
  private drop(id: number) {
    const figure = this.figures.get(id)!;
    this.group.remove(figure.group); figure.dispose(); this.figures.delete(id); this.petting.hogs.delete(id); this.rose.delete(id); this.threw.delete(id);
  }

  get walkers() { return [...this.figures.values()].map(({ x, z }) => ({ x, z, r: WIDE })); }
  news(news: unknown) {
    const { at, hogs } = news as HogNews, guess = at - performance.now(), here = new Set<number>();
    this.offset ??= guess;
    // Follow late news slowly and early news quickly.
    this.offset += (guess - this.offset) * (guess > this.offset ? 0.3 : 0.02);
    for (const [id, x, z, facing, state, since, by, full] of hogs) {
      here.add(id);
      let figure = this.figures.get(id);
      if (!figure) { this.figures.set(id, figure = new HogFigure(id)); this.group.add(figure.group); }
      figure.samples.push({ at, x, z, facing, state: HOG_STATES[state] ?? 'sniff', since, by, full: full === 1 });
      if (figure.samples.length > 20) figure.samples.shift();
    }
    for (const id of [...this.figures.keys()]) if (!here.has(id)) this.drop(id);
  }

  frame(now: number, elapsedMs: number) {
    if (this.offset === null) return;
    const { petting, game } = this, seconds = Math.min(100, elapsedMs) / 1000, hand = stroke(now), touched = new Set<number>();
    for (const [id, b] of this.bent) if (b.k > 0.7) { const hog = petting.petted(id, now); if (hog) touched.add(hog.id); }
    for (const [id, figure] of this.figures) {
      figure.ground = footingAt(game.land.map, figure.x, figure.z);
      figure.frame(now + this.offset - BEHIND, seconds, touched.has(id), hand);
      petting.hogs.set(id, { id, x: figure.x, z: figure.z, by: figure.by, full: figure.full, figure: figure.group });
      if (figure.busy === 'dig' && now - (this.threw.get(id) ?? 0) > DIRT_EVERY) { this.threw.set(id, now); this.dirt.add(figure, now); }
      if ((touched.has(id) || figure.busy === 'munch') && now - (this.rose.get(id) ?? 0) > HEART_EVERY) { this.rose.set(id, now); this.hearts.add(figure.crown, now); }
    }
    this.hearts.frame(now); this.dirt.frame(now);
    for (const id of this.bent.keys()) if (!game.people.has(id)) this.bent.delete(id);
    for (const person of game.people.values()) this.bend(person, now, seconds, hand);
  }

  /** Someone who pets one crouches, turns to it and strokes its head with the free hand. */
  private bend(person: Person, now: number, seconds: number, hand: number) {
    const fight = fightOf(this.game), hog = fight.busy(person.id, now) || fight.down.has(person.id) ? null : this.petting.petted(person.id, now), { shown } = person;
    let bent = this.bent.get(person.id);
    if (!hog && !bent) return;
    if (!bent) this.bent.set(person.id, bent = { k: 0, turn: shown.facing });
    bent.k = clamp(bent.k + (hog ? seconds / 0.28 : -seconds / (person.walking ? 0.12 : 0.25)));
    if (hog) bent.turn = Math.atan2(hog.x - shown.x, hog.z - shown.z) + ASIDE;
    if (bent.k === 0) { this.bent.delete(person.id); return; }
    const k = smooth(bent.k), was = person.pose, base = was?.turn ?? shown.facing, [left, right] = was?.arms ?? [{ up: 0, out: 0 }, { up: 0, out: 0 }], mix = (a: number, b: number) => a + (b - a) * k;
    person.pose = {
      ...was, turn: base + wrap(bent.turn - base) * k, lean: mix(was?.lean ?? 0, 0.36 + hand * 0.06), twist: mix(was?.twist ?? 0, 0.34), drop: mix(was?.drop ?? 0, 2.6), stride: mix(was?.stride ?? 0, 0.7),
      arms: [{ up: mix(left.up, 1.14 - hand * 0.04), out: mix(left.out, 0.5 + hand * 0.45) }, right],
    };
  }
}

export const hogs = { live: game => new HogScene(game) } satisfies FeatureView;
