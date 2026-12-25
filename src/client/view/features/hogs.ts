// Draws the thistlehogs: a cream face, four feet and thistle petals for spines. Curled up, they are a ball of petals.
import * as THREE from 'three';
import { HOG, HOG_STATES, type HogNews, type HogState } from '../../../rules/features/hogs';
import { wrap } from '../../../rules/features/imps';
import { ball, eye, onEgg, petal, piece, spot } from '../face';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { COLORS } from '../palette';
import { bare, join } from '../shapes';
import type { FeatureView, Scene } from './scene';

/** Blue like a globe thistle, so that nobody takes one for an imp or a cub, which are pink. The petals go from tail to head. */
const BLUES = { under: 0x4d7fb8, petals: [COLORS.violets[0], 0x7f83dc, 0xa3aef0, 0xd6defc], coat: 0x4b4a80, soft: 0x8b8fe0, eye: 0x3f4a90, glint: 0x8fa8f0 } as const;
const { woods } = COLORS, FUR = 0xfbeed2, NOSE = 0x5a2a4d;
const FLAT = [0, 0, 0] as const;
/** The parts are in tiles. The head and the feet stand around their own joints. */
const HEAD = { at: [0, 0, 0.1], size: [0.225, 0.195, 0.2] } as const;
/** Behind the news, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;

/** Petals all over an egg, lying back toward the tail. `round` covers the front too, for a curled one. */
function spines(count: number, size: readonly [number, number, number], back: number, round: boolean) {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), z = Math.cos(a) * r, x = Math.sin(a) * r;
    if (y < (round ? -0.8 : -0.35) || (!round && z > 0.42 + Math.max(0, y) * 0.35)) continue;
    const way = new THREE.Vector3(x * 0.95, y * 0.9 + 0.12, z * 0.7 - back).normalize(), t = (z + 1) / 1.7;
    const color = y < -0.05 ? BLUES.under : BLUES.petals[t > 0.75 ? 3 : t > 0.5 ? 2 : t > 0.28 ? 1 : 0];
    out.push(piece(petal(6, 5), color, [x * size[0] * 0.85, y * size[1] * 0.85, z * size[2] * 0.85], [Math.acos(way.y), Math.atan2(way.x, way.z), 0], [0.062, 0.25 + (i % 4) * 0.016, 0.034]));
  }
  return out;
}
function shapes() {
  const sides = [-1, 1], egg = HEAD;
  const head = [
    ...sides.flatMap(s => [piece(ball(), BLUES.coat, [s * 0.18, 0.13, 0.08], FLAT, [0.07, 0.075, 0.04]), spot(BLUES.soft, [s * 0.18, 0.13, 0.115], [0.042, 0.047, 0.025])]),
    piece(ball(24, 16), FUR, egg.at, FLAT, egg.size),
    piece(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.08, 0.05], [0.045, 0.095], [0, 0.11]].map(([x, y]) => new THREE.Vector2(x, y)), 16).rotateX(Math.PI / 2), FUR, [0, -0.055, 0.255], [0.05, 0, 0]),
    piece(ball(), NOSE, [0, -0.045, 0.37], FLAT, [0.034, 0.028, 0.026]), spot(0xffffff, [-0.01, -0.032, 0.392], [0.009, 0.007, 0.004]),
    ...sides.flatMap(s => onEgg(egg, s * 0.17, -0.035, 0, [spot(0xec86aa, FLAT, [0.036, 0.021, 0.008])])),
  ];
  const brows = sides.flatMap(s => onEgg(egg, s * 0.108, 0.142, 0.012, [piece(petal(), BLUES.soft, [s * 0.034, 0, 0], [0, 0, s * 1.4], [0.017, 0.074, 0.016])]));
  const open = [...sides.flatMap(s => onEgg(egg, s * 0.112, 0.039, -0.003, eye(0.062, 0.074, BLUES.eye, BLUES.glint, 0.66))), ...brows];
  const shut = [...sides.flatMap(s => onEgg(egg, s * 0.112, 0.035, 0.004, [bare(piece(new THREE.TorusGeometry(0.045, 0.011, 6, 14, Math.PI), NOSE))])), ...brows];
  return {
    body: join([piece(ball(24, 16), BLUES.coat, FLAT, FLAT, [0.27, 0.235, 0.31]), ...spines(150, [0.25, 0.22, 0.3], 0.55, false)]),
    head: join(head), open: join(open), shut: join(shut),
    foot: piece(ball(12, 8), woods[0], FLAT, FLAT, [0.07, 0.048, 0.1]), paw: piece(ball(12, 8), FUR, FLAT, FLAT, [0.056, 0.056, 0.07]),
    curled: join([piece(ball(20, 14), BLUES.coat, FLAT, FLAT, [0.25, 0.24, 0.25]), ...spines(120, [0.24, 0.23, 0.24], 0.15, true)]),
  };
}
let made: ReturnType<typeof shapes> | null = null;
// Marked like people, so that nobody's see-through version shows on top of one.
const PAINTS = [[shadow, 0], [inkFill(marks(PERSON | SOLID)), 1], [inkLine(marks(PERSON | SOLID)), 1]] as const;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => t * t * (3 - 2 * t);

interface Sample { at: number; x: number; z: number; facing: number; state: HogState; since: number }
class HogFigure {
  readonly group = new THREE.Group();
  readonly samples: Sample[] = [];
  private readonly trunk = new THREE.Group(); private readonly head = new THREE.Group();
  private readonly open; private readonly shut; private readonly curled; private readonly feet;
  private stride = 0; private speed = 0; private up = 0; private ball = 0; private roll = 0;
  private last: { x: number; z: number } | null = null;

  constructor(private readonly id: number) {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const whole = new THREE.Group(); for (const [paint, order] of PAINTS) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); } to.add(whole); return whole; };
    this.group.add(this.trunk); this.trunk.add(this.head);
    add(s.body, this.trunk); add(s.head, this.head);
    this.open = add(s.open, this.head); this.shut = add(s.shut, this.head); this.curled = add(s.curled, this.group);
    this.feet = [add(s.paw, this.trunk), add(s.paw, this.trunk), add(s.foot, this.group), add(s.foot, this.group)];
    this.group.rotation.order = this.trunk.rotation.order = 'YXZ';
  }

  frame(at: number, seconds: number) {
    const s = this.samples;
    while (s.length > 1 && s[1]!.at <= at) s.shift();
    const from = s[0]!, to = s[1] ?? from, share = to.at > from.at ? clamp((at - from.at) / (to.at - from.at)) : 0, now = to.since <= at ? to : from;
    const x = from.x + (to.x - from.x) * share, z = from.z + (to.z - from.z) * share, facing = from.facing + wrap(to.facing - from.facing) * share;
    const moved = this.last ? Math.hypot(x - this.last.x, z - this.last.z) : 0, ease = (rate: number) => 1 - Math.exp(-rate * seconds);
    this.last = { x, z };
    this.speed += (moved / Math.max(0.001, seconds) - this.speed) * ease(10);
    this.stride += moved * 13; this.roll += moved * 3.6;
    this.up += (Number(now.state === 'greet') - this.up) * ease(9); this.ball += (Number(now.state === 'curl') - this.ball) * ease(16);
    const t = at / 1000 + this.id * 2.3, walk = clamp(this.speed / HOG.speed), sniff = now.state === 'sniff' ? smooth(clamp((at - now.since) / 400)) : 0, { up } = this;
    this.group.position.set(x, 0, z); this.group.rotation.y = facing;

    // Out of the ball it pops up a little too big, and settles.
    const body = clamp(1 - this.ball * 1.6), curled = this.ball > 0.4;
    this.trunk.visible = !curled; this.curled.visible = curled;
    for (const f of this.feet.slice(2)) f.visible = !curled;
    this.curled.position.y = 0.33; this.curled.rotation.x = this.roll; this.curled.scale.setScalar(0.75 + 0.25 * this.ball + Math.sin(t * 30) * 0.012);

    const bob = Math.abs(Math.sin(this.stride)) * 0.03 * walk, breath = Math.sin(t * 2.6) * 0.012;
    this.trunk.position.set(0, 0.29 + bob + up * 0.05, -0.1 + up * 0.02); this.trunk.scale.set(1 - breath, (0.8 + 0.2 * body) * (1 + breath), 1);
    // Up on its hind feet to say hello, with a little sway.
    this.trunk.rotation.set(-0.1 - up * 0.62, 0, Math.sin(this.stride) * 0.09 * walk + up * Math.sin(t * 5) * 0.05);
    this.head.position.set(0, 0.03 - sniff * 0.05, 0.17);
    this.head.rotation.set(-0.14 + up * 0.42 + sniff * (0.2 + 0.07 * Math.sin(t * 13)), sniff * Math.sin(t * 1.3) * 0.32, up * Math.sin(t * 3) * 0.12);
    // The front paws hang from the trunk, so they lift with it. The hind feet stay on the ground.
    const step = (phase: number) => { const w = Math.sin(this.stride + phase); return { y: Math.max(0, w) * 0.05 * walk, z: Math.cos(this.stride + phase) * 0.055 * walk }; };
    [-1, 1].forEach((side, i) => {
      const front = step(i * Math.PI), hind = step(i * Math.PI + Math.PI * 0.8), wave = up * Math.sin(t * 9 + i * 1.5) * 0.02;
      this.feet[i]!.position.set(side * (0.13 + up * 0.1), -0.225 + front.y + up * 0.17 + wave * 2, 0.24 + front.z + up * 0.09);
      this.feet[i + 2]!.position.set(side * 0.14, 0.045 + hind.y, -0.2 + hind.z + up * 0.1);
    });
    const blink = (t * 0.31) % 1 > 0.965 || (up > 0.6 && Math.sin(t * 1.9) > 0.55);
    this.shut.visible = blink; this.open.visible = !blink;
  }
}

function live(): Scene {
  const group = new THREE.Group(), figures = new Map<number, HogFigure>();
  /** The server's clock minus this one's. */
  let offset: number | null = null;
  const clear = () => { figures.clear(); group.clear(); offset = null; };
  return {
    group, welcome: clear,
    news(news) {
      const { at, hogs } = news as HogNews, guess = at - performance.now(), here = new Set<number>();
      offset ??= guess;
      // Follow late news slowly and early news quickly.
      offset += (guess - offset) * (guess > offset ? 0.3 : 0.02);
      for (const [id, x, z, facing, state, since] of hogs) {
        here.add(id);
        let figure = figures.get(id);
        if (!figure) { figures.set(id, figure = new HogFigure(id)); group.add(figure.group); }
        figure.samples.push({ at, x, z, facing, state: HOG_STATES[state] ?? 'sniff', since });
        if (figure.samples.length > 20) figure.samples.shift();
      }
      for (const [id, figure] of figures) if (!here.has(id)) { group.remove(figure.group); figures.delete(id); }
    },
    frame(now, elapsedMs) { if (offset !== null) for (const figure of figures.values()) figure.frame(now + offset - BEHIND, Math.min(100, elapsedMs) / 1000); },
  };
}

export const hogs = { live } satisfies FeatureView;
