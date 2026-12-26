// The game's living fire (view/fire.ts), for every element. Small puffs are thrown off and added up into one picture of heat, and a last step turns the heat
// into flat colors. Fire is just as it is in the game. The others keep the puffs, the four colors and the light, and only move and tear in their own way.
import * as THREE from 'three';
import { BOX_VERTEX, FlameBox, sendFirst } from '../view/flame-box';
import { ALL, LOOK, type Stuff } from './look';

const MOST = 2600, LIGHTS = 10;
export const KINDS: Stuff[] = [...ALL, 'shield'];
interface Motion { rate: number; life: readonly [number, number]; size: readonly [number, number]; heat: number; rise: number; swirl: number; core: number; /** How fast the noise in it moves. */ pace: number; ember: number }
/** How puffs of each element behave. The first line is LOOK in view/fire.ts. */
const MOTION: Record<Stuff, Motion> = {
  fire: { rate: 230, life: [0.24, 0.6], size: [0.18, 0.29], heat: 0.33, rise: 7, swirl: 5.4, core: 0.3, pace: 1, ember: -9 },
  lightning: { rate: 120, life: [0.12, 0.34], size: [0.24, 0.36], heat: 0.4, rise: 0.5, swirl: 9, core: 0.34, pace: 1, ember: -6 },
  frost: { rate: 130, life: [0.4, 0.95], size: [0.2, 0.32], heat: 0.36, rise: -0.7, swirl: 1.4, core: 0.3, pace: 0.5, ember: -9 },
  wind: { rate: 90, life: [0.25, 0.6], size: [0.2, 0.34], heat: 0.26, rise: 2.5, swirl: 11, core: 0.26, pace: 1.3, ember: 1 },
  shadow: { rate: 190, life: [0.4, 0.95], size: [0.2, 0.33], heat: 0.36, rise: 4.2, swirl: 4.4, core: 0.32, pace: 0.62, ember: 2 },
  radiance: { rate: 150, life: [0.3, 0.7], size: [0.16, 0.27], heat: 0.34, rise: 4.5, swirl: 1.2, core: 0.3, pace: 0.6, ember: 2.5 },
  life: { rate: 120, life: [0.35, 0.8], size: [0.14, 0.24], heat: 0.34, rise: 3, swirl: 2.4, core: 0.28, pace: 0.6, ember: 2 },
  shield: { rate: 120, life: [0.2, 0.5], size: [0.14, 0.24], heat: 0.34, rise: 2, swirl: 1.5, core: 0.28, pace: 0.8, ember: -5 },
};
interface At { readonly x: number; readonly y: number; readonly z: number }
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; heat: number; seed: number; rise: number; swirl: number; drag: number; shrink: number; spark: boolean; /** Burns on the ground. */ low: boolean; on: Wrap | null }
interface Wrap { who: () => { x: number; z: number }; x: number; z: number; dx: number; dz: number; age: number; life: number }
interface Light extends At { power: number }
const between = (a: number, b: number) => a + Math.random() * (b - a);
const some = (n: number) => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);

export const NOISE = /* glsl */`float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float nl(vec2 p) { vec2 i = floor(p), f = fract(p); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fb(vec2 p) { return ns(p)*.55 + ns(p*2.03 + 7.1)*.29 + ns(p*4.1 + 3.7)*.16; }
/** The middle of the nearest of many scattered points, and a number of its own. */
vec3 cell(vec2 p) { vec2 i = floor(p); float best = 9.; vec3 o = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), q = c + .15 + .7*vec2(h1(c), h1(c + 57.)); float d = dot(q - p, q - p); if (d < best) { best = d; o = vec3(q, h1(c + 113.)); } } return o; }
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;
/** The heat picture holds the heat, and the heat times how far away it is, so the last step can hide flames behind trees. */
const PUFF_VERTEX = /* glsl */`in vec4 aPuff; in vec2 aHeat, aLong; uniform vec3 uRight, uUp; uniform float uMiddle, uLift; out vec2 vAt, vHeat; out float vFar, vDown; flat out float vLow;
void main() { vAt = position.xy*2.; vHeat = aHeat; float l = length(aLong); vec2 d = l > .001 ? aLong/l : vec2(1., 0.), side = vec2(-d.y, d.x), o = vAt*aPuff.w; o = d*dot(o, d)*(1. + l) + side*dot(o, side);
  vDown = o.y; vLow = step(1.5, aHeat.y);
  vec3 at = aPuff.xyz + vec3(0., uLift, 0.); vFar = -(viewMatrix*vec4(at, 1.)).z - uMiddle; gl_Position = projectionMatrix*viewMatrix*vec4(at + uRight*o.x + uUp*o.y, 1.); }`;
const PUFF_FRAGMENT = /* glsl */`in vec2 vAt, vHeat; in float vFar, vDown; flat in float vLow; uniform vec3 uUp; uniform float uTime, uCalm; out vec4 o; ${NOISE}
void main() { float f = 1. - length(vAt); if (f <= 0.) discard; float n = ns(vAt*2.1 + vHeat.y*41. - vec2(0., uTime*5.)), h = vHeat.x*smoothstep(0., .95, f + (n - .5)*mix(.75, .3, uCalm))*smoothstep(0., .3, f); 
  // What burns on the ground lies as deep as the ground does, so that whoever stands in it stays in front. Everything else is drawn half a tile closer than it is.
  float far = vFar + vLow*(.42 + min(0., vDown)*uUp.y/max(.1, sqrt(1. - uUp.y*uUp.y))); o = vec4(h, h*far, 0., 0.); }`;
const LIGHT = `float light = 0.; for (int i = 0; i < ${LIGHTS}; i++) if (uLights[i].w > 0.) { vec2 d = vUv*uSize - uLights[i].xy; float r = dot(d, d); light += uLights[i].w*(.36*exp(-r*uLights[i].z*2.8) + .09*exp(-r*uLights[i].z*.6)); } light = (1. - exp(-light))*uGlow;`;
/** The light around the flames, on everything, also on what stands in front of them. It only adds, and shadow takes light away. */
const GLOW_FRAGMENT = `in vec2 vUv; out vec4 o; uniform vec2 uSize; uniform float uGlow; uniform int uKind; uniform vec3 uLight; uniform vec4 uLights[${LIGHTS}];
void main() { ${LIGHT} o = uKind == 4 ? vec4(uLight*light*.3, light*.62) : vec4(uLight*light, 0.); }`;
const FLAME_FRAGMENT = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D uHeat; uniform vec2 uSize, uPan, uDepth; uniform float uCalm, uTime, uTear, uBands, uGrain, uCore, uSolid, uGlow; uniform int uKind; uniform vec3 uColors[4], uLight; uniform vec4 uLights[${LIGHTS}]; ${NOISE}
vec3 smoothFlame(float x) { vec3 c = mix(uColors[0]*.32, uColors[0], smoothstep(.06, .3, x)); c = mix(c, uColors[1], smoothstep(.26, .52, x)); c = mix(c, uColors[2], smoothstep(.5, .85, x)); return mix(c, uColors[3], smoothstep(.85, 1.45, x)); }
vec3 flatFlame(float x) { const float e = .025; vec3 c = uColors[0]; c = mix(c, uColors[1], smoothstep(.36 - e, .36 + e, x)); c = mix(c, uColors[2], smoothstep(.62 - e, .62 + e, x)); return mix(c, uColors[3], smoothstep(.98 - e, .98 + e, x)); }
void main() {
  ${LIGHT} vec3 c = vec3(0.); float a = 0., far = 0.;
  vec2 e = .2/uSize; float any = texture(uHeat, vUv).r; for (int i = 0; i < 8; i++) { float k = float(i)*.7854; any += texture(uHeat, vUv + e*vec2(cos(k), sin(k))*(i%2 == 0 ? 1. : .5)).r; }
  if (any > .004) {
    vec2 at = vUv*uSize + uPan, q = at*.8*uGrain; float x = 0.;
    if (uKind == 1) { // Lightning: thin bright cracks wherever it is hot, elsewhere each time.
      float t = floor(uTime*14.); vec2 s = q*2.3 + vec2(h1(vec2(t, 3.)), h1(vec2(t, 8.)))*40.; vec2 heat = texture(uHeat, vUv).rg; far = heat.g/max(heat.r, 1e-4);
      float h = 1.5*(1. - exp(-heat.r*.85)), n = nl(s)*.6 + nl(s*2.3 + 9.)*.4*mix(.6, 1.4, uTear), w = .035 + .13*smoothstep(.1, 1.2, h);
      x = (1. - abs(n - .5*(.6 + .4*mix(.6, 1.4, uTear)))/w)*1.25*smoothstep(.03, .3, h);
    } else if (uKind == 2) { // Frost: the same heat, but broken into flat splinters.
      vec3 k = cell(at*4.6*uGrain); vec2 heat = texture(uHeat, (k.xy/(4.6*uGrain) - uPan)/uSize).rg; far = heat.g/max(heat.r, 1e-4);
      float h = 1.5*(1. - exp(-heat.r*.85)); x = h > .1 + uTear*.55*k.z ? .2 + h*.5 + k.z*.55 : 0.;
    } else {
      bool wind = uKind == 3, light5 = uKind == 5;
      vec2 warp = vec2(fb(q*2.6 + vec2(1.7, -uTime*3.1)), fb(q*2.6 + vec2(9.2, -uTime*3.7))) - .5; warp = mix(warp, (vec2(ns(q*2. + vec2(1.7, -uTime*3.1)), ns(q*2. + vec2(9.2, -uTime*3.7))) - .5)*.55, uCalm); if (light5) warp *= .15; if (uKind == 4) warp *= 1.7;
      vec2 heat = texture(uHeat, vUv + vec2(warp.x*.42, warp.y*.3 - .02)/uSize).rg; far = heat.g/max(heat.r, 1e-4);
      float h = 1.5*(1. - exp(-heat.r*.85));
      if (light5) { float n = ns(vec2(q.x*11., q.y*.9 - uTime*1.4)); x = h*1.12 - uTear*.5*(1. - smoothstep(.2, 1.4, h))*n; }
      else if (wind) { float n = fb(vec2(q.x*1.3 + warp.x*2. - uTime*2.6, q.y*6.5 + warp.y*3.)); x = h > .05 ? (1. - abs(n - .5)/(.05 + .06*h))*1.1*smoothstep(.05, .35, h) : 0.; }
      else { vec2 s = q*vec2(6.2, 4.2) + warp*2.6 - vec2(0., uTime*6.5); float n = mix(fb(s), .5 + (ns(s*.62) - .5)*.8, uCalm); x = h*(1.18 - uTear*.28) - uTear*(1. - smoothstep(0., 1.5, h))*(n - .22)*.95 + (n - .5)*.22*(1. - .35*uCalm)*smoothstep(.1, .5, h); }
    }
    a = mix(smoothstep(.05, .27, x), smoothstep(.105, .155, x), uBands); x = x < .36 ? x : .36 + (x - .36)*uCore; c = mix(smoothFlame(x), flatFlame(x), uBands);
  }
  a *= uSolid; if (a < .004) discard;
  // Flames cover what is behind them, and a little of their own light lies on them.
  o = vec4(screen(c)*a + (uKind == 4 ? vec3(0.) : uLight*light*.2*a), a);
  gl_FragDepth = clamp((far - .5 + uDepth.x)/uDepth.y, 0., 1.);
}`;
/** A color as the shaders count it. */
export const linear = (c: string) => { const { r, g, b } = new THREE.Color(c); return new THREE.Vector3(r, g, b); };
const plain = (c: string) => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));

export class Field {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  element: Stuff = 'fire';
  private puffs: Puff[] = []; private wraps: Wrap[] = [];
  private flashes: (Light & { age: number; life: number })[] = [];
  private lights: Light[] = []; private shown: Light[] = []; private cores: (At & { size: number; low: boolean })[] = []; private low = false;
  private time = 0; private beat = 0; private even = 0;
  /** From 0, as restless as it can be, to 1, as even as it can be. */
  private get calm() { return 1 - Math.min(1, this.look.flicker); }
  private heat: THREE.WebGLRenderTarget | null = null;
  private readonly shape = new THREE.InstancedBufferGeometry();
  private readonly aPuff: THREE.InstancedBufferAttribute; private readonly aHeat: THREE.InstancedBufferAttribute; private readonly aLong: THREE.InstancedBufferAttribute;
  private readonly paint: THREE.ShaderMaterial; private readonly heatScene = new THREE.Scene();
  private readonly right = new THREE.Vector3(1, 0, 0); private readonly up = new THREE.Vector3(0, 1, 0);

  /** Where in the picture the flames are, and where their light is. */
  private readonly burning = new THREE.Vector4(); private readonly lit = new THREE.Vector4(); private readonly box = new FlameBox();

  constructor() {
    const square = new THREE.PlaneGeometry(1, 1);
    this.shape.setIndex(square.index); this.shape.setAttribute('position', square.getAttribute('position'));
    const each = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); a.setUsage(THREE.DynamicDrawUsage); this.shape.setAttribute(name, a); return a; };
    this.aPuff = each('aPuff', 4); this.aHeat = each('aHeat', 2); this.aLong = each('aLong', 2); this.shape.instanceCount = 0;
    const adds = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
    this.paint = new THREE.ShaderMaterial({ ...adds, vertexShader: PUFF_VERTEX, fragmentShader: `precision highp float; ${PUFF_FRAGMENT}`, uniforms: { uRight: { value: this.right }, uUp: { value: this.up }, uLift: { value: 0 }, uMiddle: { value: 0 }, uTime: { value: 0 }, uCalm: { value: 0 } } });
    const puffs = new THREE.Mesh(this.shape, this.paint); puffs.frustumCulled = false; this.heatScene.add(puffs);
    const u = (value: unknown) => ({ value });
    const over = { ...adds, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: BOX_VERTEX }, screen = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.Mesh(screen, new THREE.ShaderMaterial({
      ...over, depthTest: true, fragmentShader: `precision highp float; ${FLAME_FRAGMENT}`,
      uniforms: { uBox: u(this.burning), uHeat: u(null), uSize: u(new THREE.Vector2()), uPan: u(new THREE.Vector2()), uDepth: u(new THREE.Vector2()), uTime: u(0), uTear: u(0), uCalm: u(0), uBands: u(0), uGrain: u(1), uCore: u(1), uSolid: u(1), uGlow: u(1), uKind: u(0), uLight: u(new THREE.Vector3()), uColors: u(Array.from({ length: 4 }, () => new THREE.Vector3())), uLights: u(Array.from({ length: LIGHTS }, () => new THREE.Vector4())) },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false;
    const light = new THREE.Mesh(screen, new THREE.ShaderMaterial({ ...over, fragmentShader: `precision highp float; ${GLOW_FRAGMENT}`, uniforms: { ...this.mesh.material.uniforms, uBox: u(this.lit) } }));
    light.frustumCulled = false; light.renderOrder = 9.9; this.mesh.add(light);
    // The light is drawn first, so the heat is made ready there, for both.
    light.onBeforeRender = (renderer, _, camera) => this.drawHeat(renderer, camera as THREE.OrthographicCamera);
  }
  private get motion() { return MOTION[this.element]; }
  private get look() { return LOOK[this.element]; }
  clear() { this.puffs = []; this.wraps = []; this.flashes = []; this.lights = []; this.shown = []; this.cores = []; this.time = this.beat = this.even = 0; this.shape.instanceCount = 0; }

  /** A small spark that comes off something, and falls or floats away. */
  ember(at: At, vx: number, vy: number, vz: number, size = 1) { this.add({ x: at.x, y: at.y, z: at.z, vx, vy, vz, life: between(0.45, 0.75), size: between(0.05, 0.08) * size, heat: 2.2, shrink: 0.6, drag: 1.4, rise: this.motion.ember, swirl: 3, spark: true }); }
  glow(at: At, power: number) { this.lights.push({ x: at.x, y: at.y, z: at.z, power }); }
  flash(at: At, power: number, life = 0.22) { this.flashes.push({ x: at.x, y: at.y, z: at.z, power, age: 0, life }); }
  /** A flame that stays in one place. `part` of the usual puffs, for places where many burn side by side. */
  hold(at: At, seconds: number, size: number, part = 1, heart = true) {
    if (size < 0.05) return;
    for (let n = some(this.motion.rate * 0.6 * part * this.look.amount * seconds); n > 0; n--) this.flame(at.x, at.y, at.z, 0, 0.5, 0, size, 0.75);
    if (heart) this.cores.push({ x: at.x, y: at.y, z: at.z, size: size * 0.7, low: this.low });
  }
  /** Something thrown along a way, like a breath. */
  jet(at: At, vx: number, vy: number, vz: number, size: number, life: number) { this.flame(at.x, at.y, at.z, vx, vy, vz, size, life, 1.6); }
  /** Something small that hit: a few little flames that lick out and are gone within a third of a second. */
  wink(at: At, size = 1) {
    const turn = between(0, 6.283);
    for (let i = 0; i < 7; i++) {
      const a = turn + i * 0.9 + between(-0.2, 0.2), far = between(0.12, 0.34) * size, up = between(-0.2, 0.3) * size, out = between(0.6, 1.5) * size, life = between(0.18, 0.32);
      for (let k = 0; k < 4; k++) this.add({ x: at.x + Math.sin(a) * far, y: Math.max(0.08, at.y + up + k * 0.07 * size), z: at.z + Math.cos(a) * far, vx: Math.sin(a) * out, vy: (0.4 + k * 0.6) * size, vz: Math.cos(a) * out, life: life * (1 - k * 0.08), size: (0.2 - k * 0.025) * size, heat: 0.42, shrink: 0.8 });
    }
    this.flash(at, 0.9 * size);
  }
  /** Burning ground. strength goes from 1 to 0 as it burns out. */
  ground(x: number, z: number, radius: number, seconds: number, strength: number) {
    const { rate, ember } = this.motion;
    for (let n = some(300 * rate / 230 * this.look.amount * radius * radius * (0.25 + 0.75 * strength) * seconds); n > 0; n--) {
      const a = between(0, 6.283), r = Math.random() < 0.35 ? 0.92 : Math.sqrt(Math.random()) * 0.9, size = (1.6 - 0.65 * r) * (0.55 + 0.45 * strength);
      this.flame(x + Math.sin(a) * r * radius, 0.08, z + Math.cos(a) * r * radius, 0, between(0.4, 1.4), 0, size * this.look.tall, 1.15);
    }
    if (Math.random() < 9 * strength * this.look.embers * seconds) { const a = between(0, 6.283); this.ember({ x: x + Math.sin(a) * radius * 0.6, y: 0.3, z: z + Math.cos(a) * radius * 0.6 }, between(-1, 1), ember < 0 ? between(2, 4) : 1, between(-1, 1), 0.7); }
    this.glow({ x, y: 0.2, z }, 0.75 * strength);
  }
  /** Everything that `run` lights burns on the ground. */
  onGround(run: () => void) { this.low = true; run(); this.low = false; }
  /** One body of fire along a way over the ground, between two parts of it. `strength` says how well each part burns. Its tongues rise and sink slowly, so that it never falls apart into single flames. */
  strip(at: (part: number) => { x: number; z: number }, long: number, from: number, to: number, strength: (part: number) => number, wide: number, seconds: number) {
    const l = this.look, m = this.motion, reach = (to - from) * long; if (reach <= 0.01) return; this.low = true;
    for (let n = some(m.rate * 1.15 * l.amount * Math.max(0.3, l.left) * reach * (0.6 + wide) * seconds); n > 0; n--) {
      this.even = (this.even + 0.618034) % 1;
      const part = from + (to - from) * this.even, on = strength(part); if (on < 0.04) continue;
      const { x, z } = at(part), way = part * long, tongue = Math.max(0, 0.5 + 0.5 * Math.sin(way * 10.5 + Math.sin(way * 3.1) * 2 + this.time * 2.2) * Math.cos(way * 4.3 - this.time * 1.7 + 1)) ** 1.6, a = between(0, 6.283), r = Math.sqrt(Math.random()) * wide, edge = r / wide;
      this.add({ x: x + Math.sin(a) * r, y: 0.05, z: z + Math.cos(a) * r, vx: 0, vz: 0, vy: between(0.1, 0.4) + 0.5 * tongue * (1 - edge), rise: m.rise * l.rise * (0.05 + 1.05 * tongue * (1 - 0.7 * edge)) * l.tall * on, swirl: m.swirl * l.swirl * 0.35,
        life: between(0.42, 0.7), size: between(0.2, 0.27) * (0.75 + 0.35 * tongue) * (0.45 + 0.55 * on) * (0.7 + 0.3 * l.tall), heat: m.heat * (0.7 + 0.3 * on) * (0.85 + 0.25 * tongue) });
    }
    this.low = false;
    for (let i = 0, n = Math.min(5, Math.ceil(reach)); i < n; i++) { const part = from + (to - from) * (i + 0.5) / n; this.glow({ ...at(part), y: 0.2 }, 0.7 * strength(part)); }
  }
  /** Flames close around somebody and move with them. */
  wrap(who: Wrap['who'], life = 1.05) { const { x, z } = who(), w: Wrap = { who, x, z, dx: 0, dz: 0, age: 0, life }; this.wraps.push(w); for (let i = 0; i < 44; i++) this.lick(w, 1.15); }

  private add(p: Partial<Puff> & Pick<Puff, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz' | 'life' | 'size' | 'heat'>) {
    const { rise, swirl } = this.motion, l = this.look;
    if (this.puffs.length >= MOST - 60) return;
    const puff = { age: 0, seed: Math.random(), rise: rise * l.rise, swirl: swirl * l.swirl, drag: 3.2, shrink: 0.4, spark: false, low: this.low, on: null, ...p, size: p.size * l.size };
    // Even fire is made of puffs that stay longer, are fainter and curl less, so that none of them shows by itself.
    if (!puff.spark) { const c = this.calm; puff.life *= 1 + 0.6 * c; puff.size *= 1 + 0.22 * c; puff.heat *= 1 - 0.3 * c; puff.swirl *= 1 - 0.55 * c; puff.rise *= 1 - 0.3 * c; }
    this.puffs.push(puff);
  }
  private flame(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life = 1, drag = 3.2) {
    const a = between(0, 6.283), s = Math.random() * size, m = this.motion;
    this.add({ x: x + Math.sin(a) * s * 0.09, y: y + between(-0.09, 0.09) * size, z: z + Math.cos(a) * s * 0.09, vx: vx + Math.sin(a) * s, vy: vy + between(-0.3, 0.7), vz: vz + Math.cos(a) * s, life: between(...m.life) * life, size: between(...m.size) * size, heat: m.heat, drag });
  }
  private lick(w: Wrap, size: number) {
    const a = between(0, 6.283), y = between(0.06, 0.95), r = 0.42 - y * 0.2, turn = between(0.6, 1.6);
    this.add({ x: w.x + Math.sin(a) * r, y, z: w.z + Math.cos(a) * r, vx: Math.cos(a) * turn - Math.sin(a) * 0.9, vy: between(0.5, 1.6), vz: -Math.sin(a) * turn - Math.cos(a) * 0.9, life: between(0.26, 0.5), size: between(0.2, 0.31) * size, heat: 0.38, on: w });
  }

  /** Moves everything on. Say what burns before. */
  update(seconds: number) {
    const time = (this.time += seconds), l = this.look, c = l.flicker; this.beat += seconds * this.motion.pace * l.speed * (0.12 + 0.88 * c);
    const flicker = 1 + (Math.sin(time * 31) * 0.07 + Math.sin(time * 47 + 2) * 0.06 + Math.sin(time * 19 + 4) * 0.06) * c;
    this.wraps = this.wraps.filter(w => {
      const at = w.who(), left = 1 - (w.age += seconds) / w.life;
      if (left <= 0) return false;
      w.dx = at.x - w.x; w.dz = at.z - w.z; w.x = at.x; w.z = at.z;
      for (let n = some(260 * Math.min(1, left * 1.7) * seconds); n > 0; n--) this.lick(w, 0.55 + 0.55 * Math.min(1, left * 1.5));
      this.glow({ x: w.x, y: 0.6, z: w.z }, 0.8 * Math.min(1, left * 1.4)); return true;
    });
    this.flashes = this.flashes.filter(f => { const left = 1 - (f.age += seconds) / f.life; if (left <= 0) return false; this.lights.push({ x: f.x, y: f.y, z: f.z, power: f.power * left * left }); return true; });
    const t = time * 7 * (0.5 + 0.5 * Math.min(1.5, c));
    this.puffs = this.puffs.filter(p => {
      if ((p.age += seconds) >= p.life) return false;
      const slow = Math.exp(-seconds * p.drag), push = p.swirl * seconds * 0.5, s = p.seed * 6.283;
      p.vx = p.vx * slow + (Math.sin(p.y * 6.1 + p.z * 4.3 + t + s) + Math.sin(p.z * 9.7 - t * 1.3 + s * 2)) * push;
      p.vz = p.vz * slow + (Math.sin(p.x * 5.3 + p.y * 7.1 - t + s * 3) + Math.sin(p.x * 10.1 + t * 1.1 + s)) * push;
      p.vy = p.vy * slow + (p.rise + Math.sin(p.x * 6.7 + p.z * 5.9 + t * 1.2 + s) * p.swirl * 0.3) * seconds;
      p.x += p.vx * seconds + (p.on?.dx ?? 0); p.y = Math.max(0.05, p.y + p.vy * seconds); p.z += p.vz * seconds + (p.on?.dz ?? 0);
      return true;
    });
    // The strongest lights win when there are too many.
    this.shown = this.lights.sort((a, b) => b.power - a.power).slice(0, LIGHTS).map(f => ({ ...f, power: f.power * flicker })); this.lights = [];
    this.hearts = this.cores; this.cores = [];
  }
  private hearts: (At & { size: number; low: boolean })[] = [];
  /** Hands what `update` worked out to the graphics card. */
  settle() {
    const { aPuff, aHeat, aLong, right, up, time, motion, calm } = this, l = this.look; let count = 0;
    const show = (x: number, y: number, z: number, size: number, heat: number, seed: number, along = 0, over = 0) => { if (count < MOST) { aPuff.setXYZW(count, x, y, z, size); aHeat.setXY(count, heat, seed); aLong.setXY(count++, along, over); } };
    // The heart of each flame stays with it: a few big hot puffs that jostle.
    for (const c of this.hearts) for (let k = 0; k < 3; k++) {
      const a = time * (9 + k * 3) * (1 - 0.65 * calm) + k * 2.1, r = motion.core * 0.2 * c.size;
      show(c.x + Math.sin(a) * r, c.y + Math.cos(a * 1.3) * r, c.z + Math.cos(a) * r, motion.core * c.size * l.size * (k ? 0.82 : 1.15) * (1 + Math.sin(time * 27 * (1 - 0.6 * calm) + k * 2) * 0.08 * l.flicker), k ? 0.4 : 0.57, 0.13 * k + (c.low ? 2 : 0));
    }
    for (const p of this.puffs) { const u = p.age / p.life, stretch = p.spark ? 0.55 : 0; show(p.x, p.y, p.z, p.size * (1 - p.shrink * u) * Math.min(1, 0.55 + u * 5), p.heat * (1 - u) ** (p.spark ? 0.6 : 1.25) * (p.spark ? 1 : 1 - calm * Math.max(0, 1 - u / 0.14)), p.seed + (p.low ? 2 : 0), (p.vx * right.x + p.vy * right.y + p.vz * right.z) * stretch, (p.vx * up.x + p.vy * up.y + p.vz * up.z) * stretch); }
    this.shape.instanceCount = count; sendFirst(count, aPuff, aHeat, aLong);
    this.mesh.visible = count > 0 || this.shown.length > 0;
    const u = this.mesh.material.uniforms, colors = u.uColors!.value as THREE.Vector3[];
    [l.deep, l.middle, l.bright, l.core].forEach((c, i) => colors[i]!.copy(linear(c)));
    u.uLight!.value.copy(plain(l.glow)); u.uKind!.value = KINDS.indexOf(this.element);
    u.uTear!.value = 0.525 * l.rough * (1 - 0.6 * this.calm); u.uCalm!.value = this.calm; u.uBands!.value = l.flat; u.uGrain!.value = l.grain; u.uCore!.value = l.coreSize; u.uSolid!.value = l.opacity; u.uGlow!.value = l.light;
  }

  private drawHeat(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()), less = Math.min(0.5, 600 / size.y), w = Math.ceil(size.x * less), h = Math.ceil(size.y * less);
    if (this.heat?.width !== w || this.heat.height !== h) { this.heat?.dispose(); this.heat = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    // All of it stands on higher ground on the mountain.
    const lift = this.mesh.matrixWorld.elements[13]!; this.paint.uniforms.uLift!.value = lift;
    const { right, up, heat } = this, tiles = this.mesh.material.uniforms, wide = camera.right - camera.left, tall = camera.top - camera.bottom, middle = (camera.near + camera.far) / 2;
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    this.paint.uniforms.uMiddle!.value = middle; this.paint.uniforms.uCalm!.value = this.calm; this.paint.uniforms.uTime!.value = tiles.uTime!.value = this.beat % 200;
    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(heat); renderer.setClearColor(0, 0); renderer.clear();
    renderer.render(this.heatScene, camera);
    renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows;
    tiles.uHeat!.value = heat!.texture; tiles.uSize!.value.set(wide, tall); tiles.uDepth!.value.set(middle - camera.near, camera.far - camera.near);
    const { box, aPuff, aLong, shown, look } = this;
    box.begin(camera, lift); box.puffs(this.shape.instanceCount, aPuff.array, aLong.array); box.to(this.burning);
    box.begin(camera, lift); for (const f of shown) box.light(f, look.light); box.to(this.lit);
    // The noise stays with the land when the camera moves.
    tiles.uPan!.value.set(camera.position.dot(right), camera.position.dot(up));
    const at = new THREE.Vector3();
    (tiles.uLights!.value as THREE.Vector4[]).forEach((to, i) => { const f = this.shown[i]; if (!f) { to.set(0, 0, 1, 0); return; } at.set(f.x, f.y + lift, f.z).project(camera); to.set((at.x * 0.5 + 0.5) * wide, (at.y * 0.5 + 0.5) * tall, 1 / Math.max(1, f.power), f.power); });
  }
}
