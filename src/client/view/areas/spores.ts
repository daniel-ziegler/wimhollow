// Now and then a puffball of the Puffball Field holds its breath, strains, and lets a puff of spores go. By day they are pale specks, and at night they shine like fireflies.
// Only for looks: each browser picks its own, and the rules know nothing of it.
import * as THREE from 'three';
import { SKY } from '../sky';

/** Where the spores come out: how high on the picture, how near that is, and how wide around it, at size 1. Two kinds have an opening, and the others let them out through the pale dots on top. */
interface Mouth { readonly up: number; readonly near: number; readonly wide: number; readonly tint: readonly [number, number, number] }
export const MOUTHS: { readonly [key: string]: Mouth } = {
  cream: { up: 2.87, near: 0.4, wide: 0.22, tint: [1, 0.82, 0.44] },
  pink: { up: 2.15, near: 0.4, wide: 0.55, tint: [1, 0.46, 0.74] },
  coral: { up: 1.55, near: 0.35, wide: 0.4, tint: [0.72, 0.52, 1] },
  teal: { up: 1.48, near: 0.3, wide: 0.13, tint: [0.4, 0.8, 1] },
};
/** Seconds until one somewhere in the picture goes, at the least and the most, and for the first one after you come. */
export const PAUSE = [5, 11] as const, FIRST = 2.5;
/** How long it holds its breath, then presses, and when it has settled again, in seconds. */
const HOLDS = 2.5, PRESSES = 0.2, SETTLED = HOLDS + PRESSES + 1.6;
export const LETS_GO = HOLDS + PRESSES * 0.7;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Its shape so many seconds after it began: how much wider and higher it is, and how much it shines from within at night. Null once it is over. */
export function strain(t: number): { wide: number; high: number; lit: number } | null {
  if (t > SETTLED) return null;
  if (t < HOLDS) {
    const k = ease(t / HOLDS), shakes = Math.max(0, t / HOLDS - 0.45) * 0.022;
    return { wide: 0.075 * k + Math.sin(t * 52) * shakes, high: 0.045 * k + Math.sin(t * 47 + 1) * shakes * 0.6, lit: k };
  }
  const press = Math.min(1, (t - HOLDS) / PRESSES);
  if (press < 1) return { wide: 0.075 + 0.045 * ease(press), high: 0.045 - 0.185 * ease(press), lit: 1 };
  const after = t - HOLDS - PRESSES, left = Math.exp(-after * 3.6) * Math.min(1, (SETTLED - t) / 0.4), swings = Math.cos(after * 12);
  return { wide: 0.12 * left * swings, high: -0.14 * left * swings, lit: Math.exp(-after * 2.5) * Math.min(1, (SETTLED - t) / 0.4) };
}

/** How many puffs can be in the air at once, the specks of each, and how many of those are its soft dust instead. */
const PUFFS = 4, SPECKS = 40, DUST = 7, LASTS = 9;

export class Spores {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * SPECKS * 4), 4);
  private readonly own = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * SPECKS * 4), 4);
  private readonly tints = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * SPECKS * 4), 4);
  private readonly time = { value: 0 };
  private next = 0;
  private last = -99;

  constructor(private readonly axes: { right: THREE.Vector3; up: THREE.Vector3; from: THREE.Vector3 }) {
    const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aAt', this.at); shape.setAttribute('aOwn', this.own); shape.setAttribute('aTint', this.tints);
    for (let i = 0; i < PUFFS * SPECKS; i++) this.at.setW(i, -99);
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uTime: this.time, uRight: { value: axes.right }, uUp: { value: axes.up }, uDark: SKY.uDark },
      // aAt: where and when it came out. aOwn: which way, how far, how high, and a number of its own. aTint.w: 1 for dust.
      vertexShader: /* glsl */`in vec4 aAt, aOwn, aTint; uniform float uTime, uDark; uniform vec3 uRight, uUp; out vec2 vAt; flat out vec3 vTint; flat out vec2 vLit;
        void main() { vAt = position.xy; vTint = aTint.rgb; float t = uTime - aAt.w, k = aOwn.w*40., dust = aTint.w, life = mix(4.5 + 4.*aOwn.w, 1.5 + .5*aOwn.w, dust);
          if (t < 0. || t > life) { gl_Position = vec4(2., 2., 2., 1.); return; }
          // Out in a rush that the air soon stops, and then it floats.
          float rush = 1. - exp(-t*mix(1.9, 3., dust)), floats = smoothstep(.3, 2.5, t)*(1. - dust);
          vec3 p = aAt.xyz + vec3(cos(aOwn.x), 0., sin(aOwn.x))*aOwn.y*(rush*.55 + .45*(1. - exp(-t*.6))) + vec3(0., aOwn.z*rush + t*.07, 0.)
            + vec3(sin(t*.8 + k)*.3 + t*.06, sin(t*1.1 + k*2.)*.16, cos(t*.7 + k*1.3)*.3)*floats;
          float night = uDark*uDark, shown = smoothstep(0., .12, t)*smoothstep(life, life*mix(.55, .1, dust), t);
          float wide = mix(mix(.075, .42, night)*(.75 + .5*fract(k)), .28 + .5*rush, dust);
          vLit = vec2(shown*mix(mix(.85, .5 + .5*sin(t*2.2 + k*4.)*smoothstep(1., 2.5, t) + .35*(1. - smoothstep(1., 2.5, t)), night), mix(.34, .22, night), dust), dust);
          gl_Position = projectionMatrix*viewMatrix*vec4(p + (uRight*position.x + uUp*position.y)*wide, 1.); }`,
      fragmentShader: /* glsl */`in vec2 vAt; flat in vec3 vTint; flat in vec2 vLit; uniform float uDark; out vec4 o;
        void main() { float d = length(vAt); if (d > 1.) discard; float night = uDark*uDark, soft = (1. - d)*(1. - d), heart = smoothstep(.27, .04, d);
          float a = (vLit.y > .5 ? soft*(1. + 2.*d) : mix(smoothstep(1., .4, d), max(.7*soft, heart), night))*max(vLit.x, 0.);
          vec3 pale = mix(vTint, vec3(1., .97, .9), .72); o = vec4(mix(pale, mix(vTint, vec3(1., .98, .92), vLit.y > .5 ? 0. : heart*.5), night)*a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; shape.instanceCount = PUFFS * SPECKS;
  }

  /** Lets one puff go from a puffball that stands there. */
  puff(x: number, z: number, size: number, { up, near, wide, tint }: Mouth, rise: number, now: number) {
    const { from } = this.axes, big = 0.55 + size * up * 0.22, first = this.next * SPECKS;
    this.next = (this.next + 1) % PUFFS; this.last = now;
    for (let i = first; i < first + SPECKS; i++) {
      const dust = i - first < DUST, way = Math.random() * 6.283, off = Math.sqrt(Math.random()) * wide * size, far = Math.random();
      this.at.setXYZW(i, x + from.x * near * size + Math.cos(way) * off, (up / rise + from.y * near) * size, z + from.z * near * size + Math.sin(way) * off, now + Math.random() * (dust ? 0.12 : 0.4));
      this.own.setXYZW(i, way + Math.random() - 0.5, (dust ? 0.2 + far * 0.35 : 0.35 + far * 1.5) * big, (dust ? 0.3 + Math.random() * 0.5 : 0.5 + Math.random() * 1.5) * big, Math.random());
      const gold = !dust && Math.random() < 0.25, [r, g, b] = gold ? MOUTHS.cream!.tint : tint;
      this.tints.setXYZW(i, r, g, b, dust ? 1 : 0);
    }
    this.at.needsUpdate = this.own.needsUpdate = this.tints.needsUpdate = true;
  }
  frame(now: number) { this.time.value = now; this.mesh.visible = now - this.last < LASTS; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
