// How a thrown fireball can look: flat flames in three clean colors with an ink line, drawn like the rest of the world.
// The flames change a few times a second, like drawings, and not smoothly.
import * as THREE from 'three';
import { INK_VALUES } from '../ink';
import { bare, join, part } from '../shapes';

/** Each is a shape in the shader below. The last one is the soft flames of ../fire.ts. */
export const LOOKS = ['Comet', 'Three tongues', 'Ball with drops', 'Swirl', 'Soft flames'] as const;
export const SOFT = LOOKS.length - 1;
/** The radius of the ball in tiles, and how much room the shader has around it, in such radii: behind, before and to the sides. */
const RADIUS = 0.25, ROOM = { back: 6, front: 1.7, side: 2.1 };

const VERTEX = /* glsl */`uniform vec3 uWay; out vec2 vAt;
void main() {
  vec4 mid = viewMatrix*modelMatrix*vec4(0., 0., 0., 1.); vec2 way = normalize((viewMatrix*vec4(uWay, 0.)).xy);
  vAt = vec2(mix(-${ROOM.back.toFixed(1)}, ${ROOM.front.toFixed(1)}, uv.x), (uv.y*2. - 1.)*${ROOM.side.toFixed(1)});
  mid.xy += (way*vAt.x + vec2(-way.y, way.x)*vAt.y)*${RADIUS};
  // Nearer than its middle, so that the ground doesn't cut it.
  mid.z += .5; gl_Position = projectionMatrix*mid;
}`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform float uTime, uLong, uLine; uniform vec3 uInk; uniform int uLook;
const float TAU = 6.2832;
/** Below 0 inside a flame that is round in front and runs out to a point behind. from: where it begins. */
float flame(vec2 p, vec2 from, float r, float len, float bend) {
  p -= from; float t = clamp(-p.x/len, 0., 1.); p.y -= bend*t*t;
  return p.x > 0. ? length(p) - r : abs(p.y) - r*(1. - t)*(1. + .35*t) + max(0., -p.x - len);
}
float shape(vec2 p, float s, float beat) {
  float wag = sin(beat*2.4), wag2 = sin(beat*3.7 + 1.);
  // s is 1 for the whole flame and less for the brighter ones inside, which are shorter and sit further to the front.
  vec2 at = vec2((1. - s)*.22, 0.);
  if (uLook == 0) { p.y += sin(p.x*1.7 + beat*2.1)*.16*clamp(-p.x*.5, 0., 1.); return flame(p, at, s, (4.6 + wag*.5)*uLong*s*s + .5, wag2*.35); }
  if (uLook == 1) return min(flame(p, at, s, (4.1 + wag*.6)*uLong*s*s + .5, wag2*.3), min(
    flame(p, at + vec2(-.1, .5*s), .52*s, (2.9 + wag2*.6)*uLong*s + .3, .75 + wag*.2), flame(p, at + vec2(-.1, -.5*s), .52*s, (2.5 - wag*.6)*uLong*s + .3, -.75 + wag2*.2)));
  if (uLook == 2) {
    float d = flame(p, at, s, 1.9*s*s + .4*wag*s, wag2*.3);
    for (int i = 0; i < 3; i++) { float k = float(i), go = fract(beat*.16 + k/3.), r = (.5 - .42*go)*s; d = min(d, flame(p, vec2((-1.7 - go*3.2)*uLong, sin(k*2.6 + floor(beat*.16 + k/3.)*1.9)*.42) + at*r, r, r*2.2, 0.)); }
    return d;
  }
  return flame(p, at, s, 2.4*uLong*s*s + .3, wag*.4);
}
vec3 screen(vec3 c) { return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
void main() {
  float beat = floor(uTime*14.), soft = fwidth(vAt.x), line = max(uLine/${RADIUS}, .08);
  float outer = shape(vAt, 1., beat), mid = shape(vAt, .72, beat), core = shape(vAt, .42, beat);
  float a = 1. - smoothstep(line - soft, line + soft, outer); if (a < .01) discard;
  vec3 red = vec3(.87, .11, .03), orange = vec3(1., .36, .03), gold = vec3(1., .74, .16), pale = vec3(1., .95, .66), c = red;
  if (uLook == 3) {
    // Two bright arms that turn inside the ball.
    float r = length(vAt), arm = fract((atan(vAt.y, vAt.x) - uTime*16. + r*2.6)/TAU*2.);
    c = mix(red, orange, 1. - smoothstep(-soft, soft, mid)); if (r < .8) c = mix(c, arm < .45 ? gold : orange, 1. - smoothstep(.8 - soft*2., .8, r)); if (r < .3) c = pale;
  } else {
    c = mix(c, orange, 1. - smoothstep(-soft, soft, outer + .2)); c = mix(c, gold, 1. - smoothstep(-soft, soft, mid + .06)); c = mix(c, pale, 1. - smoothstep(-soft, soft, core));
  }
  o = vec4(screen(mix(c, uInk, smoothstep(-soft, soft, outer))), a);
}`;

const sheet = new THREE.PlaneGeometry(1, 1);
/** One flying ball in one of the flat looks. */
export class FlatBall {
  readonly mesh;
  constructor(look: number, way: number) {
    this.mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uWay: { value: new THREE.Vector3(Math.sin(way), 0, Math.cos(way)) }, uLook: { value: look }, uTime: { value: 0 }, uLong: { value: 0 }, uLine: INK_VALUES.uLine, uInk: INK_VALUES.uInk },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  /** age: seconds since it was thrown. Its tail grows out of the hand. */
  show(x: number, y: number, z: number, age: number) {
    this.mesh.position.set(x, y, z);
    this.mesh.material.uniforms.uTime!.value = age; this.mesh.material.uniforms.uLong!.value = Math.min(1, 0.25 + age * 5);
  }
  dispose() { this.mesh.material.dispose(); }
}

/** A sliver of fire that points along +z. */
const sliver = (color: number, inside: number) => join([part(new THREE.OctahedronGeometry(1).scale(0.3, 0.3, 1), color), bare(part(new THREE.OctahedronGeometry(1).scale(0.2, 0.31, 0.62), inside))]);
export const slivers = () => [sliver(0xf0701e, 0xffc23d), sliver(0xffb52e, 0xfff0b0)] as const;
interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; kind: number }
/** What a fireball breaks into: slivers that fly out to all sides, fall, bounce once and burn out. */
export class Sparks {
  private all: Spark[] = [];
  /** way: where the ball flew, which most of them follow a little. */
  burst(x: number, y: number, z: number, way: number) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3, v = 2.2 + Math.random() * 3.6, big = i % 3 === 0;
      this.all.push({ x, y, z, vx: Math.sin(a) * v + Math.sin(way) * 1.2, vy: 1.4 + Math.random() * 3.6, vz: Math.cos(a) * v + Math.cos(way) * 1.2, age: 0, life: 0.28 + Math.random() * 0.3, size: big ? 0.23 : 0.1 + Math.random() * 0.06, kind: i % 2 });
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
