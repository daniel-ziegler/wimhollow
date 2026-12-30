// Lights that fly: a small bright orb with three thin petals of light that wind around each other behind it. The Bellstilt's Elite shoots a large one, and what strong enemies shoot in passing is a small one (nicks.ts).
// Each is one flat picture turned to the camera, in clean steps of color, so it is as wide as what it hits and still lets people see what is behind it.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';

/** core, light and shade, from the inside out. */
export type WispTint = readonly [core: THREE.Color, light: THREE.Color, shade: THREE.Color];
export const wispTint = (core: number, light: number, shade: number): WispTint => [new THREE.Color(core), new THREE.Color(light), new THREE.Color(shade)];
/** x, y, z: its middle. big: the radius of all its light, in tiles. long: how far its petals trail, in tiles. gone: how much of it has faded, from 0 to 1. */
export interface Wisp { x: number; y: number; z: number; dir: number; /** How steeply it rises. */ rises?: number; big: number; long: number; seed: number; gone?: number; tint: WispTint }

const MOST = 40;
const paint = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */`attribute vec4 aAt; attribute vec2 aSeed; attribute vec3 aCore, aLight, aShade; varying vec4 vAt; varying vec2 vSeed; varying vec3 vCore, vLight, vShade;
void main() { vAt = aAt; vSeed = aSeed; vCore = aCore; vLight = aLight; vShade = aShade; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
  // vAt: how far behind its middle and to the side, in its own radius, and how long its petals are.
  fragmentShader: /* glsl */`varying vec4 vAt; varying vec2 vSeed; varying vec3 vCore, vLight, vShade; uniform float uTime;
void main() {
  float u = vAt.x, v = vAt.y, trail = vAt.z, px = fwidth(v)*1.1, r = length(vec2(u, v)), t = uTime*5.2 + vSeed.x;
  vec4 c = vec4(0.);
  // The light around it, which only tints what is behind it.
  float breath = 1. + .05*sin(uTime*6. + vSeed.x);
  c = vec4(vShade, .26*(1. - smoothstep(.96*breath - px, .96*breath + px, r)));
  c = mix(c, vec4(vLight, .42), 1. - smoothstep(.7*breath - px, .7*breath + px, r));
  float s = clamp((u + .5)/(trail + .5), 0., 1.);
  if (u > -.5 && s < 1.) {
    // Those behind first, then those in front.
    for (int k = 0; k < 6; k++) {
      float turn = float(k - 3*(k/3))*2.0944 + u*1.25 - t, front = cos(turn);
      if ((k < 3) == (front > 0.)) continue;
      float out_ = .66*sin(min(1., (u + .5)*.8)*1.5708)*(1. - .55*s), thick = .235*pow(1. - s, .8)*(.72 + .28*front)*smoothstep(-.5, .1, u);
      float d = abs(v - sin(turn)*out_)/sqrt(1. + pow(out_*1.25*cos(turn), 2.)) - thick;
      float inside = 1. - smoothstep(-px, px*.4, d);
      vec3 tone = front > 0. ? mix(vLight, vCore, 1. - smoothstep(-px, px, d + thick*.62)) : vShade;
      tone = mix(tone, vShade*.5, smoothstep(-px*2.2, -px*1.2, d));
      c = mix(c, vec4(tone, 1.), inside*(1. - smoothstep(.72, 1., s)*.6));
    }
  }
  // Its heart.
  float heart = .36*breath;
  c = mix(c, vec4(vLight, 1.), 1. - smoothstep(heart*1.32 - px, heart*1.32 + px, r));
  c = mix(c, vec4(vCore, 1.), 1. - smoothstep(heart - px, heart + px, r));
  c.a *= 1. - vSeed.y;
  if (c.a < .01) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`,
});
const SIZES = { position: 3, aAt: 4, aSeed: 2, aCore: 3, aLight: 3, aShade: 3 } as const;
/** The camera always looks from the same side. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize(), along = new THREE.Vector3(), across = new THREE.Vector3();

/** All of one feature's, in one mesh. */
export class Wisps {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    const g = new THREE.BufferGeometry(), index: number[] = [];
    for (let i = 0; i < MOST; i++) { const a = i * 4; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (const [name, size] of Object.entries(SIZES)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MOST * 4 * size), size).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, paint()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  show(all: readonly Wisp[], now: number) {
    const n = Math.min(MOST, all.length);
    this.mesh.visible = n > 0;
    if (!n) return;
    const g = this.mesh.geometry, set = (name: keyof typeof SIZES) => g.getAttribute(name) as THREE.BufferAttribute;
    const [position, at, seeds, cores, lights, shades] = (Object.keys(SIZES) as (keyof typeof SIZES)[]).map(set) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
    for (let i = 0; i < n; i++) {
      const w = all[i]!, [core, light, shade] = w.tint, long = Math.max(0.6, w.long / w.big);
      along.set(Math.sin(w.dir), w.rises ?? 0, Math.cos(w.dir)).normalize(); across.crossVectors(along, TO_CAMERA).normalize();
      for (let k = 0; k < 4; k++) {
        const back = k < 2 ? -1.15 : long, side = k % 2 ? 1.15 : -1.15, j = i * 4 + k;
        position.setXYZ(j, w.x - along.x * back * w.big + across.x * side * w.big, w.y - along.y * back * w.big + across.y * side * w.big, w.z - along.z * back * w.big + across.z * side * w.big);
        at.setXYZW(j, back, side, long, 0); seeds.setXY(j, w.seed, clamp(w.gone ?? 0));
        cores.setXYZ(j, core.r, core.g, core.b); lights.setXYZ(j, light.r, light.g, light.b); shades.setXYZ(j, shade.r, shade.g, shade.b);
      }
    }
    for (const name of Object.keys(SIZES) as (keyof typeof SIZES)[]) set(name).needsUpdate = true;
    g.setDrawRange(0, n * 6); this.mesh.material.uniforms.uTime!.value = (now / 1000) % 1000;
  }
}
