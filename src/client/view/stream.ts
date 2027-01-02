// A short body of light that follows any curve, for what jumps from one thing to another or clings to a blade. It is one connected piece: a colorful rim under two brighter steps, streaks that run through it,
// and an edge that tears by itself, never the same twice. features/between.ts uses it for the light from one piece of gear to the other.
import * as THREE from 'three';
import { share } from '../others';

const STEPS = 16;
const VERTEX = /* glsl */`in vec2 aAt; out vec2 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform vec3 uEdge, uMid, uCore; uniform float uMuch, uT, uSeed, uLong, uClings, uSharp;
float rnd(float n) { return fract(sin(n*127.1 + 11.7)*43758.5453); }
float soft(float x) { float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(rnd(i), rnd(i + 1.), f); }
float rows(float x, float y) { float i = floor(y), f = fract(y); f = f*f*(3. - 2.*f); return mix(soft(x + rnd(i)*60.), soft(x + rnd(i + 1.)*60.), f); }
void main() {
  // a: from its head, 0, to its tail, 1. s: to both sides of its middle.
  float a = vAt.x, s = vAt.y, d = a*uLong, runs = d*2.6 + uT*mix(5., 2.2, uClings) + uSeed;
  float f = .6*rows(runs, s*2.6 + uSeed) + .4*rows(runs*2.3, s*5.2 - uSeed);
  // A drop of light with a round head or a point like a blade's, or a sheath that is open at both ends.
  float drop = mix(sqrt(clamp(1. - pow(1. - min(a/.2, 1.), 2.), 0., 1.)), pow(sin(1.5708*min(a/.42, 1.)), 1.15), uSharp)*pow(1. - a, .75), sheath = smoothstep(0., .3, a)*smoothstep(1., .55, a);
  float wide = mix(drop, sheath*.9, uClings)*(1. + .18*(soft(runs*.8 + sign(s)*7.) - .5)), v = wide - abs(s) - (1. - f)*mix(.1 + .75*a, .62, uClings);
  float e = fwidth(v)*.75 + .004, rim = smoothstep(-e, e, v), mid = smoothstep(-e, e, v - .14), heart = smoothstep(-e, e, v - .36);
  float much = (rim*.5 + mid*.3 + heart*.2)*uMuch; if (much < .004) discard;
  o = vec4(mix(mix(uEdge, uMid, mid), uCore, heart)*much, much);
}`;
const along = new THREE.Vector3(), across = new THREE.Vector3();

export class Stream {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Where its middle goes, from the head to the tail. Set these before `show`. */
  readonly way = Array.from({ length: STEPS }, () => new THREE.Vector3());
  private readonly uniforms = { uEdge: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uCore: { value: new THREE.Vector3() }, uMuch: { value: 0 }, uT: { value: 0 }, uSeed: { value: Math.random() * 50 }, uLong: { value: 0 }, uClings: { value: 0 }, uSharp: { value: 0 } };
  private readonly places = new THREE.BufferAttribute(new Float32Array(STEPS * 6), 3).setUsage(THREE.DynamicDrawUsage);

  /** clings: a sheath around something, such as a blade, instead of a drop that flies. That one goes behind what stands in front of it, and the drop shows over everything. sharp: the drop has a point. */
  constructor(clings = false, sharp = false) {
    const at = new Float32Array(STEPS * 4), corners: number[] = [];
    for (let i = 0; i < STEPS; i++) { at.set([i / (STEPS - 1), -1, i / (STEPS - 1), 1], i * 4); if (i) corners.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    const shape = new THREE.BufferGeometry().setAttribute('position', this.places).setAttribute('aAt', new THREE.BufferAttribute(at, 2)).setIndex(corners);
    this.uniforms.uClings.value = clings ? 1 : 0; this.uniforms.uSharp.value = sharp ? 1 : 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthTest: clings, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
  }

  /** One picture of it along `way`, so wide to each side. eye: from the camera into the world. colors: as '#rrggbb', from the bright middle to the edge. */
  show(wide: number, eye: THREE.Vector3, now: number, much: number, colors: readonly string[]) {
    const { way, places, uniforms: u } = this; let long = 0;
    for (let i = 1; i < STEPS; i++) long += way[i]!.distanceTo(way[i - 1]!);
    this.mesh.visible = much > 0.01 && long > 0.02; if (!this.mesh.visible) return;
    for (let i = 0; i < STEPS; i++) {
      along.subVectors(way[Math.min(STEPS - 1, i + 1)]!, way[Math.max(0, i - 1)]!);
      // Where it goes straight at the camera, it keeps the side that it had.
      if (along.cross(eye).lengthSq() > 1e-8) across.copy(along).normalize().multiplyScalar(wide);
      const { x, y, z } = way[i]!; places.setXYZ(i * 2, x - across.x, y - across.y, z - across.z); places.setXYZ(i * 2 + 1, x + across.x, y + across.y, z + across.z);
    }
    places.needsUpdate = true;
    u.uMuch.value = much * share(); u.uT.value = now / 1000 % 1000; u.uLong.value = long;
    for (const [value, color] of [[u.uCore.value, colors[0]!], [u.uMid.value, colors[1]!], [u.uEdge.value, colors[2]!]] as const) { const n = Number.parseInt(color.slice(1), 16); value.set(n >> 16, n >> 8 & 255, n & 255).divideScalar(255); }
  }
}
export const STREAM_STEPS = STEPS;
