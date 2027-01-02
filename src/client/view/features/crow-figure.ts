// The crow that gives hints: dark violet, with a teal scarf and no brows, so that nobody takes it for an enemy. The magpie of a pie has the same shape, with a cream belly, shining wings and a long tail.
import * as THREE from 'three';
import { known } from '../settle';
import { ball, eye, onEgg, petal, piece, spot } from '../face';
import { inkFill, inkLine, marks, shadow, SOLID } from '../ink';
import { COLORS } from '../palette';
import { join, part, put } from '../shapes';

const { golds, teals, violets, woods, leaves } = COLORS;
const COAT = 0x3d3a6b, DARK = 0x2b2850, SHEEN = violets[0], CREAM = 0xfbf3e2;
const HEAD = { at: [0, 0.1, 0.02], size: [0.17, 0.16, 0.155] } as const;
const sides = [-1, 1] as const;
export type Plumage = 'crow' | 'magpie';

function shapes(plumage: Plumage) {
  const pied = plumage === 'magpie', shine = pied ? teals[1] : SHEEN;
  const feather = (long: number, wide: number, color: number, turn: readonly [number, number, number], at: readonly [number, number, number]) => piece(petal(8, 6), color, at, turn, [wide, long, 0.022]);
  return {
    body: join([
      piece(ball(20, 14), COAT, [0, 0.21, 0], [0.5, 0, 0], [0.175, 0.21, 0.165]), pied ? piece(ball(18, 12), CREAM, [0, 0.185, 0.045], [0.5, 0, 0], [0.155, 0.165, 0.145]) : spot(SHEEN, [0, 0.2, 0.105], [0.1, 0.11, 0.06]),
      ...[-0.3, 0, 0.3].map((a, i) => feather(pied ? 0.44 + (i === 1 ? 0.12 : 0) : 0.3, 0.06, pied ? i === 1 ? teals[1] : teals[0] : i === 1 ? DARK : COAT, [-1.95, pied ? a * 0.55 : a, 0], [a * 0.12, 0.14, -0.1])),
      ...sides.flatMap(s => [part(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 6), golds[0], s * 0.065, 0.03, 0.02), ...[-0.5, 0, 0.5].map(a => piece(ball(7, 5), golds[0], [s * 0.065 + Math.sin(a) * 0.035, -0.015, 0.02 + Math.cos(a) * 0.035], [0, a, 0], [0.014, 0.012, 0.035]))]),
      // The scarf, knotted at the side.
      ...(pied ? [] : [part(put(new THREE.TorusGeometry(0.115, 0.036, 8, 18).rotateX(Math.PI / 2), [0, 0.365, 0.045], [0.25, 0, 0]), teals[2]),
      piece(petal(8, 5), teals[2], [0.09, 0.355, 0.12], [2.6, 0.4, 0], [0.04, 0.16, 0.018]), piece(petal(8, 5), teals[1], [0.06, 0.355, 0.135], [2.8, -0.2, 0], [0.034, 0.12, 0.018])]),
    ]),
    head: join([
      piece(ball(20, 14), COAT, HEAD.at, [0, 0, 0], HEAD.size),
      ...[-0.45, 0, 0.4].map((lean, i) => feather(0.13 + (i === 1 ? 0.04 : 0), 0.028, i === 1 ? shine : COAT, [-0.5, 0, lean], [0, 0.24, -0.01])),
      part(put(new THREE.ConeGeometry(0.058, 0.2, 10).rotateX(Math.PI / 2), [0, 0.075, 0.245], [0.12, 0, 0], [1, 0.85, 1]), golds[1]), spot(golds[0], [0, 0.052, 0.225], [0.044, 0.01, 0.08]),
      ...sides.flatMap(s => [...onEgg(HEAD, s * 0.085, 0.035, -0.004, eye(0.05, 0.059)),
        ...onEgg(HEAD, s * 0.13, -0.03, 0, [spot(0xec86aa, [0, 0, 0], [0.026, 0.017, 0.008])])]),
    ]),
    /** The left wing, around its shoulder, spread out to the side. The other one is turned over. */
    wing: join([
      ...[0, 1, 2, 3, 4].map(i => feather(0.36 - i * 0.035, 0.052, pied ? i % 2 ? teals[1] : teals[0] : i % 2 ? COAT : DARK, [0, 0, -1.25 - i * 0.3], [0.03, -0.01 * i, -0.02 * i])),
      ...[0, 1, 2].map(i => feather(0.2, 0.05, pied ? CREAM : i % 2 ? SHEEN : 0x5450a0, [0, 0, -1.3 - i * 0.35], [0.02, 0, 0.018])),
    ]),
    /** A stump with ivy, for it to sit on. */
    perch: join([
      part(new THREE.CylinderGeometry(0.17, 0.23, 0.34, 9), woods[1], 0, 0.17), part(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 9), woods[3], 0, 0.345), part(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 9), woods[2], 0, 0.358),
      ...[0.4, 1.7, 3.2, 4.6].map((a, i) => part(put(new THREE.ConeGeometry(0.075, 0.2, 5), [Math.sin(a) * 0.23, 0.05, Math.cos(a) * 0.23], [0.75, a + Math.PI, 0]), i % 2 ? woods[1] : woods[0])),
      ...[0.2, 0.75, 1.25].map((a, i) => piece(ball(7, 5), leaves[1 + i]!, [Math.sin(a) * 0.205, 0.12 + i * 0.07, Math.cos(a) * 0.205], [0, a, 0], [0.055, 0.045, 0.02])),
    ]),
  };
}
const made: { [P in Plumage]?: ReturnType<typeof shapes> } = {};
const PAINTS = [[shadow, 0], [inkFill(marks(SOLID)), 1], [inkLine(marks(SOLID), true), 1]] as const;
const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const whole = new THREE.Group(); for (const [paint, order] of PAINTS) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); } to.add(whole); return whole; };
/** How high it sits on its stump. */
export const PERCH = 0.37;

/** What it is doing in this picture. Each is from 0 to 1. */
export interface Pose { /** In the air. */ fly: number; /** Its beak goes down and up again. */ peck: number; /** Shaking its head. */ no: number; /** Hopping for joy, or because it wants something. */ hop: number }

export class Crow {
  readonly group = known(new THREE.Group(), 'Crow');
  readonly stump = new THREE.Group();
  private readonly bird = new THREE.Group(); private readonly head: THREE.Group; private readonly wings: THREE.Group[];
  constructor(plumage: Plumage = 'crow') {
    const s = made[plumage] ??= shapes(plumage);
    add(s.perch, this.stump);
    add(s.body, this.bird);
    this.head = add(s.head, this.bird); this.head.position.set(0, 0.36, 0.07);
    this.wings = sides.map(side => { const wing = add(s.wing, this.bird); wing.position.set(side * 0.13, 0.31, 0); wing.rotation.order = 'YXZ'; return wing; });
    this.bird.rotation.order = this.head.rotation.order = 'YXZ';
    this.group.add(this.bird, this.stump);
  }
  get figure(): THREE.Object3D { return this.bird; }
  frame(now: number, at: THREE.Vector3, turn: number, size: number, { fly, peck, no, hop }: Pose) {
    const t = now / 1000, look = Math.sin(t * 0.7) + Math.sin(t * 1.9) * 0.4, flap = Math.sin(now / 45), breath = Math.sin(t * 2.4);
    this.bird.position.copy(at); this.bird.position.y += Math.abs(Math.sin(hop * Math.PI * 2)) * 0.13;
    this.bird.scale.set(size * (1 - breath * 0.01), size * (1 + breath * 0.016), size);
    this.bird.rotation.set(fly * 0.35 + peck * 0.55, turn, 0);
    this.head.rotation.set(peck * 0.65 - fly * 0.3, (1 - fly) * (look > 0.7 ? 0.45 : look < -0.8 ? -0.4 : 0) * (1 - peck) + Math.sin(no * Math.PI * 6) * 0.6 * (no > 0 && no < 1 ? 1 : 0), (1 - peck) * (look > 0.7 ? 0.16 : 0));
    this.wings.forEach((wing, i) => {
      const side = i ? 1 : -1, spread = fly;
      // Folded, the feathers lie along the body toward the tail.
      wing.rotation.set(0, i ? 0 : Math.PI, 0);
      wing.rotateY((1 - spread) * side * 1.42);
      wing.rotateZ(spread * (flap * 0.75 + 0.15) + (spread - 1) * 0.55);
      wing.scale.setScalar(0.74 + spread * 0.48);
      wing.position.x = side * (0.14 - spread * 0.01);
    });
  }
}
