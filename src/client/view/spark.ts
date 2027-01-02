// Wim's small form: one soft spark whose body never rests. Lumps push out of it, stretch, pinch off and float away or flow back in, and it closes up again after each.
import * as THREE from 'three';
import { between as smooth } from '../../rules/numbers';
import { own, SIZES, STUFF } from './features/wim';
import { RIGHT, UP } from './ruin/picture';

const { sin, cos, exp, hypot, min, PI } = Math;
/** How large it is drawn, in tiles. */
export const SMALL = 0.74;
/** The most parts that can melt together at once. */
export const BLOBS = 26;
/** So far outside its parts nothing of it is ever drawn: what melting, noise and a soft edge add is less. In its own measure, where its card reaches 2 to each side. */
export const AROUND = 0.24;
/** uBlob: x, y, how thick, how clear. uLong: the line it is stretched along, and how far away its color is. */
export const SPARK = /* glsl */`${STUFF}
uniform vec4 uBlob[${BLOBS}], uLong[${BLOBS}]; uniform int uBlobs;
void main() { float d = 9., gone = 0., away = .3;
  // Most of its card is empty, and that is clear long before the noise.
  for (int i = 0; i < uBlobs; i++) { vec2 v = vAt - uBlob[i].xy, L = uLong[i].xy; d = min(d, length(v - L*clamp(dot(v, L)/max(dot(L, L), 1e-5), -1., 1.)) - uBlob[i].z); }
  if (d > ${AROUND}) discard;
  d = 9.;
  vec2 q = vAt + .02*vec2(climb(vAt*4. + 3.1, 6., 5.), climb(vAt*4. + 9.7, 6., 17.));
  for (int i = 0; i < uBlobs; i++) { vec4 B = uBlob[i], L = uLong[i]; vec2 v = q - B.xy; if (dot(v, v) > .5) continue;
    float t = clamp(dot(v, L.xy)/max(dot(L.xy, L.xy), 1e-5), -1., 1.), e = length(v - L.xy*t) - B.z*(1. - .45*max(t, 0.));
    if (i == 0) { d = e; gone = B.w; away = L.z; continue; }
    float k = .025 + 1.1*min(B.z, .065), m = clamp(.5 + .5*(d - e)/k, 0., 1.); gone = mix(gone, max(B.w, gone*smoothstep(.004, -.004, d)), m); away = mix(away, L.z, m); d = mix(d, e, m) - k*m*(1. - m)*smoothstep(.3, .8, B.w); }
  d -= .009*climb(vAt*vec2(7., 5.) + 1.7, 6., 31.);
  show(d, away, climb(vAt*vec2(13., 7.), 5., 51.), gone); }`;

/** A piece on its way out. dir: which way. back: it flows back in. at and v: where it is on the screen and how fast, once it is free. */
interface Lump { id: number; born: number; dir: number; size: number; back: boolean; at: { x: number; y: number }; v: { x: number; y: number }; free: boolean }
/** In seconds: how long a lump takes to come off, how long it lasts, and how long one takes that comes back. */
const OUT = 0.62, LIFE = 2, THERE_AND_BACK = 1.5;

export class SparkBody {
  private readonly lumps: Lump[] = [];
  private readonly tail = [0, 1, 2].map(() => ({ x: 0, y: 0 }));
  private last = -1; private next = 0; private count = 0;
  /** How much of it is there. Every piece that leaves takes some. */
  private mass = 1;
  private readonly sway = { x: 0, y: 0, vx: 0, vy: 0 };
  private was = { x: 0, y: 0 }; private readonly go = { x: 0, y: 0 };

  /** Call for each picture with where it is. Fills both lists and returns how many parts there are. clear: 0 is gone. */
  move(spot: THREE.Vector3, time: number, clear: number, blob: readonly THREE.Vector4[], long: readonly THREE.Vector4[]): number {
    const { lumps, tail, sway, go } = this, me = { x: spot.dot(RIGHT) / SMALL, y: spot.dot(UP) / SMALL }, first = this.last < 0, dt = first ? 0 : min(0.1, time - this.last);
    this.last = time;
    if (first) { this.was = me; this.next = time; for (const q of tail) Object.assign(q, me); }
    if (dt) { const e = 1 - exp(-dt * 10); go.x += ((me.x - this.was.x) / dt - go.x) * e; go.y += ((me.y - this.was.y) / dt - go.y) * e; }
    this.was = me;
    if (time - this.next > 1) this.next = time;
    while (time >= this.next) {
      const id = this.count++, back = id % 3 === 1;
      lumps.push({ id, born: this.next, dir: (own(id, 1) - 0.5) * (back ? 4.8 : 2.3), size: (back ? 0.05 : 0.041) * (0.6 + 0.5 * SIZES[id % SIZES.length]!), back, at: { x: 0, y: 0 }, v: { x: 0, y: 0 }, free: false });
      this.next += 0.3;
    }
    this.mass += (1 - this.mass) * (1 - exp(-dt * 2.6));
    sway.vx += (-sway.x * 90 - sway.vx * 5) * dt; sway.vy += (-sway.y * 90 - sway.vy * 5) * dt; sway.x += sway.vx * dt; sway.y += sway.vy * dt;
    let n = 0;
    const put = (x: number, y: number, r: number, solid: number, lx: number, ly: number, away: number) => { if (r > 0.004 && solid * clear > 0.02 && n < BLOBS) { blob[n]!.set(x, y, r, solid * clear); long[n++]!.set(lx, ly, away, 0); } };
    put(sway.x, sway.y, 0.112 * (0.55 + 0.45 * this.mass) * (1 + 0.07 * sin(time * 4.3) + 0.05 * sin(time * 7.1 + 1)), 1, sway.x * 0.5 + 0.012 * sin(time * 3.1), sway.y * 0.5 + 0.012 * cos(time * 2.7), 0.25);
    // Three lumps that roll around inside, so that its edge never rests.
    for (let i = 0; i < 3; i++) {
      const th = i * 2.1 + time * (i % 2 ? -2.3 : 1.9) + 0.8 * sin(time * 1.7 + i * 2), far = 0.048 + 0.026 * sin(time * (2.6 + i * 0.5) + i * 2.4);
      put(cos(th) * far, sin(th) * far, 0.058 * (0.8 + 0.25 * sin(time * 3.4 + i * 1.9)) * (0.7 + 0.3 * this.mass), 1, 0, 0, 0.25);
    }
    // Its end: each part comes after the one before.
    tail.forEach((q, i) => {
      const lead = i ? tail[i - 1]! : me, pull = 1 - exp(-dt * (17 - i * 2));
      q.x += (lead.x + 0.0175 * (i + 1) * sin(time * 4.2 - i * 1.1) - q.x) * pull; q.y += (lead.y + 0.085 - 0.008 * i - q.y) * pull;
      const dx = q.x - lead.x, dy = q.y - lead.y, far = hypot(dx, dy), most = 0.115;
      if (far > most) { q.x = lead.x + dx / far * most; q.y = lead.y + dy / far * most; }
      put(q.x - me.x, q.y - me.y, [0.07, 0.047, 0.026][i]! * (1 + 0.22 * sin(time * 5.3 - i * 1.4)), 1, (q.x - lead.x) * 0.4, (q.y - lead.y) * 0.4, 0.4 + 0.2 * i);
    });
    for (let i = lumps.length - 1; i >= 0; i--) {
      const l = lumps[i]!, age = time - l.born;
      if (age > (l.back ? THERE_AND_BACK : LIFE)) {
        if (l.back) { sway.vx -= sin(l.dir + 0.9) * 0.5; sway.vy -= cos(l.dir + 0.9) * 0.5; this.mass = min(1.15, this.mass + 0.16); }
        lumps.splice(i, 1);
      } else if (l.back) {
        const k = age / THERE_AND_BACK, dir = l.dir + 0.9 * smooth(0.2, 1, k), far = 0.3 * sin(PI * k) ** 1.3, ahead = cos(PI * k) * 0.045;
        put(sin(dir) * far - go.x * 0.02 * sin(PI * k), cos(dir) * far - go.y * 0.02 * sin(PI * k), l.size * smooth(0, 0.25, k) * (1 - 0.25 * smooth(0.8, 1, k)), 1, sin(dir) * -ahead, cos(dir) * -ahead, 0.4);
      } else {
        if (!l.free) {
          // It bulges out slowly, then faster, and its neck gets thin.
          const k = min(1, age / OUT), far = 0.035 + 0.2 * k ** 1.9;
          l.at = { x: me.x + sin(l.dir) * far - go.x * 0.03 * k, y: me.y + cos(l.dir) * far - go.y * 0.03 * k };
          if (k >= 1) { l.free = true; l.v = { x: go.x * 0.45 + sin(l.dir) * 0.3, y: go.y * 0.45 + cos(l.dir) * 0.3 }; this.mass -= 0.3; sway.vx -= sin(l.dir) * 0.95; sway.vy -= cos(l.dir) * 0.95; }
        } else { const e = exp(-dt * 1.7); l.v.x *= e; l.v.y = l.v.y * e + 0.16 * dt; l.at.x += (l.v.x + 0.09 * sin(age * 3.2 + l.id * 2)) * dt; l.at.y += l.v.y * dt; }
        const k = Math.max(0, (age - OUT) / (LIFE - OUT)), stretch = 0.05 * (l.free ? 0.75 + 0.4 * sin(age * 4 + l.id) : min(1, age / OUT)), dir = l.dir + (l.free ? 0.5 * sin(age * 2.2 + l.id * 1.7) - 0.5 * sin(OUT * 2.2 + l.id * 1.7) : 0);
        put(l.at.x - me.x, l.at.y - me.y, l.size * (0.55 + 0.45 * smooth(0, OUT * 0.7, age)) * (1 - 0.75 * smooth(0.35, 1, k)), (1 - smooth(0.72, 1, k)) * (1 - smooth(1.2, 1.8, hypot(l.at.x - me.x, l.at.y - me.y))), // Its card ends at 2, and Wim can leave a piece behind.
          -sin(dir) * stretch, -cos(dir) * stretch, 0.35 + 0.35 * k);
      }
    }
    return n;
  }
}
