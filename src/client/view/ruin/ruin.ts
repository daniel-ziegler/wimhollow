// Builds the old stone ruin once: broken walls, half a gate, rubble, sunken paving and the tablet. rules/features/ruin.ts says where the big parts stand, stones.ts how each stone is broken.
// The stones have the look of the forest's big rocks, painted ahead as the camera sees them: see picture.ts. After any change to how they lie or break, run "node scripts/rocks/paint.mjs walls floor tablet".
import * as THREE from 'three';
import { chance, noise } from '../../../rules/forest';
import { GATE, HEAPS, TABLET, WALLS } from '../../../rules/features/ruin';
import { seeded } from '../../../rules/map';
import { COLORS } from '../palette';
import { fine, join, part, put } from '../shapes';
import { at, Dice, finish, type Point, type Stone } from './breaking';
import { carved, scribbled, type Box } from './carving';
import { letters, longOf } from './letters';
import { broken, DEEP, solidOf, tabletStones, type Damage, type Laid, type RuinStone } from './stones';

type Three = readonly [number, number, number];
type Outline = readonly (readonly [number, number])[];
/** A plain block. Breaking it cuts its corners. */
const block = (wide: number, tall: number, deep: number) => new THREE.BoxGeometry(wide, tall, deep);
/** An outline pushed back from z = 0. */
const slab = (outline: Outline, deep: number) => new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep);
/** How the tablet leans back, and where its front begins. The view and the click on it use these too. */
export const FRONT = { lean: -0.16, y: 0.46, z: 0, wide: 1.6, tall: 1.88 } as const;
/** The text on it: how high a capital is, how long a line may get before all of them become smaller, how high the first line stands above the bottom of the front, how far apart the lines are, and how far in front of FRONT.z they are. */
const WORDS = { size: 0.122, longest: 1.42, first: 1.253, apart: 0.155, out: DEEP + 0.03 } as const;
/** The part of the front that the picture of the words fills, and how many points that has for each tile. */
const PAGE: Box = [-0.76, 0.28, 0.76, 1.38], SHARP = 1100;

/** The shapes that carry the pictures of the stones are this much wider than the stones. */
const WIDER = 0.018;
export interface RuinShapes {
  /** The stones, for their pictures. `floor` is the paving, which lies so flat that shadows fall on it. */
  walls: THREE.BufferGeometry; floor: THREE.BufferGeometry; tablet: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  /** Ground heaped against the stones and over the paving. It is painted like the ground around it. */
  earth: THREE.BufferGeometry;
  /** What the tablet says, and the worn scribbles that show in its place until you read it. */
  words: THREE.BufferGeometry; carving: THREE.Texture; scribbles: THREE.BufferGeometry;
  /** The stone that bears them, by itself, for its white line. */
  bearer: THREE.BufferGeometry;
  /** Climbing leaves of each color. */
  leaves: Map<number, THREE.Matrix4[]>;
}

class Builder {
  readonly dice = new Dice(seeded(1187));
  readonly laid: Laid[] = [];
  /** Everything but the paving, and what of it stands in the ground, as boxes seen from above. */
  readonly solids: Stone[] = [];
  readonly feet: THREE.Box3[] = [];
  /** How pale the next stone is. */
  tone() { return this.dice.between(0, 1); }
  lay(shape: THREE.BufferGeometry, tone: number, spot: Three, turn: Three = [0, 0, 0], damage: Damage = {}) { this.laid.push({ shape, tone, spot: at(...spot), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), damage }); }

  /** Rows of cut stone. `top` says how high the wall still stands at each part of its length. */
  wall({ from: [x0, z0], to: [x1, z1] }: { from: readonly [number, number]; to: readonly [number, number] }, top: (t: number) => number, deep = 0.6) {
    const { dice } = this, all = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(z0 - z1, x1 - x0), tall = 0.36, long = 0.72;
    for (let row = 0; row < 9; row++) for (let a = row % 2 ? -long / 2 : 0; a < all - 0.05;) {
      const wide = long * dice.between(0.8, 1.2), left = Math.max(0, a), right = all - (a + wide) < 0.22 ? all : a + wide, t = (left + right) / 2 / all, y = (row + 0.5) * tall;
      a = right === all ? all : a + wide;
      if (right - left < 0.14 || y > top(t)) continue;
      const open = y + tall > top(t), out = dice.chance(0.16) ? dice.between(0.05, 0.12) : dice.between(-0.04, 0.04);
      this.lay(block(right - left - 0.012, tall - 0.01, deep), this.tone(), [x0 + (x1 - x0) * t + Math.sin(turn) * out, y - 0.03, z0 + (z1 - z0) * t + Math.cos(turn) * out],
        [dice.either(0, 0.03), turn + dice.either(0, 0.045), dice.either(0, open ? 0.07 : 0.025)], { half: open ? 0.8 : 0.36, split: 0.26 });
    }
  }
  /** Wedges of the arch, counted from the right. */
  arch(which: readonly number[], x: number, y: number, z: number) {
    const near = 1.08, thick = 0.56, deep = 0.72, step = Math.PI / 11;
    for (const i of which) this.lay(wedge(near, thick, deep, step), this.tone(), [x + Math.cos((i + 0.5) * step) * (near + thick / 2), y + Math.sin((i + 0.5) * step) * (near + thick / 2), z], [0, 0, (i + 0.5) * step - Math.PI / 2], { half: 0.35, split: 0.15 });
  }
  /** Rubble, highest in its middle, with small pieces scattered around it. */
  heap([x, z, wide, high, count]: (typeof HEAPS)[number]) {
    const { dice } = this;
    for (let i = 0; i < count; i++) {
      const out = Math.sqrt((i + dice.between(0, 1)) / count), a = dice.between(0, 6.283), s = dice.between(0.16, 0.3) + (i % 4 ? 0 : 0.16);
      this.lay(block(s * dice.between(1, 1.6), s * dice.between(0.6, 1), s), this.tone(), [x + Math.cos(a) * out * wide, high * (1 - out) * dice.between(0.75, 1) + s * 0.12, z + Math.sin(a) * out * wide * 0.85], [dice.either(0, 0.6), dice.between(0, 6.2), dice.either(0, 0.6)], { half: 0.3, split: 0.1 });
    }
    for (let i = 0; i < count * 0.4; i++) {
      const a = dice.between(0, 6.283), out = wide * dice.between(1, 1.5), s = dice.between(0.08, 0.17);
      this.lay(block(s * 1.4, s, s), this.tone(), [x + Math.cos(a) * out, s * 0.15, z + Math.sin(a) * out * 0.85], [dice.either(0, 0.5), a * 3, dice.either(0, 0.5)], { half: 0, split: 0 });
    }
  }
}
/** One stone of an arch, standing upright around its own middle. */
export function wedge(near: number, thick: number, deep: number, angle: number) {
  const P = (a: number, r: number) => [Math.sin(a) * r, Math.cos(a) * r - near - thick / 2] as const, h = angle / 2 - 0.008;
  return slab([P(-h, near), P(h, near), P(h, near + thick), P(0, near + thick * 1.02), P(-h, near + thick)], deep).translate(0, 0, deep / 2);
}

/** What the tablet stands on, and the corner that broke off and lies beside it. */
function plinth(b: Builder) {
  b.lay(block(2.7, 0.18, 1.95), 0.5, [0, 0.06, 0.05], [0.012, 0, -0.015], { half: 0, split: 1, worn: 0.35 });
  b.lay(block(1.98, 0.32, 0.98), 0.5, [0, 0.3, -0.12], [0, 0, 0.008], { half: 0, split: 0, worn: 0.4 });
  b.lay(slab([[0, 0], [0.5, 0.06], [0.46, 0.36], [0.2, 0.43], [-0.04, 0.24]], 0.34).translate(-0.23, -0.2, 0.17), 0.5, [1.42, 0.2, 0.75], [-1.25, 0.5, 0.1], { half: 0, split: 0 });
}
/** Where the ring and the gem are, above the words. */
export const GEM_UP = 1.55;
/** Puts something flat on the front of the tablet, `out` in front of its stone. */
export const onFront = (g: THREE.BufferGeometry, out: number) => put(g.translate(0, 0, DEEP + out), [0, FRONT.y, FRONT.z], [FRONT.lean, 0, 0]);
/** What is cut into the tablet, and its gem. */
function* carving() {
  const size = Math.min(WORDS.size, ...TABLET.map(text => WORDS.longest / longOf(text, 1))), dice = new Dice(seeded(5)), lines = TABLET.map((text, i) => ({ strokes: letters(text, size, dice), long: longOf(text, size), up: WORDS.first - i * WORDS.apart })), out = WORDS.out - DEEP;
  const [left, bottom, right, top] = PAGE, words = onFront(new THREE.PlaneGeometry(right - left, top - bottom).translate((left + right) / 2, (bottom + top) / 2, 0), out);
  const scribbles = onFront(scribbled(new Dice(seeded(77)), lines.map(({ long, up }) => ({ from: -long / 2, to: long / 2, up })), size * 0.66), out);
  const glow = onFront(fine(part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8).rotateX(Math.PI / 2), COLORS.teals[2], 0, GEM_UP)), 0.01);
  return { words, carving: yield* carved(lines, size, PAGE, SHARP), scribbles, glow };
}

const wave = (x: number, y: number, z: number) => Math.sin(x * 1.7 + z * 0.8 + 0.4) + Math.sin(z * 1.9 - y * 1.1 + 2) + Math.sin(y * 1.6 + x * 0.9 + 4);
const isTablet = (p: Point) => Math.abs(p.x) < 1 && p.y > 0.3 && p.z > -0.55 && p.z < 1;

const GREENS = [0x3a8152, 0x4f9450, 0x67a457] as const;
/** Ivy in patches over every surface, and a vine that hangs from the broken arch. */
function ivy(b: Builder) {
  const { dice } = b, leaves = new Map<number, THREE.Matrix4[]>(GREENS.map(c => [c, []]));
  const leaf = (p: Point, facing: Point, size: number) => {
    const out = facing.clone().add(at(dice.either(0, 0.3), dice.between(0, 0.45), dice.either(0, 0.3))).normalize(), right = at(dice.either(0, 0.6), -1, dice.either(0, 0.3)).cross(out).normalize(), up = out.clone().cross(right), s = size * dice.between(0.75, 1.25);
    leaves.get(dice.pick(GREENS))!.push(new THREE.Matrix4().makeBasis(right, up, out).scale(at(s, s, s)).setPosition(p.clone().addScaledVector(out, 0.02)));
  };
  const surface: { upTo: number; points: [Point, Point, Point]; normal: Point }[] = [];
  let area = 0;
  for (const stone of b.solids) for (const { points } of stone) {
    const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])), size = normal.length() / 2;
    if (size < 1e-4 || normal.normalize().y < -0.2 || normal.z < -0.5) continue;
    surface.push({ upTo: area += size, points, normal });
  }
  for (let i = 0, n = Math.min(1400, area * 15); i < n; i++) {
    const at0 = dice.between(0, area);
    let low = 0, high = surface.length - 1;
    while (low < high) { const m = (low + high) >> 1; if (surface[m]!.upTo < at0) low = m + 1; else high = m; }
    const { points: [p, q, r], normal } = surface[low]!;
    let s = dice.between(0, 1), t = dice.between(0, 1);
    if (s + t > 1) { s = 1 - s; t = 1 - t; }
    const spot = p.clone().addScaledVector(q.clone().sub(p), s).addScaledVector(r.clone().sub(p), t);
    if (!isTablet(spot) && wave(spot.x, spot.y, spot.z) + (spot.y < 0.7 ? 0.3 : 0) > 0.95) leaf(spot, normal, 0.19);
  }
  const hanging = (count: number, wide: number, line: readonly Three[], facing: Point) => {
    const curve = new THREE.CatmullRomCurve3(line.map(p => at(...p)));
    for (let i = 0; i < count; i++) { const t = dice.between(0, 1) ** 1.15; leaf(curve.getPoint(t).add(at(dice.either(0, wide) * (1.15 - t * 0.75), dice.either(0, 0.05), 0)), facing, 0.18); }
  };
  hanging(46, 0.2, [[1.75, 2.3, -1.6], [1.5, 2.9, -1.6], [1, 3.4, -1.6], [0.62, 3.45, -1.6]], at(0, 0.2, 1));
  hanging(30, 0.13, [[0.6, 3.45, -1.62], [0.62, 3, -1.6], [0.55, 2.6, -1.6], [0.62, 2.15, -1.6]], at(0, 0, 1));
  hanging(26, 0.08, [[0.86, 1.65, -0.3], [0.94, 1.2, -0.1], [0.95, 0.75, 0], [0.9, 0.45, 0.15]], at(0.2, 0, 1));
  return leaves;
}

/** The ground around the ruin rises unevenly against every stone that stands in it, and creeps over the paving. */
function earth(b: Builder) {
  const step = 0.1, x0 = -5.3, z0 = -3.2, across = 106, down = 68, high = new Float32Array(across * down), spots: number[] = [], faces: number[] = [];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const x = x0 + i * step, z = z0 + j * step, rough = noise(x * 2.1 + 40, z * 2.1 + 40, 3), fine = noise(x * 6 + 40, z * 6 + 40, 4);
    let most = Math.min(0.15, (rough - 0.58) * 0.75); // patches that lie over the paving
    for (const { min, max } of b.feet) {
      const off = Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z)), reach = 0.24 + 0.46 * rough;
      if (off < reach) { const t = 1 - off / reach; most = Math.max(most, (0.08 + 0.42 * rough * rough + 0.13 * fine) * Math.min(1, (max.y - Math.max(0, min.y)) * 3.2) * t * t * (3 - 2 * t)); }
    }
    const edge = Math.min(1, Math.max(0, Math.min(i, j, across - 1 - i, down - 1 - j) / 4));
    // The way up to the tablet stays clear.
    if (Math.abs(x) < 1.35 && z > 0.5 && z < 1.05) most = Math.min(most, 0.12);
    high[j * across + i] = most * edge - 0.02;
    spots.push(x, high[j * across + i]!, z);
  }
  for (let j = 0; j < down - 1; j++) for (let i = 0; i < across - 1; i++) {
    const a = j * across + i, corners = [a, a + 1, a + across, a + across + 1];
    if (corners.some(c => high[c]! > 0.001)) faces.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setIndex(faces);
  return g;
}

/** Every stone before it is broken, where it lies. */
function layout() {
  const b = new Builder(), { dice } = b;
  // Paving, lost toward its edges and here and there in the middle.
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) {
    const x = i * 0.98 + (j % 2 ? -0.2 : 0.12), z = j * 0.9;
    if (Math.abs(i) / 3.4 + Math.max(0, j) / 3.6 > dice.between(1, 1.35) || (Math.abs(x) < 1 && Math.abs(z) < 0.8) || chance(i + 20, j + 20, 5) < 0.09) continue;
    b.lay(block(0.94 + dice.either(0, 0.04), 0.1, 0.86), b.tone(), [x, 0.015 + dice.either(0, 0.02), z], [dice.either(0, 0.03), dice.either(0, 0.05), dice.either(0, 0.03)], { half: 0, split: 0.45, worn: 1.1, floor: true });
  }
  b.wall(WALLS.left, t => 0.55 + t * 1.7 + Math.sin((1 - t) * 9) * 0.25);
  b.wall(WALLS.right, t => 3.1 - t * 0.6 + (t > 0.7 ? 0.35 : 0) - (Math.abs(t - 0.58) < 0.1 ? 0.8 : 0));
  b.wall(WALLS.side, t => 2.2 - t * 1.7 - (Math.abs(t - 0.45) < 0.14 ? 0.6 : 0), 0.56);
  for (const s of [-1, 1]) {
    b.lay(block(0.92, 0.36, 0.98), 0.5, [s * GATE.x, 0.13, GATE.z], [0, 0, s * 0.02], { half: 0.1, split: 0.3 });
    // The left one leans.
    const lean = s < 0 ? 0.08 : 0;
    for (let i = 0; i < 4; i++) b.lay(block(0.74 - (i % 2) * 0.06, 0.42, 0.78), b.tone(), [s * GATE.x - lean * (0.55 + i * 0.43) + dice.either(0, 0.03), 0.52 + i * 0.43, GATE.z], [0, dice.either(0, 0.06), lean], { half: 0.3, split: 0.3 });
    b.lay(block(0.98, 0.2, 0.98), 0.5, [s * GATE.x - lean * 2.2, 2.13, GATE.z], [0, dice.either(0, 0.05), lean], { half: 0.6, split: 0.2 });
  }
  b.arch([0, 1, 2, 3], 0.02, 2.24, GATE.z); b.arch([10], -0.3, 2.22, GATE.z);
  // Three wedges and the top stone, where they fell. All of them sank in.
  for (const [x, y, z, a, tip] of [[-1.75, 0.16, -0.95, 2.5, 1.2], [-2.85, 0.5, -0.7, 1.1, 0.7], [1.85, 0.14, 0.8, 2, 1.35]] as const) b.lay(wedge(1.08, 0.56, 0.72, Math.PI / 11), b.tone(), [x, y, z], [tip, a, 0.35], { half: 0.6, split: 0.3 });
  b.lay(slab([[-0.2, -0.39], [0.2, -0.39], [0.29, 0.39], [-0.29, 0.39]], 0.84).translate(0, 0, 0.42), 0.5, [-2.15, 0.26, 0.4], [-0.95, 0.5, -0.25], { half: 0.4, split: 0 });
  for (const heap of HEAPS) b.heap(heap);
  // Steps behind the side wall that lead nowhere now.
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) if (i < 3 || k) b.lay(block(0.62, 0.3 * (i + 1), 0.42), b.tone(), [4.02 + k * 0.6, 0.15 * (i + 1) - 0.05, 0.8 - i * 0.43], [0, dice.either(0, 0.06), dice.either(0, 0.03)], { half: 0.35, split: 0.25 });
  for (const [x, z, s] of [[-3.3, 0.6, 0.5], [-2.7, 1.7, 0.36], [-4.1, -0.9, 0.42], [3, 2.6, 0.4], [-1.6, 2.2, 0.3], [2.3, 1.5, 0.28], [2.6, 0.1, 0.42]] as const)
    b.lay(block(s * 1.3, s * 0.8, s), b.tone(), [x, s * 0.18, z], [dice.either(0.1, 0.35), dice.between(0, 3), dice.either(0.1, 0.35)], { half: 0.6, split: 0.25 });
  plinth(b);
  return b;
}
const allStones = function* (b: Builder): Generator<RuinStone> { yield* broken(b.laid, new Dice(seeded(4021))); yield* tabletStones(at(0, FRONT.y, FRONT.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(FRONT.lean, 0, 0))); };
/** Every stone of the ruin, for painting them. */
export const ruinStones = () => [...allStones(layout())];

/** Only the corners, which is all that a picture needs. */
const plain = (stones: readonly Stone[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(stones.flatMap(s => s.flatMap(t => t.points.flatMap(p => p.toArray()))), 3));

/** Builds it bit by bit: go on with it a little in every frame, so that the game never stands still. */
export function* buildRuin(): Generator<void, RuinShapes> {
  const b = layout(), sorted: Record<RuinStone['kind'], Stone[]> = { wall: [], floor: [], tablet: [] };
  yield;
  for (const stone of allStones(b)) {
    const shape = solidOf(stone, WIDER), box = new THREE.Box3().setFromPoints(shape.flatMap(t => t.points));
    sorted[stone.kind].push(shape);
    if (stone.kind !== 'floor') b.solids.push(shape);
    if (stone.kind === 'wall' && box.min.y < 0.1 && box.max.y > 0.12) b.feet.push(box);
    yield;
  }
  const leaves = ivy(b);
  yield;
  const ground = earth(b);
  yield;
  const cut = yield* carving();
  return { walls: plain(sorted.wall), floor: plain(sorted.floor), tablet: plain(sorted.tablet), earth: ground, leaves, bearer: join(sorted.tablet.flatMap(s => finish(s) ?? [])), ...cut };
}
/** One small ivy leaf, folded nowhere, with its stalk up. */
export function leafShape(color: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.bezierCurveTo(0.3, -0.55, 0.62, -0.25, 0.42, 0.05); s.bezierCurveTo(0.3, 0.28, 0.1, 0.35, 0, 0.62); s.bezierCurveTo(-0.1, 0.35, -0.3, 0.28, -0.42, 0.05); s.bezierCurveTo(-0.62, -0.25, -0.3, -0.55, 0, -0.5);
  return fine(part(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 2 }), color));
}
