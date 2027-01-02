// Living fire. Hundreds of small soft puffs of heat are thrown off, rise and swirl. They are added up into one picture of heat, and a last
// step turns that heat into flat flame colors, torn by moving noise, so that separate puffs melt into tongues of flame. What it shares with the
// other elements is in flames.ts.
//
// Every picture: say what burns (`hold`, `ground`), then call `update`. `burst` and `wrap` are called once and burn out by themselves.
import * as THREE from 'three';
import { BOX_VERTEX, type FlameBox } from './flame-box';
import { ADDS, ANY_HEAT, between, Flames, lightFrom, MOST_LIGHT, NOISE, SCREEN, some, type At, type NewPuff } from './flames';
import { fewer, small } from '../others';

const MOST = 2000, LIGHTS = 8, WARM = 1;
/** How the flames behave. rate: puffs a second. tear: how ragged they are. bands: 0 is smooth, 1 is flat color. */
const LOOK = { rate: 230, life: [0.24, 0.6], size: [0.18, 0.29], heat: 0.33, rise: 7, swirl: 5.4, core: 0.3, tear: 0.525, bands: 0.8 } as const;
/** The heat picture holds the heat, and the heat times how far away it is, so the last step can hide flames behind trees. */
const PUFF_VERTEX = /* glsl */`in vec4 aPuff; in vec2 aHeat, aLong; uniform vec3 uRight, uUp; uniform float uMiddle; out vec2 vAt, vHeat; out float vFar;
void main() { vAt = position.xy*2.; vHeat = aHeat; float l = length(aLong); vec2 d = l > .001 ? aLong/l : vec2(1., 0.), side = vec2(-d.y, d.x), o = vAt*aPuff.w; o = d*dot(o, d)*(1. + l) + side*dot(o, side);
  vFar = -(viewMatrix*vec4(aPuff.xyz, 1.)).z - uMiddle; gl_Position = projectionMatrix*viewMatrix*vec4(aPuff.xyz + uRight*o.x + uUp*o.y, 1.); }`;
const PUFF_FRAGMENT = /* glsl */`in vec2 vAt, vHeat; in float vFar; uniform float uTime; out vec4 o; ${NOISE}
void main() { float f = 1. - length(vAt); if (f <= 0.) discard; float n = ns(vAt*2.1 + vHeat.y*41. - vec2(0., uTime*5.)), h = vHeat.x*smoothstep(0., .95, f + (n - .5)*.75)*smoothstep(0., .3, f); o = vec4(h, h*vFar, 0., 0.); }`;
const FLAME_FRAGMENT = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D uHeat; uniform vec2 uSize, uPan, uDepth; uniform float uTime, uTear, uBands, uMost; uniform vec4 uLights[${LIGHTS}]; ${NOISE}
vec3 smoothFlame(float x) { vec3 c = mix(vec3(.28, .012, .004), vec3(.95, .085, .008), smoothstep(.06, .3, x)); c = mix(c, vec3(1., .30, .012), smoothstep(.26, .52, x)); c = mix(c, vec3(1., .66, .10), smoothstep(.5, .85, x)); return mix(c, vec3(1., .97, .74), smoothstep(.85, 1.45, x)); }
vec3 flatFlame(float x) { const float e = .025; vec3 c = vec3(.80, .065, .02); c = mix(c, vec3(1., .24, .016), smoothstep(.36 - e, .36 + e, x)); c = mix(c, vec3(1., .58, .06), smoothstep(.62 - e, .62 + e, x)); return mix(c, vec3(1., .93, .55), smoothstep(.98 - e, .98 + e, x)); }
${SCREEN}
void main() {
  ${lightFrom(LIGHTS)}
  vec3 c = vec3(0.); float a = 0., far = 0.;
  ${ANY_HEAT}
  if (any > .004) {
    vec2 q = (vUv*uSize + uPan)*.8, warp = vec2(fb(q*2.6 + vec2(1.7, -uTime*3.1)), fb(q*2.6 + vec2(9.2, -uTime*3.7))) - .5;
    vec2 heat = texture(uHeat, vUv + vec2(warp.x*.42, warp.y*.3 - .02)/uSize).rg; far = heat.g/max(heat.r, 1e-4);
    float h = 1.5*(1. - exp(-heat.r*.85)), n = fb(q*vec2(6.2, 4.2) + warp*2.6 - vec2(0., uTime*6.5));
    float x = h*(1.18 - uTear*.28) - uTear*(1. - smoothstep(0., 1.5, h))*(n - .22)*.95 + (n - .5)*.22*smoothstep(.1, .5, h);
    a = mix(smoothstep(.05, .27, x), smoothstep(.105, .155, x), uBands); c = mix(smoothFlame(x), flatFlame(x), uBands);
  }
  // Flames cover what is behind them. The light around them only adds.
  o = vec4(screen(c)*a + vec3(1., .40, .08)*light*(1. - a*.8), a);
  gl_FragDepth = a > .01 ? clamp((far - .5 + uDepth.x)/uDepth.y, 0., 1.) : 0.;
}`;

export class Fire extends Flames {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private warms: { at: () => At; age: number }[] = [];

  constructor() {
    super(MOST, PUFF_VERTEX, PUFF_FRAGMENT);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...ADDS, depthTest: true, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: BOX_VERTEX, fragmentShader: `precision highp float; ${FLAME_FRAGMENT}`,
      uniforms: { uBox: { value: this.lit }, uHeat: { value: null }, uSize: { value: new THREE.Vector2() }, uPan: { value: new THREE.Vector2() }, uDepth: { value: new THREE.Vector2() }, uMost: MOST_LIGHT, uTime: { value: 0 }, uTear: { value: LOOK.tear }, uBands: { value: LOOK.bands }, uLights: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) } },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false;
    this.needsHeat(this.mesh);
    this.mesh.onBeforeRender = (renderer, _, camera) => this.drawHeat(renderer, camera as THREE.OrthographicCamera, this.time);
  }
  protected get fuel() { return LOOK; }

  /** A small spark that comes off something burning at this speed, and falls. */
  ember(at: At, vx: number, vy: number, vz: number, size = 1) {
    this.add({ x: at.x, y: at.y, z: at.z, vx, vy, vz, life: between(0.45, 0.75), size: between(0.05, 0.08) * size, heat: 2.2, shrink: 0.6, drag: 1.4, rise: -9, swirl: 3, spark: true });
  }
  /** A flame that stays in one place, like the one on a staff. */
  hold(at: At, seconds: number, size: number) {
    if (size < 0.05) return;
    for (let n = some(LOOK.rate * 0.6 * seconds); n > 0; n--) this.flame(at.x, at.y, at.z, 0, 0.5, 0, size, 0.75);
    this.cores.push({ ...at, size: size * 0.7 * small(), low: false });
    this.glow(at, 0.5 * size);
  }
  /** A soft glow on whatever something hot just hit, as if it were still warm. It fades within a second. at: where that is now. */
  warm(at: () => At) { this.warms.push({ at, age: 0 }); }
  /** Something big came down here: it bursts into flames that rush outward along the ground as far as `radius`, with a few tongues that leap up. */
  splash(x: number, z: number, radius: number) {
    const turn = between(0, 6.283), many = Math.round(34 * radius), stop = 3.2;
    for (let i = 0; i < many; i++) {
      // Each runs out just before the edge, and some fall behind, so that nothing is left bare.
      const a = turn + (i / many) * 6.283 * 5 + between(-0.12, 0.12), far = radius * (i % 3 ? between(0.75, 0.95) : between(0.25, 0.7)), life = between(0.42, 0.72), out = (far * stop) / (1 - Math.exp(-stop * life * 0.6));
      this.add({ x, y: between(0.1, 0.35), z, vx: Math.sin(a) * out, vy: between(0.2, 1.6), vz: Math.cos(a) * out, life, size: between(0.3, 0.44) * Math.min(1.15, 0.6 + radius * 0.3), heat: 0.44, shrink: 0.45, swirl: 3.5, rise: 4, drag: stop });
    }
    for (let i = 0; i < many * 0.4; i++) { const a = between(0, 6.283), out = between(0.8, 2.4) * radius; this.spark(x, 0.3, z, Math.sin(a) * out, between(2, 5), Math.cos(a) * out); }
  }
  /**
   * Burning ground. front: how far the fire has got from the middle. strength goes from 1 to 0 as it burns out.
   * spots: where it eats into the ground, and most flames stand there. fresh: 1 just after it came down, when flames cover everything, to 0 once they stand apart.
   * keeps: who stays in sight in it. The flames right in front of them are only so `low`.
   */
  ground(x: number, z: number, radius: number, front: number, seconds: number, strength: number, spots: readonly { x: number; z: number }[], fresh: number, keeps?: { x: number; z: number; low: number } | null) {
    for (let n = some((130 + 230 * fresh) * radius * radius * (0.25 + 0.75 * strength) * seconds); n > 0; n--) {
      const how = Math.random(), a = between(0, 6.283), spot = spots[Math.floor(Math.random() * spots.length)]!, near = how < 0.5 - 0.35 * fresh;
      // Always some along the edge, so you can see where it ends.
      let dx = near ? spot.x + Math.sin(a) * radius * 0.24 * Math.random() : Math.sin(a) * radius * (how > 0.7 ? 0.92 : Math.sqrt(Math.random()) * 0.9), dz = near ? spot.z + Math.cos(a) * radius * 0.24 * Math.random() : Math.cos(a) * radius * (how > 0.7 ? 0.92 : Math.sqrt(Math.random()) * 0.9);
      const l = Math.hypot(dx, dz), most = Math.min(front, radius * 0.93);
      if (l > most) { dx *= most / l; dz *= most / l; }
      const size = (near ? 1.4 : 1.45 - 0.6 * Math.min(1, l / radius)) * (0.55 + 0.45 * strength) * (keeps && Math.abs(x + dx - keeps.x) < 0.6 && Math.abs(z + dz - keeps.z - 0.5) < 0.75 ? keeps.low : 1);
      this.flame(x + dx, 0.08, z + dz, 0, between(0.4, 1.4), 0, size, 1.15);
    }
    if (Math.random() < 9 * strength * seconds) { const a = between(0, 6.283); this.spark(x + Math.sin(a) * radius * 0.6, 0.3, z + Math.cos(a) * radius * 0.6, between(-1, 1), between(2, 4), between(-1, 1)); }
    this.glow({ x, y: 0.2, z }, (0.75 + 0.6 * fresh) * strength);
  }

  protected add(p: NewPuff) {
    if (this.puffs.length < MOST - 40 && fewer(1)) this.puffs.push({ age: 0, seed: Math.random(), rise: LOOK.rise, swirl: LOOK.swirl, drag: 3.2, shrink: 0.4, spark: false, low: false, on: null, ...p });
  }
  private spark(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    this.add({ x, y, z, vx, vy, vz, life: between(0.25, 0.7), size: between(0.022, 0.042), heat: 2.6, shrink: 0.5, drag: 1.6, rise: between(-3, 2), swirl: 14, spark: true });
  }
  protected override lick(...[w, size]: Parameters<Flames['lick']>) { super.lick(w, size, { rise: 6.5 }); }

  /** Call once for each picture, after saying what burns. */
  update(seconds: number) {
    const time = (this.time += seconds), flicker = 1 + Math.sin(time * 31) * 0.07 + Math.sin(time * 47 + 2) * 0.06 + Math.sin(time * 19 + 4) * 0.06;
    this.follow(seconds);
    this.warms = this.warms.filter(w => { const left = 1 - (w.age += seconds) / WARM; if (left <= 0) return false; this.glow(w.at(), 1.5 * left * (2 - left)); return true; });
    // Flashes come first when there are too many lights, the newest before the others.
    this.lights.unshift(...this.fade(seconds).reverse());
    this.drift(seconds, time * 7);
    this.shown = this.lights.slice(0, LIGHTS).map(l => ({ ...l, power: l.power * flicker }));
    this.send(this.cores, { core: LOOK.core });
    this.cores = []; this.lights = [];
  }
  protected bound(box: FlameBox, camera: THREE.OrthographicCamera) { box.begin(camera); this.boundPuffs(box); for (const l of this.shown) box.light(l); box.to(this.lit); }
}
