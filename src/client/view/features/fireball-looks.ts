// How the Wartlock's flying fireball looks, and the sparks of both, yours too (pack/ball-fire.ts): a round ball in clean colors, without a line around it. Its flames all come out of the middle of the ball,
// and bits of them break off and burn out behind it as sparks.
import * as THREE from 'three';
import type { Fire } from '../fire';
import { bare, join, part } from '../shapes';

/** The radius of the ball in tiles, and how much room the shader has around it, in such radii: behind, before and to the sides. */
const RADIUS = 0.25, ROOM = { back: 7.6, front: 1.7, side: 2.6 };

const VERTEX = /* glsl */`uniform vec3 uWay; uniform float uSize, uNear; out vec2 vAt;
void main() {
  vec4 mid = viewMatrix*modelMatrix*vec4(0., 0., 0., 1.); vec2 way = normalize((viewMatrix*vec4(uWay, 0.)).xy);
  vAt = vec2(mix(-${ROOM.back.toFixed(1)}, ${ROOM.front.toFixed(1)}, uv.x), (uv.y*2. - 1.)*${ROOM.side.toFixed(1)});
  mid.xy += (way*vAt.x + vec2(-way.y, way.x)*vAt.y)*${RADIUS}*uSize;
  // Nearer than its middle, so that the ground doesn't cut it. Not where it flies into somebody, who hides it then.
  mid.z += .5*max(1., uSize)*uNear; gl_Position = projectionMatrix*mid;
}`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform float uTime, uLong;
float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
/** Below 0 inside a flame that is round in front and runs out to a point behind. from: where it begins. */
float flame(vec2 p, vec2 from, float r, float len, float bend) {
  p -= from; float t = clamp(-p.x/len, 0., 1.); p.y -= bend*t*t;
  return p.x > 0. ? length(p) - r : abs(p.y) - r*(1. - t)*(1. + .35*t) + max(0., -p.x - len);
}
/** Two shapes that melt into each other. */
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.)/k; return min(a, b) - h*h*k*.25; }
/** s is 1 for the whole flame and less for the brighter ones inside, which are shorter and sit further to the front. */
float shape(vec2 p, float s, float beat) {
  float wag = sin(beat*2.4), wag2 = sin(beat*3.7 + 1.), back = clamp(-p.x*.4 + .1, 0., 1.);
  vec2 at = vec2((1. - s)*.22, 0.), root = at - vec2(.35, 0.), all = p;
  // Noise that streams back with the wind tears the flames, more so toward the tail.
  vec2 q = vec2(p.x*.95 + beat*.62, p.y*1.9);
  float tear = ns(q + 9.)*.75 + ns(q*2.2 + 21.)*.25 - .46;
  p.y += sin(p.x*1.5 + beat*1.7)*.34*back;
  // One long tongue straight back, and one that curls away to each side of it. All three begin in the middle of the ball.
  float d = flame(p, at, s, (4.6 + wag)*uLong*s*s + .5, wag2*.25);
  if (s < .5) return d + tear*(.12 + .95*back);
  d = melt(d, flame(p, root, .74*s, (3.1 + wag2*1.2)*uLong*s*s + .4, .8 + wag*.4), .4);
  d = melt(d, flame(p, root, .74*s, (3.1 - wag2*1.2)*uLong*s*s + .4, -.8 + wag*.4), .4);
  d += tear*(.08 + .75*back);
  // Bits that broke off, on their way back.
  for (int i = 0; i < 4; i++) {
    float k = float(i), t = beat*.11 + k*.25, go = fract(t), r = (.4 - .3*go)*s; if (go < .12) continue;
    d = min(d, flame(all, vec2((-2.6 - go*3.8)*uLong, (h1(vec2(floor(t), k)) - .5)*(.5 + 1.3*go)) + at*r, r, r*3.4, 0.));
  }
  return d;
}
vec3 screen(vec3 c) { return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
void main() {
  // It breathes: the ball swells and stretches a little, and the flames answer behind it.
  float beat = uTime*14., soft = fwidth(vAt.x), breath = .07*sin(beat*1.7); vec2 p = vAt/vec2(1. + breath, 1. - breath*.7);
  float outer = shape(p, 1., beat), mid = shape(p, .72, beat), core = shape(p, .42 + breath*.5, beat);
  float a = 1. - smoothstep(-soft, soft, outer); if (a < .01) discard;
  vec3 red = vec3(.87, .11, .03), orange = vec3(1., .36, .03), gold = vec3(1., .74, .16), pale = vec3(1., .95, .66), c = red;
  c = mix(c, orange, 1. - smoothstep(-soft, soft, outer + .2)); c = mix(c, gold, 1. - smoothstep(-soft, soft, mid + .06)); c = mix(c, pale, 1. - smoothstep(-soft, soft, core));
  o = vec4(screen(c), a);
}`;

const sheet = new THREE.PlaneGeometry(1, 1);
/** Here and there a small spark comes off its tail and falls. dir: where it flies, one tile long. */
export function shed(fire: Fire, at: THREE.Vector3Like, dir: THREE.Vector3Like, speed: number, seconds: number, size = 1) {
  if (Math.random() > 9 * seconds) return;
  const v = speed * (0.25 + Math.random() * 0.25), side = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.2) * Math.sqrt(size), back = 0.7 * size;
  fire.ember({ x: at.x - dir.x * back, y: at.y - dir.y * back, z: at.z - dir.z * back }, dir.x * v + dir.z * side, dir.y * v + 1 + Math.random() * 1.8, dir.z * v - dir.x * side, Math.sqrt(size));
}
/** One flying ball. */
export class FlatBall {
  readonly mesh;
  /** way: where it flies. size: 1 for the one that people throw. */
  constructor(way: number, private size = 1) {
    this.mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uWay: { value: new THREE.Vector3(Math.sin(way), 0, Math.cos(way)) }, uTime: { value: 0 }, uLong: { value: 0 }, uSize: { value: size }, uNear: { value: 1 } },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 11;
  }
  /** For one that is still growing. tail: how long its tail is, from 0 to 1. */
  tail(long: number) { this.mesh.material.uniforms.uLong!.value = long; }
  grow(size: number) { this.size = size; this.mesh.material.uniforms.uSize!.value = size; }
  /** age: seconds since it was thrown. Its tail grows out of the hand. dir: where it flies now, for one that rises or falls. */
  show(x: number, y: number, z: number, age: number, dir?: THREE.Vector3Like) {
    if (dir) this.mesh.material.uniforms.uWay!.value.copy(dir);
    this.mesh.position.set(x, y, z);
    this.mesh.material.uniforms.uTime!.value = age; this.mesh.material.uniforms.uLong!.value = Math.min(1, 0.25 + (age * 5) / this.size);
  }
  /** From 1 in the open to 0 inside somebody. */
  sink(near: number) { this.mesh.material.uniforms.uNear!.value = near; }
  dispose() { this.mesh.material.dispose(); }
}

/** A sliver of fire that points along +z. */
const sliver = (color: number, inside: number) => join([part(new THREE.OctahedronGeometry(1).scale(0.3, 0.3, 1), color), bare(part(new THREE.OctahedronGeometry(1).scale(0.2, 0.31, 0.62), inside))]);
export const slivers = () => [sliver(0xf0701e, 0xffc23d), sliver(0xffb52e, 0xfff0b0)] as const;
interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; kind: number }
/** Slivers of fire that fall, bounce once and burn out. */
export class Sparks {
  private all: Spark[] = [];
  /** What it breaks into, to all sides. way: where the ball flew, which most of them follow a little. */
  burst(x: number, y: number, z: number, way: number, size = 1) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3, v = (2.2 + Math.random() * 3.6) * Math.sqrt(size), big = i % 3 === 0;
      this.all.push({ x, y, z, vx: Math.sin(a) * v + Math.sin(way) * 1.2, vy: (1.4 + Math.random() * 3.6) * Math.sqrt(size), vz: Math.cos(a) * v + Math.cos(way) * 1.2, age: 0, life: 0.16 + Math.random() * 0.16, size: (big ? 0.23 : 0.1 + Math.random() * 0.06) * Math.sqrt(size), kind: i % 2 });
    }
  }
  /** Moves them on, and returns where the slivers of each color are. */
  step(seconds: number): [THREE.Matrix4[], THREE.Matrix4[]] {
    const places: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []], ahead = new THREE.Vector3(0, 0, 1), to = new THREE.Vector3(), turn = new THREE.Quaternion();
    this.all = this.all.filter(s => (s.age += seconds) < s.life);
    for (const s of this.all) {
      const slow = Math.exp(-seconds * 2.6); s.vx *= slow; s.vz *= slow; s.vy -= 13 * seconds;
      s.x += s.vx * seconds; s.y += s.vy * seconds; s.z += s.vz * seconds;
      if (s.y < 0.06) { s.y = 0.06; s.vy = Math.abs(s.vy) * 0.4; }
      const left = 1 - (s.age / s.life) ** 2, size = s.size * left;
      places[s.kind]!.push(new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), turn.setFromUnitVectors(ahead, to.set(s.vx, s.vy, s.vz).normalize()).clone(), new THREE.Vector3(size, size, size * 1.25)));
    }
    return places;
  }
}
