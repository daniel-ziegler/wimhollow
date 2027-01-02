// Radiance on trial in the lab (rules/element-tricks.ts): the light that a hit sets off around every enemy who glows. However many they are, it is one light: it opens from each of them and runs together, so that its edge shows exactly who stands in it.
// It is drawn on the ground under everybody, and whoever it reaches keeps some of it on their own body (body-light.ts). Each light is one call to the graphics chip.
import * as THREE from 'three';
import { NOISE } from '../flames';
import { heightAt } from '../mountain/ground';

/** How many enemies one light can come from, and how many lights there are at once. */
const FROM = 8, AT_ONCE = 4;
/** How long one lasts, in milliseconds, and the part of that in which it opens. */
const LASTS = { least: 420, more: 260 }, OPENS = 0.24;

const VERTEX = 'uniform float uHalf; varying vec2 vAt; void main() { vAt = position.xz*uHalf; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }';
// uFrom: where it comes from, in tiles from its middle. uOpen: how far it has opened, and how much is left of it. uMuch: how much Glow there was.
const FRAGMENT = /* glsl */`precision highp float; varying vec2 vAt; uniform vec2 uFrom[${FROM}], uOpen; uniform int uMany; uniform float uReach, uMuch, uSeed; ${NOISE}
void main() {
  float far = uReach*uOpen.x, in1 = -9.; vec2 way = vec2(0.);
  for (int i = 0; i < ${FROM}; i++) { if (i >= uMany) break; vec2 to = vAt - uFrom[i]; float own = far - length(to), h = clamp(.5 + .5*(own - in1)/.5, 0., 1.); in1 = i == 0 ? own : mix(in1, own, h) + .5*h*(1. - h)*.5; way = mix(way, to, i == 0 ? 1. : h); }
  // Light falls in long soft beams that lead away from where it comes from, and its edge is as uneven as they are. No line goes around it, or it would look like a bubble.
  float a = atan(way.x, way.y), beam = smoothstep(.3, .72, ns(vec2(a*2.3 + uSeed, 1.))*.55 + ns(vec2(a*6.1 - uSeed, 7.))*.45); in1 += (beam - .6)*.42*uOpen.x;
  if (in1 <= 0.) discard;
  float edge = smoothstep(0., .5, in1), front = exp(-pow((in1 - .45)/(.3 + .5*uOpen.x), 2.))*(.25 + .75*beam), glints = smoothstep(.62, .7, ns(vAt*5.5 + uSeed*9.))*smoothstep(.1, .7, front);
  float o = ((.08 + .34*uMuch)*(.4 + .8*beam) + front*(.3 + .6*uMuch) + glints*(.1 + .35*uMuch))*edge*uOpen.y;
  vec3 c = mix(vec3(1., .79, .3), vec3(1., .96, .76), smoothstep(.15, .7, o)); o = min(.85, o); if (o < .006) discard; gl_FragColor = vec4(c*o, o*.66);
}`;
interface Light { readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: number; lasts: number }

export class SharedLights {
  readonly group = new THREE.Group(); private readonly all: Light[] = [];
  constructor() {
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < AT_ONCE; i++) {
      const mesh = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uFrom: { value: Array.from({ length: FROM }, () => new THREE.Vector2()) }, uOpen: { value: new THREE.Vector2() }, uMany: { value: 0 }, uHalf: { value: 1 }, uReach: { value: 1 }, uMuch: { value: 0 }, uSeed: { value: 0 } } }));
      mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1; this.group.add(mesh); this.all.push({ mesh, at: -1e9, lasts: LASTS.least });
    }
  }
  clear() { for (const l of this.all) l.at = -1e9; }
  /** much: how much Glow there was, from 0 to 1. clear: less for a friend's. */
  opens(from: readonly { x: number; z: number }[], reach: number, much: number, clear: number, now: number) {
    if (!from.length) return;
    const own = from.slice(0, FROM), xs = own.map(p => p.x), zs = own.map(p => p.z), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, l = this.all.reduce((a, b) => (b.at < a.at ? b : a)), u = l.mesh.material.uniforms;
    const half = reach + 0.3 + Math.max(...own.map(p => Math.hypot(p.x - x, p.z - z)));
    l.at = now; l.lasts = LASTS.least + LASTS.more * much; l.mesh.position.set(x, heightAt(x, z) + 0.05, z); l.mesh.scale.set(half, 1, half); l.mesh.userData.clear = clear;
    own.forEach((p, i) => (u.uFrom!.value as THREE.Vector2[])[i]!.set(p.x - x, p.z - z)); u.uMany!.value = own.length; u.uHalf!.value = half; u.uReach!.value = reach; u.uMuch!.value = much; u.uSeed!.value = (x * 7 + z * 13) % 6;
  }
  frame(now: number) {
    for (const l of this.all) {
      const t = (now - l.at) / l.lasts; l.mesh.visible = t >= 0 && t < 1; if (!l.mesh.visible) continue;
      const open = Math.min(1, t / OPENS); (l.mesh.material.uniforms.uOpen!.value as THREE.Vector2).set(1 - (1 - open) ** 3, Math.min(1, (1 - t) / 0.62) ** 1.4 * (l.mesh.userData.clear as number));
    }
  }
}
