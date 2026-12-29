// The fire of a flying fireball. It is the same living fire that burns on weapons (one-flame.ts), and no picture of a ball: the head burns by itself, and each spot that it passed goes on burning for a moment.
// So its tail stays where it was left, bends with its way, and goes out by itself after the ball is gone.
import * as THREE from 'three';
import { clamp } from '../../rules/numbers';
import type { FlameBox } from '../view/flame-box';
import { UNDER, type OneFlame } from './one-flame';

/** lasts: how long a spot that it passed burns, in milliseconds. radius: of its head, and wide: how much room there is to each side, in tiles. rises: how far the tail goes up until it is out. */
const BALL = { lasts: 210, radius: 0.23, wide: 0.42, rises: 0.3 } as const;
/** How far the head's own flames reach, before and behind its middle, in tiles. */
const HEAD = { front: 0.42, back: 1.05 } as const;
const STEPS = 24, POINTS = (STEPS + 1) * 2 + 4;

/** aAt, on the tail: tiles that it has flown up to this spot, tiles to the side, how much of its time is over. On the head: tiles before its middle, tiles to the side, -1. aOwn is another number for each ball. */
export const BALL_VERTEX = /* glsl */`${UNDER} in vec3 aAt; in float aOwn; out vec3 vAt; out float vOwn; void main() { vAt = aAt; vOwn = aOwn; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vUnder = under(position.y, 0.); }`;
export const BALL_FIRE = /* glsl */`in vec3 vAt; in float vOwn, vUnder;
void main() {
  float T = uTime, y = vAt.y, h, side = y < 0. ? -1. : 1.;
  if (vAt.z < -.5) {
    // The head. Its flames come out of the front, go around it and stream off behind, each side by itself, and it is never quite round.
    vec2 p = vec2(vAt.x, y); float back = clamp(-p.x/.95, 0., 1.), a = atan(abs(p.y), p.x);
    p.y -= (ns(vec2(p.x*2.6 + T*7., vOwn + 3.)) - .5)*.34*back;
    float lick = ns(vec2(a*2.1 - T*9., vOwn + side*5.)), r = ${BALL.radius.toFixed(2)}*(1. + .3*(lick - .4)*(.6 + .4*smoothstep(.3, 1.6, a)));
    float tongue = ns(vec2(p.y*9. + vOwn, p.x*3.1 + T*10.)), reach = mix(.42, 1.02, tongue), t = clamp(-p.x/reach, 0., 1.);
    float d = p.x > 0. ? r - length(p) : r*pow(1. - t, 1.15)*(1. + .5*t) - abs(p.y) - max(0., -p.x - reach);
    // Hotter and colder streaks run through it from the front to the back, so its middle is never one even spot.
    float streak = ns(vec2(p.x*5.5 + T*13., p.y*13. + vOwn)); h = d/.17; if (h > 0.) h = max(min(h, .08), h*(.72 + .55*streak) - .3*back);
    h = min(h, min(min(vAt.x + ${HEAD.back.toFixed(2)}, ${HEAD.front.toFixed(2)} - vAt.x), ${BALL.wide.toFixed(2)} - abs(vAt.y))/.1 - .1);
  } else {
    // What it leaves behind stays in its place, wavers more and more, and is torn into tongues that go out from the far end.
    float s = vAt.x, old = clamp(vAt.z, 0., 1.); y -= (ns(vec2(s*1.5 - T*1.4, vOwn)) - .5)*.42*smoothstep(0., .8, old);
    float body = .135*pow(1. - old, .7)*(.25 + 1.5*ns(vec2(s*3.1 + T*2.2, vOwn + (y < 0. ? 20. : 40.)))), row = ns(vec2(y*8. + vOwn, s*.35 + T*.8)), streak = ns(vec2(s*2.4 + T*2.4, y*12. + vOwn));
    h = (body - abs(y))/.17 - .3*old - 2.2*smoothstep(0., .4, old - (1.05 - .95*(1. - row))); if (h > 0.) h = max(min(h, .06), h + (streak - .5)*.7);
    h = min(h, (${BALL.wide.toFixed(2)} - abs(vAt.y))/.1 - .1);
  }
  heat(h, uSolid, vUnder);
}`;

interface Spot { x: number; y: number; z: number; ms: number; along: number }
/** One ball. `to` says where it is now and where it flies, and near is 1 in the open and 0 inside somebody, who hides it then. `out` leaves only its tail, which goes out. */
export interface Burning { to(x: number, y: number, z: number, way: number, near: number): void; out(): void }
interface Own extends Burning { spots: Spot[]; way: number; near: number; lives: boolean; own: number; mesh: THREE.Mesh }

const ahead = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3();
function strip() {
  const shape = new THREE.BufferGeometry(), index: number[] = [], h = (STEPS + 1) * 2;
  for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  index.push(h, h + 1, h + 3, h, h + 3, h + 2);
  for (const [name, size] of [['position', 3], ['aAt', 3], ['aOwn', 1]] as const) shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(POINTS * size), size).setUsage(THREE.DynamicDrawUsage));
  shape.setIndex(index); return shape;
}

export class BallFire {
  private readonly all = new Set<Own>(); private ms = 0; private next = 0;
  private readonly bound = (box: FlameBox) => { for (const { spots } of this.all) for (const s of spots) box.add(s.x, s.y, s.z, HEAD.back + BALL.rises); };
  /** All of them share one fire, so two balls side by side burn as one. */
  constructor(private readonly fire: OneFlame, private readonly paint: THREE.ShaderMaterial) {}
  get mesh() { return this.fire.mesh; }
  /** What has to be ready before the first one is thrown. */
  ready(): THREE.Object3D[] { return [new THREE.Mesh(strip(), this.paint), new THREE.Mesh(this.fire.mesh.geometry, this.fire.mesh.material)]; }
  add(x: number, y: number, z: number, way: number): Burning {
    const mesh = new THREE.Mesh(strip(), this.paint), { all } = this; mesh.frustumCulled = false;
    const ball: Own = {
      spots: [{ x, y, z, ms: this.ms, along: 0 }], way, near: 1, lives: true, own: (this.next = (this.next + 7.3) % 90), mesh,
      to: (x, y, z, way, near) => { const last = ball.spots.at(-1)!; ball.spots.push({ x, y, z, ms: this.ms, along: last.along + Math.hypot(x - last.x, y - last.y, z - last.z) }); ball.way = way; ball.near = near; },
      out: () => { ball.lives = false; },
    };
    all.add(ball); this.fire.scene.add(mesh); return ball;
  }
  /** Once in each picture, after every ball was told where it is. */
  step(seconds: number) {
    for (const ball of this.all) {
      while (ball.spots.length > 1 && ball.spots[1]!.ms < this.ms - BALL.lasts) ball.spots.shift();
      if (!ball.lives && ball.spots.at(-1)!.ms < this.ms - BALL.lasts) { this.all.delete(ball); this.fire.scene.remove(ball.mesh); ball.mesh.geometry.dispose(); } else this.draw(ball);
    }
    if (this.all.size) this.fire.burning.add(this.bound); else this.fire.burning.delete(this.bound);
    this.ms += seconds * 1000;
  }
  private draw({ spots, way, near, lives, own, mesh }: Own) {
    const { eye } = this.fire, now = this.ms, last = spots.at(-1)!, first = Math.max(spots[0]!.ms, now - BALL.lasts), place = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, to = mesh.geometry.getAttribute('aAt') as THREE.BufferAttribute, owns = mesh.geometry.getAttribute('aOwn') as THREE.BufferAttribute;
    const across = (x: number, y: number, z: number) => { side.set(x, y, z).cross(eye); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); };
    across(Math.sin(way), 0, Math.cos(way));
    for (let i = 0, k = 0; i <= STEPS; i++) {
      const t = first + ((last.ms - first) * i) / STEPS; while (k < spots.length - 2 && spots[k + 1]!.ms < t) k++;
      const p = spots[k]!, q = spots[Math.min(k + 1, spots.length - 1)]!, u = q.ms > p.ms ? clamp((t - p.ms) / (q.ms - p.ms)) : 1, old = clamp((now - t) / BALL.lasts);
      if (q.along > p.along + 1e-3) across(q.x - p.x, q.y - p.y, q.z - p.z);
      at.set(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u + BALL.rises * old ** 1.5, p.z + (q.z - p.z) * u).addScaledVector(eye, 0.2 * near);
      for (const k1 of [0, 1]) { const y = (k1 * 2 - 1) * BALL.wide, n = i * 2 + k1; place.setXYZ(n, at.x + side.x * y, at.y + side.y * y, at.z + side.z * y); to.setXYZ(n, p.along + (q.along - p.along) * u, y, old); owns.setX(n, own); }
    }
    // The head is as round in the picture wherever it flies.
    across(Math.sin(way), 0, Math.cos(way)); ahead.crossVectors(eye, side); at.set(last.x, last.y, last.z).addScaledVector(eye, 0.45 * near);
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? -HEAD.back : HEAD.front, y = (i % 2 ? 1 : -1) * BALL.wide, n = (STEPS + 1) * 2 + i, big = lives ? 1 : 0;
      place.setXYZ(n, at.x + (ahead.x * x + side.x * y) * big, at.y + (ahead.y * x + side.y * y) * big, at.z + (ahead.z * x + side.z * y) * big); to.setXYZ(n, x, y, -1); owns.setX(n, own);
    }
    place.needsUpdate = to.needsUpdate = owns.needsUpdate = true;
  }
}
