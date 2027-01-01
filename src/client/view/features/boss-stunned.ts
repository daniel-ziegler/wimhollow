// A boss that is stunned, the same for all of them: the blow has knocked its power out of it. It hangs there and breathes slowly, its power drifts off it bit by bit, and just before the end that streams back and it pulls itself up.
// How each one hangs there is in its own figure, by `slump`. What drifts off it is what it is made of: light, leaves, shadow, petals, cloud or embers.
// The fewer bits there are, the sooner it wakes up.
import * as THREE from 'three';
import { ease } from '../../../rules/numbers';
import { custom } from '../ink';
import { RIGHT, UP } from '../ruin/picture';

const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));
/** How long before the end its power comes back, and how long before it the body gets up. */
const BACK = 1, UPRIGHT = 0.6;
export interface Slump { /** From 0 to 1: how far it hangs down. */ down: number; /** Thrown back by the blow, at the very beginning. */ reel: number; /** From -1 to 1, slowly, as deep as it hangs. */ breath: number; /** Trembling as it gathers itself, from -1 to 1. */ stirs: number }
/** How a stunned body moves. lasts: how long it is stunned, in seconds. */
export function slump(age: number, lasts: number): Slump {
  const down = over(age, 0.12, 0.55) * (1 - over(age, lasts - UPRIGHT, lasts - 0.05));
  return { down, reel: over(age, 0, 0.1) * (1 - over(age, 0.12, 0.42)), breath: Math.sin((age - 0.55) * 2.7) * down, stirs: Math.sin(age * 46) * over(age, lasts - BACK, lasts - UPRIGHT) * down };
}

export type Stuff = 'light' | 'leaf' | 'shadow' | 'petal' | 'cloud' | 'ember';
const STUFF: Readonly<Record<Stuff, { kind: number; size: number; rises: number; /** How fast it tumbles. */ turns: number }>> = {
  light: { kind: 0, size: 0.5, rises: 1.25, turns: 0 }, leaf: { kind: 1, size: 0.62, rises: 0.95, turns: 2.4 }, shadow: { kind: 2, size: 0.5, rises: 1, turns: 0 },
  petal: { kind: 3, size: 0.42, rises: 0.9, turns: 2 }, cloud: { kind: 4, size: 0.44, rises: 0.8, turns: 0.25 }, ember: { kind: 5, size: 0.34, rises: 1.3, turns: 0 },
};
const MOST = 40, LIVES = 1.7;
const paint = () => custom(/* glsl */`in vec4 aSpot; in vec4 aOwn; uniform vec3 uR, uU; out vec2 vAt; flat out vec4 vOwn;
void main() { vAt = position.xy*2.; vOwn = aOwn; gl_Position = projectionMatrix*viewMatrix*vec4(aSpot.xyz + (uR*vAt.x + uU*vAt.y)*aSpot.w, 1.); }`,
/* glsl */`in vec2 vAt; flat in vec4 vOwn; uniform float uTime;
float edge(float d) { float px = max(fwidth(d), .001); return smoothstep(px, -px, d); }
void over(inout vec4 c, vec3 tone, float a) { c = vec4(mix(c.rgb, tone, a), c.a + a*(1. - c.a)); }
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// A drop with a round head, whose tail hangs down and curls.
float drop(vec2 p, float wide, float curl) {
  float s = clamp((.42 - p.y)/1.25, 0., 1.), x = curl*s*sin(s*4.2 - uTime*3.4 + vOwn.w*40.); float tail = abs(p.x - x) - wide*pow(1. - s, .8);
  return p.y > .42 ? length(p - vec2(0., .42)) - wide : (p.y < -.83 ? 1. : tail); }
void main() {
  int kind = int(vOwn.x + .5); float shown = vOwn.y, turn = vOwn.z, seed = vOwn.w; vec4 c = vec4(0.); vec2 p = vAt;
  if (kind == 0) { float d = drop(p, .24, .26); over(c, vec3(.93, .44, .08), edge(d)); over(c, vec3(1., .77, .25), edge(d + .06)); over(c, vec3(1., .97, .80), edge(d + .13)); }
  else if (kind == 2) { float d = drop(p, .34, .42); over(c, vec3(.78, .50, 1.), edge(d)); over(c, vec3(.42, .16, .66), edge(d + .065)); over(c, vec3(.13, .06, .25), edge(d + .15)); }
  else if (kind == 5) { float d = drop(p, .24, .30); over(c, vec3(.72, .16, .10), edge(d)); over(c, vec3(1., .47, .16), edge(d + .065)); over(c, vec3(1., .83, .36), edge(d + .14)); }
  else if (kind == 4) {
    p = spin(turn)*p; float d = min(length(p - vec2(-.30, -.08)) - .34, min(length(p - vec2(.30, -.12)) - .30, length(p - vec2(.02, .20)) - .38));
    over(c, vec3(.45, .36, .62), edge(d)); over(c, vec3(.80, .74, .92), edge(d + .06)); over(c, vec3(.98, .96, 1.), edge(max(d + .10, length(p - vec2(-.06, .16)) - .46)));
  } else {
    // A leaf or a petal: it shows more or less of its side as it tumbles.
    p = spin(turn*.55 + seed*6.3)*p; float side = sin(turn + seed*9.), flat_ = max(.5, abs(side)); p.x /= flat_;
    float s = clamp((p.y + .82)/1.64, 0., 1.), wide = kind == 1 ? .42*pow(sin(3.1416*pow(s, .85)), .9) : .52*pow(sin(3.1416*pow(s, 1.5)), .75), d = (abs(p.x) - wide)*flat_; if (abs(p.y) > .82) d = 1.;
    if (kind == 1) { over(c, vec3(.13, .33, .18), edge(d)); over(c, side > 0. ? vec3(.55, .84, .30) : vec3(.40, .72, .28), edge(d + .06)); over(c, vec3(.86, .97, .55), edge(max(d + .06, p.x*sign(side)))*.85); over(c, vec3(.17, .42, .20), edge((abs(p.x) - .035)*flat_)*step(-.82, p.y)*step(p.y, .55)); }
    else { over(c, vec3(.70, .27, .42), edge(d)); over(c, vec3(.95, .62, .73), edge(d + .06)); over(c, vec3(1., .88, .90), edge(max(d + .06, .16 - p.y))); }
  }
  c.a *= shown; if (c.a < .01) discard; o = vec4(screen(c.rgb*c.rgb), c.a); }`,
{ uR: { value: RIGHT }, uU: { value: UP }, uTime: { value: 0 } }, { transparent: true, depthWrite: false });

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; lives: number; seed: number; turn: number; size: number }
/** Where it comes from, while it hangs there: the middle of its back, and how far around that. */
export interface Source { x: number; y: number; z: number; wide: number }
export class StunBits {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly parts = ['aSpot', 'aOwn'].map(name => [name, new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4)] as const);
  private readonly bits: Bit[] = []; private due = 0; private began = false;
  constructor() {
    const card = new THREE.PlaneGeometry(1, 1), shape = new THREE.InstancedBufferGeometry(); shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); for (const [name, part] of this.parts) shape.setAttribute(name, part); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, paint()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  private add(what: Stuff, from: Source, fast: number) {
    const { size, rises } = STUFF[what], a = Math.random() * 6.283, off = Math.sqrt(0.15 + 0.85 * Math.random()) * from.wide; if (this.bits.length >= MOST) this.bits.shift();
    this.bits.push({ x: from.x + Math.sin(a) * off, y: from.y * (0.75 + Math.random() * 0.35), z: from.z + Math.cos(a) * off, vx: Math.sin(a) * (0.25 + fast), vy: rises * (0.8 + Math.random() * 0.4) + fast * 0.5, vz: Math.cos(a) * (0.25 + fast), age: 0, lives: LIVES * (0.8 + Math.random() * 0.4), seed: Math.random(), turn: 0, size: size * (0.8 + Math.random() * 0.45) });
  }
  /** age: since it was stunned, or null while it isn't. */
  frame(what: Stuff, from: Source, age: number | null, lasts: number, seconds: number, now: number) {
    const { bits } = this, { kind, turns } = STUFF[what], back = age === null ? 0 : over(age, lasts - BACK, lasts - 0.1);
    if (age === null) this.began = false;
    else {
      if (!this.began) { this.began = true; this.due = 0.25; if (age < 0.5) for (let i = 0; i < 12; i++) this.add(what, from, 1.6); }
      if (age < lasts - BACK && seconds > 0 && (this.due -= seconds) < 0) { this.due = 0.085 + 0.2 * (age / lasts); this.add(what, from, 0); }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]!, slows = Math.exp(-seconds * 2.2); b.turn += turns * seconds * (0.7 + b.seed * 0.6);
      if (back > 0) { // Back into its body, faster and faster.
        const k = 1 - Math.exp(-seconds * (1 + back * 13)); b.x += (from.x - b.x) * k; b.y += (from.y * 0.7 - b.y) * k; b.z += (from.z - b.z) * k; b.age = Math.min(b.age, b.lives * 0.6);
        if (Math.hypot(b.x - from.x, b.z - from.z, b.y - from.y * 0.7) < 0.25) bits.splice(i, 1);
        continue;
      }
      b.age += seconds; if (b.age > b.lives) { bits.splice(i, 1); continue; }
      const sways = Math.cos(b.age * 3.1 + b.seed * 20) * 0.4; b.vx *= slows; b.vz *= slows; b.x += (b.vx + sways * RIGHT.x) * seconds; b.z += (b.vz + sways * RIGHT.z) * seconds; b.y += b.vy * Math.exp(-b.age * 0.35) * seconds;
    }
    const [spot, own] = this.parts.map(([, part]) => part) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
    bits.forEach((b, i) => { const t = b.age / b.lives, grown = Math.min(1, b.age / 0.16), leaves = 1 - over(t, 0.7, 1); spot.setXYZW(i, b.x, b.y, b.z, b.size * grown * (0.45 + 0.55 * leaves)); own.setXYZW(i, kind, leaves, b.turn, b.seed); });
    this.mesh.visible = bits.length > 0; this.mesh.geometry.instanceCount = bits.length; this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000; if (bits.length) for (const [, part] of this.parts) part.needsUpdate = true;
  }
  clear() { this.bits.length = 0; this.began = false; this.mesh.visible = false; }
}
