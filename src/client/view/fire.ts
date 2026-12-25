// Living fire. Hundreds of small soft puffs of heat are thrown off, rise and swirl. They are added up into one picture of heat, and a last
// step turns that heat into flat flame colors, torn by moving noise, so that separate puffs melt into tongues of flame.
//
// Every picture: say what burns (`ball`, `hold`, `ground`), then call `update`. `burst` and `wrap` are called once and burn out by themselves.
import * as THREE from 'three';

const MOST = 1500, LIGHTS = 8, WRAP = 1.05;
/** How the flames behave. rate: puffs a second. keep: how much of a ball's speed a puff keeps. tear: how ragged they are. bands: 0 is smooth, 1 is flat color with a dark edge. */
const LOOK = { rate: 230, life: [0.24, 0.6], size: [0.18, 0.29], heat: 0.33, keep: 0.36, rise: 7, swirl: 12, core: 0.3, sparks: 14, tear: 1.05, bands: 0.8 } as const;
/** A calmer fire: fewer sparks, less torn, and it swirls less. Shares of LOOK. */
const CALM = { sparks: 0.25, tear: 0.5, swirl: 0.45 } as const, FULL = { sparks: 1, tear: 1, swirl: 1 } as const;
interface At { readonly x: number; readonly y: number; readonly z: number }
interface Puff {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; heat: number; seed: number;
  rise: number; swirl: number; drag: number; shrink: number; spark: boolean; on: Wrap | null;
}
interface Wrap { who: () => { x: number; z: number } | null; x: number; z: number; dx: number; dz: number; age: number }
interface Light { x: number; y: number; z: number; power: number }

const between = (a: number, b: number) => a + Math.random() * (b - a);
/** A whole number of puffs that comes out right on average. */
const some = (n: number) => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);

const NOISE = /* glsl */`float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fb(vec2 p) { return ns(p)*.55 + ns(p*2.03 + 7.1)*.29 + ns(p*4.1 + 3.7)*.16; }`;
/** The heat picture holds the heat, and the heat times how far away it is, so the last step can hide flames behind trees. */
const PUFF_VERTEX = /* glsl */`in vec4 aPuff; in vec2 aHeat, aLong; uniform vec3 uRight, uUp; uniform float uMiddle; out vec2 vAt, vHeat; out float vFar;
void main() { vAt = position.xy*2.; vHeat = aHeat; float l = length(aLong); vec2 d = l > .001 ? aLong/l : vec2(1., 0.), side = vec2(-d.y, d.x), o = vAt*aPuff.w; o = d*dot(o, d)*(1. + l) + side*dot(o, side);
  vFar = -(viewMatrix*vec4(aPuff.xyz, 1.)).z - uMiddle; gl_Position = projectionMatrix*viewMatrix*vec4(aPuff.xyz + uRight*o.x + uUp*o.y, 1.); }`;
const PUFF_FRAGMENT = /* glsl */`in vec2 vAt, vHeat; in float vFar; uniform float uTime; out vec4 o; ${NOISE}
void main() { float f = 1. - length(vAt); if (f <= 0.) discard; float n = ns(vAt*2.1 + vHeat.y*41. - vec2(0., uTime*5.)), h = vHeat.x*smoothstep(0., .95, f + (n - .5)*.75)*smoothstep(0., .3, f); o = vec4(h, h*vFar, 0., 0.); }`;
const FLAME_FRAGMENT = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D uHeat; uniform vec2 uSize, uPan, uDepth; uniform float uTime, uTear, uBands; uniform vec4 uLights[${LIGHTS}]; ${NOISE}
vec3 smoothFlame(float x) { vec3 c = mix(vec3(.28, .012, .004), vec3(.95, .085, .008), smoothstep(.06, .3, x)); c = mix(c, vec3(1., .30, .012), smoothstep(.26, .52, x)); c = mix(c, vec3(1., .66, .10), smoothstep(.5, .85, x)); return mix(c, vec3(1., .97, .74), smoothstep(.85, 1.45, x)); }
vec3 flatFlame(float x) { const float e = .025; vec3 c = mix(vec3(.09, .01, .02), vec3(.80, .065, .02), smoothstep(.19 - e, .19 + e, x)); c = mix(c, vec3(1., .24, .016), smoothstep(.36 - e, .36 + e, x)); c = mix(c, vec3(1., .58, .06), smoothstep(.62 - e, .62 + e, x)); return mix(c, vec3(1., .93, .55), smoothstep(.98 - e, .98 + e, x)); }
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
void main() {
  float light = 0.; for (int i = 0; i < ${LIGHTS}; i++) if (uLights[i].w > 0.) { vec2 d = vUv*uSize - uLights[i].xy; float r = dot(d, d); light += uLights[i].w*(.36*exp(-r*uLights[i].z*2.8) + .09*exp(-r*uLights[i].z*.6)); }
  light = 1. - exp(-light); vec3 c = vec3(0.); float a = 0., far = 0.;
  vec2 e = .2/uSize; float any = texture(uHeat, vUv).r; for (int i = 0; i < 8; i++) { float k = float(i)*.7854; any += texture(uHeat, vUv + e*vec2(cos(k), sin(k))*(i%2 == 0 ? 1. : .5)).r; }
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

export class Fire {
  /** Add this to the scene once. */
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private puffs: Puff[] = [];
  private wraps: Wrap[] = [];
  private flashes: (Light & { age: number })[] = [];
  private lights: Light[] = [];
  private cores: (At & { size: number })[] = [];
  private time = 0;
  private heat: THREE.WebGLRenderTarget | null = null;
  private readonly shape = new THREE.InstancedBufferGeometry();
  private readonly aPuff: THREE.InstancedBufferAttribute; private readonly aHeat: THREE.InstancedBufferAttribute; private readonly aLong: THREE.InstancedBufferAttribute;
  private readonly paint: THREE.ShaderMaterial;
  private readonly heatScene = new THREE.Scene();
  private readonly right = new THREE.Vector3(1, 0, 0); private readonly up = new THREE.Vector3(0, 1, 0);

  private readonly mood;

  constructor(calm = false) {
    this.mood = calm ? CALM : FULL;
    const square = new THREE.PlaneGeometry(1, 1);
    this.shape.setIndex(square.index); this.shape.setAttribute('position', square.getAttribute('position'));
    const each = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); a.setUsage(THREE.DynamicDrawUsage); this.shape.setAttribute(name, a); return a; };
    this.aPuff = each('aPuff', 4); this.aHeat = each('aHeat', 2); this.aLong = each('aLong', 2);
    this.shape.instanceCount = 0;
    const adds = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
    this.paint = new THREE.ShaderMaterial({ ...adds, vertexShader: PUFF_VERTEX, fragmentShader: `precision highp float; ${PUFF_FRAGMENT}`, uniforms: { uRight: { value: this.right }, uUp: { value: this.up }, uMiddle: { value: 0 }, uTime: { value: 0 } } });
    const puffs = new THREE.Mesh(this.shape, this.paint);
    puffs.frustumCulled = false; this.heatScene.add(puffs);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...adds, depthTest: true, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp float; ${FLAME_FRAGMENT}`,
      uniforms: { uHeat: { value: null }, uSize: { value: new THREE.Vector2() }, uPan: { value: new THREE.Vector2() }, uDepth: { value: new THREE.Vector2() }, uTime: { value: 0 }, uTear: { value: LOOK.tear * this.mood.tear }, uBands: { value: LOOK.bands }, uLights: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4()) } },
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false;
    this.mesh.onBeforeRender = (renderer, _, camera) => this.drawHeat(renderer, camera as THREE.OrthographicCamera);
  }

  /** A ball of fire that flew from one spot to the next since the last picture. */
  ball(from: At, to: At, seconds: number, size: number) {
    const vx = (to.x - from.x) / Math.max(seconds, 0.001), vz = (to.z - from.z) / Math.max(seconds, 0.001);
    for (let n = some(LOOK.rate * 1.3 * seconds); n > 0; n--) {
      const t = Math.random(), keep = LOOK.keep * (Math.random() < 0.5 ? 1 : between(0.3, 1.5));
      this.flame(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, vx * keep, 0, vz * keep, size);
    }
    for (let n = some(LOOK.sparks * 3 * this.mood.sparks * seconds); n > 0; n--) this.spark(to.x, to.y, to.z, vx * 0.4 + between(-2, 2), between(0, 3), vz * 0.4 + between(-2, 2));
    this.cores.push({ x: to.x, y: to.y, z: to.z, size });
    this.lights.push({ ...to, power: 0.95 * size });
  }
  /** A small spark that comes off something burning at this speed, and falls. */
  ember(at: At, vx: number, vy: number, vz: number) {
    this.add({ x: at.x, y: at.y, z: at.z, vx, vy, vz, life: between(0.45, 0.75), size: between(0.05, 0.08), heat: 2.2, shrink: 0.6, drag: 1.4, rise: -9, swirl: 3, spark: true });
  }
  /** Only the light of something that burns, without flames. */
  glow(at: At, power: number) { this.lights.push({ ...at, power }); }
  /** A flame that stays in one place, like the one on a staff. */
  hold(at: At, seconds: number, size: number) {
    if (size < 0.05) return;
    for (let n = some(LOOK.rate * 0.6 * seconds); n > 0; n--) this.flame(at.x, at.y, at.z, 0, 0.5, 0, size, 0.75);
    this.cores.push({ ...at, size: size * 0.7 });
    this.lights.push({ ...at, power: 0.5 * size });
  }
  /** Flames that cling to the surface of something, at any of these places. strength goes from 1 to 0 as they burn out. */
  cling(places: readonly At[], seconds: number, strength: number) {
    if (!places.length) return;
    for (let n = some(420 * (0.3 + 0.7 * strength) * seconds); n > 0; n--) { const p = places[Math.floor(Math.random() * places.length)]!; this.flame(p.x, p.y, p.z, 0, 0.4, 0, 0.6 + 0.5 * strength, 1.1); }
    this.lights.push({ ...places[Math.floor(places.length / 2)]!, power: 0.8 * strength });
  }
  /** Burning ground. strength goes from 1 to 0 as it burns out. */
  ground(x: number, z: number, radius: number, seconds: number, strength: number) {
    for (let n = some(300 * radius * radius * (0.25 + 0.75 * strength) * seconds); n > 0; n--) {
      // Taller toward the middle, and always some along the edge, so you can see where it ends.
      const a = between(0, 6.283), r = Math.random() < 0.35 ? 0.92 : Math.sqrt(Math.random()) * 0.9, size = (1.6 - 0.65 * r) * (0.55 + 0.45 * strength);
      this.flame(x + Math.sin(a) * r * radius, 0.08, z + Math.cos(a) * r * radius, 0, between(0.4, 1.4), 0, size, 1.15);
    }
    if (Math.random() < 9 * strength * seconds) { const a = between(0, 6.283); this.spark(x + Math.sin(a) * radius * 0.6, 0.3, z + Math.cos(a) * radius * 0.6, between(-1, 1), between(2, 4), between(-1, 1)); }
    this.lights.push({ x, y: 0.2, z, power: 0.75 * strength });
  }
  /** An explosion: a ring that rolls out along the ground, a ball that climbs, and sparks. */
  burst(at: At, size: number) {
    for (let i = 0; i < 70; i++) { const a = (i / 70) * 6.283 + between(-0.05, 0.05), v = between(4.2, 6) * size; this.flame(at.x, 0.2, at.z, Math.sin(a) * v, between(0, 0.8), Math.cos(a) * v, 1.1 * size, 0.85); }
    for (let i = 0; i < 60; i++) { const a = between(0, 6.283), v = between(0.3, 2.6) * size; this.flame(at.x, at.y, at.z, Math.sin(a) * v, between(0.5, 5) * size, Math.cos(a) * v, 1.5 * size, 1.25); }
    for (let i = 0; i < 34 * this.mood.sparks; i++) { const a = between(0, 6.283), v = between(2, 7) * size; this.spark(at.x, at.y, at.z, Math.sin(a) * v, between(2, 7), Math.cos(a) * v); }
    this.flashes.push({ x: at.x, y: at.y, z: at.z, power: 2.6 * size, age: 0 });
  }
  /** Flames close around somebody and move with them for about a second. who returns null once they are gone. */
  wrap(who: Wrap['who']) {
    const at = who();
    if (!at) return;
    const w: Wrap = { who, x: at.x, z: at.z, dx: 0, dz: 0, age: 0 };
    this.wraps.push(w);
    for (let i = 0; i < 44; i++) this.lick(w, 1.15);
  }

  private add(p: Partial<Puff> & Pick<Puff, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz' | 'life' | 'size' | 'heat'>) {
    if (this.puffs.length < MOST - 40) this.puffs.push({ age: 0, seed: Math.random(), rise: LOOK.rise, swirl: LOOK.swirl * this.mood.swirl, drag: 3.2, shrink: 0.4, spark: false, on: null, ...p });
  }
  private flame(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life = 1) {
    const a = between(0, 6.283), s = Math.random() * size;
    this.add({ x: x + Math.sin(a) * s * 0.09, y: y + between(-0.09, 0.09) * size, z: z + Math.cos(a) * s * 0.09, vx: vx + Math.sin(a) * s, vy: vy + between(-0.3, 0.7), vz: vz + Math.cos(a) * s, life: between(...LOOK.life) * life, size: between(...LOOK.size) * size, heat: LOOK.heat });
  }
  private spark(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    this.add({ x, y, z, vx, vy, vz, life: between(0.25, 0.7), size: between(0.022, 0.042), heat: 2.6, shrink: 0.5, drag: 1.6, rise: between(-3, 2), swirl: 14, spark: true });
  }
  private lick(w: Wrap, size: number) {
    const a = between(0, 6.283), y = between(0.06, 0.95), r = 0.42 - y * 0.2, turn = between(0.6, 1.6);
    this.add({ x: w.x + Math.sin(a) * r, y, z: w.z + Math.cos(a) * r, vx: Math.cos(a) * turn - Math.sin(a) * 0.9, vy: between(0.5, 1.6), vz: -Math.sin(a) * turn - Math.cos(a) * 0.9, life: between(0.26, 0.5), size: between(0.2, 0.31) * size, heat: 0.38, rise: 6.5, on: w });
  }

  /** Call once for each picture, after saying what burns. */
  update(seconds: number) {
    const time = (this.time += seconds), flicker = 1 + Math.sin(time * 31) * 0.07 + Math.sin(time * 47 + 2) * 0.06 + Math.sin(time * 19 + 4) * 0.06;
    this.wraps = this.wraps.filter(w => {
      const at = w.who(), left = 1 - (w.age += seconds) / WRAP;
      if (!at || left <= 0) return false;
      w.dx = at.x - w.x; w.dz = at.z - w.z; w.x = at.x; w.z = at.z;
      for (let n = some(260 * Math.min(1, left * 1.7) * seconds); n > 0; n--) this.lick(w, 0.55 + 0.55 * Math.min(1, left * 1.5));
      this.lights.push({ x: w.x, y: 0.6, z: w.z, power: 0.8 * Math.min(1, left * 1.4) });
      return true;
    });
    this.flashes = this.flashes.filter(f => { const left = 1 - (f.age += seconds) / 0.45; if (left <= 0) return false; this.lights.unshift({ x: f.x, y: f.y, z: f.z, power: f.power * left * left }); return true; });

    const { aPuff, aHeat, aLong, right, up } = this;
    let count = 0;
    const show = (x: number, y: number, z: number, size: number, heat: number, seed: number, along = 0, over = 0) => { if (count < MOST) { aPuff.setXYZW(count, x, y, z, size); aHeat.setXY(count, heat, seed); aLong.setXY(count++, along, over); } };
    // The heart of each flame stays with it: a few big hot puffs that jostle.
    for (const c of this.cores) for (let k = 0; k < 3; k++) {
      const a = time * (9 + k * 3) + k * 2.1, r = LOOK.core * 0.2 * c.size;
      show(c.x + Math.sin(a) * r, c.y + Math.cos(a * 1.3) * r, c.z + Math.cos(a) * r, LOOK.core * c.size * (k ? 0.82 : 1.15) * (1 + Math.sin(time * 27 + k * 2) * 0.08), k ? 0.4 : 0.57, 0.13 * k);
    }
    this.puffs = this.puffs.filter(p => {
      if ((p.age += seconds) >= p.life) return false;
      const slow = Math.exp(-seconds * p.drag), push = p.swirl * seconds * 0.5, s = p.seed * 6.283, t = time * 7;
      p.vx = p.vx * slow + (Math.sin(p.y * 6.1 + p.z * 4.3 + t + s) + Math.sin(p.z * 9.7 - t * 1.3 + s * 2)) * push;
      p.vz = p.vz * slow + (Math.sin(p.x * 5.3 + p.y * 7.1 - t + s * 3) + Math.sin(p.x * 10.1 + t * 1.1 + s)) * push;
      p.vy = p.vy * slow + (p.rise + Math.sin(p.x * 6.7 + p.z * 5.9 + t * 1.2 + s) * p.swirl * 0.3) * seconds;
      p.x += p.vx * seconds + (p.on?.dx ?? 0); p.y = Math.max(0.05, p.y + p.vy * seconds); p.z += p.vz * seconds + (p.on?.dz ?? 0);
      const u = p.age / p.life, stretch = p.spark ? 0.55 : 0;
      show(p.x, p.y, p.z, p.size * (1 - p.shrink * u) * Math.min(1, 0.55 + u * 5), p.heat * (1 - u) ** (p.spark ? 0.6 : 1.25), p.seed,
        (p.vx * right.x + p.vy * right.y + p.vz * right.z) * stretch, (p.vx * up.x + p.vy * up.y + p.vz * up.z) * stretch);
      return true;
    });
    this.shape.instanceCount = count;
    aPuff.needsUpdate = aHeat.needsUpdate = aLong.needsUpdate = true;
    this.mesh.visible = count > 0 || this.lights.length > 0;
    this.shown = this.lights.slice(0, LIGHTS).map(l => ({ ...l, power: l.power * flicker }));
    this.cores = []; this.lights = [];
  }
  private shown: Light[] = [];

  private drawHeat(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()), less = Math.min(0.5, 600 / size.y), w = Math.ceil(size.x * less), h = Math.ceil(size.y * less);
    if (this.heat?.width !== w || this.heat.height !== h) { this.heat?.dispose(); this.heat = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    const { right, up, heat } = this, tiles = this.mesh.material.uniforms, wide = camera.right - camera.left, tall = camera.top - camera.bottom, middle = (camera.near + camera.far) / 2;
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    this.paint.uniforms.uMiddle!.value = middle; this.paint.uniforms.uTime!.value = tiles.uTime!.value = this.time % 200;

    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(heat); renderer.setClearColor(0, 0); renderer.clear();
    renderer.render(this.heatScene, camera);
    renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows;

    tiles.uHeat!.value = heat!.texture; tiles.uSize!.value.set(wide, tall); tiles.uDepth!.value.set(middle - camera.near, camera.far - camera.near);
    // The noise stays with the land when the camera moves.
    tiles.uPan!.value.set(camera.position.dot(right), camera.position.dot(up));
    const at = new THREE.Vector3();
    (tiles.uLights!.value as THREE.Vector4[]).forEach((to, i) => {
      const l = this.shown[i];
      if (!l) { to.set(0, 0, 1, 0); return; }
      at.set(l.x, l.y, l.z).project(camera);
      to.set((at.x * 0.5 + 0.5) * wide, (at.y * 0.5 + 0.5) * tall, 1 / Math.max(1, l.power), l.power);
    });
  }
}
