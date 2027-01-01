// What a blow throws up out of a pond or a river: a crown of water as wide as the hit, foam in the middle of it, a jet that shoots up as the water closes again, and drops that fall back and make small rings.
// One shape for all of it, bent by its paint, so every splash together is one thing to draw, and nothing while nobody strikes water.
import * as THREE from 'three';
import { PIECES } from '../../makings/matter';
import { fewer, small } from '../../others';
import { custom } from '../ink';
import type { Bits } from './bits';

/** A blow that meets water. All sizes are in tiles. */
export interface Splashing {
  x: number; z: number; /** Which way it goes, in radians. */ dir: number;
  /** How far the crown reaches along that way and to each side of it, as far as the blow hits. */ long: number; wide: number;
  /** How high the water goes. */ tall: number;
  /** How much of it goes ahead, from 0, where it is the same all around, to 1. */ ahead: number;
  /** How high the jet in the middle shoots up, or 0 for none. */ jet: number;
}
/** How many at once, and how long the lightest and the heaviest take, in seconds. */
const MOST = 8, LASTS = [0.42, 0.95] as const, NUMBERS = 10;
const WATER = [0xf1fbf6, 0xcdeee8, 0x9fd9d6];
const AROUND = 72, UP = 7;
/** A crown this high is of the heaviest blows. */
const HIGHEST = 1.05;
interface One extends Splashing { age: number; lasts: number; own: number; much: number }

/** The wall of the crown, the jet and the foam, one after the other: how far around, how far up or out, and which of the three. */
function shape() {
  const s = new THREE.InstancedBufferGeometry(), points: number[] = [], index: number[] = [];
  for (const [part, around, up] of [[2, 40, 2], [1, 10, 8], [0, AROUND, UP]] as const) {
    const first = points.length / 3;
    for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) points.push(i / around, j / up, part);
    for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const a = first + j * (around + 1) + i, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  s.setIndex(index); s.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); s.instanceCount = 0;
  return s;
}
const paint = () => custom(/* glsl */`in vec4 aAt, aSize; in vec2 aMore; out vec3 vP; out vec2 vW; flat out vec2 vOwn; out float vGone;
float shoreAt(vec2 p) { return texture(uMap, (p - uMapBox.xy)*uMapBox.zw).a*8. - 4.; }
void main() {
  float a = position.x*6.28318, up = position.y, t = aMore.x, own = aMore.y*6.283; vec2 ahead = vec2(sin(aAt.z), cos(aAt.z)), aside = vec2(ahead.y, -ahead.x), out1 = ahead*cos(a)*aSize.x + aside*sin(a)*aSize.y;
  float grown = 1. - pow(1. - min(1., t*1.25), 2.6), tall = aSize.z; vec2 p = aAt.xy; float y = .03;
  vP = position; vOwn = vec2(t, aMore.y); vGone = 0.;
  if (position.z < .5) {
    // Points of different heights around its rim, which lean out and curl over as it falls.
    float point = .5*pow(abs(sin(a*4. + own)), 1.6) + .3*pow(abs(sin(a*7. + own*2.3)), 2.) + .2*pow(abs(sin(a*2. + own*1.7)), 2.);
    float u = pow(min(1., t/.8), .62), rises = 4.*u*(1. - u), front = mix(1., smoothstep(-.25, .75, cos(a)), aAt.w);
    float high = tall*rises*front*mix(1., .3 + 1.15*point, smoothstep(.1, 1., up)), lean = tall*front*(.2 + .55*t)*up*up;
    vec2 base = out1*mix(.3, .9, grown); p += base + normalize(base + 1e-4)*lean; high *= smoothstep(-.02, -.28, shoreAt(aAt.xy + base)); y += high*(up - .22*t*up*up*up); vGone = high < .04 ? 1. : 0.;
  } else if (position.z < 1.5) {
    // As the water closes again, some of it shoots up in the middle, and a ball of it stays behind on top.
    float u = clamp((t - .24)/.66, 0., 1.), rises = 4.*u*(1. - u), high = aSize.w*rises, thin = .13*sqrt(max(aSize.w, .01))*(.45 + .55*rises), ball = smoothstep(.62, .8, up)*sqrt(max(0., 1. - pow(max(0., up - .86)/.14, 2.)));
    float r = thin*(1.9*pow(1. - up, 3.) + .5*(1. - up) + .85*ball + .1); if (up > .99) r = 0.;
    p += vec2(cos(a), sin(a))*r + ahead*.12*high*up; y += high*up; vGone = high < .06 ? 1. : 0.;
  } else { vec2 base = out1*up*mix(.3, .92, grown); p += base; vGone = 0.; }
  vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p.x, y, p.y, 1.); }`,
/* glsl */`in vec3 vP; in vec2 vW; flat in vec2 vOwn; in float vGone; uniform vec3 uPale, uClear, uDeep;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  if (vGone > .5) discard; float t = vOwn.x, up = vP.y, a = vP.x*6.28318; vec3 c; float strong = .94;
  if (vP.z < .5) {
    // It tears from the top down into strands as it falls.
    float strand = soft(vec2(vP.x*46. + vOwn.y*9., up*2.2 + t*3.)), torn = smoothstep(.2, .95, t)*(.45 + .75*up); if (strand < torn) discard;
    float lit = soft(vec2(vP.x*30. + vOwn.y*5., up*1.3 - t*4.)); c = mix(uDeep, uClear, step(.34, up*.7 + lit*.5));
    if (up + (lit - .5)*.35 > .74 || strand < torn + .1 || up < .1) c = uPale; if (!gl_FrontFacing) c = mix(c, uDeep, .22);
  } else if (vP.z < 1.5) { c = vP.x > .3 && vP.x < .62 ? uClear : uPale; }
  else {
    // Churned water, which breaks into lace and is gone.
    float lace = 1. - abs(2.*soft(vW*3.1 + vOwn.y*7.) - 1.), fine = 1. - abs(2.*soft(vW*7. - vOwn.y*3.) - 1.), left = lace*.68 + fine*.32 + .16*smoothstep(.6, 1., up);
    if (up > .96 + .04*fine || left < mix(.34, 1.05, smoothstep(.0, .95, t)) || texture(uMap, (vW - uMapBox.xy)*uMapBox.zw).a*8. - 4. > -.06) discard; c = uPale; strong = .8*(1. - .6*t);
  }
  o = vec4(screen(c*mix(vec3(1.), uTint*1.25, .55)), strong); }`,
{ uPale: { value: new THREE.Color(WATER[0]) }, uClear: { value: new THREE.Color(0x9ed9d8) }, uDeep: { value: new THREE.Color(0x5fb0b4) } }, { transparent: true, side: THREE.DoubleSide, forceSinglePass: true });

export class Splashes {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private list: One[] = [];
  /** Where drops come down, and in how many seconds. */
  private falling: { x: number; z: number; left: number; size: number }[] = [];
  private readonly data = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * NUMBERS), NUMBERS).setUsage(THREE.DynamicDrawUsage);
  /** falls: a drop comes down on the water, which makes a ring of this size. */
  constructor(private readonly bits: Bits, private readonly falls: (x: number, z: number, size: number) => void) {
    const s = shape(); ([['aAt', 4, 0], ['aSize', 4, 4], ['aMore', 2, 8]] as const).forEach(([name, size, from]) => s.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, size, from)));
    this.mesh = new THREE.Mesh(s, paint()); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  throw(s: Splashing) {
    const much = small(), heavy = Math.min(1, s.tall / HIGHEST);
    if (this.list.length >= MOST) this.list.shift();
    this.list.push({ ...s, age: 0, lasts: LASTS[0] + (LASTS[1] - LASTS[0]) * heavy, own: Math.random(), much });
    // Drops leave the rim and fall back. Every fourth one makes a ring where it lands.
    const own = PIECES.drop, count = fewer(Math.round(3 + 17 * heavy)), sin = Math.sin(s.dir), cos = Math.cos(s.dir);
    for (let i = 0; i < count; i++) {
      const a = s.ahead > 0 ? (Math.random() - 0.5) * (6.28 - 3.4 * s.ahead) : (i + Math.random()) / count * 6.28, along = Math.cos(a) * s.long * 0.55, side = Math.sin(a) * s.wide * 0.55, dx = sin * along + cos * side, dz = cos * along - sin * side, away = Math.hypot(dx, dz) || 1;
      const up = (1.6 + 3.4 * heavy) * (0.65 + 0.6 * Math.random()), life = up * 2 / own.falls + 0.06, fast = away * (0.4 + 0.7 * Math.random()) / life, big = 0.05 + 0.055 * heavy * (0.5 + Math.random());
      this.bits.fling({ ...own, up: [up, up], life: [life, life], size: [big * 0.8, big] }, 1, s.x + dx, s.z + dz, Math.atan2(dx, dz), 0.1, fast / 0.8, WATER, 0.1);
      if (heavy > 0.3 && i % 4 === 0) this.falling.push({ x: s.x + dx * (1 + fast * life / away), z: s.z + dz * (1 + fast * life / away), left: life, size: 0.3 + 0.22 * Math.random() });
    }
  }
  frame(seconds: number) {
    if (this.falling.length) { for (const d of this.falling) if ((d.left -= seconds) <= 0) this.falls(d.x, d.z, d.size); this.falling = this.falling.filter(d => d.left > 0); }
    if (!this.list.length) return;
    const to = this.data.array as Float32Array;
    for (const s of this.list) s.age += seconds;
    this.list = this.list.filter(s => s.age < s.lasts);
    this.list.forEach((s, i) => to.set([s.x, s.z, s.dir, s.ahead, s.long, s.wide, s.tall * s.much, s.jet * s.much, s.age / s.lasts, s.own], i * NUMBERS));
    this.data.needsUpdate = true; this.mesh.geometry.instanceCount = this.list.length; this.mesh.visible = this.list.length > 0;
  }
  /** One to show before the first blow, so that its paint is ready. */
  sample() { return new THREE.Mesh(this.mesh.geometry, this.mesh.material); }
}
