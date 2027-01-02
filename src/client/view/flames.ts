// What all living flames have in common: fire.ts is the Wartlock's and the fireball's, and pack/field.ts burns in every element.
// Hundreds of small soft puffs of heat are thrown off, rise and swirl. They are added up into one picture of heat, which a last step of each turns into colors.
import * as THREE from 'three';
import { BOX_VERTEX, FlameBox, sendFirst } from './flame-box';
import { hush, isQuiet, share } from '../others';
import { drawsWithin } from './shaders';

export interface At { readonly x: number; readonly y: number; readonly z: number }
export interface Puff {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; heat: number; seed: number;
  rise: number; swirl: number; drag: number; shrink: number; spark: boolean; /** Burns on the ground. */ low: boolean; on: Wrap | null;
}
/** What a new puff has to say. The rest is as usual. */
export type NewPuff = Partial<Puff> & Pick<Puff, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz' | 'life' | 'size' | 'heat'>;
interface Wrap { who: () => { x: number; z: number } | null; x: number; z: number; dx: number; dz: number; age: number; life: number; /** Somebody else's doing. */ quiet: boolean }
export interface Light extends At { power: number }
/** What the usual puff is like: how long it lives, how big it is and how hot. */
interface Fuel { readonly life: readonly [number, number]; readonly size: readonly [number, number]; readonly heat: number }

export const between = (a: number, b: number) => a + Math.random() * (b - a);
/** A whole number of puffs that comes out right on average. */
export const some = (n: number) => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);

export const NOISE = /* glsl */`float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fb(vec2 p) { return ns(p)*.55 + ns(p*2.03 + 7.1)*.29 + ns(p*4.1 + 3.7)*.16; }`;
/** Turns the colors of light into those of the screen. */
export const SCREEN = /* glsl */`vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;
/** How bright the shine around flames gets at most, for every fire there is: 1, and less while somebody fights a big boss (`BIG_BOSS.shine`). The flames of a whole group around it added up until it was all white. One blade's own shine hardly changes. */
export const MOST_LIGHT = { value: 1 };
/** As many lights as one kind of fire can have. */
export const MOST_LIGHTS = 10;
/** How much light falls on this point, from so many lights. Working it out for every point of the screen, once for each element, cost more than the flames, and it is too soft to need that. So it goes into the blue of the picture of heat, which has half as many points across, and the paints of flames read it there (`LIT`). */
const LIGHT_FRAGMENT = /* glsl */`in vec2 vUv; out vec4 o; uniform vec2 uSize; uniform float uMost; uniform vec4 uLights[${MOST_LIGHTS}]; void main() { float light = 0.; for (int i = 0; i < ${MOST_LIGHTS}; i++) { if (uLights[i].w <= 0.) break; vec2 d = vUv*uSize - uLights[i].xy; float r = dot(d, d); light += uLights[i].w*(.36*exp(-r*uLights[i].z*2.8) + .09*exp(-r*uLights[i].z*.6)); } o = vec4(0., 0., uMost*(1. - exp(-light/uMost)), 0.); }`;
export const LIT = 'float light = texture(uHeat, vUv).b;';
/** Whether there is any heat around this point. Most of the picture has none, and is done at once. */
export const ANY_HEAT = /* glsl */`vec2 e = .2/uSize; float any = texture(uHeat, vUv).r; for (int i = 0; i < 8; i++) { float k = float(i)*.7854; any += texture(uHeat, vUv + e*vec2(cos(k), sin(k))*(i%2 == 0 ? 1. : .5)).r; }`;
/** Paint that adds to what is there. */
export const ADDS = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;

export abstract class Flames {
  /** Add this to the scene once. */
  abstract readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  protected puffs: Puff[] = [];
  protected wraps: Wrap[] = [];
  protected flashes: (Light & { age: number; life: number })[] = [];
  /** Said since the last picture, and shown in this one. */
  protected lights: Light[] = []; protected shown: Light[] = [];
  protected cores: (At & { size: number; low: boolean })[] = [];
  protected time = 0;
  private heat: THREE.WebGLRenderTarget | null = null;
  protected readonly shape = new THREE.InstancedBufferGeometry();
  private readonly aPuff: THREE.InstancedBufferAttribute; private readonly aHeat: THREE.InstancedBufferAttribute; private readonly aLong: THREE.InstancedBufferAttribute;
  protected readonly paint: THREE.ShaderMaterial;
  private readonly heatScene = new THREE.Scene();
  private readonly lamps: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly right = new THREE.Vector3(1, 0, 0); private readonly up = new THREE.Vector3(0, 1, 0);
  /** Where in the picture the flames and their light are. */
  protected readonly lit = new THREE.Vector4(); private readonly box = new FlameBox();

  /** most: how many puffs there can be. The shaders draw one puff into the picture of heat. */
  constructor(private readonly most: number, vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) {
    const square = new THREE.PlaneGeometry(1, 1);
    this.shape.setIndex(square.index); this.shape.setAttribute('position', square.getAttribute('position'));
    const each = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); this.shape.setAttribute(name, a); return a; };
    this.aPuff = each('aPuff', 4); this.aHeat = each('aHeat', 2); this.aLong = each('aLong', 2);
    this.shape.instanceCount = 0;
    this.paint = new THREE.ShaderMaterial({ ...ADDS, vertexShader, fragmentShader: `precision highp float; ${fragmentShader}`, uniforms: { uRight: { value: this.right }, uUp: { value: this.up }, uMiddle: { value: 0 }, uTime: { value: 0 }, ...uniforms } });
    const puffs = new THREE.Mesh(this.shape, this.paint);
    puffs.frustumCulled = false;
    this.lamps = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...ADDS, vertexShader: BOX_VERTEX, fragmentShader: `precision highp float; ${LIGHT_FRAGMENT}`, uniforms: { uBox: { value: this.lit }, uSize: { value: new THREE.Vector2() }, uMost: MOST_LIGHT, uLights: { value: Array.from({ length: MOST_LIGHTS }, () => new THREE.Vector4()) } } }));
    this.lamps.frustumCulled = false; this.heatScene.add(puffs, this.lamps);
  }

  protected abstract get fuel(): Fuel;
  protected abstract add(puff: NewPuff): void;

  /** Only the light of something that burns, without flames. */
  glow(at: At, power: number) { this.lights.push({ x: at.x, y: at.y, z: at.z, power: power * share() }); }
  flash(at: At, power: number, life = 0.22) { this.flashes.push({ x: at.x, y: at.y, z: at.z, power: power * share(), age: 0, life }); }
  /** Something small that hit: a few little flames that lick out and are gone within a third of a second. */
  wink(at: At, size = 1) {
    const turn = between(0, 6.283);
    for (let i = 0; i < 7; i++) {
      const a = turn + i * 0.9 + between(-0.2, 0.2), far = between(0.12, 0.34) * size, up = between(-0.2, 0.3) * size, out = between(0.6, 1.5) * size, life = between(0.18, 0.32);
      for (let k = 0; k < 4; k++) this.add({ x: at.x + Math.sin(a) * far, y: Math.max(0.08, at.y + up + k * 0.07 * size), z: at.z + Math.cos(a) * far, vx: Math.sin(a) * out, vy: (0.4 + k * 0.6) * size, vz: Math.cos(a) * out, life: life * (1 - k * 0.08), size: (0.2 - k * 0.025) * size, heat: 0.42, shrink: 0.8 });
    }
    this.flash(at, 0.9 * size);
  }
  /** Flames all over a round piece of ground. rate: how many for each tile and second, about. */
  protected cover(x: number, z: number, radius: number, seconds: number, strength: number, rate: number, tall: number) {
    for (let n = some(rate * radius * radius * (0.25 + 0.75 * strength) * seconds); n > 0; n--) {
      // Taller toward the middle, and always some along the edge, so you can see where it ends.
      const a = between(0, 6.283), r = Math.random() < 0.35 ? 0.92 : Math.sqrt(Math.random()) * 0.9, size = (1.6 - 0.65 * r) * (0.55 + 0.45 * strength);
      this.flame(x + Math.sin(a) * r * radius, 0.08, z + Math.cos(a) * r * radius, 0, between(0.4, 1.4), 0, size * tall, 1.15);
    }
  }
  /** Flames close around somebody and move with them for about a second. who returns null once they are gone. */
  wrap(who: Wrap['who'], life = 1.05) {
    const at = who();
    if (!at) return;
    const w: Wrap = { who, x: at.x, z: at.z, dx: 0, dz: 0, age: 0, life, quiet: isQuiet() };
    this.wraps.push(w);
    for (let i = 0; i < 44; i++) this.lick(w, 1.15);
  }
  protected flame(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life = 1, drag = 3.2) {
    const a = between(0, 6.283), s = Math.random() * size, { fuel } = this;
    this.add({ x: x + Math.sin(a) * s * 0.09, y: y + between(-0.09, 0.09) * size, z: z + Math.cos(a) * s * 0.09, vx: vx + Math.sin(a) * s, vy: vy + between(-0.3, 0.7), vz: vz + Math.cos(a) * s, life: between(...fuel.life) * life, size: between(...fuel.size) * size, heat: fuel.heat, drag });
  }
  protected lick(w: Wrap, size: number, more: Partial<Puff> = {}) {
    const a = between(0, 6.283), y = between(0.06, 0.95), r = 0.42 - y * 0.2, turn = between(0.6, 1.6);
    this.add({ x: w.x + Math.sin(a) * r, y, z: w.z + Math.cos(a) * r, vx: Math.cos(a) * turn - Math.sin(a) * 0.9, vy: between(0.5, 1.6), vz: -Math.sin(a) * turn - Math.cos(a) * 0.9, life: between(0.26, 0.5), size: between(0.2, 0.31) * size, heat: 0.38, on: w, ...more });
  }

  /** The flames around people go along with them. */
  protected follow(seconds: number) {
    const was = isQuiet();
    this.wraps = this.wraps.filter(w => {
      hush(w.quiet);
      const at = w.who(), left = 1 - (w.age += seconds) / w.life;
      if (!at || left <= 0) return false;
      w.dx = at.x - w.x; w.dz = at.z - w.z; w.x = at.x; w.z = at.z;
      for (let n = some(260 * Math.min(1, left * 1.7) * seconds); n > 0; n--) this.lick(w, 0.55 + 0.55 * Math.min(1, left * 1.5));
      this.glow({ x: w.x, y: 0.6, z: w.z }, 0.8 * Math.min(1, left * 1.4));
      return true;
    });
    hush(was);
  }
  /** Flashes fade. Returns their light. */
  protected fade(seconds: number): Light[] {
    const lights: Light[] = [];
    this.flashes = this.flashes.filter(f => { const left = 1 - (f.age += seconds) / f.life; if (left <= 0) return false; lights.push({ x: f.x, y: f.y, z: f.z, power: f.power * left * left }); return true; });
    return lights;
  }
  /** All puffs rise and swirl. t: how far the swirling is. */
  protected drift(seconds: number, t: number) {
    this.puffs = this.puffs.filter(p => {
      if ((p.age += seconds) >= p.life) return false;
      const slow = Math.exp(-seconds * p.drag), push = p.swirl * seconds * 0.5, s = p.seed * 6.283;
      p.vx = p.vx * slow + (Math.sin(p.y * 6.1 + p.z * 4.3 + t + s) + Math.sin(p.z * 9.7 - t * 1.3 + s * 2)) * push;
      p.vz = p.vz * slow + (Math.sin(p.x * 5.3 + p.y * 7.1 - t + s * 3) + Math.sin(p.x * 10.1 + t * 1.1 + s)) * push;
      p.vy = p.vy * slow + (p.rise + Math.sin(p.x * 6.7 + p.z * 5.9 + t * 1.2 + s) * p.swirl * 0.3) * seconds;
      p.x += p.vx * seconds + (p.on?.dx ?? 0); p.y = Math.max(0.05, p.y + p.vy * seconds); p.z += p.vz * seconds + (p.on?.dz ?? 0);
      return true;
    });
  }
  /**
   * Hands the puffs and the hearts of the flames to the graphics card. core and size: how big those hearts are, and everything.
   * calm: 1 is as even as it can be. flicker: how much the hearts do. What burns on the ground has 2 added to its number, which the shader can ask for.
   */
  protected send(hearts: Flames['cores'], { core, size = 1, calm = 0, flicker = 1 }: { core: number; size?: number; calm?: number; flicker?: number }) {
    const { aPuff, aHeat, aLong, right, up, time, most } = this;
    let count = 0;
    const show = (x: number, y: number, z: number, wide: number, heat: number, seed: number, along = 0, over = 0) => { if (count < most) { aPuff.setXYZW(count, x, y, z, wide); aHeat.setXY(count, heat, seed); aLong.setXY(count++, along, over); } };
    // The heart of each flame stays with it: a few big hot puffs that jostle.
    for (const c of hearts) for (let k = 0; k < 3; k++) {
      const a = time * (9 + k * 3) * (1 - 0.65 * calm) + k * 2.1, r = core * 0.2 * c.size;
      show(c.x + Math.sin(a) * r, c.y + Math.cos(a * 1.3) * r, c.z + Math.cos(a) * r, core * c.size * size * (k ? 0.82 : 1.15) * (1 + Math.sin(time * 27 * (1 - 0.6 * calm) + k * 2) * 0.08 * flicker), k ? 0.4 : 0.57, 0.13 * k + (c.low ? 2 : 0));
    }
    for (const p of this.puffs) {
      const u = p.age / p.life, stretch = p.spark ? 0.55 : 0;
      show(p.x, p.y, p.z, p.size * (1 - p.shrink * u) * Math.min(1, 0.55 + u * 5), p.heat * (1 - u) ** (p.spark ? 0.6 : 1.25) * (p.spark ? 1 : 1 - calm * Math.max(0, 1 - u / 0.14)), p.seed + (p.low ? 2 : 0),
        (p.vx * right.x + p.vy * right.y + p.vz * right.z) * stretch, (p.vx * up.x + p.vy * up.y + p.vz * up.z) * stretch);
    }
    this.shape.instanceCount = count;
    sendFirst(count, aPuff, aHeat, aLong);
    this.mesh.visible = count > 0 || this.shown.length > 0;
  }

  /** Draws the picture of heat, and tells the last step where everything is. beat: where the noise is by now. lift: how much higher everything stands than it says. */
  /** For the mesh that calls `drawHeat`. */
  protected needsHeat(mesh: THREE.Mesh) { const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); drawsWithin(mesh, () => [{ things: this.heatScene.children, scene: this.heatScene, target, whole: true }]); }
  protected drawHeat(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera, beat: number, lift = 0) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()), less = Math.min(0.5, 600 / size.y), w = Math.ceil(size.x * less), h = Math.ceil(size.y * less);
    if (this.heat?.width !== w || this.heat.height !== h) { this.heat?.dispose(); this.heat = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    const { right, up, heat } = this, tiles = this.mesh.material.uniforms, wide = camera.right - camera.left, tall = camera.top - camera.bottom, middle = (camera.near + camera.far) / 2;
    right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
    this.paint.uniforms.uMiddle!.value = middle; this.paint.uniforms.uTime!.value = tiles.uTime!.value = beat % 200;

    tiles.uSize!.value.set(wide, tall); tiles.uDepth!.value.set(middle - camera.near, camera.far - camera.near);
    this.bound(this.box, camera, lift);
    // The noise stays with the land when the camera moves.
    tiles.uPan!.value.set(camera.position.dot(right), camera.position.dot(up));
    const at = new THREE.Vector3(), lamps = this.lamps.material.uniforms;
    this.lamps.visible = this.shown.length > 0; lamps.uSize!.value.set(wide, tall);
    (lamps.uLights!.value as THREE.Vector4[]).forEach((to, i) => {
      const l = this.shown[i];
      if (!l) { to.set(0, 0, 1, 0); return; }
      at.set(l.x, l.y + lift, l.z).project(camera);
      to.set((at.x * 0.5 + 0.5) * wide, (at.y * 0.5 + 0.5) * tall, 1 / Math.max(1, l.power), l.power);
    });

    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(heat); renderer.setClearColor(0, 0); renderer.clear();
    renderer.render(this.heatScene, camera);
    renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows;

    tiles.uHeat!.value = heat!.texture;
  }
  /** Finds the part of the picture that has to be painted. */
  protected abstract bound(box: FlameBox, camera: THREE.OrthographicCamera, lift: number): void;
  protected boundPuffs(box: FlameBox) { box.puffs(this.shape.instanceCount, this.aPuff.array, this.aLong.array); }
}
